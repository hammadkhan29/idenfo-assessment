const express = require('express');
const router = express.Router();
const WorkItem = require('../models/WorkItem');
const { STATES } = require('../models/WorkItem');
const { authenticate, checkPermission } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET /api/work-items - List all work items
router.get('/', async (req, res, next) => {
  try {
    const { state, assignedTo, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    
    const permissions = req.user.getPermissions();
    
    // Build query
    const query = {};
    
    // Operators can only see work items assigned to them or created by them
    if (!permissions.canViewAllWorkItems) {
      query.$or = [
        { assignedTo: req.userId },
        { createdBy: req.userId }
      ];
    }
    
    // Filter by state
    if (state) {
      query.state = state;
    }
    
    // Filter by assigned user
    if (assignedTo) {
      query.assignedTo = assignedTo;
    }
    
    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
    
    const [workItems, total] = await Promise.all([
      WorkItem.find(query)
        .populate('assignedTo', 'name email role')
        .populate('createdBy', 'name email role')
        .sort(sortOptions)
        .skip(skip)
        .limit(parseInt(limit)),
      WorkItem.countDocuments(query)
    ]);
    
    res.json({
      workItems,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/work-items/states - Get valid states and transitions
router.get('/states', (req, res) => {
  res.json({
    states: WorkItem.getStates(),
    transitions: WorkItem.getTransitions()
  });
});

// GET /api/work-items/:id - Get single work item
router.get('/:id', async (req, res, next) => {
  try {
    const workItem = await WorkItem.findById(req.params.id)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role')
      .populate('history.performedBy', 'name email');
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    // Check if user has access
    const permissions = req.user.getPermissions();
    if (!permissions.canViewAllWorkItems) {
      const hasAccess = 
        workItem.assignedTo?._id?.toString() === req.userId.toString() ||
        workItem.createdBy._id.toString() === req.userId.toString();
      
      if (!hasAccess) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You do not have access to this work item'
        });
      }
    }
    
    res.json({ workItem });
  } catch (error) {
    next(error);
  }
});

// POST /api/work-items - Create work item
router.post('/', checkPermission('canCreateWorkItem'), async (req, res, next) => {
  try {
    const { title, description, assignedTo } = req.body;
    
    const workItem = new WorkItem({
      title,
      description,
      assignedTo,
      createdBy: req.userId,
      state: STATES.CREATED
    });
    
    // Add creation to history
    workItem.addHistoryEntry('created', req.userId, {
      toState: STATES.CREATED
    });
    
    await workItem.save();
    await workItem.populate('assignedTo', 'name email role');
    await workItem.populate('createdBy', 'name email role');
    
    res.status(201).json({
      message: 'Work item created successfully',
      workItem
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/work-items/:id - Update work item details
router.put('/:id', checkPermission('canUpdateWorkItem'), async (req, res, next) => {
  try {
    const { title, description, assignedTo, expectedVersion } = req.body;
    
    const workItem = await WorkItem.findById(req.params.id);
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    // Optimistic locking - check version
    if (expectedVersion !== undefined && workItem.version !== expectedVersion) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Work item has been modified by another user. Please refresh and try again.',
        currentVersion: workItem.version
      });
    }
    
    // Track changes
    const changes = {};
    if (title && title !== workItem.title) {
      changes.title = { from: workItem.title, to: title };
      workItem.title = title;
    }
    if (description && description !== workItem.description) {
      changes.description = { from: workItem.description, to: description };
      workItem.description = description;
    }
    if (assignedTo !== undefined && assignedTo !== workItem.assignedTo?.toString()) {
      changes.assignedTo = { from: workItem.assignedTo, to: assignedTo };
      workItem.assignedTo = assignedTo || null;
    }
    
    if (Object.keys(changes).length > 0) {
      workItem.addHistoryEntry('updated', req.userId, { changes });
      workItem.version += 1;
      await workItem.save();
    }
    
    await workItem.populate('assignedTo', 'name email role');
    await workItem.populate('createdBy', 'name email role');
    
    res.json({
      message: 'Work item updated successfully',
      workItem
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/work-items/:id/transition - Transition state
router.post('/:id/transition', checkPermission('canTransitionState'), async (req, res, next) => {
  try {
    const { newState, expectedVersion } = req.body;
    
    if (!newState) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'New state is required'
      });
    }
    
    const workItem = await WorkItem.findById(req.params.id);
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    // Optimistic locking
    if (expectedVersion !== undefined && workItem.version !== expectedVersion) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Work item has been modified by another user. Please refresh and try again.',
        currentVersion: workItem.version
      });
    }
    
    // Check if blocked
    if (workItem.isBlocked()) {
      return res.status(400).json({
        error: 'Invalid Transition',
        message: 'Cannot transition a blocked work item. Unblock it first.'
      });
    }
    
    // Check if transition is valid
    if (!workItem.canTransitionTo(newState)) {
      return res.status(400).json({
        error: 'Invalid Transition',
        message: `Cannot transition from "${workItem.state}" to "${newState}"`,
        currentState: workItem.state,
        allowedTransitions: WorkItem.getTransitions()[workItem.state]
      });
    }
    
    // Special permission check for approval
    if (newState === STATES.APPROVED) {
      const permissions = req.user.getPermissions();
      if (!permissions.canApprove) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You do not have permission to approve work items'
        });
      }
    }
    
    const fromState = workItem.state;
    workItem.previousState = fromState;
    workItem.state = newState;
    workItem.version += 1;
    
    workItem.addHistoryEntry('state_changed', req.userId, {
      fromState,
      toState: newState
    });
    
    await workItem.save();
    await workItem.populate('assignedTo', 'name email role');
    await workItem.populate('createdBy', 'name email role');
    
    res.json({
      message: `Work item transitioned to ${newState}`,
      workItem
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/work-items/:id/block - Block work item
router.post('/:id/block', checkPermission('canBlock'), async (req, res, next) => {
  try {
    const { reason, expectedVersion } = req.body;
    
    if (!reason || reason.trim() === '') {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Block reason is required'
      });
    }
    
    const workItem = await WorkItem.findById(req.params.id);
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    // Optimistic locking
    if (expectedVersion !== undefined && workItem.version !== expectedVersion) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Work item has been modified by another user. Please refresh and try again.',
        currentVersion: workItem.version
      });
    }
    
    if (workItem.isBlocked()) {
      return res.status(400).json({
        error: 'Invalid Operation',
        message: 'Work item is already blocked'
      });
    }
    
    if (workItem.state === STATES.COMPLETED) {
      return res.status(400).json({
        error: 'Invalid Operation',
        message: 'Cannot block a completed work item'
      });
    }
    
    const fromState = workItem.state;
    workItem.previousState = fromState;
    workItem.state = STATES.BLOCKED;
    workItem.blockReason = reason;
    workItem.version += 1;
    
    workItem.addHistoryEntry('blocked', req.userId, {
      fromState,
      toState: STATES.BLOCKED,
      reason
    });
    
    await workItem.save();
    await workItem.populate('assignedTo', 'name email role');
    await workItem.populate('createdBy', 'name email role');
    
    res.json({
      message: 'Work item blocked',
      workItem
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/work-items/:id/unblock - Unblock work item
router.post('/:id/unblock', checkPermission('canUnblock'), async (req, res, next) => {
  try {
    const { expectedVersion } = req.body;
    
    const workItem = await WorkItem.findById(req.params.id);
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    // Optimistic locking
    if (expectedVersion !== undefined && workItem.version !== expectedVersion) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Work item has been modified by another user. Please refresh and try again.',
        currentVersion: workItem.version
      });
    }
    
    if (!workItem.isBlocked()) {
      return res.status(400).json({
        error: 'Invalid Operation',
        message: 'Work item is not blocked'
      });
    }
    
    const returnToState = workItem.previousState || STATES.CREATED;
    workItem.state = returnToState;
    workItem.blockReason = null;
    workItem.version += 1;
    
    workItem.addHistoryEntry('unblocked', req.userId, {
      fromState: STATES.BLOCKED,
      toState: returnToState
    });
    
    await workItem.save();
    await workItem.populate('assignedTo', 'name email role');
    await workItem.populate('createdBy', 'name email role');
    
    res.json({
      message: `Work item unblocked and returned to ${returnToState}`,
      workItem
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/work-items/:id/rework - Trigger rework
router.post('/:id/rework', checkPermission('canTriggerRework'), async (req, res, next) => {
  try {
    const { justification, expectedVersion } = req.body;
    
    if (!justification || justification.trim() === '') {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Rework justification is required'
      });
    }
    
    const workItem = await WorkItem.findById(req.params.id);
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    // Optimistic locking
    if (expectedVersion !== undefined && workItem.version !== expectedVersion) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Work item has been modified by another user. Please refresh and try again.',
        currentVersion: workItem.version
      });
    }
    
    if (workItem.isBlocked()) {
      return res.status(400).json({
        error: 'Invalid Operation',
        message: 'Cannot trigger rework on a blocked work item'
      });
    }
    
    if (workItem.state === STATES.COMPLETED) {
      return res.status(400).json({
        error: 'Invalid Operation',
        message: 'Cannot trigger rework on a completed work item'
      });
    }
    
    if (workItem.state === STATES.CREATED) {
      return res.status(400).json({
        error: 'Invalid Operation',
        message: 'Cannot trigger rework on a work item that has not started'
      });
    }
    
    const fromState = workItem.state;
    workItem.previousState = fromState;
    workItem.state = STATES.REWORK;
    workItem.reworkJustification = justification;
    workItem.version += 1;
    
    workItem.addHistoryEntry('rework', req.userId, {
      fromState,
      toState: STATES.REWORK,
      reason: justification
    });
    
    await workItem.save();
    await workItem.populate('assignedTo', 'name email role');
    await workItem.populate('createdBy', 'name email role');
    
    res.json({
      message: 'Work item sent to rework',
      workItem
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/work-items/:id/history - Get work item history
router.get('/:id/history', async (req, res, next) => {
  try {
    const workItem = await WorkItem.findById(req.params.id)
      .select('history title state')
      .populate('history.performedBy', 'name email');
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    res.json({
      title: workItem.title,
      currentState: workItem.state,
      history: workItem.history.sort((a, b) => b.performedAt - a.performedAt)
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/work-items/:id - Delete work item (Admin only)
router.delete('/:id', checkPermission('canDeleteWorkItem'), async (req, res, next) => {
  try {
    const workItem = await WorkItem.findByIdAndDelete(req.params.id);
    
    if (!workItem) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Work item not found'
      });
    }
    
    res.json({
      message: 'Work item deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
