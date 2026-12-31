const CollectionRequest = require('../models/CollectionRequest');
const User = require('../models/User');
const Payment = require('../models/Payment');

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Analytics endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

async function getOverview(req, res) {
  try {
    const [
      totalCustomers,
      totalOperators,
      totalRequests,
      pendingRequests,
      scheduledPickups,
      completedRequests,
      totalWasteCollectedRaw,
      totalRevenueRaw,
      recentRequests
    ] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'operator' }),
      CollectionRequest.countDocuments(),
      CollectionRequest.countDocuments({ status: 'PENDING' }),
      CollectionRequest.countDocuments({ status: 'APPROVED' }),
      CollectionRequest.countDocuments({ status: 'COMPLETED' }),
      CollectionRequest.aggregate([{ $match: { status: 'COMPLETED' } }, { $group: { _id: null, total: { $sum: '$estimatedWeightKg' } } }]),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      CollectionRequest.find().sort({ createdAt: -1 }).limit(5).populate('customer', 'name').populate('category', 'name')
    ]);

    const summary = {
      totalCustomers,
      totalOperators,
      totalRequests,
      pendingRequests,
      scheduledPickups,
      completedRequests,
      totalWasteCollected: totalWasteCollectedRaw[0]?.total || 0,
      totalRecycledWaste: 0,
      totalRevenue: totalRevenueRaw[0]?.total || 0
    };

    const charts = {
      monthlyRequests: [],
      monthlyRevenue: [],
      wasteByCategory: [],
      recycledVsNonRecycled: [],
      statusDistribution: []
    };

    return res.json({ success: true, summary, charts, recentRequests });
  } catch (error) {
    console.error('Error fetching admin overview:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
}

const getRequestStats = notImplemented;
const getRevenueStats = notImplemented;

module.exports = { getOverview, getRequestStats, getRevenueStats };

