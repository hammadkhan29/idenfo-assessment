# Idenfo - Work Item Lifecycle Management System

A full-stack internal web application for operations teams to manage work items through a defined lifecycle with role-based access control.

## Overview

This system allows teams to:
- Create and manage work items with full audit trails
- Move items through a defined lifecycle (Created → In Progress → Review → Approved → Completed)
- Block items when issues arise and send them back for rework
- Control access based on user roles (Admin, Reviewer, Operator)

## Tech Stack

### Frontend
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components
- **State Management**: SWR for data fetching and caching
- **Authentication**: JWT stored in localStorage

### Backend
- **Framework**: Express.js
- **Language**: JavaScript
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT with bcryptjs password hashing

## Project Structure

```
/
├── app/                    # Next.js frontend
│   ├── (dashboard)/       # Protected dashboard routes
│   │   ├── dashboard/     # Main dashboard
│   │   ├── work-items/    # Work item management
│   │   └── users/         # User management (Admin only)
│   ├── login/             # Login page
│   └── page.tsx           # Home redirect
├── components/            # React components
├── hooks/                 # Custom React hooks
├── lib/                   # Utilities and API client
└── backend/               # Express.js backend
    ├── models/            # Mongoose schemas
    ├── routes/            # API route handlers
    ├── middleware/        # Auth middleware
    └── scripts/           # Database seeding
```

## Setup Instructions

### 1. Backend Setup

```bash
# Navigate to backend
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env with your MongoDB Atlas connection string
# MONGODB_URI=mongodb+srv://...
# JWT_SECRET=your-secure-secret

# Seed the database
npm run seed

# Start the server
npm run dev
```

The backend will run on `http://localhost:5000`

### 2. Frontend Setup

1. Set the environment variable `NEXT_PUBLIC_API_URL=http://localhost:5000/api`
2. The frontend will automatically connect to your backend

### 3. Running Locally

```bash
# Install frontend dependencies
npm install

# Start the frontend
npm run dev
```

The frontend will run on `http://localhost:3000`

## Key Design Decisions

### Authentication
- **JWT-based**: Stateless authentication using JSON Web Tokens
- **No React Context**: Auth state managed via SWR hook for consistency
- **HTTP-only cookies**: Backend sets secure cookies alongside the token response

### Authorization
- **Server-side enforcement**: All permission checks happen on the backend
- **Frontend reflection**: UI shows/hides actions based on permissions but backend is authoritative

### State Machine
- **Strict transitions**: Only valid state transitions are allowed
- **Blocked state**: Special state that prevents any forward progress
- **Rework flow**: Requires justification and is tracked in history

### Concurrency Control
- **Optimistic locking**: Version numbers prevent lost updates
- **Conflict detection**: Clear error messages when concurrent edits occur

### Audit Trail
- **Complete history**: Every action is recorded with timestamp and user
- **Immutable**: History entries cannot be modified or deleted

## Role Definitions

| Permission | Admin | Reviewer | Operator |
|------------|-------|----------|----------|
| View all work items | Yes | Yes | No (own only) |
| Create work items | Yes | No | Yes |
| Update work items | Yes | Yes | Yes |
| Transition states | Yes | Yes | Yes |
| Approve items | Yes | Yes | No |
| Block/Unblock | Yes | Yes | No |
| Trigger rework | Yes | Yes | No |
| Delete work items | Yes | No | No |
| Manage users | Yes | No | No |

## Test Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@example.com | admin123 |
| Reviewer | reviewer@example.com | reviewer123 |
| Operator | operator@example.com | operator123 |

## API Documentation

See [backend/README.md](backend/README.md) for complete API documentation.

## Known Limitations

1. **No real-time updates**: Changes by other users require manual refresh
2. **No file attachments**: Work items are text-only

## Assumptions

1. Users have stable internet connectivity
2. Work items progress forward (no backtracking except via rework)
3. One user per email address
4. All users are internal (no public registration)
5. MongoDB Atlas provides adequate performance and reliability

## Security Considerations

1. Passwords hashed with bcryptjs (12 salt rounds)
2. JWT tokens expire after 24 hours
3. CORS configured for specific frontend origin
4. All protected routes require valid JWT
5. Role permissions enforced server-side
6. Input validation on all endpoints
