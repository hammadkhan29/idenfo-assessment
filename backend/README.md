# Work Item Lifecycle Management System - Backend

Express.js backend API for the Work Item Lifecycle Management System.

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcryptjs

## Setup Instructions

### Prerequisites

- Node.js 18+
- MongoDB Atlas account (or local MongoDB installation)

### Installation

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```

4. Configure your environment variables:
   ```env
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/workitem-lifecycle
   JWT_SECRET=your-secure-random-secret-key
   JWT_EXPIRES_IN=24h
   PORT=5000
   FRONTEND_URL=http://localhost:3000
   ```

5. Seed the database with test data:
   ```bash
   npm run seed
   ```

6. Start the server:
   ```bash
   # Development (with hot reload)
   npm run dev
   
   # Production
   npm start
   ```

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/logout` | User logout |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/register` | Register new user |

### Work Items

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/work-items` | List work items |
| GET | `/api/work-items/:id` | Get single work item |
| GET | `/api/work-items/states` | Get valid states and transitions |
| POST | `/api/work-items` | Create work item |
| PUT | `/api/work-items/:id` | Update work item |
| POST | `/api/work-items/:id/transition` | Transition state |
| POST | `/api/work-items/:id/block` | Block work item |
| POST | `/api/work-items/:id/unblock` | Unblock work item |
| POST | `/api/work-items/:id/rework` | Trigger rework |
| GET | `/api/work-items/:id/history` | Get history |
| DELETE | `/api/work-items/:id` | Delete work item |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | List all users (Admin) |
| GET | `/api/users/assignable` | Get assignable users |
| GET | `/api/users/:id` | Get single user (Admin) |
| PUT | `/api/users/:id` | Update user (Admin) |
| DELETE | `/api/users/:id` | Delete user (Admin) |

## Role Definitions & Permissions

### Admin
- Full access to all features
- Can manage users (create, update, delete)
- Can view all work items
- Can approve work items
- Can block/unblock and trigger rework

### Reviewer
- Can view all work items
- Can update work items
- Can transition states (including approval)
- Can block/unblock and trigger rework
- Cannot manage users or delete work items

### Operator
- Can create work items
- Can update work items
- Can transition states (except approval)
- Can only view own work items or assigned items
- Cannot block/unblock or trigger rework

## Work Item Lifecycle States

```
Created → In Progress → Review → Approved → Completed
    ↓          ↓          ↓          ↓
    └──────────┴──────────┴──────────┴──→ Blocked
    
In Progress, Review, Approved → Rework → In Progress
```

### State Transition Rules

| From State | Allowed Transitions |
|------------|---------------------|
| Created | In Progress, Blocked |
| In Progress | Review, Blocked, Rework |
| Review | Approved, In Progress, Blocked, Rework |
| Approved | Completed, Blocked, Rework |
| Completed | (Terminal state) |
| Blocked | (Unblock returns to previous state) |
| Rework | In Progress, Blocked |

## Concurrency Control

The system uses optimistic locking via a `version` field on work items:
- Each modification increments the version number
- Clients should send `expectedVersion` with update requests
- If versions mismatch, the server returns HTTP 409 Conflict

## Test Accounts

After running the seed script:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@example.com | admin123 |
| Reviewer | reviewer@example.com | reviewer123 |
| Operator | operator@example.com | operator123 |

## Known Limitations

1. No email verification for user registration
2. No password reset functionality
3. No real-time updates (polling required)
4. Single MongoDB connection (no replica set failover)

## Assumptions

1. MongoDB Atlas provides sufficient uptime for this application
2. JWT tokens are stored securely on the client side
3. All API communication happens over HTTPS in production
4. The 24-hour token expiry is acceptable for this use case
