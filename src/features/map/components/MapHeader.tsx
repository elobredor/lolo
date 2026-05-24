import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoloMark } from '@/brand/LoloMark';
import { Icon } from '@/components/ui/Icon';
import { tokens } from '@/theme/tokens';

interface MapHeaderProps {
	activeCount: number;
}

export function MapHeader({ activeCount }: MapHeaderProps) {
	const insets = useSafeAreaInsets();

	return (
		<LinearGradient
			colors={[tokens.color.bg, `${tokens.color.bg}00`]}
			style={[styles.wrap, { paddingTop: insets.top + 8 }]}
		>
			<View style={styles.row}>
				<LoloMark size={40} />
				<View style={styles.copy}>
					<Text style={styles.title}>lolo</Text>
					<View style={styles.subRow}>
						<Icon name="location" size={11} color={tokens.color.textSoft} />
						<Text style={styles.sub}>
							Barranquilla · El Prado · {activeCount} activos cerca
						</Text>
					</View>
				</View>
				<Pressable style={styles.bellBtn}>
					<Icon name="bell" size={17} color={tokens.color.text} />
					<View style={styles.bellDot} />
				</Pressable>
			</View>
		</LinearGradient>
	);
}

const styles = StyleSheet.create({
	wrap: {
		position: 'absolute',
		top: 0,
		left: 0,
		right: 0,
		paddingHorizontal: 14,
		paddingBottom: 14,
		zIndex: 3,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
	},
	copy: {
		flex: 1,
	},
	title: {
		fontFamily: tokens.font.head,
		fontSize: 18,
		color: tokens.color.text,
		letterSpacing: -0.5,
	},
	subRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
		marginTop: 2,
	},
	sub: {
		fontFamily: tokens.font.soft,
		fontSize: 11,
		color: tokens.color.textSoft,
	},
	bellBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: tokens.color.surface,
		alignItems: 'center',
		justifyContent: 'center',
		...tokens.shadow.sm,
	},
	bellDot: {
		position: 'absolute',
		top: 8,
		right: 8,
		width: 9,
		height: 9,
		borderRadius: 5,
		backgroundColor: tokens.color.danger,
		borderWidth: 2,
		borderColor: tokens.color.surface,
	},
});
