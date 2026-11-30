const mongoose = require('mongoose');

const webhookEventSchema = new mongoose.Schema({
  whatsappMessageId: { type: String, index: true },
  recipientPhone: { type: String },
  eventType: { type: String, required: true }, // 'messages', 'statuses'
  rawPayload: { type: mongoose.Schema.Types.Mixed },
  processed: { type: Boolean, default: false },
  errorMessage: { type: String }
}, { timestamps: true });

const mongooseModel = mongoose.model('WebhookEvent', webhookEventSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('WebhookEvent', mongooseModel);

