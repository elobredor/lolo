import { httpClient } from '@/services/httpClient';

export interface LoginPayload    { email: string; password: string }
export interface RegisterPayload { name: string; email: string; password: string }
export interface AuthTokens      { accessToken: string; refreshToken: string }
export interface AuthResponse    { data: AuthTokens }

export const authApi = {
	login:    (p: LoginPayload)    => httpClient.post<AuthResponse>('/auth/login', p),
	register: (p: RegisterPayload) => httpClient.post<AuthResponse>('/auth/register', p),
	logout:   ()                   => httpClient.post('/auth/logout'),
	me:       ()                   => httpClient.get('/auth/me'),
	refresh:  (refreshToken: string) =>
		httpClient.post<AuthResponse>('/auth/refresh', { refreshToken }),
};
