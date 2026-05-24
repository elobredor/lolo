import { CaseUrgency } from '@/types/case';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import Animated, {
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';

interface PinDropProps {
	id:        string;
	latitude:  number;
	longitude: number;
	photo:     string;
	urgency:   CaseUrgency;
	selected:  boolean;
	onPress:   () => void;
}

const URGENCY_COLOR: Record<CaseUrgency, string> = {
	critico:     '#E84545',
	urgente:     '#F4B400',
	observacion: '#2BB673',
};

export function PinDrop({ id, latitude, longitude, photo, urgency, selected, onPress }: PinDropProps) {
	const color = URGENCY_COLOR[urgency];
	const size  = selected ? 56 : 46;
	const photoSize = size - 14;

	// Anillo pulsante para críticos
	const pulseScale   = useSharedValue(0.85);
	const pulseOpacity = useSharedValue(0.55);

	React.useEffect(() => {
		if (urgency !== 'critico') return;
		pulseScale.value   = withRepeat(withTiming(2.2, { duration: 1800, reduceMotion: ReduceMotion.Never }), -1, false);
		pulseOpacity.value = withRepeat(withTiming(0,   { duration: 1800, reduceMotion: ReduceMotion.Never }), -1, false);
	}, [urgency, pulseScale, pulseOpacity]);

	const pulseStyle = useAnimatedStyle(() => ({
		transform:  [{ scale: pulseScale.value }],
		opacity:    pulseOpacity.value,
	}));

	return (
		<Marker
			coordinate={{ latitude, longitude }}
			onPress={onPress}
			tracksViewChanges={false}
			anchor={{ x: 0.5, y: 1 }}
		>
			<View style={{ alignItems: 'center' }}>
				{/* Anillo pulsante — solo críticos */}
				{urgency === 'critico' && (
					<Animated.View style={[
						styles.pulse,
						{ width: size + 20, height: size + 20, borderRadius: (size + 20) / 2, backgroundColor: color },
						pulseStyle,
					]}/>
				)}

				{/* Pin gota: borderRadius '50% 50% 50% 8%' → [size/2, size/2, size/2, size*0.08] */}
				<View style={[styles.pin, {
					width:        size,
					height:       size,
					borderRadius: size / 2,
					borderBottomLeftRadius: size * 0.08,
					backgroundColor: color,
					transform: [{ rotate: '45deg' }],
				}]}>
					<View style={{
						width:        photoSize,
						height:       photoSize,
						borderRadius: photoSize / 2,
						overflow:     'hidden',
						transform:    [{ rotate: '-45deg' }],
					}}>
						<Image source={{ uri: photo }} style={{ width: photoSize, height: photoSize }} contentFit="cover"/>
					</View>
				</View>
			</View>
		</Marker>
	);
}

const styles = StyleSheet.create({
	pulse: {
		position: 'absolute',
		bottom:   -4,
	},
	pin: {
		borderWidth:  3,
		borderColor:  '#fff',
		alignItems:   'center',
		justifyContent: 'center',
		shadowColor:   '#000',
		shadowOpacity: 0.2,
		shadowRadius:  6,
		shadowOffset:  { width: 0, height: 3 },
		elevation:     4,
	},
});
