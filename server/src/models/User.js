const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['super_admin', 'user'], default: 'user' },
  isActive: { type: Boolean, default: true },
  isEmailVerified: { type: Boolean, default: true },
  businessName: { type: String, default: '' },
  website: { type: String, default: '' },
  phone: { type: String, default: '' },
  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date }
}, { timestamps: true });

userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  // If already a valid bcrypt hash, never double-hash
  if (/^\$2[abxy]\$\d+\$/.test(this.password)) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const mongooseModel = mongoose.model('User', userSchema);
const { createModelProxy } = require('../utils/modelProxy');

module.exports = createModelProxy('User', mongooseModel);
