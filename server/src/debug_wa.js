const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const User = require('./models/User');
const WhatsAppAccount = require('./models/WhatsAppAccount');
const connectDB = require('./config/db');

async function debug() {
  await connectDB();
  const users = await User.find();
  console.log('=== USERS ===');
  users.forEach(u => {
    console.log(`User: ${u._id}, email=${u.email}, name=${u.name}`);
  });

  const accounts = await WhatsAppAccount.find();
  console.log('=== ALL WHATSAPP ACCOUNTS ===');
  accounts.forEach(a => {
    console.log(`WA Account: ${a._id}, userId=${a.userId}, status=${a.status}, phone=${a.displayPhoneNumber}, wabaId=${a.wabaId}`);
  });
}

debug().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
