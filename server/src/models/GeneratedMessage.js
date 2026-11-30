const mongoose = require('mongoose');

const generatedMessageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', index: true },
  topic: { type: String, required: true },
  targetAudience: { type: String, default: '' },
  language: { type: String, default: 'English' },
  tone: { type: String, default: 'professional' },
  length: { type: String, default: 'medium' },
  customInstructions: { type: String, default: '' },
  
  variants: [{
    variantId: { type: String, required: true },
    title: { type: String, default: '' },
    content: { type: String, required: true },
    cta: { type: String, default: '' },
    variablesUsed: [{ type: String }],
    isApproved: { type: Boolean, default: false }
  }],
  approvedVariantId: { type: String },
  approvedContent: { type: String }
}, { timestamps: true });

const mongooseModel = mongoose.model('GeneratedMessage', generatedMessageSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('GeneratedMessage', mongooseModel);
