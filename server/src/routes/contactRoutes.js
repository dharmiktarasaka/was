const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');
const { authMiddleware } = require('../middlewares/auth');

router.post('/upload', authMiddleware, contactController.uploadMiddleware, contactController.analyzeExcel);
router.post('/reanalyze', authMiddleware, contactController.reanalyzeExcel);
router.post('/import', authMiddleware, contactController.importContacts);
router.get('/', authMiddleware, contactController.getContacts);
router.post('/', authMiddleware, contactController.createContact);
router.delete('/:id', authMiddleware, contactController.deleteContact);

module.exports = router;
