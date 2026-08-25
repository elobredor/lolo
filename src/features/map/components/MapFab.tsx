import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withSequence,
	withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { tokens } from '@/theme/tokens';

interface MapFabProps {
	onReport: () => void;
	onRecenter?: () => void;
	onRefresh?: () => void;
}


export function MapFab({ onReport, onRecenter, onRefresh }: MapFabProps) {
	const insets = useSafeAreaInsets();
	const rotation = useSharedValue(0);

	useEffect(() => {
		rotation.value = withRepeat(
			withSequence(
				withTiming(0, { duration: 3150 }),
				withTiming(-7, { duration: 105 }),
				withTiming(7, { duration: 105 }),
				withTiming(-3, { duration: 105 }),
				withTiming(0, { duration: 35 }),
			),
			-1,
			false,
		);
	}, [rotation]);

	const fabWiggleStyle = useAnimatedStyle(() => ({
		transform: [{ rotate: `${rotation.value}deg` }],
	}));

	return (
		<View style={[styles.wrap, { bottom: insets.bottom + 24 }]}>
			<View style={styles.sideActions}>
				<Pressable style={styles.smallBtn} onPress={onRecenter}>
					<Icon name="location" size={20} color={tokens.color.primary} />
				</Pressable>
				<Pressable style={styles.smallBtn} onPress={onRefresh}>
					<Icon name="layers" size={20} color={tokens.color.text} />
				</Pressable>
			</View>
			<Animated.View style={fabWiggleStyle}>
				<Pressable style={styles.fab} onPress={onReport}>
					<Icon name="plus" size={28} color="#fff" sw={3} />
				</Pressable>
			</Animated.View>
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
