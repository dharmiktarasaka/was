const Message = require('../models/Message');
const Campaign = require('../models/Campaign');
const Contact = require('../models/Contact');
const FollowUpJob = require('../models/FollowUpJob');

exports.getOverviewStats = async (req, res, next) => {
  try {
    const userId = req.userId;

    const [
      totalContacts,
      totalCampaigns,
      sentCount,
      deliveredCount,
      readCount,
      failedCount,
      replyCount,
      scheduledFollowUps
    ] = await Promise.all([
      Contact.countDocuments({ userId }),
      Campaign.countDocuments({ userId }),
      Message.countDocuments({ userId, status: { $in: ['sent', 'delivered', 'read'] } }),
      Message.countDocuments({ userId, status: { $in: ['delivered', 'read'] } }),
      Message.countDocuments({ userId, status: 'read' }),
      Message.countDocuments({ userId, status: 'failed' }),
      Message.countDocuments({ userId, direction: 'inbound' }),
      FollowUpJob.countDocuments({ userId, status: 'scheduled' })
    ]);

    // Calculate rates
    const deliveryRate = sentCount > 0 ? ((deliveredCount / sentCount) * 100).toFixed(1) : 0;
    const readRate = deliveredCount > 0 ? ((readCount / deliveredCount) * 100).toFixed(1) : 0;
    const replyRate = sentCount > 0 ? ((replyCount / sentCount) * 100).toFixed(1) : 0;

    // Daily message trends (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const dailyTrends = await Message.aggregate([
      {
        $match: {
          userId,
          createdAt: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          sent: { $sum: { $cond: [{ $eq: ['$direction', 'outbound'] }, 1, 0] } },
          delivered: { $sum: { $cond: [{ $in: ['$status', ['delivered', 'read']] }, 1, 0] } },
          replies: { $sum: { $cond: [{ $eq: ['$direction', 'inbound'] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Recent activity
    const recentActivity = await Message.find({ userId })
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('contactId', 'name phone');

    res.json({
      success: true,
      stats: {
        totalContacts,
        totalCampaigns,
        sentCount,
        deliveredCount,
        readCount,
        failedCount,
        replyCount,
        scheduledFollowUps,
        deliveryRate: Number(deliveryRate),
        readRate: Number(readRate),
        replyRate: Number(replyRate)
      },
      dailyTrends,
      recentActivity
    });
  } catch (err) {
    next(err);
  }
};
