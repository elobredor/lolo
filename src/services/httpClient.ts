import axios, { create, type AxiosRequestConfig } from 'axios';
import { ApiError } from './ApiError';
import { identityProvider } from './identityProvider';

import {
	recordFlowEvent,
	sanitizeDiagnosticValue,
} from '@/diagnostics/flowLogger';
import { isMockToken } from '@/mocks/auth';
import { BASE_URL_API, REQUEST_TIMEOUT } from '@/services/constants';
import { store } from '@/store';
import { purgeSession } from '@/store/purgeSession';
import { tokensRefreshed } from '@/store/slices/authSlice';
import { getData, setData, STORAGE_KEYS } from '@/utils/storageUtils';

export const httpClient = create({
	baseURL: BASE_URL_API,
	timeout: REQUEST_TIMEOUT,
});

const MOCK_SESSION_MESSAGE = 'Modo exploración: esta acción necesita una cuenta.';

interface FlowRequestContext {
	id:        string;
	startedAt: number;
	flowId:    string | null;
	screen:    string | null;
}

type DiagnosticAxiosConfig = AxiosRequestConfig & {
	_flowRequest?: FlowRequestContext;
	_sessionRevision?: number;
};

function currentFlowContext(): Pick<FlowRequestContext, 'flowId' | 'screen'> {
	const reportFlow = store.getState().reportFlow;
	return {
		flowId: reportFlow.flowId,
		screen: reportFlow.currentScreen,
	};
}

function summarizeBody(data: unknown): unknown {
	if (typeof FormData !== 'undefined' && data instanceof FormData) {
		return { type: 'FormData', note: 'Contenido binario omitido' };
	}
	return sanitizeDiagnosticValue(data);
}

function interactionIdFrom(headers: unknown): string | null {
	if (!headers || typeof headers !== 'object') return null;
	const candidate = headers as {
		get?: (name: string) => unknown;
		[key: string]: unknown;
	};
	const value =
		candidate.get?.('x-interaction-id') ??
		candidate['x-interaction-id'] ??
		candidate['X-Interaction-Id'];
	return typeof value === 'string' ? value : null;
}

// ── Request: inject Bearer token ──────────────────────────────────────────────

httpClient.interceptors.request.use(async (config) => {
	const revision = store.getState().auth.sessionRevision;
	const token = await getData<string>(STORAGE_KEYS.userToken);
	if (revision !== store.getState().auth.sessionRevision) throw new ApiError('La sesión cambió. Vuelve a intentar.', 401, 'SESSION_CHANGED');
	if (isMockToken(token) && !['get', 'head', 'options'].includes(config.method?.toLowerCase() ?? 'get')) {
		throw new ApiError(MOCK_SESSION_MESSAGE, 401, 'ACCOUNT_REQUIRED');
	}

	// Un token de exploración no es válido para el backend: mandarlo garantiza
	// un 401 y, con él, el cierre de la sesión de exploración.
	if (token && !isMockToken(token)) {
		config.headers.Authorization = `Bearer ${token}`;
	}
	const context = currentFlowContext();
	const diagnosticConfig = config as DiagnosticAxiosConfig;
	diagnosticConfig._sessionRevision = revision;
	diagnosticConfig._flowRequest = {
		id:        `request-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
		startedAt: Date.now(),
		...context,
	};
	recordFlowEvent({
		kind:   'network',
		name:   'http_request_started',
		flowId: context.flowId,
		screen: context.screen,
		details: {
			requestId: diagnosticConfig._flowRequest.id,
			method:    config.method?.toUpperCase() ?? 'GET',
			url:       config.url,
			baseURL:   config.baseURL,
			params:    sanitizeDiagnosticValue(config.params),
			body:      summarizeBody(config.data),
		},
	});
	return config;
});

// ── Response: refresh + retry on 401 ─────────────────────────────────────────

let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (err: unknown) => void }[] = [];

function processQueue(error: unknown, token: string | null): void {
	failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
	failedQueue = [];
}

httpClient.interceptors.response.use(
	(response) => {
		if ((response.config as DiagnosticAxiosConfig)._sessionRevision !== store.getState().auth.sessionRevision) {
			return Promise.reject(new ApiError('La sesión cambió. Actualiza para continuar.', 401, 'SESSION_CHANGED'));
		}
		const context = (response.config as DiagnosticAxiosConfig)._flowRequest;
		const current = currentFlowContext();
		recordFlowEvent({
			kind:   'network',
			name:   'http_request_succeeded',
			flowId: context?.flowId ?? current.flowId,
			screen: context?.screen ?? current.screen,
			details: {
				requestId:          context?.id ?? null,
				method:             response.config.method?.toUpperCase() ?? 'GET',
				url:                response.config.url,
				status:             response.status,
				durationMs:         context ? Date.now() - context.startedAt : null,
				backendInteractionId: interactionIdFrom(response.headers),
				response:           sanitizeDiagnosticValue(response.data),
			},
		});
		return response;
	},
	async (error) => {
		if (error instanceof ApiError) return Promise.reject(error);
		if (error.config && (error.config as DiagnosticAxiosConfig)._sessionRevision !== store.getState().auth.sessionRevision) {
			return Promise.reject(new ApiError('La sesión cambió. Actualiza para continuar.', 401, 'SESSION_CHANGED'));
		}
		const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
		const context = (error.config as DiagnosticAxiosConfig | undefined)?._flowRequest;
		const current = currentFlowContext();
		recordFlowEvent({
			kind:   'network',
			name:   'http_request_failed',
			flowId: context?.flowId ?? current.flowId,
			screen: context?.screen ?? current.screen,
			details: {
				requestId:          context?.id ?? null,
				method:             error.config?.method?.toUpperCase() ?? 'UNKNOWN',
				url:                error.config?.url ?? null,
				status:             error.response?.status ?? null,
				code:               error.code ?? null,
				message:            error.message ?? null,
				durationMs:         context ? Date.now() - context.startedAt : null,
				willAttemptRefresh: error.response?.status === 401 && !originalRequest?._retry,
				backendInteractionId: interactionIdFrom(error.response?.headers),
				response:           sanitizeDiagnosticValue(error.response?.data),
			},
		});

		// Sesión de exploración: no hay nada que refrescar y no debe cerrarse
		// la sesión. Se rechaza con un mensaje que el usuario pueda entender.
		if (error.response?.status === 401 && store.getState().auth.isMockSession) {
			const mockError = new Error(MOCK_SESSION_MESSAGE) as Error & { status?: number };
			mockError.status = 401;
			return Promise.reject(mockError);
		}

		if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !originalRequest.url?.startsWith('/auth/') && store.getState().auth.isAuthenticated) {
			const sessionAtStart = store.getState().auth.token;
			// ── Queue concurrent requests while a refresh is in flight ──────────
			if (isRefreshing) {
				originalRequest._retry = true;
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
				const res = identityProvider ? { data: { data: await identityProvider.refresh(refreshToken) } } : await axios.post(
					`${BASE_URL_API}/auth/refresh`,
					{ refreshToken },
					{ timeout: REQUEST_TIMEOUT },
				);

				const { accessToken, refreshToken: newRefresh } = res.data.data as {
					accessToken: string;
					refreshToken: string;
				};
				if (store.getState().auth.token !== sessionAtStart) throw new ApiError('La sesión cambió. Vuelve a intentar.', 401, 'SESSION_CHANGED');

				await setData(STORAGE_KEYS.userToken, accessToken);
				await setData(STORAGE_KEYS.userRefreshToken, newRefresh);

				// Antes de liberar la cola: `useSocket` observa `auth.token` y sin
				// esto el socket se queda reconectando con el JWT vencido.
				store.dispatch(tokensRefreshed({
					token:        accessToken,
					refreshToken: newRefresh,
				}));

				processQueue(null, accessToken);

				originalRequest.headers = {
					...originalRequest.headers,
					Authorization: `Bearer ${accessToken}`,
				};
				return httpClient(originalRequest);
			} catch (refreshError) {
				processQueue(refreshError, null);
				if (store.getState().auth.token === sessionAtStart) await purgeSession();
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

		const normalized = new ApiError(message, error.response?.status, error.response?.data?.error, error.response?.data?.details, error.response?.data?.requestId);
		return Promise.reject(normalized);
	},
);
