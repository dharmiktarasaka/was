const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', index: true },
  contactPhone: { type: String, required: true },
  contactName: { type: String, default: '' },
  
  lastMessageText: { type: String, default: '' },
  lastMessageAt: { type: Date, default: Date.now },
  unreadCount: { type: Number, default: 0 },
  replyCategory: { 
    type: String, 
    enum: ['none', 'Interested', 'Not Interested', 'Need More Information', 'Follow-Up Required', 'Converted', 'Do Not Contact'],
    default: 'none'
  },
  isFollowUpActive: { type: Boolean, default: false }
}, { timestamps: true });

conversationSchema.index({ userId: 1, contactId: 1 }, { unique: true });

const mongooseModel = mongoose.model('Conversation', conversationSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('Conversation', mongooseModel);
