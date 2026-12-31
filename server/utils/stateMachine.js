// Collection-request lifecycle state machine (placeholder).
// Keep in sync with the `status` enum in models/CollectionRequest.js.

const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'operator_assigned',
  'picked_up',
  'delivered_to_center',
  'recycled',
  'completed',
  'cancelled',
  'rejected',
];

const TRANSITIONS = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['operator_assigned', 'cancelled'],
  operator_assigned: ['picked_up', 'cancelled'],
  picked_up: ['delivered_to_center'],
  delivered_to_center: ['recycled'],
  recycled: ['completed'],
  completed: [],
  cancelled: [],
  rejected: [],
};

function canTransition(fromStatus, toStatus) {
  return Boolean(TRANSITIONS[fromStatus] && TRANSITIONS[fromStatus].includes(toStatus));
}

function allowedNextStatuses(fromStatus) {
  return TRANSITIONS[fromStatus] ? [...TRANSITIONS[fromStatus]] : [];
}

function validateTransition(fromStatus, toStatus) {
  if (!TRANSITIONS[fromStatus]) {
    const error = new Error(`Unknown request status: ${fromStatus}`);
    error.statusCode = 400;
    throw error;
  }
  if (!canTransition(fromStatus, toStatus)) {
    const error = new Error(`Cannot transition from ${fromStatus} to ${toStatus}`);
    error.statusCode = 400;
    throw error;
  }
  return true;
}

module.exports = {
  REQUEST_STATUSES,
  TRANSITIONS,
  canTransition,
  allowedNextStatuses,
  validateTransition,
};
