const express = require('express');
const router = express.Router();
const whatsappController = require('../controllers/whatsappController');
const { authMiddleware } = require('../middlewares/auth');

router.get('/status', authMiddleware, whatsappController.getConnectionStatus);
router.get('/qr', authMiddleware, whatsappController.generateQR);
router.post('/qr/confirm', authMiddleware, whatsappController.confirmQRScan);
router.post('/connect', authMiddleware, whatsappController.connectAccount);
router.post('/test', authMiddleware, whatsappController.testConnection);
router.delete('/disconnect', authMiddleware, whatsappController.disconnectAccount);

module.exports = router;
