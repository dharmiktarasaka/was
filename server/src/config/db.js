const mongoose = require('mongoose');

// Never buffer commands when disconnected so queries fail fast or route to proxy
mongoose.set('bufferCommands', false);

// Attach connection event handlers to prevent unhandled error crashes
mongoose.connection.on('error', (err) => {
  console.error('[Database] MongoDB connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[Database] MongoDB reconnected.');
});

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/whatsapp_saas';
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000
    });
    console.log(`[Database] ✅ Connected to MongoDB Atlas! Host: ${conn.connection.host}`);
    console.log(`[Database] Database Name: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.log(`[Database] MongoDB connection notice: ${error.message}`);
    return null;
  }
};

module.exports = connectDB;
