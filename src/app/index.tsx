import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAppDispatch } from '@/store/hooks';
import { loginSuccess, setBootstrapped, type UserData } from '@/store/slices/authSlice';
import { clearAll, getData, STORAGE_KEYS } from '@/utils/storageUtils';
import { tokens } from '@/theme/tokens';

/**
 * Bootstrap screen.
 *
 * Reads AsyncStorage once on cold start:
 * - Valid real token + userData  → hydrate store → setBootstrapped(true)
 *   AuthGuard in _layout.tsx will redirect to /(main)/home.
 * - Mock token or missing data   → clear storage → setBootstrapped(true)
 *   AuthGuard will redirect to /(auth)/login.
 * - No session                   → setBootstrapped(true)
 *   AuthGuard will redirect to /(auth)/login.
 */
const MOCK_TOKENS = ['mock-token-explorer', 'mock-refresh-explorer'];

export default function BootstrapScreen() {
	const dispatch = useAppDispatch();

	useEffect(() => {
		let cancelled = false;

		(async () => {
			try {
				const token        = await getData<string>(STORAGE_KEYS.userToken);
				const refreshToken = await getData<string>(STORAGE_KEYS.userRefreshToken);
				const userData     = await getData<UserData>(STORAGE_KEYS.userData);

				if (cancelled) return;

				const isMockToken = token ? MOCK_TOKENS.includes(token) : false;

				if (token && userData && !isMockToken) {
					// Real session — hydrate store
					dispatch(loginSuccess({
						userData,
						token,
						refreshToken: refreshToken ?? '',
					}));
				} else if (isMockToken) {
					// Stale mock session — wipe it so the guard sends to login
					await clearAll();
				}
				// No session: nothing to dispatch, guard handles redirect
			} finally {
				if (!cancelled) dispatch(setBootstrapped());
			}
		})();

		return () => { cancelled = true; };
	}, [dispatch]);

	return (
		<View style={styles.container}>
			<ActivityIndicator size="large" color={tokens.color.primary} />
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex:            1,
		alignItems:      'center',
		justifyContent:  'center',
		backgroundColor: tokens.color.bg,
	},
});
