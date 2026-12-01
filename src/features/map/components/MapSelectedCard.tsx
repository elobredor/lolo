import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { tokens } from '@/theme/tokens';
import type { RescueCase } from '@/types/case';

interface MapSelectedCardProps {
	caseItem: RescueCase;
	onOpenDetail: () => void;
}

export function MapSelectedCard({ caseItem, onOpenDetail }: MapSelectedCardProps) {
	const isCritical = caseItem.critical ?? caseItem.urgency === 'critico';
	const ringColor = isCritical ? tokens.color.danger : tokens.color.primary;

	return (
		<View style={styles.card}>
			<View style={styles.row}>
				<Image
					source={{ uri: caseItem.photo }}
					style={[styles.photo, { borderColor: `${ringColor}55` }]}
					contentFit="cover"
				/>
				<View style={styles.body}>
					<View style={styles.titleRow}>
						<Text style={styles.name} numberOfLines={1}>
							{caseItem.name}
						</Text>
						{isCritical && (
							<Pill
								label="CRÍTICO"
								color={tokens.color.danger}
								textColor={tokens.color.textOnDark}
							/>
						)}
					</View>
					<View style={styles.metaRow}>
						<Icon name="location" size={11} color={tokens.color.textSoft} />
						<Text style={styles.meta} numberOfLines={1}>
							{caseItem.location}
						</Text>
					</View>
					<Text style={styles.subMeta}>
						{caseItem.distance ? `a ${caseItem.distance} · ` : ''}{caseItem.ago} ·{' '}
						<Text style={styles.reporter}>{caseItem.reporter}</Text>
					</Text>
					{caseItem.comingCount > 0 && (
						<View style={styles.liveRow}>
							<View style={styles.liveDot} />
							<Text style={styles.liveText}>PARTICIPACIÓN</Text>
							<Text style={styles.meta}> · </Text>
							{caseItem.presenceKnown && <><Icon name="eye" size={12} color={tokens.color.textSoft} />
							<Text style={styles.meta}> {caseItem.viewers} viendo</Text>
							<Text style={styles.meta}> · </Text></>}
							<Icon name="run" size={12} color={tokens.color.accent} />
							<Text style={styles.comingText}> {caseItem.comingCount} en camino</Text>
						</View>
					)}
				</View>
			</View>
			<Pressable style={styles.cta} onPress={onOpenDetail}>
				<Text style={styles.ctaText}>Ver detalle</Text>
				<Icon name="arrow" size={17} color={tokens.color.textOnDark} />
			</Pressable>
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		position: 'absolute',
		left: 14,
		right: 14,
		bottom: 120,
		backgroundColor: tokens.color.surface,
		borderRadius: tokens.radius.lg,
		padding: 14,
		zIndex: 4,
		...tokens.shadow.md,
	},
	row: {
		flexDirection: 'row',
		gap: 12,
	},
	photo: {
		width: 60,
		height: 60,
		borderRadius: 16,
		borderWidth: 3,
	},
	body: {
		flex: 1,
		minWidth: 0,
	},
	titleRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		marginBottom: 2,
	},
	name: {
		flex: 1,
		fontFamily: tokens.font.head,
		fontSize: 17,
		color: tokens.color.text,
	},
	metaRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
	},
	meta: {
		flex: 1,
		fontFamily: tokens.font.soft,
		fontSize: 12,
		color: tokens.color.textSoft,
	},
	subMeta: {
		fontFamily: tokens.font.soft,
		fontSize: 11.5,
		color: tokens.color.textSoft,
		marginTop: 3,
	},
	reporter: {
		color: tokens.color.text,
		fontFamily: tokens.font.body,
	},
	liveRow: {
		flexDirection: 'row',
		alignItems: 'center',
		marginTop: 8,
		flexWrap: 'wrap',
	},
	liveDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		backgroundColor: tokens.color.danger,
		marginRight: 4,
	},
	liveText: {
		fontFamily: tokens.font.head,
		fontSize: 11,
		color: tokens.color.danger,
	},
	comingText: {
		fontFamily: tokens.font.head,
		fontSize: 11,
		color: tokens.color.accent,
	},
	cta: {
		marginTop: 12,
		height: 48,
		borderRadius: tokens.radius.pill,
		backgroundColor: tokens.color.surfaceDeep,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 8,
	},
	ctaText: {
		fontFamily: tokens.font.head,
		fontSize: 15,
		color: tokens.color.textOnDark,
	},
});
