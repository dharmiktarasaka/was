const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Contact = require('../models/Contact');
const SuppressionList = require('../models/SuppressionList');
const CampaignUpload = require('../models/CampaignUpload');
const Campaign = require('../models/Campaign');
const ExcelService = require('../services/excel/excelService');

// Multer storage
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `upload_${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.xlsx', '.xls', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .xlsx, .xls, and .csv files are supported.'));
    }
  }
});

exports.uploadMiddleware = upload.single('file');

/**
 * Step 1 & 2: Upload Excel and inspect columns & validate sample
 */
exports.analyzeExcel = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an Excel or CSV file.' });
    }

    const { campaignId } = req.body;
    const rows = ExcelService.parseFile(req.file.path);
    if (!rows || rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Uploaded file contains no data rows.' });
    }

    const detectedColumns = ExcelService.detectColumns(rows);

    // Get user's existing contacts and suppression numbers for tenant
    const existingContacts = await Contact.find({ userId: req.userId }).select('phone');
    const existingPhones = new Set(existingContacts.map(c => c.phone));

    const suppressions = await SuppressionList.find({ userId: req.userId }).select('phone');
    const suppressionPhones = new Set(suppressions.map(s => s.phone));

    const analysis = ExcelService.analyzeRows(rows, detectedColumns, existingPhones, suppressionPhones);

    // Save CampaignUpload record if campaignId provided
    let uploadDoc = null;
    if (campaignId) {
      uploadDoc = await CampaignUpload.create({
        userId: req.userId,
        campaignId,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        totalRows: analysis.summary.totalRows,
        validCount: analysis.summary.validCount,
        invalidCount: analysis.summary.invalidCount,
        duplicateCount: analysis.summary.duplicateCount,
        existingCount: analysis.summary.existingCount,
        eligibleCount: analysis.summary.eligibleCount,
        excludedCount: analysis.summary.invalidCount + analysis.summary.duplicateCount + analysis.summary.suppressedCount,
        columnMapping: detectedColumns,
        errorReport: [...analysis.invalidContacts, ...analysis.duplicateContacts, ...analysis.suppressedContacts],
        status: 'analyzed'
      });
    }

    res.json({
      success: true,
      fileName: req.file.originalname,
      filePath: req.file.path,
      uploadId: uploadDoc?._id,
      detectedColumns,
      headers: Object.keys(rows[0] || {}),
      analysisSummary: analysis.summary,
      previewEligible: analysis.eligibleContacts.slice(0, 10),
      previewInvalid: analysis.invalidContacts.slice(0, 10),
      totalRows: rows.length
    });
  } catch (err) {
    next(err);
  }
};

exports.reanalyzeExcel = async (req, res, next) => {
  try {
    const { filePath, columnMapping } = req.body;
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(400).json({ success: false, message: 'File no longer available on server.' });
    }

    const rows = ExcelService.parseFile(filePath);
    const existingContacts = await Contact.find({ userId: req.userId }).select('phone');
    const existingPhones = new Set(existingContacts.map(c => c.phone));

    const suppressions = await SuppressionList.find({ userId: req.userId }).select('phone');
    const suppressionPhones = new Set(suppressions.map(s => s.phone));

    const analysis = ExcelService.analyzeRows(rows, columnMapping, existingPhones, suppressionPhones);

    res.json({
      success: true,
      analysisSummary: analysis.summary,
      previewEligible: analysis.eligibleContacts.slice(0, 10),
      previewInvalid: analysis.invalidContacts.slice(0, 10)
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Step 3: Confirm mapping and import contacts into campaign / database
 */
exports.importContacts = async (req, res, next) => {
  try {
    const { filePath, campaignId, columnMapping } = req.body;
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(400).json({ success: false, message: 'Invalid or missing file path for import.' });
    }

    const rows = ExcelService.parseFile(filePath);
    const existingContacts = await Contact.find({ userId: req.userId }).select('phone');
    const existingPhones = new Set(existingContacts.map(c => c.phone));

    const suppressions = await SuppressionList.find({ userId: req.userId }).select('phone');
    const suppressionPhones = new Set(suppressions.map(s => s.phone));

    const analysis = ExcelService.analyzeRows(rows, columnMapping, existingPhones, suppressionPhones);

    // If campaignId was not selected, auto-link to the user's latest campaign so contacts are never orphaned
    let targetCampaignId = campaignId;
    if (!targetCampaignId) {
      const latestCamp = await Campaign.findOne({ userId: req.userId }).sort({ createdAt: -1 });
      if (latestCamp) {
        targetCampaignId = latestCamp._id;
      }
    }

    const importedContactIds = [];
    for (const c of analysis.eligibleContacts) {
      const contact = await Contact.findOneAndUpdate(
        { userId: req.userId, phone: c.phone },
        {
          userId: req.userId,
          name: c.name,
          phone: c.phone,
          countryCode: c.countryCode,
          email: c.email,
          company: c.company,
          city: c.city,
          customFields: c.customFields,
          $addToSet: targetCampaignId ? { campaignHistory: { campaignId: targetCampaignId, addedAt: new Date() } } : {}
        },
        { upsert: true, new: true }
      );
      importedContactIds.push(contact._id);
    }

    // Update campaign metrics accurately
    if (targetCampaignId) {
      const realCount = await Contact.countDocuments({
        userId: req.userId,
        'campaignHistory.campaignId': targetCampaignId,
        isSuppressed: false,
        consentStatus: { $ne: 'opted_out' }
      });
      const camp = await Campaign.findByIdAndUpdate(targetCampaignId, {
        totalContacts: realCount,
        eligibleContacts: realCount
      }, { new: true });

      // If campaign is actively running, auto-dispatch to new contacts
      if (camp && camp.status === 'running') {
        const CampaignDispatcher = require('../services/campaign/campaignDispatcher');
        CampaignDispatcher.dispatchCampaign(targetCampaignId, req.userId);
      }
    }

    // Clean up temporary uploaded file safely
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      // ignore
    }

    res.json({
      success: true,
      message: `Successfully imported ${importedContactIds.length} eligible contacts.`,
      importedCount: importedContactIds.length,
      invalidCount: analysis.invalidContacts.length,
      duplicateCount: analysis.duplicateContacts.length,
      suppressedCount: analysis.suppressedContacts.length
    });
  } catch (err) {
    next(err);
  }
};

exports.getContacts = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, search, campaignId } = req.query;
    const filter = { userId: req.userId };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } }
      ];
    }

    if (campaignId) {
      filter['campaignHistory.campaignId'] = campaignId;
    }

    const contacts = await Contact.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Contact.countDocuments(filter);

    res.json({
      success: true,
      contacts,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.createContact = async (req, res, next) => {
  try {
    const { name, phone, email, company, city } = req.body;
    const validation = ExcelService.validateAndNormalizePhone(phone);
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.reason });
    }

    const contact = await Contact.create({
      userId: req.userId,
      name,
      phone: validation.normalized,
      countryCode: validation.country,
      email: email || '',
      company: company || '',
      city: city || ''
    });

    res.status(201).json({ success: true, contact });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'A contact with this phone number already exists.' });
    }
    next(err);
  }
};

exports.deleteContact = async (req, res, next) => {
  try {
    await Contact.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    res.json({ success: true, message: 'Contact deleted.' });
  } catch (err) {
    next(err);
  }
};
