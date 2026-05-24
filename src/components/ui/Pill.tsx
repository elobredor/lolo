import { StyleSheet, Text, View } from 'react-native';

import { tokens } from '@/theme/tokens';

interface PillProps {
	label: string;
	color?: string;
	textColor?: string;
}

export function Pill({ label, color, textColor }: PillProps) {
	return (
		<View style={[styles.pill, { backgroundColor: color ?? tokens.color.primarySoft }]}>
			<Text style={[styles.label, { color: textColor ?? tokens.color.primary }]}>{label}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	pill: {
		paddingHorizontal: 10,
		paddingVertical: 4,
		borderRadius: tokens.radius.pill,
		alignSelf: 'flex-start',
	},
	label: {
		fontFamily: tokens.font.head,
		fontSize: 11,
		fontWeight: '900',
		letterSpacing: 0.3,
	},
});
