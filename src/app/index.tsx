import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { isMockToken } from '@/mocks/auth';
import { useAppDispatch } from '@/store/hooks';
import { purgeSession } from '@/store/purgeSession';
import { loginSuccess, setBootstrapped, type UserData } from '@/store/slices/authSlice';
import { getData, STORAGE_KEYS } from '@/utils/storageUtils';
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

				const isStaleMock = isMockToken(token);

				if (token && userData && !isStaleMock) {
					// Real session — hydrate store
					dispatch(loginSuccess({
						userData,
						token,
						refreshToken: refreshToken ?? '',
					}));
				} else if (isStaleMock) {
					// Sesión mock vieja — se purga para que el guard mande al login.
					// `clearAll()` borraba TODO AsyncStorage, incluidas las claves
					// `persist:*`, y encima después de que redux-persist ya había
					// rehidratado: la primera acción volvía a escribirlas.
					await purgeSession();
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
