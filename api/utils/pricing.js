// Pricing helper (placeholder formula — refine with real business rules later).

/**
 * Estimate a collection price.
 * @param {object} input
 * @param {{ basePricePerKg?: number }} [input.category]
 * @param {number} [input.weightKg=0]
 * @param {number} [input.distanceKm=0]
 * @param {number} [input.serviceCharge=0]
 * @returns {{ weightCharge: number, distanceCharge: number, serviceCharge: number, total: number }}
 */
function calculatePrice({ category, weightKg = 0, distanceKm = 0, serviceCharge = 0 } = {}) {
  const ratePerKg = Number(category && category.basePricePerKg) || 0;
  const weightCharge = round2(ratePerKg * Number(weightKg || 0));
  const distanceCharge = round2(Number(distanceKm || 0) * 0); // TODO: per-km rate
  const normalizedServiceCharge = round2(Number(serviceCharge || 0));

  return {
    weightCharge,
    distanceCharge,
    serviceCharge: normalizedServiceCharge,
    total: round2(weightCharge + distanceCharge + normalizedServiceCharge),
  };
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

module.exports = { calculatePrice, round2 };
module.exports.default = calculatePrice;
