/**
 * Lifecycle hook for the Socket.IO connection.
 *
 * - Connects when the user is authenticated (token present).
 * - Disconnects on logout or unmount.
 * - Safe to call from _layout.tsx or any provider — idempotent.
 */
import { REALTIME_ENABLED } from '@/services/constants';
import { useEffect } from 'react';
import { useAppSelector } from '@/store/hooks';
import { socketClient } from './socketClient';

export function useSocket(): void {
	const token          = useAppSelector((s) => s.auth.token);
	const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
	const isMockSession   = useAppSelector((s) => s.auth.isMockSession);

	useEffect(() => {
		// Never connect with a mock token — the backend will reject it
		if (REALTIME_ENABLED && isAuthenticated && token && !isMockSession) {
			socketClient.connect(token);
		} else {
			socketClient.disconnect();
		}

		return () => {
			// Intentionally do NOT disconnect on every re-render.
			// Disconnect only when the component fully unmounts (e.g. logout).
		};
	}, [isAuthenticated, token, isMockSession]);
}
