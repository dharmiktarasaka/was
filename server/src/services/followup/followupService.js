const FollowUpSequence = require('../../models/FollowUpSequence');
const FollowUpJob = require('../../models/FollowUpJob');
const Contact = require('../../models/Contact');
const Message = require('../../models/Message');
const Campaign = require('../../models/Campaign');
const { addMessageJob } = require('../../queues/messageQueue');

class FollowUpService {
  /**
   * Schedule automatic follow-ups for a contact upon initial message send
   */
  static async scheduleFollowUpsForContact({ userId, campaignId, contactId, initialSentTime = new Date() }) {
    const sequence = await FollowUpSequence.findOne({ campaignId, userId, isActive: true });
    if (!sequence || !sequence.steps || sequence.steps.length === 0) {
      return [];
    }

    const scheduledJobs = [];
    for (const step of sequence.steps) {
      if (!step.isEnabled) continue;

      const scheduledDate = new Date(initialSentTime.getTime() + step.delayDays * 24 * 60 * 60 * 1000);

      // Create or update unique job record
      const job = await FollowUpJob.findOneAndUpdate(
        { campaignId, contactId, stepNumber: step.stepNumber },
        {
          userId,
          campaignId,
          contactId,
          sequenceId: sequence._id,
          stepNumber: step.stepNumber,
          scheduledFor: scheduledDate,
          status: 'scheduled'
        },
        { upsert: true, new: true }
      );
      scheduledJobs.push(job);
    }
    return scheduledJobs;
  }

  /**
   * Check and trigger due follow-up jobs (runs periodically on backend)
   */
  static async processDueFollowUps() {
    const now = new Date();
    const dueJobs = await FollowUpJob.find({
      status: 'scheduled',
      scheduledFor: { $lte: now }
    }).limit(50).populate('contactId').populate('sequenceId').populate('campaignId');

    for (const job of dueJobs) {
      const contact = job.contactId;
      const campaign = job.campaignId;
      const sequence = job.sequenceId;

      // Stop condition 1: Contact opted out or suppressed
      if (!contact || contact.isSuppressed || contact.consentStatus === 'opted_out') {
        job.status = 'stopped_optout';
        job.stopReason = 'Contact opted out or is suppressed';
        await job.save();
        continue;
      }

      // Stop condition 2: Contact replied
      if (contact.replyCategory && contact.replyCategory !== 'none') {
        job.status = 'stopped_replied';
        job.stopReason = 'Customer replied to previous message';
        await job.save();
        continue;
      }

      // Stop condition 3: Campaign paused or cancelled
      if (!campaign || campaign.status !== 'running') {
        continue; // Keep scheduled until campaign resumed
      }

      // Find step details
      const step = sequence.steps.find(s => s.stepNumber === job.stepNumber);
      if (!step || !step.isEnabled) {
        job.status = 'cancelled';
        job.stopReason = 'Step disabled in sequence';
        await job.save();
        continue;
      }

      // Personalize step content with clean contextual fallbacks
      let text = step.messageContent || '';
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

      // Create outbound follow-up message record
      const message = await Message.create({
        userId: job.userId,
        campaignId: campaign._id,
        contactId: contact._id,
        followUpJobId: job._id,
        direction: 'outbound',
        messageType: 'follow_up',
        followUpStepNumber: step.stepNumber,
        recipientPhone: contact.phone,
        content: text,
        templateName: step.templateName || '',
        status: 'queued'
      });

      // Mark in progress and dispatch to queue
      job.status = 'in_progress';
      job.messageId = message._id;
      await job.save();

      await addMessageJob({
        messageId: message._id,
        userId: job.userId,
        campaignId: campaign._id,
        contactId: contact._id,
        followUpJobId: job._id,
        content: text,
        recipientPhone: contact.phone,
        templateName: step.templateName
      });
    }
  }

  /**
   * Stop all pending follow-ups for a contact when they reply
   */
  static async stopFollowUpsOnCustomerReply(userId, contactId, replyText) {
    await FollowUpJob.updateMany(
      {
        userId,
        contactId,
        status: 'scheduled'
      },
      {
        status: 'stopped_replied',
        stopReason: `Customer replied: "${replyText.slice(0, 50)}"`
      }
    );
  }
}

module.exports = FollowUpService;
