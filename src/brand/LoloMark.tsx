import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

interface LoloMarkProps {
	size?: number;
	ring?: boolean;
	glow?: boolean;
	dark?: boolean;
}

export function LoloMark({ size = 40, ring = true, dark = false }: LoloMarkProps) {
	const cream = '#FFF4E0';
	const caramel = '#F4B85A';
	const caramelDeep = '#E08A2E';
	const ringColor = dark ? '#FFD79A' : '#FFE2BC';

	return (
		<View style={{ width: size, height: size }}>
			<Svg viewBox="0 0 80 80" width={size} height={size}>
				{ring && <Circle cx="40" cy="40" r="39" fill={ringColor} />}
				<Circle cx="40" cy="40" r={ring ? 32 : 39} fill={caramel} />
				<G fill={cream}>
					<Circle cx="30" cy="35" r="4.4" />
					<Circle cx="40" cy="30" r="4.4" />
					<Circle cx="50" cy="35" r="4.4" />
					<Circle cx="24.5" cy="44.5" r="3.5" />
					<Circle cx="55.5" cy="44.5" r="3.5" />
					<Path d="M27.5 50 Q40 41 52.5 50 Q57 62 40 62 Q23 62 27.5 50 Z" />
				</G>
				<Path
					d="M34 56 Q40 60 46 56"
					stroke={caramelDeep}
					strokeWidth="1.6"
					strokeLinecap="round"
					fill="none"
					opacity="0.5"
				/>
			</Svg>
		</View>
	);
}
