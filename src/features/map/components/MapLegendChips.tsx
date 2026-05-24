import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { tokens } from '@/theme/tokens';

interface MapLegendChipsProps {
	criticalCount: number;
	reportedCount: number;
	rescueCount: number;
	topOffset: number;
}

export function MapLegendChips({
	criticalCount,
	reportedCount,
	rescueCount,
	topOffset,
}: MapLegendChipsProps) {
	return (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			contentContainerStyle={styles.row}
			style={[styles.wrap, { top: topOffset }]}
		>
			<View style={styles.chip}>
				<View style={[styles.dot, { backgroundColor: tokens.color.danger }]} />
				<Text style={styles.chipText}>{criticalCount} crítico</Text>
			</View>
			<View style={styles.chip}>
				<View style={[styles.dot, { backgroundColor: tokens.color.primary }]} />
				<Text style={styles.chipText}>{reportedCount} reportados</Text>
			</View>
			<View style={styles.chip}>
				<Icon name="hand" size={13} color={tokens.color.text} sw={2.4} />
				<Text style={styles.chipText}>{rescueCount} en rescate</Text>
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	wrap: {
		position: 'absolute',
		left: 0,
		right: 0,
		zIndex: 3,
	},
	row: {
		flexDirection: 'row',
		gap: 8,
		paddingHorizontal: 14,
	},
	chip: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: tokens.radius.pill,
		backgroundColor: tokens.color.surface,
		...tokens.shadow.sm,
	},
	dot: {
		width: 8,
		height: 8,
		borderRadius: 4,
	},
	chipText: {
		fontFamily: tokens.font.head,
		fontSize: 12,
		color: tokens.color.text,
	},
});
