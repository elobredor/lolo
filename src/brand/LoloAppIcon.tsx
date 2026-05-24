import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

export function LoloAppIcon({ size = 120 }: { size?: number }) {
	const r = size * 0.225;

	return (
		<View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden' }}>
			<LinearGradient
				colors={['#FFE2BC', '#F4B85A', '#E08A2E']}
				start={{ x: 0.1, y: 0 }}
				end={{ x: 0.9, y: 1 }}
				style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
			>
				<Svg viewBox="0 0 60 60" width={size * 0.66} height={size * 0.66}>
					<G fill="#FFF4E0">
						<Circle cx="22" cy="22" r="5.5" />
						<Circle cx="30" cy="16" r="5.5" />
						<Circle cx="38" cy="22" r="5.5" />
						<Circle cx="17" cy="32" r="4.3" />
						<Circle cx="43" cy="32" r="4.3" />
						<Path d="M19 38 Q30 28 41 38 Q45 50 30 50 Q15 50 19 38 Z" />
					</G>
				</Svg>
			</LinearGradient>
		</View>
	);
}
