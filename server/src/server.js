const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');
const dotenv = require('dotenv');

// Explicitly load server/.env regardless of process current working directory
const serverEnvPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
}
dotenv.config();

const connectDB = require('./config/db');
const { initSocket } = require('./utils/socket');
const { initQueue } = require('./queues/messageQueue');
const { processMessageJob } = require('./workers/messageWorker');
const FollowUpService = require('./services/followup/followupService');

// Route imports
const authRoutes = require('./routes/authRoutes');
const whatsappRoutes = require('./routes/whatsappRoutes');
const contactRoutes = require('./routes/contactRoutes');
const campaignRoutes = require('./routes/campaignRoutes');
const aiController = require('./controllers/aiController');
const followupController = require('./controllers/followupController');
const conversationController = require('./controllers/conversationController');
const analyticsController = require('./controllers/analyticsController');
const webhookController = require('./controllers/webhookController');
const { authMiddleware, superAdminMiddleware } = require('./middlewares/auth');
const User = require('./models/User');
const Campaign = require('./models/Campaign');
const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  }
});
initSocket(io);

// Security & Parsing
app.use(helmet({ 
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors({ 
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check & Root status for Render deployment
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    service: 'AutomateWA Backend API',
    uptime: process.uptime(),
    timestamp: new Date()
  });
});

app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

// Serve static uploads directory reliably from server/uploads
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Public WhatsApp Webhook routes
app.get('/api/webhooks/whatsapp', webhookController.verifyWebhook);
app.post('/api/webhooks/whatsapp', webhookController.handleWebhook);

// Authenticated Routes
app.use('/api/auth', authRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/campaigns', campaignRoutes);

// AI Generator Routes
app.post('/api/ai/generate-message', authMiddleware, aiController.generateMessage);
app.get('/api/ai/campaign-variables/:campaignId', authMiddleware, aiController.getCampaignVariables);

// Follow-ups Routes
app.get('/api/followups/sequence/:campaignId', authMiddleware, followupController.getSequenceByCampaign);
app.put('/api/followups/sequence/:campaignId', authMiddleware, followupController.updateSequence);
app.get('/api/followups/jobs', authMiddleware, followupController.getFollowUpJobs);

// Conversations / Inbox Routes
app.get('/api/conversations', authMiddleware, conversationController.getConversations);
app.get('/api/conversations/:id', authMiddleware, conversationController.getConversationMessages);
app.post('/api/conversations/:id/reply', authMiddleware, conversationController.sendReply);
app.patch('/api/conversations/:id/category', authMiddleware, conversationController.updateReplyCategory);

// Analytics Routes
app.get('/api/analytics/overview', authMiddleware, analyticsController.getOverviewStats);

// Messages History Route
app.get('/api/messages', authMiddleware, async (req, res, next) => {
  try {
    const { campaignId, status, page = 1, limit = 50 } = req.query;
    const filter = { userId: req.userId };
    if (campaignId) filter.campaignId = campaignId;
    if (status) filter.status = status;

    const messages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('contactId', 'name phone company')
      .populate('campaignId', 'name topic');

    const total = await Message.countDocuments(filter);
    res.json({ success: true, messages, total });
  } catch (err) {
    next(err);
  }
});

// Super Admin Routes
app.get('/api/admin/overview', authMiddleware, superAdminMiddleware, async (req, res, next) => {
  try {
    const [users, campaignsCount, messagesCount] = await Promise.all([
      User.find().select('-password').sort({ createdAt: -1 }),
      Campaign.countDocuments(),
      Message.countDocuments()
    ]);
    res.json({ success: true, users, totalCampaigns: campaignsCount, totalMessages: messagesCount });
  } catch (e) {
    next(e);
  }
});

app.patch('/api/admin/users/:id/status', authMiddleware, superAdminMiddleware, async (req, res, next) => {
  try {
    const { isActive } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true }).select('-password');
    res.json({ success: true, user });
  } catch (e) {
    next(e);
  }
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Error]', err.stack || err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Start Server & Background Services
const PORT = process.env.PORT || 5000;

// Initialize message queues and worker
initQueue(processMessageJob);

// Background Follow-Up Interval check (runs only when DB is connected)
const mongoose = require('mongoose');
setInterval(() => {
  if (mongoose.connection.readyState === 1) {
    FollowUpService.processDueFollowUps().catch(err => {
      console.error('[FollowUpDaemon] Error running follow-up checks:', err.message);
    });
  }
}, 30000);

process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught Exception:', err?.stack || err?.message || err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled Rejection:', reason?.stack || reason?.message || reason);
});

// Start HTTP server immediately
server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Server] WhatsApp Automation SaaS server listening on http://localhost:${PORT}`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[Server] Port ${PORT} is occupied.`);
  } else {
    console.error('[Server] Listen error:', err.message);
  }
});

// Connect database in background, warm sessions, and resume active campaigns
const CampaignDispatcher = require('./services/campaign/campaignDispatcher');
const WhatsAppAccount = require('./models/WhatsAppAccount');
const BaileysService = require('./services/whatsapp/baileysService');

connectDB().then(async () => {
  try {
    const connectedAccounts = await WhatsAppAccount.find({ status: 'connected', wabaId: /^WA_WEB_/ });
    console.log(`[Server] Pre-connecting ${connectedAccounts.length} real WhatsApp session(s)...`);
    for (const acc of connectedAccounts) {
      BaileysService.startSession(acc.userId).catch(() => {});
    }
  } catch (err) {
    console.warn('[Server] Notice during session pre-warm:', err.message);
  }

  CampaignDispatcher.resumeAllRunningCampaigns().catch(e => {
    console.error('[Server] Error resuming campaigns:', e.message);
  });
});

module.exports = { app, server };
