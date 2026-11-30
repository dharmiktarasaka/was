const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  industry: { type: String, default: 'General' },
  targetAudience: { type: String, default: 'Business Owners & Leads' },
  topic: { type: String, required: true },
  language: { type: String, default: 'English' },
  objective: { type: String, default: 'Lead Generation' },
  
  status: { 
    type: String, 
    enum: ['draft', 'ready_for_review', 'scheduled', 'running', 'paused', 'completed', 'cancelled'], 
    default: 'draft',
    index: true
  },
  
  // Message & Strategy
  approvedMessageId: { type: mongoose.Schema.Types.ObjectId, ref: 'GeneratedMessage' },
  approvedTemplateName: { type: String, default: '' },
  approvedTemplateLanguage: { type: String, default: 'en_US' },
  approvedMessageContent: { type: String, default: '' },
  mediaUrl: { type: String, default: '' },
  mediaType: { type: String, enum: ['none', 'image', 'document'], default: 'none' },
  messageStrategy: { type: String, default: '' },
  
  // Follow-up Configuration
  hasFollowUpSequence: { type: Boolean, default: true },
  followUpSequenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'FollowUpSequence' },
  
  // Pacing & scheduling
  batchSize: { type: Number, default: 20 },
  delayBetweenMessagesSec: { type: Number, default: 3 },
  scheduledStartTime: { type: Date },
  
  // Aggregate stats
  totalContacts: { type: Number, default: 0 },
  eligibleContacts: { type: Number, default: 0 },
  sentCount: { type: Number, default: 0 },
  deliveredCount: { type: Number, default: 0 },
  readCount: { type: Number, default: 0 },
  failedCount: { type: Number, default: 0 },
  replyCount: { type: Number, default: 0 },
  optOutCount: { type: Number, default: 0 },
  
  startedAt: { type: Date },
  completedAt: { type: Date },
  pausedAt: { type: Date },
  pauseReason: { type: String, default: '' }
}, { timestamps: true });

const mongooseModel = mongoose.model('Campaign', campaignSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('Campaign', mongooseModel);
