const WebhookEvent = require('../models/WebhookEvent');
const Message = require('../models/Message');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const Conversation = require('../models/Conversation');
const SuppressionList = require('../models/SuppressionList');
const FollowUpService = require('../services/followup/followupService');
const { getIO } = require('../utils/socket');

exports.verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'whatsapp_secure_webhook_token_2026';

  if (mode === 'subscribe' && token === expectedToken) {
    console.log('[Webhook] WhatsApp Webhook verified successfully.');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
};

exports.handleWebhook = async (req, res) => {
  try {
    const body = req.body;
    await WebhookEvent.create({
      eventType: body.object || 'whatsapp_webhook',
      rawPayload: body,
      processed: true
    });

    const io = getIO();

    if (body.object === 'whatsapp_business_account') {
      const entries = body.entry || [];
      for (const entry of entries) {
        const changes = entry.changes || [];
        for (const change of changes) {
          const value = change.value;
          if (!value) continue;

          // 1. Process Message Status Updates (sent, delivered, read, failed)
          if (value.statuses) {
            for (const statusObj of value.statuses) {
              const msgId = statusObj.id;
              const statusName = statusObj.status; // delivered, read, failed, sent
              const recipientId = statusObj.recipient_id;

              const message = await Message.findOne({ whatsappMessageId: msgId });
              if (message) {
                message.status = statusName;
                if (statusName === 'delivered') message.deliveredAt = new Date();
                if (statusName === 'read') message.readAt = new Date();
                if (statusName === 'failed') {
                  message.failedAt = new Date();
                  message.failureReason = statusObj.errors?.[0]?.message || 'Delivery failure';
                }
                await message.save();

                // Update Campaign stats
                if (message.campaignId) {
                  if (statusName === 'delivered') {
                    await Campaign.findByIdAndUpdate(message.campaignId, { $inc: { deliveredCount: 1 } });
                  } else if (statusName === 'read') {
                    await Campaign.findByIdAndUpdate(message.campaignId, { $inc: { readCount: 1 } });
                  } else if (statusName === 'failed') {
                    await Campaign.findByIdAndUpdate(message.campaignId, { $inc: { failedCount: 1 } });
                  }
                }

                if (io) {
                  io.to(String(message.userId)).emit('message:status', {
                    messageId: message._id,
                    whatsappMessageId: msgId,
                    status: statusName
                  });
                }
              }
            }
          }

          // 2. Process Inbound Messages / Customer Replies
          if (value.messages) {
            for (const inMsg of value.messages) {
              const senderPhone = inMsg.from;
              const text = inMsg.text?.body || inMsg.button?.text || 'Replied with media/button';

              // Find contact by phone
              let contact = await Contact.findOne({ phone: { $regex: senderPhone.slice(-10) } });
              let userId = contact?.userId;

              // Check for opt-out request
              const isOptOut = /^(stop|unsubscribe|cancel|optout|do not contact)$/i.test(text.trim());

              if (contact) {
                contact.lastReplyAt = new Date();
                if (isOptOut) {
                  contact.consentStatus = 'opted_out';
                  contact.isSuppressed = true;
                  contact.suppressionReason = 'Customer sent STOP/Opt-out text';
                  await SuppressionList.findOneAndUpdate(
                    { userId: contact.userId, phone: contact.phone },
                    { userId: contact.userId, phone: contact.phone, reason: 'Customer sent STOP', source: 'webhook_reply' },
                    { upsert: true }
                  );
                } else {
                  contact.replyCategory = 'Follow-Up Required';
                }
                await contact.save();

                // Stop scheduled automated marketing follow-ups
                await FollowUpService.stopFollowUpsOnCustomerReply(contact.userId, contact._id, text);

                // Update or create Conversation
                const conversation = await Conversation.findOneAndUpdate(
                  { userId: contact.userId, contactId: contact._id },
                  {
                    userId: contact.userId,
                    contactId: contact._id,
                    contactPhone: contact.phone,
                    contactName: contact.name,
                    lastMessageText: text,
                    lastMessageAt: new Date(),
                    $inc: { unreadCount: 1 },
                    replyCategory: isOptOut ? 'Do Not Contact' : 'Follow-Up Required'
                  },
                  { upsert: true, new: true }
                );

                // Store incoming Message record
                const newInboundMsg = await Message.create({
                  userId: contact.userId,
                  contactId: contact._id,
                  direction: 'inbound',
                  recipientPhone: contact.phone,
                  content: text,
                  whatsappMessageId: inMsg.id,
                  status: 'replied'
                });

                if (io) {
                  io.to(String(contact.userId)).emit('conversation:message', {
                    conversation,
                    message: newInboundMsg
                  });
                }
              }
            }
          }
        }
      }
    }

    res.status(200).json({ status: 'success' });
  } catch (err) {
    console.error('[Webhook] Error handling webhook payload:', err);
    res.status(200).json({ status: 'received_with_internal_error' });
  }
};
