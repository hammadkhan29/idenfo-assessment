const mongoose = require('mongoose');
require('dotenv').config();

const User = require('../models/User');
const WorkItem = require('../models/WorkItem');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/workitem-lifecycle';

const seedUsers = [
  {
    email: 'admin@example.com',
    password: 'admin123',
    name: 'Admin User',
    role: 'Admin'
  },
  {
    email: 'reviewer@example.com',
    password: 'reviewer123',
    name: 'Reviewer User',
    role: 'Reviewer'
  },
  {
    email: 'operator@example.com',
    password: 'operator123',
    name: 'Operator User',
    role: 'Operator'
  }
];

async function seed() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    console.log('Clearing existing data...');
    await User.deleteMany({});
    await WorkItem.deleteMany({});

    // Create users
    console.log('Creating users...');
    const users = await User.create(seedUsers);
    console.log(`Created ${users.length} users`);

    // Create sample work items
    console.log('Creating sample work items...');
    const admin = users.find(u => u.role === 'Admin');
    const operator = users.find(u => u.role === 'Operator');

    const workItems = await WorkItem.create([
      {
        title: 'Implement User Authentication',
        description: 'Set up JWT-based authentication with secure password hashing and token management.',
        state: 'Completed',
        createdBy: admin._id,
        assignedTo: operator._id,
        history: [
          { action: 'created', toState: 'Created', performedBy: admin._id },
          { action: 'state_changed', fromState: 'Created', toState: 'In Progress', performedBy: admin._id },
          { action: 'state_changed', fromState: 'In Progress', toState: 'Review', performedBy: operator._id },
          { action: 'state_changed', fromState: 'Review', toState: 'Approved', performedBy: admin._id },
          { action: 'state_changed', fromState: 'Approved', toState: 'Completed', performedBy: admin._id }
        ]
      },
      {
        title: 'Design Database Schema',
        description: 'Create MongoDB schemas for users, work items, and history tracking with proper indexes.',
        state: 'Review',
        createdBy: admin._id,
        assignedTo: operator._id,
        history: [
          { action: 'created', toState: 'Created', performedBy: admin._id },
          { action: 'state_changed', fromState: 'Created', toState: 'In Progress', performedBy: operator._id },
          { action: 'state_changed', fromState: 'In Progress', toState: 'Review', performedBy: operator._id }
        ]
      },
      {
        title: 'Build Frontend Dashboard',
        description: 'Create a responsive dashboard with work item list, filters, and detailed views.',
        state: 'In Progress',
        createdBy: operator._id,
        assignedTo: operator._id,
        history: [
          { action: 'created', toState: 'Created', performedBy: operator._id },
          { action: 'state_changed', fromState: 'Created', toState: 'In Progress', performedBy: operator._id }
        ]
      },
      {
        title: 'Implement State Machine',
        description: 'Build the state transition logic with validation and proper error handling.',
        state: 'Blocked',
        previousState: 'In Progress',
        blockReason: 'Waiting for design approval from stakeholders',
        createdBy: admin._id,
        assignedTo: operator._id,
        history: [
          { action: 'created', toState: 'Created', performedBy: admin._id },
          { action: 'state_changed', fromState: 'Created', toState: 'In Progress', performedBy: operator._id },
          { action: 'blocked', fromState: 'In Progress', toState: 'Blocked', reason: 'Waiting for design approval from stakeholders', performedBy: admin._id }
        ]
      },
      {
        title: 'Add Role-Based Access Control',
        description: 'Implement RBAC with Admin, Reviewer, and Operator roles with distinct permissions.',
        state: 'Rework',
        previousState: 'Review',
        reworkJustification: 'Need to add more granular permission controls for the Reviewer role',
        createdBy: admin._id,
        history: [
          { action: 'created', toState: 'Created', performedBy: admin._id },
          { action: 'state_changed', fromState: 'Created', toState: 'In Progress', performedBy: admin._id },
          { action: 'state_changed', fromState: 'In Progress', toState: 'Review', performedBy: admin._id },
          { action: 'rework', fromState: 'Review', toState: 'Rework', reason: 'Need to add more granular permission controls for the Reviewer role', performedBy: admin._id }
        ]
      },
      {
        title: 'Write API Documentation',
        description: 'Document all REST endpoints with request/response examples and error codes.',
        state: 'Created',
        createdBy: operator._id,
        history: [
          { action: 'created', toState: 'Created', performedBy: operator._id }
        ]
      }
    ]);

    console.log(`Created ${workItems.length} work items`);

    console.log('\n=== Seed Complete ===');
    console.log('\nTest Accounts:');
    console.log('Admin:    admin@example.com / admin123');
    console.log('Reviewer: reviewer@example.com / reviewer123');
    console.log('Operator: operator@example.com / operator123');

    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
}

seed();
