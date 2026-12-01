import {
	Nunito_600SemiBold,
	Nunito_700Bold,
	Nunito_900Black,
	useFonts,
} from '@expo-google-fonts/nunito';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { router, Stack, useSegments, useGlobalSearchParams } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider as ReduxProvider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';

import { useSessionBootstrap } from '@/hooks/auth/useSessionBootstrap';
import { useAppSelector } from '@/store/hooks';
import { store, persistor } from '@/store';
import { ThemeProvider as LoloThemeProvider } from '@/theme/ThemeProvider';
import { NavigationDiagnostics } from '@/diagnostics/NavigationDiagnostics';

// Reactotron — conditional dev import
// eslint-disable-next-line @typescript-eslint/no-require-imports
if (__DEV__) require('../../ReactotronConfig');

SplashScreen.preventAutoHideAsync();

/**
 * Auth guard — reacts to Redux auth state changes.
 *
 * Waits for `bootstrapped = true` (set by index.tsx after AsyncStorage read).
 * Then:
 *   - index segment (bootstrap screen)  → redirect based on auth state
 *   - (main) + not authenticated        → /(auth)/login
 *   - (auth) + authenticated            → /(main)/home
 */
function AuthGuard() {
	const segments        = useSegments();
	const { returnTo } = useGlobalSearchParams<{ returnTo?: string }>();
	const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
	const isMockSession = useAppSelector((s) => s.auth.isMockSession);
	const bootstrapped    = useAppSelector((s) => s.auth.bootstrapped);

	useEffect(() => {
		if (!bootstrapped) return;

		const root    = segments[0] as string | undefined;
		const inMain  = root === '(main)';
		const inAuth  = root === '(auth)';
		const inIndex = !root || root === 'index';

		if (inIndex) {
			// Bootstrap screen — redirect once hydration is done
			router.replace(isAuthenticated ? '/(main)/home' : '/(auth)/login');
		} else if (!isAuthenticated && inMain) {
			router.replace('/(auth)/login');
		} else if (isAuthenticated && !isMockSession && inAuth) {
			router.replace(returnTo && /^\/posts\/[^/?#]+$/.test(returnTo) ? returnTo as '/(main)/home' : '/(main)/home');
		}
	}, [isAuthenticated, isMockSession, bootstrapped, segments, returnTo]);

	return null;
}

function RootLayoutInner() {
	useSessionBootstrap();
	const colorScheme = useColorScheme();
	const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black });

	useEffect(() => {
		if (fontsLoaded) SplashScreen.hideAsync();
	}, [fontsLoaded]);

	if (!fontsLoaded) return null;

	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<SafeAreaProvider>
				<LoloThemeProvider>
					<ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
						<AuthGuard />
						<NavigationDiagnostics />
						<Stack screenOptions={{ headerShown: false }}>
							<Stack.Screen name="index" />
							<Stack.Screen name="(auth)" />
							<Stack.Screen name="(main)" />
						</Stack>
						<StatusBar style="auto" />
					</ThemeProvider>
				</LoloThemeProvider>
			</SafeAreaProvider>
		</GestureHandlerRootView>
	);
}

export default function RootLayout() {
	return (
		<ReduxProvider store={store}>
			<PersistGate loading={null} persistor={persistor}>
				<RootLayoutInner />
			</PersistGate>
		</ReduxProvider>
	);
}
