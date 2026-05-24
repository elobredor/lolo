import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import Animated, {
	Easing,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from 'react-native-reanimated';

import { tokens } from '@/theme/tokens';

const { height: SCREEN_H } = Dimensions.get('window');

interface SignalBeamProps {
	active: boolean;
}

/**
 * Bat-signal beam — rises from the bottom CTA on publish.
 */
export function SignalBeam({ active }: SignalBeamProps) {
	const progress = useSharedValue(0);
	const opacity  = useSharedValue(0);

	useEffect(() => {
		if (active) {
			opacity.value  = withTiming(1, { duration: 120 });
			progress.value = withTiming(1, {
				duration: 750,
				easing:   Easing.out(Easing.cubic),
			});
		} else {
			opacity.value  = withTiming(0, { duration: 200 });
			progress.value = withTiming(0, { duration: 200 });
		}
	}, [active, opacity, progress]);

	const beamStyle = useAnimatedStyle(() => ({
		height:    progress.value * SCREEN_H * 0.85,
		opacity:   opacity.value * 0.55,
		transform: [{ scaleX: 0.4 + progress.value * 0.6 }],
	}));

	if (!active) return null;

	return (
		<Animated.View style={[styles.wrap, beamStyle]} pointerEvents="none">
			<LinearGradient
				colors={[
					`${tokens.color.danger}00`,
					`${tokens.color.danger}88`,
					tokens.color.danger,
				]}
				locations={[0, 0.55, 1]}
				style={styles.gradient}
			/>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	wrap: {
		position:        'absolute',
		bottom:          70,
		left:            '50%',
		marginLeft:      -60,
		width:           120,
		borderRadius:    60,
		overflow:        'hidden',
		zIndex:          50,
	},
	gradient: {
		flex: 1,
		width: '100%',
	},
});
