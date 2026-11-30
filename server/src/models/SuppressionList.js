const mongoose = require('mongoose');

const suppressionListSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  phone: { type: String, required: true },
  reason: { type: String, default: 'User Opt-Out' },
  source: { type: String, default: 'webhook_reply' }
}, { timestamps: true });

suppressionListSchema.index({ userId: 1, phone: 1 }, { unique: true });

const mongooseModel = mongoose.model('SuppressionList', suppressionListSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('SuppressionList', mongooseModel);

