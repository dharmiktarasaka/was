const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Campaign = require('../models/Campaign');
const Contact = require('../models/Contact');
const Message = require('../models/Message');
const FollowUpSequence = require('../models/FollowUpSequence');
const GeneratedMessage = require('../models/GeneratedMessage');
const FollowUpService = require('../services/followup/followupService');
const CampaignDispatcher = require('../services/campaign/campaignDispatcher');
const { addMessageJob } = require('../queues/messageQueue');

// Multer storage for attached photos & marketing banners
const mediaUploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(mediaUploadDir)) {
  fs.mkdirSync(mediaUploadDir, { recursive: true });
}

const mediaStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, mediaUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `photo_${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`);
  }
});

const mediaUpload = multer({
  storage: mediaStorage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (.jpg, .png, .webp, .gif) are supported.'));
    }
  }
});

exports.uploadMediaMiddleware = mediaUpload.single('photo');

exports.uploadMedia = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image file to upload.' });
    }
    const relativeUrl = `/uploads/${req.file.filename}`;
    res.json({
      success: true,
      filename: req.file.filename,
      mediaUrl: relativeUrl,
      mediaType: 'image'
    });
  } catch (err) {
    next(err);
  }
};

exports.createCampaign = async (req, res, next) => {
  try {
    const { name, description, industry, targetAudience, topic, language, objective, batchSize, delayBetweenMessagesSec } = req.body;
    if (!name || !topic) {
      return res.status(400).json({ success: false, message: 'Campaign name and topic are required.' });
    }

    const campaign = await Campaign.create({
      userId: req.userId,
      name,
      description: description || '',
      industry: industry || 'General',
      targetAudience: targetAudience || 'Business Owners',
      topic,
      language: language || 'English',
      objective: objective || 'Lead Generation',
      batchSize: batchSize || 20,
      delayBetweenMessagesSec: delayBetweenMessagesSec || 3,
      status: 'draft'
    });

    // Automatically create a default follow-up sequence structure
    const sequence = await FollowUpSequence.create({
      userId: req.userId,
      campaignId: campaign._id,
      name: `${campaign.name} Follow-Up Sequence`,
      isActive: true,
      steps: [
        {
          stepNumber: 1,
          title: 'Follow-Up Day 3 (Value Add)',
          delayDays: 3,
          messageContent: `Hello {{name}}, following up on our previous note about ${campaign.topic}. Did you have a chance to review our message?\n\nReply YES if you'd like a quick overview!`,
          isEnabled: true
        },
        {
          stepNumber: 2,
          title: 'Follow-Up Day 7 (Final Touch)',
          delayDays: 7,
          messageContent: `Hi {{name}}, just checking in one last time regarding ${campaign.topic}. If now isn't the right time, no worries at all!\n\nBest regards!`,
          isEnabled: true
        }
      ]
    });

    campaign.followUpSequenceId = sequence._id;
    await campaign.save();

    res.status(201).json({ success: true, campaign, sequence });
  } catch (err) {
    next(err);
  }
};

exports.getCampaigns = async (req, res, next) => {
  try {
    const campaigns = await Campaign.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .populate('followUpSequenceId')
      .populate('approvedMessageId');
    res.json({ success: true, campaigns });
  } catch (err) {
    next(err);
  }
};

exports.getCampaignById = async (req, res, next) => {
  try {
    const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.userId })
      .populate('followUpSequenceId')
      .populate('approvedMessageId');
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    // Get campaign contacts count & status breakdown
    const contactsCount = await Contact.countDocuments({
      userId: req.userId,
      'campaignHistory.campaignId': campaign._id
    });

    const messages = await Message.find({ campaignId: campaign._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('contactId', 'name phone company city');

    res.json({
      success: true,
      campaign,
      contactsCount,
      recentMessages: messages
    });
  } catch (err) {
    next(err);
  }
};

exports.updateCampaign = async (req, res, next) => {
  try {
    const campaign = await Campaign.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: req.body },
      { new: true }
    );
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }
    res.json({ success: true, campaign });
  } catch (err) {
    next(err);
  }
};

exports.approveMessage = async (req, res, next) => {
  try {
    const { messageContent, templateName, templateLanguage, mediaUrl, mediaType } = req.body;
    if (!messageContent || !messageContent.trim()) {
      return res.status(400).json({ success: false, message: 'Message content cannot be empty.' });
    }

    const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.userId });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    campaign.approvedMessageContent = messageContent.trim();
    campaign.approvedTemplateName = templateName || '';
    campaign.approvedTemplateLanguage = templateLanguage || 'en_US';
    if (mediaUrl !== undefined) campaign.mediaUrl = mediaUrl;
    if (mediaType !== undefined) campaign.mediaType = mediaType;
    campaign.status = 'ready_for_review';
    await campaign.save();

    res.json({ success: true, message: 'Message strategy approved for campaign.', campaign });
  } catch (err) {
    next(err);
  }
};

exports.createAndApproveMessage = async (req, res, next) => {
  try {
    const { name, topic, messageContent, mediaUrl, mediaType } = req.body;
    if (!name || !topic || !messageContent) {
      return res.status(400).json({ success: false, message: 'Campaign name, topic and message content are required.' });
    }

    const campaign = await Campaign.create({
      userId: req.userId,
      name: name.trim(),
      topic: topic.trim(),
      approvedMessageContent: messageContent.trim(),
      mediaUrl: mediaUrl || '',
      mediaType: mediaType || (mediaUrl ? 'image' : 'none'),
      status: 'ready_for_review'
    });

    res.status(201).json({ success: true, message: 'New campaign created and message approved!', campaign });
  } catch (err) {
    next(err);
  }
};

/**
 * Launch campaign: dispatch initial messages to eligible contacts line-by-line
 */
exports.launchCampaign = async (req, res, next) => {
  try {
    const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.userId });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    if (!campaign.approvedMessageContent) {
      return res.status(400).json({ success: false, message: 'Please approve a marketing message before launching.' });
    }

    // Verify WhatsApp is connected before launching outreach
    const WhatsAppAccount = require('../models/WhatsAppAccount');
    const BaileysService = require('../services/whatsapp/baileysService');
    const waAccount = await WhatsAppAccount.findOne({ userId: req.userId, status: 'connected' });
    if (!waAccount) {
      return res.status(400).json({
        success: false,
        message: 'Your WhatsApp is currently disconnected! Please go to the "WhatsApp Connect" tab and scan the QR code to link your phone before launching.'
      });
    }

    // Ensure Baileys background socket is alive
    if (waAccount.wabaId?.startsWith('WA_WEB_')) {
      BaileysService.startSession(req.userId).catch(() => {});
    }

    // Find eligible contacts associated with this campaign
    const contacts = await Contact.find({
      userId: req.userId,
      'campaignHistory.campaignId': campaign._id,
      isSuppressed: false,
      consentStatus: { $ne: 'opted_out' }
    });

    if (contacts.length === 0) {
      return res.status(400).json({ success: false, message: 'No eligible contacts found in this campaign. Please upload an Excel sheet first.' });
    }

    campaign.status = 'running';
    campaign.startedAt = new Date();
    campaign.eligibleContacts = contacts.length;
    await campaign.save();

    // Reset previous failed messages back to pending so they can be dispatched now
    await Message.updateMany(
      { campaignId: campaign._id, status: 'failed', messageType: 'initial' },
      { $set: { status: 'sending', failureReason: null } }
    );

    // Kick off line-by-line automated outreach
    CampaignDispatcher.dispatchCampaign(campaign._id, req.userId);

    res.json({
      success: true,
      message: `Campaign launched successfully! Initiated line-by-line outreach for ${contacts.length} contacts with safe delay pacing.`,
      dispatchedCount: contacts.length,
      campaign
    });
  } catch (err) {
    next(err);
  }
};

exports.pauseCampaign = async (req, res, next) => {
  try {
    CampaignDispatcher.stopDispatch(req.params.id);
    const campaign = await Campaign.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { status: 'paused', pausedAt: new Date() },
      { new: true }
    );
    res.json({ success: true, message: 'Campaign paused.', campaign });
  } catch (err) {
    next(err);
  }
};

exports.resumeCampaign = async (req, res, next) => {
  try {
    const campaign = await Campaign.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { status: 'running' },
      { new: true }
    );
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    // Reset previous failed messages so they are re-attempted
    await Message.updateMany(
      { campaignId: campaign._id, status: 'failed', messageType: 'initial' },
      { $set: { status: 'sending', failureReason: null } }
    );

    // Resume sequential dispatching for all remaining uncontacted contacts
    CampaignDispatcher.dispatchCampaign(campaign._id, req.userId);
    res.json({ success: true, message: 'Campaign resumed. Auto-dispatching remaining contacts...', campaign });
  } catch (err) {
    next(err);
  }
};

exports.cancelCampaign = async (req, res, next) => {
  try {
    CampaignDispatcher.stopDispatch(req.params.id);
    const campaign = await Campaign.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { status: 'cancelled' },
      { new: true }
    );
    res.json({ success: true, message: 'Campaign cancelled.', campaign });
  } catch (err) {
    next(err);
  }
};

exports.deleteCampaign = async (req, res, next) => {
  try {
    CampaignDispatcher.stopDispatch(req.params.id);

    // Find campaign by ID first
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    // Flexible tenant authorization check (handles String vs ObjectId)
    if (String(campaign.userId) !== String(req.userId) && req.user?.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to delete this campaign.' });
    }

    await Campaign.findOneAndDelete({ _id: req.params.id });

    // Clean up associated messages, follow-up jobs and sequences
    const Message = require('../models/Message');
    const FollowUpSequence = require('../models/FollowUpSequence');
    const FollowUpJob = require('../models/FollowUpJob');

    await Message.deleteMany({ campaignId: req.params.id }).catch(() => {});
    await FollowUpSequence.deleteMany({ campaignId: req.params.id }).catch(() => {});
    await FollowUpJob.deleteMany({ campaignId: req.params.id }).catch(() => {});

    res.json({ success: true, message: 'Campaign deleted successfully.' });
  } catch (err) {
    console.error('[deleteCampaign] Error:', err);
    res.status(500).json({ success: false, message: err.message || 'Error deleting campaign.' });
  }
};
