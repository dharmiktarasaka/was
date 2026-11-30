const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String },
  details: { type: mongoose.Schema.Types.Mixed },
  ipAddress: { type: String },
  userAgent: { type: String }
}, { timestamps: true });

const mongooseModel = mongoose.model('AuditLog', auditLogSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('AuditLog', mongooseModel);

