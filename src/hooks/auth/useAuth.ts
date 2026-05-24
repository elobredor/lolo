import { useCallback } from 'react';

import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
	clearAuthError,
	loginFailure,
	loginStart,
	loginSuccess,
	logout as logoutAction,
	type UserData,
} from '@/store/slices/authSlice';
import { removeData, setData, STORAGE_KEYS } from '@/utils/storageUtils';
import { clearAllThreads } from '@/store/slices/chatSlice';
import {
	MOCK_EXPLORER_REFRESH_TOKEN,
	MOCK_EXPLORER_TOKEN,
	MOCK_EXPLORER_USER,
} from '@/mocks/auth';
import { authApi } from '@/services/api/auth';

interface LoginInput {
	email: string;
	password: string;
}

/**
 * Hook de autenticación.
 *
 * Por ahora hace **fake auth**: cualquier email+password no vacíos
 * devuelven un userData de prueba. Cuando tengas backend, reemplaza
 * el bloque marcado con `// TODO: backend` por una llamada a
 * `api.auth.login({ email, password })`.
 */
export function useAuth() {
	const dispatch = useAppDispatch();
	const { userData, token, isAuthenticated, loading, error } = useAppSelector(
		(s) => s.auth,
	);

	const clearError = useCallback(() => {
		dispatch(clearAuthError());
	}, [dispatch]);

	const login = useCallback(
		async ({ email, password }: LoginInput) => {
			dispatch(loginStart());
			try {
				if (!email.trim() || !password.trim()) {
					throw new Error('Email y contraseña son obligatorios');
				}

				const res = await authApi.login({ email: email.trim(), password });
				const { accessToken, refreshToken } = res.data.data;

				await setData(STORAGE_KEYS.userToken,        accessToken);
				await setData(STORAGE_KEYS.userRefreshToken, refreshToken);

				const meRes = await authApi.me();
				const userData: UserData = (meRes.data as any).data ?? meRes.data;

				await setData(STORAGE_KEYS.userData, userData);
				dispatch(loginSuccess({ userData, token: accessToken, refreshToken }));
				return userData;
			} catch (err: any) {
				const msg =
					err?.response?.data?.message ||
					err?.message ||
					'Error al iniciar sesión';
				dispatch(loginFailure(msg));
				throw new Error(msg);
			}
		},
		[dispatch],
	);

	const loginWithMockData = useCallback(async () => {
		dispatch(loginStart());
		try {
			await new Promise((resolve) => setTimeout(resolve, 200));

			await setData(STORAGE_KEYS.userToken,        MOCK_EXPLORER_TOKEN);
			await setData(STORAGE_KEYS.userRefreshToken, MOCK_EXPLORER_REFRESH_TOKEN);
			await setData(STORAGE_KEYS.userData,         MOCK_EXPLORER_USER);

			dispatch(
				loginSuccess({
					userData:      MOCK_EXPLORER_USER,
					token:         MOCK_EXPLORER_TOKEN,
					refreshToken:  MOCK_EXPLORER_REFRESH_TOKEN,
					isMockSession: true,
				}),
			);
			return MOCK_EXPLORER_USER;
		} catch (err: unknown) {
			const msg = err instanceof Error ? err.message : 'Error al entrar en modo exploración';
			dispatch(loginFailure(msg));
			throw new Error(msg);
		}
	}, [dispatch]);

	const logout = useCallback(async () => {
		try { await authApi.logout(); } catch { /* best-effort */ }
		await removeData(STORAGE_KEYS.userToken);
		await removeData(STORAGE_KEYS.userRefreshToken);
		await removeData(STORAGE_KEYS.userData);
		dispatch(clearAllThreads());
		dispatch(logoutAction());
	}, [dispatch]);

	return {
		userData,
		token,
		isAuthenticated,
		loading,
		error,
		login,
		loginWithMockData,
		logout,
		clearError,
	};
}
