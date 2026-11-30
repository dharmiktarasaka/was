const mongoose = require('mongoose');

const whatsAppAccountSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  wabaId: { type: String, required: true }, // WhatsApp Business Account ID
  phoneNumberId: { type: String, required: true },
  displayPhoneNumber: { type: String, required: true },
  verifiedName: { type: String, default: '' },
  qualityRating: { type: String, default: 'GREEN' }, // GREEN, YELLOW, RED, UNKNOWN
  messagingLimitTier: { type: String, default: 'TIER_1K' },
  encryptedAccessToken: { type: String, required: true },
  accessTokenIv: { type: String, required: true },
  accessTokenTag: { type: String, required: true },
  status: { type: String, enum: ['connected', 'disconnected', 'expired', 'error'], default: 'connected' },
  isTestMode: { type: Boolean, default: false },
  lastTestedAt: { type: Date },
  lastError: { type: String }
}, { timestamps: true });

whatsAppAccountSchema.index({ userId: 1, phoneNumberId: 1 }, { unique: true });

const mongooseModel = mongoose.model('WhatsAppAccount', whatsAppAccountSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('WhatsAppAccount', mongooseModel);
