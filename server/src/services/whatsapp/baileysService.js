const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');
const WhatsAppAccount = require('../../models/WhatsAppAccount');
const { getIO } = require('../../utils/socket');
const { encryptToken } = require('../../utils/encryption');

// Active socket sessions per tenant
const activeSessions = new Map();
const sessionQRs = new Map();
const connectingPromises = new Map();

class BaileysService {
  /**
   * Initialize or retrieve a real WhatsApp Web multi-device connection for a user
   */
  static async startSession(userId, forceNew = false) {
    const userIdStr = String(userId);

    if (connectingPromises.has(userIdStr) && !forceNew) {
      return connectingPromises.get(userIdStr);
    }

    const connectPromise = (async () => {
      // If session already exists
      if (activeSessions.has(userIdStr)) {
        const existing = activeSessions.get(userIdStr);
        if (!forceNew) {
          if (existing.user && (existing.ws?.readyState === 1 || existing.ws?.isOpen)) {
            return { isConnected: true, user: existing.user };
          }
          if (sessionQRs.has(userIdStr)) {
            return { isConnected: false, qrDataUrl: sessionQRs.get(userIdStr) };
          }
        }
        try { existing.end?.(); existing.ws?.close?.(); } catch (e) {}
        activeSessions.delete(userIdStr);
      }

      const authDir = path.join(__dirname, `../../../data/baileys_auth_${userIdStr}`);
      if (!fs.existsSync(authDir)) {
        fs.mkdirSync(authDir, { recursive: true });
      }

      const { state, saveCreds } = await useMultiFileAuthState(authDir);
      
      // Safely fetch Baileys version with fast timeout fallback
      let version = [2, 3000, 1015901307];
      try {
        const v = await Promise.race([
          fetchLatestBaileysVersion(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000))
        ]);
        if (v?.version) version = v.version;
      } catch (e) {
        // Offline fallback version
      }

      const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        auth: state,
        printQRInTerminal: false,
        browser: ['AutomateWA Pro', 'Chrome', '124.0.0.0'],
        connectTimeoutMs: 30000,
        keepAliveIntervalMs: 25000,
        defaultQueryTimeoutMs: 60000
      });

      activeSessions.set(userIdStr, sock);

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        const io = getIO();

        if (qr) {
          // Genuine WhatsApp protocol pairing string
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, {
              width: 320,
              margin: 2,
              color: { dark: '#075E54', light: '#FFFFFF' }
            });

            sessionQRs.set(userIdStr, qrDataUrl);

            if (io) {
              io.to(userIdStr).emit('whatsapp:qr', { qrDataUrl });
            }
          } catch (err) {
            console.error('[Baileys] Error encoding QR code:', err);
          }
        }

        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const isRevokedOrLoggedOut = 
            statusCode === DisconnectReason.loggedOut || 
            statusCode === 401 ||
            statusCode === DisconnectReason.connectionReplaced || 
            statusCode === 440 ||
            statusCode === DisconnectReason.badSession || 
            statusCode === 500;
          const isRestartRequired = statusCode === DisconnectReason.restartRequired || statusCode === 515;
          const shouldReconnect = !isRevokedOrLoggedOut;

          console.log(`[Baileys] Connection closed for user ${userIdStr}, statusCode: ${statusCode}, isRevokedOrLoggedOut: ${isRevokedOrLoggedOut}, reconnecting: ${shouldReconnect}`);

          sessionQRs.delete(userIdStr);
          activeSessions.delete(userIdStr);

          if (isRevokedOrLoggedOut) {
            console.log(`[Baileys] Session revoked or expired on WhatsApp (status: ${statusCode}). Resetting auth and generating fresh QR.`);
            const authDir = path.join(__dirname, `../../../data/baileys_auth_${userIdStr}`);
            if (fs.existsSync(authDir)) {
              try { fs.rmSync(authDir, { recursive: true, force: true }); } catch (e) {}
            }
            await WhatsAppAccount.findOneAndUpdate({ userId }, { status: 'disconnected' });
            if (io) {
              io.to(userIdStr).emit('whatsapp:status', { isConnected: false, account: null });
            }
            // Generate a fresh QR automatically for the user to scan
            setTimeout(() => this.startSession(userIdStr, true), 1000);
          } else if (shouldReconnect) {
            // Internal cryptographic key updates or temporary socket blip
            const delay = isRestartRequired ? 500 : 2500;
            setTimeout(() => this.startSession(userIdStr), delay);
          }
        } else if (connection === 'open') {
          console.log(`[Baileys] ✅ Real WhatsApp Linked successfully for user ${userIdStr}!`);
          sessionQRs.delete(userIdStr);

          const waUser = sock.user;
          const rawPhone = waUser?.id?.split(':')[0] || waUser?.id?.split('@')[0] || '';
          const displayPhoneNumber = rawPhone.startsWith('+') ? rawPhone : `+${rawPhone}`;
          const verifiedName = waUser?.name || 'My WhatsApp Business';

          const { encrypted, iv, tag } = encryptToken(`baileys_session_${userIdStr}`);

          // Persist linked account directly into MongoDB Atlas
          await WhatsAppAccount.findOneAndUpdate(
            { userId },
            {
              userId,
              wabaId: `WA_WEB_${rawPhone}`,
              phoneNumberId: rawPhone,
              displayPhoneNumber,
              verifiedName,
              qualityRating: 'GREEN',
              encryptedAccessToken: encrypted,
              accessTokenIv: iv,
              accessTokenTag: tag,
              status: 'connected',
              isTestMode: false,
              lastTestedAt: new Date()
            },
            { upsert: true, new: true }
          );

          if (io) {
            io.to(userIdStr).emit('whatsapp:status', {
              isConnected: true,
              account: {
                displayPhoneNumber,
                verifiedName,
                status: 'connected'
              }
            });
          }
        }
      });

      return sock;
    })();

    connectingPromises.set(userIdStr, connectPromise);
    try {
      return await connectPromise;
    } finally {
      connectingPromises.delete(userIdStr);
    }
  }
  /**
   * Get latest live QR code for a user
   */
  static getLatestQR(userId) {
    return sessionQRs.get(String(userId)) || null;
  }

  /**
   * Force clean restart of pairing session to produce a fresh QR code
   */
  static async restartSession(userId) {
    const userIdStr = String(userId);
    sessionQRs.delete(userIdStr);
    const existing = activeSessions.get(userIdStr);
    if (existing) {
      try { existing.end(); } catch (e) {}
      activeSessions.delete(userIdStr);
    }
    const authDir = path.join(__dirname, `../../../data/baileys_auth_${userIdStr}`);
    if (fs.existsSync(authDir)) {
      try { fs.rmSync(authDir, { recursive: true, force: true }); } catch (e) {}
    }
    return this.startSession(userId, true);
  }

  /**
   * Check if saved multi-device auth credentials exist and are registered
   */
  static hasValidAuth(userId) {
    const userIdStr = String(userId);
    const authDir = path.join(__dirname, `../../../data/baileys_auth_${userIdStr}`);
    const credsFile = path.join(authDir, 'creds.json');
    if (!fs.existsSync(credsFile)) return false;
    try {
      const creds = JSON.parse(fs.readFileSync(credsFile, 'utf8'));
      if (!creds.me || !creds.me.id) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Check if user's session is genuinely live, connected and registered
   */
  static isSessionLive(userId) {
    const sock = activeSessions.get(String(userId));
    if (sock && (sock.user || sock.authState?.creds?.me) && (sock.ws?.readyState === 1 || sock.ws?.isOpen)) {
      return true;
    }
    return false;
  }

  /**
   * Ensure a socket is ready and connection is open with valid user and readyState
   */
  static async getReadySocket(userId) {
    const userIdStr = String(userId);
    let sock = activeSessions.get(userIdStr);

    if (!sock || (!sock.user && !sock.authState?.creds?.me) || (sock.ws?.readyState !== 1 && !sock.ws?.isOpen)) {
      await this.startSession(userId);
    }

    // Wait up to 10 seconds for socket to open and readyState === 1
    const start = Date.now();
    while (Date.now() - start < 10000) {
      sock = activeSessions.get(userIdStr);
      if (sock && (sock.user || sock.authState?.creds?.me) && (sock.ws?.readyState === 1 || sock.ws?.isOpen)) {
        return sock;
      }
      await new Promise(r => setTimeout(r, 400));
    }

    sock = activeSessions.get(userIdStr);
    if (sock && (sock.user || sock.authState?.creds?.me) && (sock.ws?.readyState === 1 || sock.ws?.isOpen)) {
      return sock;
    }

    throw new Error('WhatsApp is not currently connected. Please go to WhatsApp Connect tab and scan the QR code to link your phone.');
  }

  /**
   * Send WhatsApp text message using real linked device with automatic reconnect retry
   */
  static async sendMessage(userId, toPhone, text) {
    let sock = await this.getReadySocket(userId);
    let cleanNumber = toPhone.replace(/[^0-9]/g, '');

    // Auto-normalize Indian 10-digit number if no country code provided
    if (cleanNumber.length === 10) {
      cleanNumber = '91' + cleanNumber;
    }

    const jid = `${cleanNumber}@s.whatsapp.net`;

    try {
      const result = await sock.sendMessage(jid, { text });
      return {
        success: true,
        whatsappMessageId: result?.key?.id || `wamid_${Date.now()}`,
        status: 'sent'
      };
    } catch (err) {
      if (err.message?.includes('Connection Closed') || err.message?.includes('closed') || err.message?.includes('not open')) {
        console.log('[Baileys] Socket was reconnecting, waiting 3s and retrying sendMessage...');
        await new Promise(r => setTimeout(r, 3000));
        sock = await this.getReadySocket(userId);
        const retryResult = await sock.sendMessage(jid, { text });
        return {
          success: true,
          whatsappMessageId: retryResult?.key?.id || `wamid_${Date.now()}`,
          status: 'sent'
        };
      }
      throw err;
    }
  }

  /**
   * Helper to resolve local path for uploaded image across known candidate folders
   */
  static resolveLocalPath(imagePathOrUrl) {
    if (!imagePathOrUrl) return null;
    if (imagePathOrUrl.startsWith('http://') || imagePathOrUrl.startsWith('https://')) {
      return null;
    }
    const cleanBasename = path.basename(imagePathOrUrl);
    const searchDirs = [
      path.resolve(__dirname, '../../uploads'),
      path.resolve(__dirname, '../../../uploads'),
      path.resolve(__dirname, '../../../server/uploads'),
      path.resolve(process.cwd(), 'server/uploads'),
      path.resolve(process.cwd(), 'uploads'),
      path.resolve(__dirname, '../../../../uploads')
    ];

    for (const dir of searchDirs) {
      const full = path.join(dir, cleanBasename);
      if (fs.existsSync(full)) {
        return full;
      }
    }
    return null;
  }

  /**
   * Send WhatsApp image message with optional caption using real linked device with retry
   */
  static async sendImageMessage(userId, toPhone, imagePathOrUrl, caption = '') {
    let sock = await this.getReadySocket(userId);
    let cleanNumber = toPhone.replace(/[^0-9]/g, '');

    // Auto-normalize Indian 10-digit number if no country code provided
    if (cleanNumber.length === 10) {
      cleanNumber = '91' + cleanNumber;
    }

    const jid = `${cleanNumber}@s.whatsapp.net`;

    let imagePayload = null;
    if (imagePathOrUrl.startsWith('http://') || imagePathOrUrl.startsWith('https://')) {
      imagePayload = { url: imagePathOrUrl };
    } else {
      const localPath = this.resolveLocalPath(imagePathOrUrl);
      if (localPath && fs.existsSync(localPath)) {
        imagePayload = fs.readFileSync(localPath);
      } else {
        console.warn(`[Baileys] Notice: Media banner "${imagePathOrUrl}" not found on local disk. Gracefully delivering text message directly to recipient.`);
        // Fall back to text message so outreach is NEVER failed by missing image!
        return await this.sendMessage(userId, toPhone, caption);
      }
    }

    try {
      const result = await sock.sendMessage(jid, {
        image: imagePayload,
        caption: caption || ''
      });

      return {
        success: true,
        whatsappMessageId: result?.key?.id || `wamid_${Date.now()}`,
        status: 'sent'
      };
    } catch (err) {
      if (err.message?.includes('Connection Closed') || err.message?.includes('closed') || err.message?.includes('not open')) {
        console.log('[Baileys] Socket was reconnecting, waiting 3s and retrying sendImageMessage...');
        await new Promise(r => setTimeout(r, 3000));
        sock = await this.getReadySocket(userId);
        const retryResult = await sock.sendMessage(jid, {
          image: imagePayload,
          caption: caption || ''
        });
        return {
          success: true,
          whatsappMessageId: retryResult?.key?.id || `wamid_${Date.now()}`,
          status: 'sent'
        };
      }
      console.warn('[Baileys] Error sending image payload, seamlessly falling back to text:', err.message);
      return await this.sendMessage(userId, toPhone, caption);
    }
  }

  /**
   * Disconnect & logout Baileys session
   */
  static async logoutSession(userId) {
    const userIdStr = String(userId);
    const sock = activeSessions.get(userIdStr);
    if (sock) {
      try {
        await sock.logout();
      } catch (e) {}
      activeSessions.delete(userIdStr);
    }
    sessionQRs.delete(userIdStr);

    const authDir = path.join(__dirname, `../../../data/baileys_auth_${userIdStr}`);
    if (fs.existsSync(authDir)) {
      try {
        fs.rmSync(authDir, { recursive: true, force: true });
      } catch (e) {}
    }
  }
}

module.exports = BaileysService;
