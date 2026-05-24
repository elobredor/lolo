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
	caseItem:    RescueCase;
	selected:    boolean;
	onImageLoad?: () => void;
}

export function MapPinMarker({ caseItem, selected, onImageLoad }: MapPinMarkerProps) {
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

	const inner = size - 14;

	return (
		// collapsable={false} es necesario en Android para que react-native-maps
		// capture correctamente el snapshot del marker personalizado.
		<View collapsable={false} style={[styles.wrap, { width: size + 24, height: size + 24 }]}>
			{isCritical && (
				<Animated.View
					style={[
						styles.pulse,
						pulseStyle,
						{
							width:           size + 18,
							height:          size + 18,
							borderRadius:    (size + 18) / 2,
							backgroundColor: pinColor,
						},
					]}
				/>
			)}
			<View
				style={[
					styles.pin,
					{
						width:           size,
						height:          size,
						borderRadius:    size / 2,
						backgroundColor: pinColor,
					},
				]}
			>
				{caseItem.photo ? (
					<Image
						source={{ uri: caseItem.photo }}
						style={{ width: inner, height: inner, borderRadius: inner / 2 }}
						contentFit="cover"
						// onLoad dispara tracksViewChanges=false en PinMarker
						// solo cuando la imagen ya está pintada → pin visible en Android
						onLoad={onImageLoad}
					/>
				) : (
					<View
						style={{
							width:           inner,
							height:          inner,
							borderRadius:    inner / 2,
							backgroundColor: 'rgba(255,255,255,0.25)',
						}}
					/>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrap: {
		alignItems:     'center',
		justifyContent: 'flex-end',
	},
	pulse: {
		position: 'absolute',
		bottom:   0,
	},
	pin: {
		// Sin rotate — un círculo rotado sigue siendo un círculo, pero
		// el transform rompe el overflow/clip en Android.
		borderWidth:    3,
		borderColor:    '#fff',
		alignItems:     'center',
		justifyContent: 'center',
		overflow:       'hidden',   // garantiza clip circular en Android
		...tokens.shadow.sm,
	},
});
