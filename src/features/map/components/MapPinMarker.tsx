import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withTiming,
} from 'react-native-reanimated';

import { tokens } from '@/theme/tokens';
import type { RescueCase } from '@/types/case';

interface MapPinMarkerProps {
	caseItem: RescueCase;
	selected: boolean;
}

export function MapPinMarker({ caseItem, selected }: MapPinMarkerProps) {
	const isCritical = caseItem.critical ?? caseItem.urgency === 'critico';
	const size = selected ? 56 : 44;
	const pinColor = isCritical ? tokens.color.danger : tokens.color.primary;
	const pulse = useSharedValue(0.35);

	useEffect(() => {
		if (!isCritical) return;
		pulse.value = withRepeat(withTiming(0.08, { duration: 900, reduceMotion: ReduceMotion.Never }), -1, true);
	}, [isCritical, pulse]);

	const pulseStyle = useAnimatedStyle(() => ({
		opacity: pulse.value,
		transform: [{ scale: 1 + (0.35 - pulse.value) * 0.6 }],
	}));

	return (
		<View style={[styles.wrap, { width: size + 24, height: size + 24 }]}>
			{isCritical && (
				<Animated.View
					style={[
						styles.pulse,
						pulseStyle,
						{
							width: size + 18,
							height: size + 18,
							borderRadius: (size + 18) / 2,
							backgroundColor: pinColor,
						},
					]}
				/>
			)}
			<View
				style={[
					styles.pin,
					{
						width: size,
						height: size,
						borderRadius: size * 0.5,
						backgroundColor: pinColor,
					},
				]}
			>
				<Image
					source={{ uri: caseItem.photo }}
					style={{
						width: size - 14,
						height: size - 14,
						borderRadius: (size - 14) / 2,
						transform: [{ rotate: '-45deg' }],
					}}
					contentFit="cover"
				/>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrap: {
		alignItems: 'center',
		justifyContent: 'flex-end',
	},
	pulse: {
		position: 'absolute',
		bottom: 0,
	},
	pin: {
		borderWidth: 3,
		borderColor: '#fff',
		alignItems: 'center',
		justifyContent: 'center',
		transform: [{ rotate: '45deg' }],
		...tokens.shadow.sm,
	},
});
