import { Text, View } from 'react-native';

import { LoloMark } from './LoloMark';

export function LoloLogo({ size = 56, color = '#2A1E14' }: { size?: number; color?: string }) {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.22 }}>
			<LoloMark size={size} />
			<Text
				style={{
					fontFamily: 'Nunito_900Black',
					fontSize: size * 0.78,
					color,
					letterSpacing: -(size * 0.04),
					lineHeight: size,
				}}
			>
				lolo
			</Text>
		</View>
	);
}
