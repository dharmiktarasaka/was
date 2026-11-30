const mongoose = require('mongoose');

const campaignUploadSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
  fileName: { type: String, required: true },
  fileSize: { type: Number, default: 0 },
  totalRows: { type: Number, default: 0 },
  validCount: { type: Number, default: 0 },
  invalidCount: { type: Number, default: 0 },
  duplicateCount: { type: Number, default: 0 },
  existingCount: { type: Number, default: 0 },
  eligibleCount: { type: Number, default: 0 },
  excludedCount: { type: Number, default: 0 },
  columnMapping: { type: mongoose.Schema.Types.Mixed, default: {} },
  errorReport: [{
    row: Number,
    phone: String,
    name: String,
    reason: String
  }],
  status: { type: String, enum: ['uploaded', 'analyzed', 'imported', 'failed'], default: 'uploaded' }
}, { timestamps: true });

const mongooseModel = mongoose.model('CampaignUpload', campaignUploadSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('CampaignUpload', mongooseModel);
