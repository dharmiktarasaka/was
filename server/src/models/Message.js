const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', index: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
  followUpJobId: { type: mongoose.Schema.Types.ObjectId, ref: 'FollowUpJob', index: true },
  
  direction: { type: String, enum: ['outbound', 'inbound'], default: 'outbound' },
  messageType: { type: String, enum: ['initial', 'follow_up', 'manual_reply'], default: 'initial' },
  followUpStepNumber: { type: Number, default: 0 },
  
  recipientPhone: { type: String, required: true },
  senderPhoneNumberId: { type: String },
  
  content: { type: String, required: true },
  mediaUrl: { type: String, default: '' },
  mediaType: { type: String, enum: ['none', 'image', 'document'], default: 'none' },
  templateName: { type: String, default: '' },
  templateLanguage: { type: String, default: 'en_US' },
  
  // WhatsApp Meta identifiers
  whatsappMessageId: { type: String, index: true },
  idempotencyKey: { type: String, index: true },
  
  // Status flow: queued -> sending -> accepted -> sent -> delivered -> read | failed
  status: { 
    type: String, 
    enum: ['queued', 'sending', 'accepted', 'sent', 'delivered', 'read', 'failed', 'replied'], 
    default: 'queued',
    index: true 
  },
  
  sentAt: { type: Date },
  deliveredAt: { type: Date },
  readAt: { type: Date },
  failedAt: { type: Date },
  failureReason: { type: String, default: '' },
  metaErrorCode: { type: Number },
  
  replyReceived: { type: Boolean, default: false },
  replyReceivedAt: { type: Date },
  replyContent: { type: String, default: '' }
}, { timestamps: true });

messageSchema.index({ userId: 1, createdAt: -1 });

const mongooseModel = mongoose.model('Message', messageSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('Message', mongooseModel);
