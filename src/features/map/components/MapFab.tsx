import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { tokens } from '@/theme/tokens';

interface MapFabProps {
	onReport: () => void;
	onRecenter?: () => void;
}

export function MapFab({ onReport, onRecenter }: MapFabProps) {
	const insets = useSafeAreaInsets();

	return (
		<View style={[styles.wrap, { bottom: insets.bottom + 24 }]}>
			<View style={styles.sideActions}>
				<Pressable style={styles.smallBtn} onPress={onRecenter}>
					<Icon name="location" size={20} color={tokens.color.primary} />
				</Pressable>
				<Pressable style={styles.smallBtn}>
					<Icon name="layers" size={20} color={tokens.color.text} />
				</Pressable>
			</View>
			<Pressable style={styles.fab} onPress={onReport}>
				<Icon name="plus" size={28} color="#fff" sw={3} />
			</Pressable>
		</View>
	);
}

const styles = StyleSheet.create({
	wrap: {
		position: 'absolute',
		right: 16,
		alignItems: 'center',
		zIndex: 5,
	},
	sideActions: {
		gap: 10,
		marginBottom: 12,
	},
	smallBtn: {
		width: 48,
		height: 48,
		borderRadius: 24,
		backgroundColor: tokens.color.surface,
		alignItems: 'center',
		justifyContent: 'center',
		...tokens.shadow.sm,
	},
	fab: {
		width: 76,
		height: 76,
		borderRadius: 38,
		backgroundColor: tokens.color.primary,
		borderWidth: 4,
		borderColor: '#fff',
		alignItems: 'center',
		justifyContent: 'center',
		...tokens.shadow.md,
	},
});
