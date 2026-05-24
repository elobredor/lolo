import axios, { type AxiosRequestConfig } from 'axios';

import { BASE_URL_API, REQUEST_TIMEOUT } from '@/services/constants';
import { store } from '@/store';
import { logout } from '@/store/slices/authSlice';
import { getData, removeData, setData, STORAGE_KEYS } from '@/utils/storageUtils';

export const httpClient = axios.create({
	baseURL: BASE_URL_API,
	timeout: REQUEST_TIMEOUT,
});

// ── Request: inject Bearer token ──────────────────────────────────────────────

httpClient.interceptors.request.use(async (config) => {
	const token = await getData<string>(STORAGE_KEYS.userToken);
	if (token) {
		config.headers.Authorization = `Bearer ${token}`;
	}
	return config;
});

// ── Response: refresh + retry on 401 ─────────────────────────────────────────

let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (err: unknown) => void }[] = [];

function processQueue(error: unknown, token: string | null): void {
	failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
	failedQueue = [];
}

async function forceLogout(): Promise<void> {
	await removeData(STORAGE_KEYS.userToken);
	await removeData(STORAGE_KEYS.userRefreshToken);
	await removeData(STORAGE_KEYS.userData);
	store.dispatch(logout());
}

httpClient.interceptors.response.use(
	(response) => response,
	async (error) => {
		const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

		if (error.response?.status === 401 && !originalRequest._retry) {
			// ── Queue concurrent requests while a refresh is in flight ──────────
			if (isRefreshing) {
				return new Promise<string>((resolve, reject) => {
					failedQueue.push({ resolve, reject });
				}).then((newToken) => {
					originalRequest.headers = {
						...originalRequest.headers,
						Authorization: `Bearer ${newToken}`,
					};
					return httpClient(originalRequest);
				});
			}

			originalRequest._retry = true;
			isRefreshing = true;

			try {
				const refreshToken = await getData<string>(STORAGE_KEYS.userRefreshToken);
				if (!refreshToken) throw new Error('no refresh token');

				// Use raw axios to avoid triggering this interceptor again
				const res = await axios.post(
					`${BASE_URL_API}/auth/refresh`,
					{ refreshToken },
					{ timeout: REQUEST_TIMEOUT },
				);

				const { accessToken, refreshToken: newRefresh } = res.data.data as {
					accessToken: string;
					refreshToken: string;
				};

				await setData(STORAGE_KEYS.userToken, accessToken);
				await setData(STORAGE_KEYS.userRefreshToken, newRefresh);

				processQueue(null, accessToken);

				originalRequest.headers = {
					...originalRequest.headers,
					Authorization: `Bearer ${accessToken}`,
				};
				return httpClient(originalRequest);
			} catch (refreshError) {
				processQueue(refreshError, null);
				await forceLogout();
				return Promise.reject(refreshError);
			} finally {
				isRefreshing = false;
			}
		}

		// ── Normalize error messages ──────────────────────────────────────────
		const message: string =
			error.response?.data?.message ??
			(error.code === 'ECONNABORTED'
				? 'La solicitud tardó demasiado. Intenta de nuevo.'
				: undefined) ??
			(!error.response ? 'Sin conexión. Verifica tu red.' : undefined) ??
			error.message ??
			'Ocurrió un error inesperado.';

		const normalized = new Error(message) as Error & { status?: number };
		if (error.response?.status) normalized.status = error.response.status;
		return Promise.reject(normalized);
	},
);
