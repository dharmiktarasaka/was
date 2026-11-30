const express = require('express');
const router = express.Router();
const campaignController = require('../controllers/campaignController');
const { authMiddleware } = require('../middlewares/auth');

router.post('/', authMiddleware, campaignController.createCampaign);
router.post('/upload-photo', authMiddleware, campaignController.uploadMediaMiddleware, campaignController.uploadMedia);
router.post('/create-and-approve', authMiddleware, campaignController.createAndApproveMessage);
router.get('/', authMiddleware, campaignController.getCampaigns);
router.get('/:id', authMiddleware, campaignController.getCampaignById);
router.patch('/:id', authMiddleware, campaignController.updateCampaign);
router.delete('/:id', authMiddleware, campaignController.deleteCampaign);
router.post('/:id/approve-message', authMiddleware, campaignController.approveMessage);
router.post('/:id/launch', authMiddleware, campaignController.launchCampaign);
router.post('/:id/pause', authMiddleware, campaignController.pauseCampaign);
router.post('/:id/resume', authMiddleware, campaignController.resumeCampaign);
router.post('/:id/cancel', authMiddleware, campaignController.cancelCampaign);

module.exports = router;
