const Message = require('../models/Message');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const FollowUpJob = require('../models/FollowUpJob');
const WhatsAppService = require('../services/whatsapp/whatsappService');
const { getIO } = require('../utils/socket');

const processMessageJob = async (jobData) => {
  const { messageId, userId, campaignId, contactId, followUpJobId, content, recipientPhone, templateName } = jobData;

  const msg = await Message.findById(messageId);
  if (!msg) {
    console.error(`[Worker] Message record not found: ${messageId}`);
    return;
  }

  // Safety & Compliance Checks
  const contact = await Contact.findById(contactId);
  if (!contact || contact.isSuppressed || contact.consentStatus === 'opted_out') {
    msg.status = 'failed';
    msg.failedAt = new Date();
    msg.failureReason = 'Contact is opted out or in suppression list';
    await msg.save();
    return;
  }

  // If this is a follow-up job, verify it hasn't been cancelled or stopped by a customer reply
  if (followUpJobId) {
    const job = await FollowUpJob.findById(followUpJobId);
    if (!job || job.status !== 'scheduled') {
      msg.status = 'failed';
      msg.failedAt = new Date();
      msg.failureReason = `Follow-up stopped: ${job ? job.status : 'not found'}`;
      await msg.save();
      return;
    }
  }

  try {
    const io = getIO();

    // Check campaign status and safe pacing delay
    let delaySec = 2;
    if (campaignId) {
      const camp = await Campaign.findById(campaignId);
      if (camp) {
        if (camp.status === 'paused' || camp.status === 'cancelled') {
          msg.status = 'failed';
          msg.failureReason = `Campaign outreach is currently ${camp.status}`;
          await msg.save();
          return;
        }
        delaySec = camp.delayBetweenMessagesSec || 2;
      }
    }

    // Emit live "sending" state
    if (io) {
      io.to(String(userId)).emit('message:status', {
        messageId: msg._id,
        campaignId,
        contactId,
        contactName: contact?.name || 'Contact',
        recipientPhone: contact?.phone || recipientPhone,
        status: 'sending',
        timestamp: new Date()
      });
    }

    // Safe anti-ban pacing delay so outreach feels authentic and rate-limit safe
    await new Promise(resolve => setTimeout(resolve, Math.min(delaySec * 1000, 3000)));

    let sendResult;
    const WhatsAppAccount = require('../models/WhatsAppAccount');
    const BaileysService = require('../services/whatsapp/baileysService');
    const account = await WhatsAppAccount.findOne({ userId, status: 'connected' });
    const activeMediaUrl = jobData.mediaUrl || msg.mediaUrl;

    if (!account) {
      throw new Error('WhatsApp device is not connected. Please scan the QR code in WhatsApp Connect tab to link your phone.');
    }

    if (account && account.wabaId?.startsWith('WA_WEB_')) {
      if (activeMediaUrl) {
        sendResult = await BaileysService.sendImageMessage(userId, recipientPhone, activeMediaUrl, content);
      } else {
        sendResult = await BaileysService.sendMessage(userId, recipientPhone, content);
      }
    } else if (activeMediaUrl) {
      sendResult = await WhatsAppService.sendImageMessage({
        userId,
        to: recipientPhone,
        imageUrl: activeMediaUrl,
        caption: content
      });
    } else if (templateName) {
      sendResult = await WhatsAppService.sendTemplateMessage({
        userId,
        to: recipientPhone,
        templateName,
        languageCode: 'en_US'
      });
    } else {
      sendResult = await WhatsAppService.sendTextMessage({
        userId,
        to: recipientPhone,
        text: content
      });
    }

    // Update message status
    msg.status = 'sent';
    msg.sentAt = new Date();
    msg.whatsappMessageId = sendResult.whatsappMessageId;
    await msg.save();

    // Update contact last contacted date
    contact.lastContactedAt = new Date();
    await contact.save();

    // If campaign, increment sentCount and check if completed
    let updatedCamp = null;
    if (campaignId) {
      updatedCamp = await Campaign.findByIdAndUpdate(
        campaignId,
        { $inc: { sentCount: 1 } },
        { new: true }
      );
      if (updatedCamp && updatedCamp.eligibleContacts > 0) {
        const totalProcessed = (updatedCamp.sentCount || 0) + (updatedCamp.failedCount || 0);
        if (totalProcessed >= updatedCamp.eligibleContacts) {
          updatedCamp.status = 'completed';
          updatedCamp.completedAt = new Date();
          await updatedCamp.save();

          if (io) {
            io.to(String(userId)).emit('campaign:completed', {
              campaignId,
              campaignName: updatedCamp.name,
              totalSent: updatedCamp.sentCount
            });
          }
        }
      }
    }

    // If follow-up job, mark completed
    if (followUpJobId) {
      await FollowUpJob.findByIdAndUpdate(followUpJobId, {
        status: 'completed',
        executedAt: new Date(),
        messageId: msg._id
      });
    }

    // Emit live socket update to user with full contact details
    if (io) {
      io.to(String(userId)).emit('message:status', {
        messageId: msg._id,
        campaignId,
        contactId,
        contactName: contact?.name || 'Contact',
        recipientPhone: contact?.phone || recipientPhone,
        status: 'sent',
        whatsappMessageId: sendResult.whatsappMessageId,
        sentCount: updatedCamp ? updatedCamp.sentCount : undefined,
        totalContacts: updatedCamp ? updatedCamp.eligibleContacts : undefined,
        campaignStatus: updatedCamp ? updatedCamp.status : undefined,
        timestamp: new Date()
      });
    }

    return sendResult;
  } catch (error) {
    msg.status = 'failed';
    msg.failedAt = new Date();
    msg.failureReason = error.message;
    await msg.save();

    let updatedCamp = null;
    if (campaignId) {
      updatedCamp = await Campaign.findByIdAndUpdate(
        campaignId, 
        { $inc: { failedCount: 1 } },
        { new: true }
      );
    }

    const io = getIO();
    if (io) {
      io.to(String(userId)).emit('message:status', {
        messageId: msg._id,
        campaignId,
        contactId,
        contactName: contact?.name || 'Contact',
        recipientPhone: contact?.phone || recipientPhone,
        status: 'failed',
        failureReason: error.message,
        failedCount: updatedCamp ? updatedCamp.failedCount : undefined,
        timestamp: new Date()
      });
    }

    throw error;
  }
};

module.exports = {
  processMessageJob
};
