const FollowUpSequence = require('../models/FollowUpSequence');
const FollowUpJob = require('../models/FollowUpJob');

exports.getSequenceByCampaign = async (req, res, next) => {
  try {
    const { campaignId } = req.params;
    const sequence = await FollowUpSequence.findOne({ campaignId, userId: req.userId });
    res.json({ success: true, sequence });
  } catch (err) {
    next(err);
  }
};

exports.updateSequence = async (req, res, next) => {
  try {
    const { steps, isActive } = req.body;
    const sequence = await FollowUpSequence.findOneAndUpdate(
      { campaignId: req.params.campaignId, userId: req.userId },
      { $set: { steps, isActive } },
      { new: true, upsert: true }
    );
    res.json({ success: true, message: 'Follow-up sequence updated.', sequence });
  } catch (err) {
    next(err);
  }
};

exports.getFollowUpJobs = async (req, res, next) => {
  try {
    const { campaignId, status } = req.query;
    const query = { userId: req.userId };
    if (campaignId) query.campaignId = campaignId;
    if (status) query.status = status;

    const jobs = await FollowUpJob.find(query)
      .sort({ scheduledFor: 1 })
      .populate('contactId', 'name phone company')
      .populate('campaignId', 'name topic');

    res.json({ success: true, jobs });
  } catch (err) {
    next(err);
  }
};
