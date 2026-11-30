const mongoose = require('mongoose');
const User = require('./src/models/User');
const connectDB = require('./src/config/db');

async function seedAdmin() {
  await connectDB();
  const email = 'admin@crm.com';
  let admin = await User.findOne({ email });
  if (!admin) {
    admin = await User.create({
      name: 'Super Admin',
      email: email,
      password: 'password123',
      role: 'super_admin',
      businessName: 'AutomateWA Platform HQ'
    });
    console.log('✅ Created default admin account: admin@crm.com / password123');
  } else {
    admin.password = 'password123';
    await admin.save();
    console.log('✅ Updated default admin password: admin@crm.com / password123');
  }
  process.exit(0);
}

seedAdmin().catch(console.error);
