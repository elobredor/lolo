import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { tokens } from '@/theme/tokens';

interface AvatarProps {
	uri?: string;
	name?: string;
	size?: number;
}

export function Avatar({ uri, name, size = 36 }: AvatarProps) {
	if (uri) {
		return (
			<Image
				source={{ uri }}
				style={{ width: size, height: size, borderRadius: size / 2 }}
				contentFit="cover"
			/>
		);
	}

	const initial = name?.charAt(0)?.toUpperCase() ?? '?';

	return (
		<View
			style={[
				styles.fallback,
				{
					width: size,
					height: size,
					borderRadius: size / 2,
				},
			]}
		>
			<Text style={[styles.initial, { fontSize: size * 0.38 }]}>{initial}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	fallback: {
		backgroundColor: tokens.color.surfaceAlt,
		alignItems: 'center',
		justifyContent: 'center',
	},
	initial: {
		fontFamily: tokens.font.head,
		color: tokens.color.primaryDeep,
	},
});
