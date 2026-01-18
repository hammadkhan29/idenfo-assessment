const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface ApiOptions extends RequestInit {
  token?: string;
}

class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
  const { token, ...fetchOptions } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Add auth token if available
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  } else if (typeof window !== 'undefined') {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${storedToken}`;
    }
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.message || data.error || 'An error occurred',
      response.status,
      data
    );
  }

  return data as T;
}

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    request<{
      token: string;
      user: {
        id: string;
        email: string;
        name: string;
        role: string;
        permissions: Record<string, boolean>;
      };
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
    }),

  getMe: () =>
    request<{
      user: {
        id: string;
        email: string;
        name: string;
        role: string;
        permissions: Record<string, boolean>;
      };
    }>('/auth/me'),

  register: (email: string, password: string, name: string, role?: string) =>
    request<{
      token: string;
      user: {
        id: string;
        email: string;
        name: string;
        role: string;
        permissions: Record<string, boolean>;
      };
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, role }),
    }),
};

// Work Items API
export interface WorkItem {
  _id: string;
  title: string;
  description: string;
  state: string;
  previousState?: string;
  blockReason?: string;
  reworkJustification?: string;
  assignedTo?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
  createdBy: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
  history: Array<{
    _id: string;
    action: string;
    fromState?: string;
    toState?: string;
    reason?: string;
    changes?: Record<string, { from: string; to: string }>;
    performedBy: {
      _id: string;
      name: string;
      email: string;
    };
    performedAt: string;
  }>;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkItemsResponse {
  workItems: WorkItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export const workItemsApi = {
  list: (params?: {
    state?: string;
    assignedTo?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) => {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          searchParams.append(key, String(value));
        }
      });
    }
    const query = searchParams.toString();
    return request<WorkItemsResponse>(`/work-items${query ? `?${query}` : ''}`);
  },

  get: (id: string) => request<{ workItem: WorkItem }>(`/work-items/${id}`),

  getStates: () =>
    request<{
      states: Record<string, string>;
      transitions: Record<string, string[]>;
    }>('/work-items/states'),

  create: (data: { title: string; description: string; assignedTo?: string }) =>
    request<{ message: string; workItem: WorkItem }>('/work-items', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (
    id: string,
    data: {
      title?: string;
      description?: string;
      assignedTo?: string;
      expectedVersion?: number;
    }
  ) =>
    request<{ message: string; workItem: WorkItem }>(`/work-items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  transition: (id: string, newState: string, expectedVersion?: number) =>
    request<{ message: string; workItem: WorkItem }>(
      `/work-items/${id}/transition`,
      {
        method: 'POST',
        body: JSON.stringify({ newState, expectedVersion }),
      }
    ),

  block: (id: string, reason: string, expectedVersion?: number) =>
    request<{ message: string; workItem: WorkItem }>(`/work-items/${id}/block`, {
      method: 'POST',
      body: JSON.stringify({ reason, expectedVersion }),
    }),

  unblock: (id: string, expectedVersion?: number) =>
    request<{ message: string; workItem: WorkItem }>(
      `/work-items/${id}/unblock`,
      {
        method: 'POST',
        body: JSON.stringify({ expectedVersion }),
      }
    ),

  rework: (id: string, justification: string, expectedVersion?: number) =>
    request<{ message: string; workItem: WorkItem }>(
      `/work-items/${id}/rework`,
      {
        method: 'POST',
        body: JSON.stringify({ justification, expectedVersion }),
      }
    ),

  getHistory: (id: string) =>
    request<{
      title: string;
      currentState: string;
      history: WorkItem['history'];
    }>(`/work-items/${id}/history`),

  delete: (id: string) =>
    request<{ message: string }>(`/work-items/${id}`, {
      method: 'DELETE',
    }),
};

// Users API
export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export const usersApi = {
  list: () => request<{ users: User[] }>('/users'),

  getAssignable: () =>
    request<{
      users: Array<{ id: string; name: string; email: string; role: string }>;
    }>('/users/assignable'),

  get: (id: string) => request<{ user: User }>(`/users/${id}`),

  update: (id: string, data: { name?: string; role?: string; isActive?: boolean }) =>
    request<{ message: string; user: User }>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    request<{ message: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),
};

export { ApiError };
