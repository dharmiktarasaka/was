const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['info', 'success', 'warning', 'error'],
    default: 'info'
  },
  actionUrl: { type: String },
  isRead: { type: Boolean, default: false },
  metadata: { type: Map, of: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

const mongooseModel = mongoose.model('Notification', notificationSchema);
const { createModelProxy } = require('../utils/modelProxy');
module.exports = createModelProxy('Notification', mongooseModel);

