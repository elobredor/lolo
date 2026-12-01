import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoloMark } from '@/brand/LoloMark';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/hooks/auth/useAuth';
import { tokens } from '@/theme/tokens';

const DOUBLE_TAP_MS = 400;

interface MapHeaderProps {
	activeCount: number;
}

export function MapHeader({ activeCount }: MapHeaderProps) {
	const insets = useSafeAreaInsets();
	const { logout } = useAuth();
	const lastTapRef = useRef(0);

	const handleLogoPress = useCallback(() => {
		const now = Date.now();
		if (now - lastTapRef.current < DOUBLE_TAP_MS) {
			lastTapRef.current = 0;
			void logout();
			return;
		}
		lastTapRef.current = now;
	}, [logout]);

	return (
		<LinearGradient
			colors={[tokens.color.bg, `${tokens.color.bg}00`]}
			style={[styles.wrap, { paddingTop: insets.top + 8 }]}
		>
			<View style={styles.row}>
				<Pressable onPress={handleLogoPress} hitSlop={8} accessibilityLabel="Logo Lolo">
					<LoloMark size={40} />
				</Pressable>
				<View style={styles.copy}>
					<Text style={styles.title}>lolo</Text>
					<View style={styles.subRow}>
						<Icon name="location" size={11} color={tokens.color.textSoft} />
						<Text style={styles.sub}>
							{activeCount} casos cerca de esta zona
						</Text>
					</View>
				</View>
				<Pressable style={styles.bellBtn} onPress={() => router.push('/(main)/account')} accessibilityLabel="Mi cuenta y mis casos">
					<Icon name="home" size={17} color={tokens.color.text} />

				</Pressable>
			</View>
		</LinearGradient>
	);
}

const styles = StyleSheet.create({
	wrap: {
		position: 'absolute',
		top: 0,
		left: 0,
		right: 0,
		paddingHorizontal: 14,
		paddingBottom: 14,
		zIndex: 3,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
	},
	copy: {
		flex: 1,
	},
	title: {
		fontFamily: tokens.font.head,
		fontSize: 18,
		color: tokens.color.text,
		letterSpacing: -0.5,
	},
	subRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
		marginTop: 2,
	},
	sub: {
		fontFamily: tokens.font.soft,
		fontSize: 11,
		color: tokens.color.textSoft,
	},
	bellBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: tokens.color.surface,
		alignItems: 'center',
		justifyContent: 'center',
		...tokens.shadow.sm,
	},
	bellDot: {
		position: 'absolute',
		top: 8,
		right: 8,
		width: 9,
		height: 9,
		borderRadius: 5,
		backgroundColor: tokens.color.danger,
		borderWidth: 2,
		borderColor: tokens.color.surface,
	},
});
