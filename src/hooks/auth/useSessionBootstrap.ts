import { useEffect } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { loginSuccess, setBootstrapped, type UserData } from '@/store/slices/authSlice';
import { purgeSession } from '@/store/purgeSession';
import { getData, STORAGE_KEYS } from '@/utils/storageUtils';
import { isMockToken } from '@/mocks/auth';
export function useSessionBootstrap() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [token, refreshToken, userData] = await Promise.all([getData<string>(STORAGE_KEYS.userToken), getData<string>(STORAGE_KEYS.userRefreshToken), getData<UserData>(STORAGE_KEYS.userData)]);
        if (cancelled) return;
        if (token && userData && !isMockToken(token)) dispatch(loginSuccess({ token, refreshToken: refreshToken ?? '', userData }));
        else await purgeSession();
      } catch { await purgeSession(); }
      finally { if (!cancelled) dispatch(setBootstrapped()); }
    })();
    return () => { cancelled = true; };
  }, [dispatch]);
}
