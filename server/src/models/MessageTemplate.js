const mongoose = require('mongoose');

const messageTemplateSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: ['MARKETING', 'UTILITY', 'AUTHENTICATION'], default: 'MARKETING' },
  language: { type: String, default: 'en_US' },
  status: { type: String, enum: ['APPROVED', 'PENDING', 'REJECTED', 'PAUSED'], default: 'APPROVED' },
  metaTemplateId: { type: String },
  headerType: { type: String, enum: ['NONE', 'TEXT', 'IMAGE', 'DOCUMENT', 'VIDEO'], default: 'NONE' },
  bodyText: { type: String, required: true },
  footerText: { type: String, default: '' },
  variables: [{ type: String }], // e.g. ['name', 'company', 'topic']
  buttons: [{
    type: { type: String, enum: ['QUICK_REPLY', 'URL', 'PHONE_NUMBER'] },
    text: String,
    url: String,
    phoneNumber: String
  }]
}, { timestamps: true });

messageTemplateSchema.index({ userId: 1, name: 1, language: 1 }, { unique: true });

const mongooseModel = mongoose.model('MessageTemplate', messageTemplateSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('MessageTemplate', mongooseModel);

