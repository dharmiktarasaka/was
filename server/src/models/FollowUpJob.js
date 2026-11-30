const mongoose = require('mongoose');

const followUpJobSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
  sequenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'FollowUpSequence', required: true },
  stepNumber: { type: Number, required: true },
  
  scheduledFor: { type: Date, required: true, index: true },
  status: { 
    type: String, 
    enum: ['scheduled', 'in_progress', 'completed', 'cancelled', 'stopped_replied', 'stopped_optout', 'failed'], 
    default: 'scheduled',
    index: true 
  },
  stopReason: { type: String, default: '' },
  executedAt: { type: Date },
  messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' }
}, { timestamps: true });

followUpJobSchema.index({ campaignId: 1, contactId: 1, stepNumber: 1 }, { unique: true });

const mongooseModel = mongoose.model('FollowUpJob', followUpJobSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('FollowUpJob', mongooseModel);
