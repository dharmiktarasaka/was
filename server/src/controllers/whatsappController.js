const WhatsAppAccount = require('../models/WhatsAppAccount');
const { encryptToken, decryptToken } = require('../utils/encryption');
const WhatsAppService = require('../services/whatsapp/whatsappService');
const BaileysService = require('../services/whatsapp/baileysService');

exports.generateQR = async (req, res, next) => {
  try {
    const isForce = req.query.force === 'true';
    if (isForce) {
      await BaileysService.restartSession(req.userId);
    } else {
      BaileysService.startSession(req.userId).catch(err => {
        console.error('[Baileys] Socket init error:', err);
      });
    }

    // Wait up to 6 seconds for QR code generation
    let qrCodeDataUrl = BaileysService.getLatestQR(req.userId);
    if (!qrCodeDataUrl) {
      const start = Date.now();
      while (Date.now() - start < 6000) {
        await new Promise(resolve => setTimeout(resolve, 300));
        qrCodeDataUrl = BaileysService.getLatestQR(req.userId);
        if (qrCodeDataUrl) break;
      }
    }

    res.json({
      success: true,
      qrCodeDataUrl: qrCodeDataUrl || '',
      instructions: [
        'Open WhatsApp on your mobile phone',
        'Tap Menu (⋮) on Android or Settings on iPhone',
        'Tap Linked Devices > Link a Device',
        'Point your phone camera at this screen to scan the genuine WhatsApp code'
      ]
    });
  } catch (err) {
    next(err);
  }
};

exports.confirmQRScan = async (req, res, next) => {
  try {
    const account = await WhatsAppAccount.findOne({ userId: req.userId });
    if (!account || account.status !== 'connected') {
      return res.status(400).json({
        success: false,
        message: 'No active WhatsApp scan detected yet. Please point your WhatsApp "Link a Device" camera at the QR code on screen.'
      });
    }

    res.json({
      success: true,
      message: 'WhatsApp linked and verified!',
      account
    });
  } catch (err) {
    next(err);
  }
};

exports.getConnectionStatus = async (req, res, next) => {
  try {
    const account = await WhatsAppAccount.findOne({ userId: req.userId });
    if (!account) {
      return res.json({
        success: true,
        isConnected: false,
        account: null
      });
    }

    let isConnected = account.status === 'connected';
    if (account.wabaId?.startsWith('WA_WEB_')) {
      const isLive = BaileysService.isSessionLive(req.userId);
      const hasAuth = BaileysService.hasValidAuth(req.userId);
      if (hasAuth && !isLive) {
        // Automatically restore connection in background
        BaileysService.startSession(req.userId).catch(() => {});
        isConnected = true;
      } else if (!isLive && !hasAuth) {
        isConnected = false;
        if (account.status === 'connected') {
          await WhatsAppAccount.findOneAndUpdate({ userId: req.userId }, { status: 'disconnected' }).catch(() => {});
        }
      }
    }

    res.json({
      success: true,
      isConnected,
      account: {
        id: account._id,
        wabaId: account.wabaId,
        phoneNumberId: account.phoneNumberId,
        displayPhoneNumber: account.displayPhoneNumber,
        verifiedName: account.verifiedName,
        qualityRating: account.qualityRating,
        messagingLimitTier: account.messagingLimitTier,
        status: isConnected ? 'connected' : 'disconnected',
        isTestMode: account.isTestMode,
        lastTestedAt: account.lastTestedAt
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.connectAccount = async (req, res, next) => {
  try {
    const { wabaId, phoneNumberId, accessToken, isTestMode } = req.body;
    if (!phoneNumberId || !accessToken) {
      return res.status(400).json({ success: false, message: 'phoneNumberId and accessToken are required.' });
    }

    // Verify connection credentials with Meta API (or demo verification)
    let metaInfo;
    try {
      metaInfo = await WhatsAppService.verifyConnection(accessToken, phoneNumberId);
    } catch (e) {
      return res.status(400).json({ success: false, message: `Meta verification failed: ${e.message}` });
    }

    const { encrypted, iv, tag } = encryptToken(accessToken);

    const account = await WhatsAppAccount.findOneAndUpdate(
      { userId: req.userId },
      {
        userId: req.userId,
        wabaId: wabaId || `WABA_${phoneNumberId}`,
        phoneNumberId,
        displayPhoneNumber: metaInfo.displayPhoneNumber,
        verifiedName: metaInfo.verifiedName,
        qualityRating: metaInfo.qualityRating,
        encryptedAccessToken: encrypted,
        accessTokenIv: iv,
        accessTokenTag: tag,
        status: 'connected',
        isTestMode: !!isTestMode,
        lastTestedAt: new Date()
      },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: 'WhatsApp Business Account connected successfully.',
      account: {
        id: account._id,
        wabaId: account.wabaId,
        phoneNumberId: account.phoneNumberId,
        displayPhoneNumber: account.displayPhoneNumber,
        verifiedName: account.verifiedName,
        qualityRating: account.qualityRating,
        status: account.status,
        isTestMode: account.isTestMode
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.testConnection = async (req, res, next) => {
  try {
    const { testPhone } = req.body;
    const account = await WhatsAppAccount.findOne({ userId: req.userId });
    if (!account) {
      return res.status(404).json({ success: false, message: 'No WhatsApp account connected.' });
    }

    let testMessageResult = null;
    if (testPhone) {
      if (account.wabaId?.startsWith('WA_WEB_')) {
        testMessageResult = await BaileysService.sendMessage(
          req.userId,
          testPhone,
          '👋 WhatsApp Automation SaaS: Device verified and connected successfully!'
        );
      } else {
        testMessageResult = await WhatsAppService.sendTextMessage({
          userId: req.userId,
          to: testPhone,
          text: '👋 WhatsApp Automation SaaS: Device verified and connected successfully!'
        });
      }
    }

    account.lastTestedAt = new Date();
    account.status = 'connected';
    await account.save();

    res.json({
      success: true,
      message: 'WhatsApp connection is active and healthy.',
      testMessageResult
    });
  } catch (err) {
    next(err);
  }
};

exports.disconnectAccount = async (req, res, next) => {
  try {
    await BaileysService.logoutSession(req.userId);
    await WhatsAppAccount.findOneAndDelete({ userId: req.userId });

    const { getIO } = require('../utils/socket');
    const io = getIO();
    if (io) {
      io.to(String(req.userId)).emit('whatsapp:status', { isConnected: false, account: null });
    }

    res.json({ success: true, message: 'WhatsApp Account disconnected successfully.' });
  } catch (err) {
    next(err);
  }
};
