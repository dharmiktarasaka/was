const GeminiService = require('../services/gemini/geminiService');
const GeneratedMessage = require('../models/GeneratedMessage');
const Contact = require('../models/Contact');
const CampaignUpload = require('../models/CampaignUpload');

exports.generateMessage = async (req, res, next) => {
  try {
    const { topic, campaignId, targetAudience, language, tone, length, businessName, customInstructions } = req.body;
    if (!topic) {
      return res.status(400).json({ success: false, message: 'Please provide a topic for message generation.' });
    }

    // Inspect target campaign contacts to determine which variables actually exist in uploaded data
    let availableVariables = req.body.availableVariables;
    if (!Array.isArray(availableVariables) || availableVariables.length === 0) {
      availableVariables = ['name'];
      if (campaignId) {
        const sampleContacts = await Contact.find({
          userId: req.userId,
          'campaignHistory.campaignId': campaignId
        }).limit(50);

        const hasCompany = sampleContacts.some(c => c.company && c.company.trim().length > 0);
        const hasCity = sampleContacts.some(c => c.city && c.city.trim().length > 0);
        const hasEmail = sampleContacts.some(c => c.email && c.email.trim().length > 0);

        if (hasCompany) availableVariables.push('company');
        if (hasCity) availableVariables.push('city');
        if (hasEmail) availableVariables.push('email');
      }
    }

    const variants = await GeminiService.generateMarketingMessages({
      topic,
      targetAudience,
      language,
      tone,
      length,
      businessName,
      customInstructions,
      availableVariables
    });

    const doc = await GeneratedMessage.create({
      userId: req.userId,
      campaignId,
      topic,
      targetAudience,
      language: language || 'English',
      tone: tone || 'professional',
      length: length || 'medium',
      customInstructions: customInstructions || '',
      variants
    });

    res.json({
      success: true,
      messageId: doc._id,
      availableVariables,
      variants: doc.variants
    });
  } catch (err) {
    next(err);
  }
};

exports.getCampaignVariables = async (req, res, next) => {
  try {
    const { campaignId } = req.params;
    let variables = ['name'];
    let contactCount = 0;

    if (campaignId) {
      const contacts = await Contact.find({
        userId: req.userId,
        'campaignHistory.campaignId': campaignId
      }).limit(50);
      contactCount = contacts.length;

      const hasCompany = contacts.some(c => c.company && c.company.trim().length > 0);
      const hasCity = contacts.some(c => c.city && c.city.trim().length > 0);
      const hasEmail = contacts.some(c => c.email && c.email.trim().length > 0);

      if (hasCompany) variables.push('company');
      if (hasCity) variables.push('city');
      if (hasEmail) variables.push('email');
    }

    res.json({
      success: true,
      contactCount,
      variables,
      hasCompany: variables.includes('company'),
      hasCity: variables.includes('city')
    });
  } catch (err) {
    next(err);
  }
};
