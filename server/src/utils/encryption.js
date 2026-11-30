const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
// Ensure secret is 32 bytes
const SECRET = crypto.createHash('sha256').update(process.env.TOKEN_ENCRYPTION_KEY || 'default_secure_32_bytes_token_key_change_me').digest();

function encryptToken(text) {
  if (!text) return { encrypted: '', iv: '', tag: '' };
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, SECRET, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return {
    encrypted,
    iv: iv.toString('hex'),
    tag
  };
}

function decryptToken(encrypted, ivHex, tagHex) {
  if (!encrypted || !ivHex || !tagHex) return '';
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, SECRET, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

module.exports = {
  encryptToken,
  decryptToken
};
