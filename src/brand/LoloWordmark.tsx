import { Text, View } from 'react-native';

import { LoloMark } from './LoloMark';

export function LoloWordmark({ size = 80, color = '#2A1E14' }: { size?: number; color?: string }) {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.06 }}>
			<Text
				style={{
					fontFamily: 'Nunito_900Black',
					fontSize: size,
					color,
					letterSpacing: -(size * 0.04),
					lineHeight: size * 1.1,
				}}
			>
				lol
			</Text>
			<LoloMark size={size * 0.95} ring={false} />
		</View>
	);
}
