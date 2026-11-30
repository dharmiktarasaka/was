const mongoose = require('mongoose');

const followUpSequenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
  name: { type: String, default: 'Standard Follow-Up Strategy' },
  isActive: { type: Boolean, default: true },
  steps: [{
    stepNumber: { type: Number, required: true },
    title: { type: String, required: true },
    delayDays: { type: Number, required: true }, // e.g. 3, 7
    messageContent: { type: String, required: true },
    templateName: { type: String, default: '' },
    isEnabled: { type: Boolean, default: true }
  }]
}, { timestamps: true });

const mongooseModel = mongoose.model('FollowUpSequence', followUpSequenceSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('FollowUpSequence', mongooseModel);
