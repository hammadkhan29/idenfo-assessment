const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },
  role: {
    type: String,
    enum: {
      values: ['Admin', 'Reviewer', 'Operator'],
      message: 'Role must be Admin, Reviewer, or Operator'
    },
    default: 'Operator'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Get permissions based on role
userSchema.methods.getPermissions = function() {
  const permissions = {
    Admin: {
      canCreateWorkItem: true,
      canUpdateWorkItem: true,
      canDeleteWorkItem: true,
      canTransitionState: true,
      canBlock: true,
      canUnblock: true,
      canTriggerRework: true,
      canApprove: true,
      canViewAllWorkItems: true,
      canManageUsers: true
    },
    Reviewer: {
      canCreateWorkItem: false,
      canUpdateWorkItem: true,
      canDeleteWorkItem: false,
      canTransitionState: true,
      canBlock: true,
      canUnblock: true,
      canTriggerRework: true,
      canApprove: true,
      canViewAllWorkItems: true,
      canManageUsers: false
    },
    Operator: {
      canCreateWorkItem: true,
      canUpdateWorkItem: true,
      canDeleteWorkItem: false,
      canTransitionState: true,
      canBlock: false,
      canUnblock: false,
      canTriggerRework: false,
      canApprove: false,
      canViewAllWorkItems: false,
      canManageUsers: false
    }
  };
  
  return permissions[this.role] || permissions.Operator;
};

module.exports = mongoose.model('User', userSchema);
