const mongoose = require('mongoose');

const systemSettingsSchema = new mongoose.Schema({
  metaAppId: { type: String, default: '' },
  metaApiVersion: { type: String, default: 'v19.0' },
  defaultRateLimitPerSecond: { type: Number, default: 20 },
  maintenanceMode: { type: Boolean, default: false },
  announcementNotice: { type: String, default: '' }
}, { timestamps: true });

const mongooseModel = mongoose.model('SystemSettings', systemSettingsSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('SystemSettings', mongooseModel);

