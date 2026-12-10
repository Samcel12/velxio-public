import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { register, login, refreshToken, getCurrentUser, logout, TokenResponse, UserResponse } from '../services/authService';

interface AuthState {
  user: UserResponse | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  setAuth: (tokens: TokenResponse, user: UserResponse) => void;
  clearAuth: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  register: (email: string, username: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  checkAuth: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      setAuth: (tokens: TokenResponse, user: UserResponse) => {
        set({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          user,
          isAuthenticated: true,
          error: null,
        });
      },

      clearAuth: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          error: null,
        });
      },

      setLoading: (loading: boolean) => set({ isLoading: loading }),

      setError: (error: string | null) => set({ error }),

      register: async (email: string, username: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          const tokens = await register({ email, username, password });
          const user = await getCurrentUser();
          get().setAuth(tokens, user);
        } catch (error: any) {
          const message = error.response?.data?.detail || 'Registration failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      signIn: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          const tokens = await login({ email, password });
          const user = await getCurrentUser();
          get().setAuth(tokens, user);
        } catch (error: any) {
          const message = error.response?.data?.detail || 'Login failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      signOut: async () => {
        try {
          await logout();
        } catch {
          // Ignore logout errors
        } finally {
          get().clearAuth();
        }
      },

      checkAuth: async () => {
        const { refreshToken: storedRefreshToken, isAuthenticated } = get();
        if (!storedRefreshToken || isAuthenticated) return;

        set({ isLoading: true });
        try {
          const tokens = await refreshToken(storedRefreshToken);
          const user = await getCurrentUser();
          get().setAuth(tokens, user);
        } catch {
          get().clearAuth();
        } finally {
          set({ isLoading: false });
        }
      },

      refreshAccessToken: async () => {
        const { refreshToken: storedRefreshToken } = get();
        if (!storedRefreshToken) return;

        try {
          const tokens = await refreshToken(storedRefreshToken);
          set({
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
          });
        } catch {
          get().clearAuth();
          throw new Error('Session expired');
        }
      },
    }),
    {
      name: 'velxio-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);