import CollectionRequest, {
  REQUEST_STATUSES,
} from "../models/CollectionRequest.js";
import User from "../models/User.js";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** Weight of a request: actual scale weight when recorded, else the estimate. */
const WEIGHT_EXPR = { $ifNull: ["$actualWeightKg", "$estimatedWeightKg", 0] };
/** Revenue of a request: final price when recorded, else the estimate. */
const REVENUE_EXPR = { $ifNull: ["$finalPrice", "$estimatedPrice", 0] };

/**
 * Workflow status aliases used for dashboard aggregates.
 * Canonical DB statuses (see CollectionRequest.js REQUEST_STATUSES):
 *   PENDING -> APPROVED -> SCHEDULED -> IN_PROGRESS -> COLLECTED -> AWAITING_PAYMENT -> COMPLETED
 *
 * - Legacy/external alias `REQUESTED` is counted alongside `PENDING` so
 *   existing DB records remain accurate without requiring a migration.
 * - `scheduledPickups` counts only `SCHEDULED` requests, matching the
 *   customer dashboard's definition in customerController.js.
 */
const PENDING_STATUSES = ["PENDING", "REQUESTED"];
const SCHEDULED_STATUSES = ["SCHEDULED"];

function monthKey(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** Last 6 calendar months (ascending, current month last) as YYYY-MM keys. */
function lastSixMonthKeys() {
  const now = new Date();
  const keys = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    keys.push(monthKey(date.getFullYear(), date.getMonth() + 1));
  }
  return keys;
}

function populateRecent(query) {
  return query
    .populate("customer", "name email phone role isActive")
    .populate("area", "name city description isActive")
    .populate("category", "name description pricePerKg imageUrl isActive")
    .populate("operator", "name email phone role isActive");
}

export async function getAdminOverview(req, res, next) {
  try {
    const monthKeys = lastSixMonthKeys();
    const [oldestYear, oldestMonth] = monthKeys[0].split("-").map(Number);
    const since = new Date(Date.UTC(oldestYear, oldestMonth - 1, 1));

    const monthGroupId = {
      year: { $year: "$createdAt" },
      month: { $month: "$createdAt" },
    };

    const [
      totalCustomers,
      totalOperators,
      totalRequests,
      pendingRequests,
      scheduledPickups,
      completedRequests,
      wasteAgg,
      recycledAgg,
      revenueAgg,
      monthlyRequestsAgg,
      monthlyRevenueAgg,
      wasteByCategoryAgg,
      statusAgg,
      recentRequests,
    ] = await Promise.all([
      User.countDocuments({ role: "customer" }),
      User.countDocuments({ role: "operator" }),
      CollectionRequest.countDocuments(),
      CollectionRequest.countDocuments({
        status: { $in: PENDING_STATUSES },
      }),
      CollectionRequest.countDocuments({
        status: { $in: SCHEDULED_STATUSES },
      }),
      CollectionRequest.countDocuments({ status: "COMPLETED" }),
      // Total waste collected: completed requests, actual ?? estimated weight.
      CollectionRequest.aggregate([
        { $match: { status: "COMPLETED" } },
        { $group: { _id: null, total: { $sum: WEIGHT_EXPR } } },
      ]),
      // Recycled waste: completed requests whose category is recyclable
      // (categories without an isRecyclable flag count as recyclable).
      CollectionRequest.aggregate([
        { $match: { status: "COMPLETED" } },
        {
          $lookup: {
            from: "categories",
            localField: "category",
            foreignField: "_id",
            as: "categoryDoc",
          },
        },
        { $set: { categoryDoc: { $arrayElemAt: ["$categoryDoc", 0] } } },
        {
          $match: {
            $expr: { $ne: ["$categoryDoc.isRecyclable", false] },
          },
        },
        { $group: { _id: null, total: { $sum: WEIGHT_EXPR } } },
      ]),
      // Total revenue: sum over PAID requests.
      CollectionRequest.aggregate([
        { $match: { paymentStatus: "PAID" } },
        { $group: { _id: null, total: { $sum: REVENUE_EXPR } } },
      ]),
      CollectionRequest.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: monthGroupId, count: { $sum: 1 } } },
      ]),
      CollectionRequest.aggregate([
        { $match: { paymentStatus: "PAID", createdAt: { $gte: since } } },
        { $group: { _id: monthGroupId, revenue: { $sum: REVENUE_EXPR } } },
      ]),
      // Completed waste weight by category.
      CollectionRequest.aggregate([
        { $match: { status: "COMPLETED" } },
        {
          $lookup: {
            from: "categories",
            localField: "category",
            foreignField: "_id",
            as: "categoryDoc",
          },
        },
        { $set: { categoryDoc: { $arrayElemAt: ["$categoryDoc", 0] } } },
        {
          $group: {
            _id: "$category",
            name: {
              $first: { $ifNull: ["$categoryDoc.name", "Unknown category"] },
            },
            weightKg: { $sum: WEIGHT_EXPR },
            requests: { $sum: 1 },
          },
        },
        { $sort: { weightKg: -1 } },
      ]),
      CollectionRequest.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      populateRecent(
        CollectionRequest.find().sort({ createdAt: -1 }).limit(5)
      ),
    ]);

    const totalWasteCollected = round2(wasteAgg[0]?.total ?? 0);
    const totalRecycledWaste = round2(recycledAgg[0]?.total ?? 0);
    const totalRevenue = round2(revenueAgg[0]?.total ?? 0);

    const requestsByMonth = new Map(
      monthlyRequestsAgg.map((entry) => [
        monthKey(entry._id.year, entry._id.month),
        entry.count,
      ])
    );
    const revenueByMonth = new Map(
      monthlyRevenueAgg.map((entry) => [
        monthKey(entry._id.year, entry._id.month),
        round2(entry.revenue),
      ])
    );

    const monthlyRequests = monthKeys.map((key) => ({
      month: monthLabel(key),
      requests: requestsByMonth.get(key) ?? 0,
    }));
    const monthlyRevenue = monthKeys.map((key) => ({
      month: monthLabel(key),
      revenue: revenueByMonth.get(key) ?? 0,
    }));

    const wasteByCategory = wasteByCategoryAgg.map((entry) => ({
      category: entry.name,
      name: entry.name,
      weightKg: round2(entry.weightKg),
      requests: entry.requests,
    }));

    const recycledVsNonRecycled = [
      { name: "Recycled", value: totalRecycledWaste },
      {
        name: "Non-Recycled",
        value: round2(Math.max(totalWasteCollected - totalRecycledWaste, 0)),
      },
    ];

    const countByStatus = new Map(
      statusAgg.map((entry) => [entry._id, entry.count])
    );
    // Fold legacy `REQUESTED` records into `PENDING` so totals match KPI cards.
    const legacyRequestedCount = countByStatus.get("REQUESTED") ?? 0;
    const statusDistribution = REQUEST_STATUSES.map((status) => ({
      status,
      count:
        (countByStatus.get(status) ?? 0) +
        (status === "PENDING" ? legacyRequestedCount : 0),
    }));

    return res.status(200).json({
      success: true,
      summary: {
        totalCustomers,
        totalOperators,
        totalRequests,
        pendingRequests,
        scheduledPickups,
        completedRequests,
        totalWasteCollected,
        totalRecycledWaste,
        totalRevenue,
      },
      charts: {
        monthlyRequests,
        monthlyRevenue,
        wasteByCategory,
        recycledVsNonRecycled,
        statusDistribution,
      },
      recentRequests,
    });
  } catch (error) {
    return next(error);
  }
}
