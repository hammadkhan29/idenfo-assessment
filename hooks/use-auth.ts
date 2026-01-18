'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { authApi, ApiError } from '@/lib/api';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: Record<string, boolean>;
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

export function useAuth() {
  const router = useRouter();
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
    error: null,
  });

  // Use SWR to fetch and cache the current user
  const { data, error, mutate, isValidating } = useSWR(
    typeof window !== 'undefined' && localStorage.getItem('token')
      ? 'auth/me'
      : null,
    async () => {
      const result = await authApi.getMe();
      return result.user;
    },
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
      onError: (err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          localStorage.removeItem('token');
        }
      },
    }
  );

  // Update auth state when SWR data changes
  useEffect(() => {
    if (isValidating && !data) {
      setAuthState((prev) => ({ ...prev, isLoading: true }));
      return;
    }

    if (error) {
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: error.message || 'Authentication failed',
      });
      return;
    }

    if (data) {
      setAuthState({
        user: data,
        isLoading: false,
        isAuthenticated: true,
        error: null,
      });
    } else if (typeof window !== 'undefined' && !localStorage.getItem('token')) {
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
    }
  }, [data, error, isValidating]);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        setAuthState((prev) => ({ ...prev, isLoading: true, error: null }));
        const result = await authApi.login(email, password);

        // Store token
        localStorage.setItem('token', result.token);

        // Update state and SWR cache
        setAuthState({
          user: result.user,
          isLoading: false,
          isAuthenticated: true,
          error: null,
        });

        await mutate(result.user, false);
        router.push('/dashboard');
        return { success: true };
      } catch (err) {
        const errorMessage =
          err instanceof ApiError
            ? err.message
            : 'Login failed. Please try again.';

        setAuthState((prev) => ({
          ...prev,
          isLoading: false,
          error: errorMessage,
        }));

        return { success: false, error: errorMessage };
      }
    },
    [mutate, router]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout errors
    } finally {
      localStorage.removeItem('token');
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
      await mutate(null, false);
      router.push('/login');
    }
  }, [mutate, router]);

  const checkPermission = useCallback(
    (permission: string): boolean => {
      if (!authState.user?.permissions) return false;
      return authState.user.permissions[permission] === true;
    },
    [authState.user]
  );

  const hasRole = useCallback(
    (...roles: string[]): boolean => {
      if (!authState.user?.role) return false;
      return roles.includes(authState.user.role);
    },
    [authState.user]
  );

  return {
    ...authState,
    login,
    logout,
    checkPermission,
    hasRole,
    refreshUser: () => mutate(),
  };
}
