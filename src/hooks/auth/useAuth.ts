import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuthError, loginFailure, loginStart, loginSuccess } from '@/store/slices/authSlice';
import { purgeSession } from '@/store/purgeSession';
import { setData, STORAGE_KEYS } from '@/utils/storageUtils';
import { MOCK_EXPLORER_REFRESH_TOKEN, MOCK_EXPLORER_TOKEN, MOCK_EXPLORER_USER } from '@/mocks/auth';
import { authApi } from '@/services/api/auth';
import { identityProvider } from '@/services/identityProvider';

export function useAuth() {
  const dispatch = useAppDispatch();
  const state = useAppSelector(s => s.auth);
  const clearError = useCallback(() => { dispatch(clearAuthError()); }, [dispatch]);
  const login = useCallback(async () => {
    dispatch(loginStart());
    try {
      if (!identityProvider) throw new Error('El inicio de sesión estará disponible cuando se configure el proveedor de identidad.');
      const session = await identityProvider.signIn();
      await setData(STORAGE_KEYS.userToken, session.accessToken);
      await setData(STORAGE_KEYS.userRefreshToken, session.refreshToken);
      const { data: { data: account } } = await authApi.me();
      const userData = { ...account, id: String(account.id), email: account.email ?? '' };
      await setData(STORAGE_KEYS.userData, userData);
      dispatch(loginSuccess({ userData, token: session.accessToken, refreshToken: session.refreshToken }));
    } catch (err) {
      await purgeSession();
      const message = err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      dispatch(loginFailure(message)); throw new Error(message);
    }
  }, [dispatch]);
  const loginWithMockData = useCallback(async () => {
    await purgeSession();
    await setData(STORAGE_KEYS.userToken, MOCK_EXPLORER_TOKEN);
    await setData(STORAGE_KEYS.userRefreshToken, MOCK_EXPLORER_REFRESH_TOKEN);
    await setData(STORAGE_KEYS.userData, MOCK_EXPLORER_USER);
    dispatch(loginSuccess({ userData: MOCK_EXPLORER_USER, token: MOCK_EXPLORER_TOKEN, refreshToken: MOCK_EXPLORER_REFRESH_TOKEN, isMockSession: true }));
  }, [dispatch]);
  const logout = useCallback(async () => {
    try { if (!state.isMockSession) await authApi.logout(); } finally { await purgeSession(); }
  }, [state.isMockSession]);
  return { ...state, login, loginWithMockData, logout, clearError, providerLabel: identityProvider?.label ?? null };
}
