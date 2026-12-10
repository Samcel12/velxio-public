import axios from 'axios';
import { getApiBase } from '../lib/apiBase';

// baseURL is resolved on every request so a host (e.g. the Tauri desktop
// shell) can swap the backend port at runtime.
const api = axios.create({ withCredentials: true });
api.interceptors.request.use((config) => {
  config.baseURL = getApiBase();
  return config;
});

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface UserResponse {
  id: string;
  email: string;
  username: string;
  role: string;
  avatar_url: string | null;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface UserSearchResult {
  id: string;
  username: string;
  email: string;
  avatar_url: string | null;
}

export async function searchUsers(query: string): Promise<UserSearchResult[]> {
  const { data } = await api.get<UserSearchResult[]>('/auth/users/search', {
    params: { q: query },
  });
  return data;
}

export async function register(data: RegisterRequest): Promise<TokenResponse> {
  const { data: result } = await api.post<TokenResponse>('/auth/register', data);
  return result;
}

export async function login(data: LoginRequest): Promise<TokenResponse> {
  const { data: result } = await api.post<TokenResponse>('/auth/login', data);
  return result;
}

export async function refreshToken(refreshToken: string): Promise<TokenResponse> {
  const { data: result } = await api.post<TokenResponse>('/auth/refresh', { refresh_token: refreshToken });
  return result;
}

export async function getCurrentUser(): Promise<UserResponse> {
  const { data } = await api.get<UserResponse>('/auth/me');
  return data;
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await api.post('/auth/reset-password', { token, new_password: newPassword });
}