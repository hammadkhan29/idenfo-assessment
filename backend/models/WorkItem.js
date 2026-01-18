const mongoose = require('mongoose');

// Valid states and transitions
const STATES = {
  CREATED: 'Created',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'Review',
  APPROVED: 'Approved',
  COMPLETED: 'Completed',
  BLOCKED: 'Blocked',
  REWORK: 'Rework'
};

// Define valid state transitions
const STATE_TRANSITIONS = {
  [STATES.CREATED]: [STATES.IN_PROGRESS, STATES.BLOCKED],
  [STATES.IN_PROGRESS]: [STATES.REVIEW, STATES.BLOCKED, STATES.REWORK],
  [STATES.REVIEW]: [STATES.APPROVED, STATES.IN_PROGRESS, STATES.BLOCKED, STATES.REWORK],
  [STATES.APPROVED]: [STATES.COMPLETED, STATES.BLOCKED, STATES.REWORK],
  [STATES.COMPLETED]: [], // Terminal state
  [STATES.BLOCKED]: [], // Special state - unblock returns to previous state
  [STATES.REWORK]: [STATES.IN_PROGRESS, STATES.BLOCKED]
};

const historyEntrySchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: ['created', 'updated', 'state_changed', 'blocked', 'unblocked', 'rework']
  },
  fromState: String,
  toState: String,
  reason: String,
  changes: mongoose.Schema.Types.Mixed,
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  performedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: true });

const workItemSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [5000, 'Description cannot exceed 5000 characters']
  },
  state: {
    type: String,
    enum: Object.values(STATES),
    default: STATES.CREATED
  },
  previousState: {
    type: String,
    enum: Object.values(STATES)
  },
  blockReason: {
    type: String,
    trim: true
  },
  reworkJustification: {
    type: String,
    trim: true
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  history: [historyEntrySchema],
  version: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true
});

// Index for efficient queries
workItemSchema.index({ state: 1, createdAt: -1 });
workItemSchema.index({ assignedTo: 1, state: 1 });
workItemSchema.index({ createdBy: 1 });

// Static method to get valid states
workItemSchema.statics.getStates = function() {
  return STATES;
};

// Static method to get valid transitions
workItemSchema.statics.getTransitions = function() {
  return STATE_TRANSITIONS;
};

// Check if transition is valid
workItemSchema.methods.canTransitionTo = function(newState) {
  if (this.state === STATES.BLOCKED) {
    return false; // Blocked items cannot transition
  }
  
  const allowedTransitions = STATE_TRANSITIONS[this.state] || [];
  return allowedTransitions.includes(newState);
};

// Add history entry
workItemSchema.methods.addHistoryEntry = function(action, userId, details = {}) {
  this.history.push({
    action,
    fromState: details.fromState,
    toState: details.toState,
    reason: details.reason,
    changes: details.changes,
    performedBy: userId,
    performedAt: new Date()
  });
};

// Check if work item is blocked
workItemSchema.methods.isBlocked = function() {
  return this.state === STATES.BLOCKED;
};

module.exports = mongoose.model('WorkItem', workItemSchema);
module.exports.STATES = STATES;
module.exports.STATE_TRANSITIONS = STATE_TRANSITIONS;
