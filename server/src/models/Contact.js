const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, index: true }, // normalized E.164 without '+' or standard E.164
  countryCode: { type: String, default: 'IN' },
  email: { type: String, default: '', lowercase: true, trim: true },
  company: { type: String, default: '' },
  city: { type: String, default: '' },
  customFields: { type: Map, of: String, default: {} },
  
  consentStatus: { type: String, enum: ['opted_in', 'opted_out', 'unknown'], default: 'opted_in' },
  consentSource: { type: String, default: 'excel_import' },
  consentTimestamp: { type: Date, default: Date.now },
  
  isSuppressed: { type: Boolean, default: false, index: true },
  suppressionReason: { type: String, default: '' },
  
  tags: [{ type: String }],
  campaignHistory: [{
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' },
    addedAt: { type: Date, default: Date.now }
  }],
  lastContactedAt: { type: Date },
  lastReplyAt: { type: Date },
  replyCategory: { 
    type: String, 
    enum: ['none', 'Interested', 'Not Interested', 'Need More Information', 'Follow-Up Required', 'Converted', 'Do Not Contact'],
    default: 'none'
  }
}, { timestamps: true });

// Prevent duplicate contact per user with same phone
contactSchema.index({ userId: 1, phone: 1 }, { unique: true });

const mongooseModel = mongoose.model('Contact', contactSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('Contact', mongooseModel);
