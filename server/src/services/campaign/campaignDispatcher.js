const Campaign = require('../../models/Campaign');
const Contact = require('../../models/Contact');
const Message = require('../../models/Message');
const FollowUpService = require('../followup/followupService');
const WhatsAppAccount = require('../../models/WhatsAppAccount');
const BaileysService = require('../whatsapp/baileysService');
const WhatsAppService = require('../whatsapp/whatsappService');
const { getIO } = require('../../utils/socket');

// Lock tracking to prevent overlapping dispatches for the same campaign
const activeDispatches = new Set();
// Cancellation flags for paused/stopped campaigns
const cancelledDispatches = new Set();

class CampaignDispatcher {
  /**
   * Check if a campaign is currently actively running in dispatch loop
   */
  static isDispatching(campaignId) {
    return activeDispatches.has(String(campaignId));
  }

  /**
   * Request dispatch cancellation (pause or cancel)
   */
  static stopDispatch(campaignId) {
    cancelledDispatches.add(String(campaignId));
    activeDispatches.delete(String(campaignId));
  }

  /**
   * Main line-by-line sequential campaign dispatcher with auto-delay
   */
  static async dispatchCampaign(campaignId, userId) {
    const cIdStr = String(campaignId);
    if (activeDispatches.has(cIdStr)) {
      console.log(`[CampaignDispatcher] Campaign ${cIdStr} is already actively dispatching.`);
      return { success: true, message: 'Dispatch already in progress' };
    }

    activeDispatches.add(cIdStr);
    cancelledDispatches.delete(cIdStr);

    // Run asynchronously in background so HTTP endpoint responds immediately
    (async () => {
      try {
        const campaign = await Campaign.findById(campaignId);
        if (!campaign) {
          activeDispatches.delete(cIdStr);
          return;
        }

        if (!campaign.approvedMessageContent) {
          console.warn(`[CampaignDispatcher] Campaign ${cIdStr} has no approved message content.`);
          activeDispatches.delete(cIdStr);
          return;
        }

        // Fetch all eligible contacts for this campaign
        let contacts = await Contact.find({
          userId: campaign.userId,
          'campaignHistory.campaignId': campaign._id,
          isSuppressed: false,
          consentStatus: { $ne: 'opted_out' }
        });

        if (contacts.length === 0) {
          const allUserContacts = await Contact.find({
            userId: campaign.userId,
            isSuppressed: false,
            consentStatus: { $ne: 'opted_out' }
          });
          if (allUserContacts.length > 0) {
            await Contact.updateMany(
              { userId: campaign.userId, isSuppressed: false, consentStatus: { $ne: 'opted_out' } },
              { $addToSet: { campaignHistory: { campaignId: campaign._id, addedAt: new Date() } } }
            );
            contacts = allUserContacts;
          }
        }

        // Accurate count of eligible contacts
        campaign.eligibleContacts = contacts.length;
        campaign.status = 'running';
        if (!campaign.startedAt) {
          campaign.startedAt = new Date();
        }
        await campaign.save();

        const io = getIO();
        const delaySec = Math.max(1, campaign.delayBetweenMessagesSec || 3);

        console.log(`[CampaignDispatcher] 🚀 Starting line-by-line dispatch for campaign "${campaign.name}" (${contacts.length} total contacts, ${delaySec}s delay between messages)`);

        for (let i = 0; i < contacts.length; i++) {
          const contact = contacts[i];

          // Check if user paused or cancelled the campaign
          if (cancelledDispatches.has(cIdStr)) {
            console.log(`[CampaignDispatcher] ⏸ Dispatch cancelled/paused for campaign ${cIdStr}`);
            break;
          }

          const currentCamp = await Campaign.findById(campaignId);
          if (!currentCamp || currentCamp.status === 'paused' || currentCamp.status === 'cancelled') {
            console.log(`[CampaignDispatcher] Campaign status is ${currentCamp?.status}, stopping dispatch.`);
            break;
          }

          // Check if contact already received initial message
          const existingMsg = await Message.findOne({
            userId: campaign.userId,
            campaignId: campaign._id,
            contactId: contact._id,
            messageType: 'initial'
          });

          if (existingMsg && existingMsg.status === 'sent') {
            continue; // Already successfully delivered
          }

          // Personalize message content with smart variable fallbacks
          let text = campaign.approvedMessageContent || '';
          if (!contact.company || !contact.company.trim()) {
            text = text.replace(/for\s+\{\{company\}\}/gi, 'for your business');
            text = text.replace(/at\s+\{\{company\}\}/gi, 'at your business');
            text = text.replace(/with\s+\{\{company\}\}/gi, 'with your business');
            text = text.replace(/\{\{company\}\}/gi, 'your business');
          } else {
            text = text.replace(/\{\{company\}\}/gi, contact.company.trim());
          }

          if (!contact.city || !contact.city.trim()) {
            text = text.replace(/in\s+\{\{city\}\}/gi, '');
            text = text.replace(/across\s+\{\{city\}\}/gi, '');
            text = text.replace(/\{\{city\}\}/gi, '');
          } else {
            text = text.replace(/\{\{city\}\}/gi, contact.city.trim());
          }

          text = text.replace(/\{\{name\}\}/gi, contact.name ? contact.name.trim() : 'there');
          text = text.replace(/\s{2,}/g, ' ').replace(/\s+([.,?!])/g, '$1');

          // Find or create message doc
          let msg = existingMsg;
          if (!msg) {
            msg = await Message.create({
              userId: campaign.userId,
              campaignId: campaign._id,
              contactId: contact._id,
              direction: 'outbound',
              messageType: 'initial',
              recipientPhone: contact.phone,
              content: text,
              mediaUrl: campaign.mediaUrl || '',
              mediaType: campaign.mediaType || 'none',
              templateName: campaign.approvedTemplateName,
              status: 'sending'
            });
          } else {
            msg.status = 'sending';
            msg.content = text;
            await msg.save();
          }

          // Emit live "sending" state immediately to dashboard
          if (io) {
            io.to(String(campaign.userId)).emit('message:status', {
              messageId: msg._id,
              campaignId: campaign._id,
              contactId: contact._id,
              contactName: contact.name || 'Contact',
              recipientPhone: contact.phone,
              status: 'sending',
              sentCount: campaign.sentCount || 0,
              totalContacts: contacts.length,
              timestamp: new Date()
            });
          }

          // Small initial safety buffer for first message
          await new Promise(resolve => setTimeout(resolve, 400));

          // Re-check cancel flag
          if (cancelledDispatches.has(cIdStr)) {
            break;
          }

          // Send message through active WhatsApp engine
          try {
            let sendResult;
            const account = await WhatsAppAccount.findOne({ userId: campaign.userId, status: 'connected' });
            const activeMediaUrl = campaign.mediaUrl || msg.mediaUrl;

            if (!account) {
              throw new Error('WhatsApp device is not connected! Please scan the QR code in the WhatsApp Connect tab to link your phone.');
            }

            if (account && account.wabaId?.startsWith('WA_WEB_')) {
              // Real Linked WhatsApp Web device
              if (activeMediaUrl) {
                try {
                  sendResult = await BaileysService.sendImageMessage(campaign.userId, contact.phone, activeMediaUrl, text);
                } catch (imgErr) {
                  console.warn('[CampaignDispatcher] Image delivery warning, falling back to text:', imgErr.message);
                  sendResult = await BaileysService.sendMessage(campaign.userId, contact.phone, text);
                }
              } else {
                sendResult = await BaileysService.sendMessage(campaign.userId, contact.phone, text);
              }
            } else if (activeMediaUrl) {
              // Meta Cloud API or Demo Mode (Image)
              sendResult = await WhatsAppService.sendImageMessage({
                userId: campaign.userId,
                to: contact.phone,
                imageUrl: activeMediaUrl,
                caption: text
              });
            } else if (campaign.approvedTemplateName) {
              // Meta Cloud API Template
              sendResult = await WhatsAppService.sendTemplateMessage({
                userId: campaign.userId,
                to: contact.phone,
                templateName: campaign.approvedTemplateName,
                languageCode: 'en_US'
              });
            } else {
              // Meta Cloud API or Demo Mode (Text)
              sendResult = await WhatsAppService.sendTextMessage({
                userId: campaign.userId,
                to: contact.phone,
                text
              });
            }

            // Mark message sent
            msg.status = 'sent';
            msg.sentAt = new Date();
            msg.whatsappMessageId = sendResult?.whatsappMessageId || `wamid_${Date.now()}`;
            await msg.save();

            // Update contact last contacted
            contact.lastContactedAt = new Date();
            await contact.save();

            // Schedule follow-up sequence
            await FollowUpService.scheduleFollowUpsForContact({
              userId: campaign.userId,
              campaignId: campaign._id,
              contactId: contact._id,
              initialSentTime: new Date()
            });

            // Update Campaign sent count
            const updatedSent = await Message.countDocuments({ campaignId: campaign._id, status: 'sent', messageType: 'initial' });
            campaign.sentCount = updatedSent;
            await campaign.save();

            console.log(`[CampaignDispatcher] ✅ Dispatched message (${i + 1}/${contacts.length}) to ${contact.name} (${contact.phone})`);

            // Emit live "sent" socket event
            if (io) {
              io.to(String(campaign.userId)).emit('message:status', {
                messageId: msg._id,
                campaignId: campaign._id,
                contactId: contact._id,
                contactName: contact.name || 'Contact',
                recipientPhone: contact.phone,
                status: 'sent',
                whatsappMessageId: msg.whatsappMessageId,
                sentCount: campaign.sentCount,
                totalContacts: contacts.length,
                campaignStatus: campaign.status,
                timestamp: new Date()
              });
            }
          } catch (sendErr) {
            console.error(`[CampaignDispatcher] ❌ Failed to send message to ${contact.phone}:`, sendErr.message);

            msg.status = 'failed';
            msg.failedAt = new Date();
            msg.failureReason = sendErr.message;
            await msg.save();

            const updatedFailed = await Message.countDocuments({ campaignId: campaign._id, status: 'failed', messageType: 'initial' });
            campaign.failedCount = updatedFailed;
            await campaign.save();

            if (io) {
              io.to(String(campaign.userId)).emit('message:status', {
                messageId: msg._id,
                campaignId: campaign._id,
                contactId: contact._id,
                contactName: contact.name || 'Contact',
                recipientPhone: contact.phone,
                status: 'failed',
                failureReason: sendErr.message,
                failedCount: campaign.failedCount,
                sentCount: campaign.sentCount,
                totalContacts: contacts.length,
                timestamp: new Date()
              });
            }

            // If the failure is due to WhatsApp being disconnected or session revoked, pause outreach immediately
            const isDisconnection = 
              sendErr.message?.includes('WhatsApp is not currently connected') || 
              sendErr.message?.includes('not connected') || 
              sendErr.message?.includes('Connection Closed') ||
              sendErr.message?.includes('conflict') ||
              sendErr.message?.includes('440');

            if (isDisconnection) {
              console.warn('[CampaignDispatcher] WhatsApp connection offline. Pausing campaign to preserve remaining contacts.');
              campaign.status = 'paused';
              campaign.pausedAt = new Date();
              await campaign.save();

              if (io) {
                io.to(String(campaign.userId)).emit('campaign:paused', {
                  campaignId: campaign._id,
                  reason: 'WhatsApp connection offline. Please scan QR code in WhatsApp Connect tab to reconnect, then click Resume.'
                });
              }
              break;
            }
          }

          // Anti-ban Safe Delay between this message and the next message
          if (i < contacts.length - 1 && !cancelledDispatches.has(cIdStr)) {
            console.log(`[CampaignDispatcher] ⏳ Waiting anti-ban pacing delay (${delaySec}s) before next contact...`);
            if (io) {
              io.to(String(campaign.userId)).emit('campaign:pacing', {
                campaignId: campaign._id,
                delaySec,
                nextIndex: i + 2,
                totalContacts: contacts.length
              });
            }
            await new Promise(resolve => setTimeout(resolve, delaySec * 1000));
          }
        }

        // Check if all contacts have been processed
        const finalSent = await Message.countDocuments({ campaignId: campaign._id, status: 'sent', messageType: 'initial' });
        const finalFailed = await Message.countDocuments({ campaignId: campaign._id, status: 'failed', messageType: 'initial' });
        const allProcessed = (finalSent + finalFailed >= contacts.length && contacts.length > 0);

        let resolvedStatus = campaign.status;
        if (allProcessed) {
          if (finalSent > 0) {
            resolvedStatus = 'completed';
          } else {
            resolvedStatus = 'failed';
          }
        }

        await Campaign.findByIdAndUpdate(campaign._id, {
          sentCount: finalSent,
          failedCount: finalFailed,
          eligibleContacts: contacts.length,
          status: resolvedStatus,
          ...(resolvedStatus === 'completed' ? { completedAt: new Date() } : {})
        });

        if (allProcessed) {
          console.log(`[CampaignDispatcher] Campaign "${campaign.name}" processing finished! Status: ${resolvedStatus}, Sent: ${finalSent}, Failed: ${finalFailed}`);

          if (io) {
            io.to(String(campaign.userId)).emit('campaign:completed', {
              campaignId: campaign._id,
              campaignName: campaign.name,
              status: resolvedStatus,
              totalSent: finalSent,
              totalFailed: finalFailed,
              totalContacts: contacts.length
            });
          }
        }
      } catch (err) {
        console.error('[CampaignDispatcher] Error during campaign dispatch:', err);
      } finally {
        activeDispatches.delete(cIdStr);
        cancelledDispatches.delete(cIdStr);
      }
    })();

    return { success: true, message: 'Campaign dispatch started.' };
  }

  /**
   * Auto-resume any campaigns that were in 'running' state on server boot
   */
  static async resumeAllRunningCampaigns() {
    try {
      const runningCampaigns = await Campaign.find({ status: 'running' });
      if (runningCampaigns.length > 0) {
        console.log(`[CampaignDispatcher] Found ${runningCampaigns.length} running campaign(s). Auto-resuming sequential dispatch...`);
        for (const camp of runningCampaigns) {
          this.dispatchCampaign(camp._id, camp.userId);
        }
      }
    } catch (err) {
      console.error('[CampaignDispatcher] Error resuming running campaigns on startup:', err.message);
    }
  }
}

module.exports = CampaignDispatcher;
