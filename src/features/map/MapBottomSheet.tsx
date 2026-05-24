import { Image } from 'expo-image';
import { router } from 'expo-router';
import normalize from 'react-native-normalize';
import {
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { RescueCase, CaseUrgency } from '@/types/case';

interface MapBottomSheetProps {
	cases:      RescueCase[];
	selectedId: string;
	onSelect:   (id: string) => void;
}

const URGENCY_COLOR: Record<CaseUrgency, string> = {
	critico:     '#E84545',
	urgente:     '#F4B400',
	observacion: '#2BB673',
};

const URGENCY_LABEL: Record<CaseUrgency, string> = {
	critico:     'CRÍTICO',
	urgente:     'URGENTE',
	observacion: 'OBSERVAR',
};

export function MapBottomSheet({ cases, selectedId, onSelect }: MapBottomSheetProps) {
	const t   = useTheme();
	const sel = cases.find(c => c.id === selectedId) ?? cases[0];
	if (!sel) return null;

	const color = URGENCY_COLOR[sel.urgency];

	return (
		<View style={[styles.sheet, { backgroundColor: t.color.surface, ...t.shadow.md }]}>
			{/* Handle */}
			<View style={styles.handleRow}>
				<View style={[styles.handle, { backgroundColor: t.color.border }]}/>
			</View>

			{/* Caso seleccionado */}
			<View style={styles.selected}>
				<View style={styles.selectedRow}>
					{/* Foto */}
					<Image
						source={{ uri: sel.photo }}
						style={[styles.photo, { borderColor: color + '55' }]}
						contentFit="cover"
					/>

					<View style={styles.selectedInfo}>
						{/* Nombre + badge urgencia */}
						<View style={styles.nameRow}>
							<Text style={[styles.name, { fontFamily: t.font.head, color: t.color.text }]}>
								{sel.name}
							</Text>
							<View style={[styles.urgencyBadge, { backgroundColor: color }]}>
								<Text style={styles.urgencyText}>{URGENCY_LABEL[sel.urgency]}</Text>
							</View>
						</View>

						{/* Distancia + tiempo */}
						<Text style={[styles.meta, { color: t.color.textSoft, fontFamily: t.font.soft }]}>
							{[sel.location, sel.distance, sel.ago].filter(Boolean).join(' · ')}
						</Text>

						{/* EN VIVO */}
						<View style={styles.liveRow}>
							<View style={[styles.liveDot, { backgroundColor: t.color.danger }]}/>
							<Text style={[styles.liveText, { color: t.color.danger, fontFamily: t.font.head }]}>
								EN VIVO
							</Text>
							<Text style={[styles.viewerText, { color: t.color.textSoft }]}>
								· {sel.viewers} viendo
							</Text>
							{sel.comingCount > 0 && (
								<Text style={[styles.comingText, { color: t.color.primaryDeep, fontFamily: t.font.head }]}>
									· {sel.comingCount} en camino
								</Text>
							)}
						</View>
					</View>
				</View>

				{/* Rescatistas en camino */}
				{sel.coming.length > 0 && (
					<View style={[styles.comingCard, { backgroundColor: t.color.accent + '22' }]}>
						<View style={styles.avatarsRow}>
							{sel.coming.slice(0, 3).map((p, i) => (
								<Image
									key={i}
									source={{ uri: p.avatar }}
									style={[styles.comingAvatar, { marginLeft: i === 0 ? 0 : -10, borderColor: t.color.surface }]}
									contentFit="cover"
								/>
							))}
						</View>
						<Text style={[styles.comingLabel, { color: t.color.text, fontFamily: t.font.body }]}>
							{sel.coming[0].name.split(' ')[0]} llega en {sel.coming[0].eta}
						</Text>
					</View>
				)}

				{/* CTAs */}
				<View style={styles.ctaRow}>
					{sel.status !== 'rescatado' && sel.status !== 'hogar_temporal' && sel.status !== 'adoptado' && (
						<TouchableOpacity
							style={[styles.ctaPrimary, { backgroundColor: t.color.accent, flex: 1 }]}
							onPress={() => router.push(`/(main)/case/${sel.id}`)}
						>
							<Text style={[styles.ctaPrimaryText, { fontFamily: t.font.head }]}>Voy por él</Text>
						</TouchableOpacity>
					)}
					<TouchableOpacity
						style={[styles.ctaGhost, { borderColor: t.color.border, flex: sel.status === 'rescatado' ? 1 : 0 }]}
						onPress={() => router.push(`/(main)/case/${sel.id}`)}
					>
						<Text style={[styles.ctaGhostText, { color: t.color.text, fontFamily: t.font.body }]}>
							{sel.status === 'rescatado' ? 'Ver historia' : 'Detalles'}
						</Text>
					</TouchableOpacity>
				</View>
			</View>

			{/* Divider + más casos */}
			<View style={[styles.divider, { borderTopColor: t.color.border }]}>
				<Text style={[styles.moreCasesLabel, { color: t.color.textSoft, fontFamily: t.font.head }]}>
					MÁS CASOS CERCA
				</Text>
			</View>

			<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsScroll}>
				{cases.filter(c => c.id !== selectedId).map(c => {
					const cc = URGENCY_COLOR[c.urgency];
					return (
						<Pressable
							key={c.id}
							onPress={() => onSelect(c.id)}
							style={[styles.miniCard, { backgroundColor: t.color.surfaceAlt }]}
						>
							<Image
								source={{ uri: c.photo }}
								style={[styles.miniPhoto, { borderColor: cc + '55' }]}
								contentFit="cover"
							/>
							<View style={{ flex: 1, minWidth: 0 }}>
								<Text numberOfLines={1} style={[styles.miniName, { color: t.color.text, fontFamily: t.font.head }]}>
									{c.name}
								</Text>
								<Text style={[styles.miniUrgency, { color: cc, fontFamily: t.font.head }]}>
									{URGENCY_LABEL[c.urgency]}
								</Text>
								<Text style={[styles.miniDist, { color: t.color.textSoft, fontFamily: t.font.soft }]}>
									{c.distance}
								</Text>
							</View>
						</Pressable>
					);
				})}
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	sheet: {
		position:            'absolute',
		left:                0,
		right:               0,
		bottom:              0,
		borderTopLeftRadius:  24,
		borderTopRightRadius: 24,
		paddingBottom:        normalize(8),
	},
	handleRow:    { alignItems: 'center', paddingTop: normalize(8), paddingBottom: normalize(4) },
	handle:       { width: 44, height: 4, borderRadius: 2 },
	selected:     { paddingHorizontal: normalize(16), paddingBottom: normalize(10) },
	selectedRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: normalize(12) },
	photo: {
		width:        66,
		height:       66,
		borderRadius: 18,
		borderWidth:  2,
		flexShrink:   0,
	},
	selectedInfo: { flex: 1 },
	nameRow:      { flexDirection: 'row', alignItems: 'center', gap: normalize(8), marginBottom: normalize(2) },
	name:         { fontSize: normalize(17), fontWeight: '900' },
	urgencyBadge: { paddingHorizontal: normalize(8), paddingVertical: normalize(3), borderRadius: 99 },
	urgencyText:  { color: '#fff', fontSize: normalize(10), fontWeight: '900', letterSpacing: 0.5 },
	meta:         { fontSize: normalize(12), marginBottom: normalize(6) },
	liveRow:      { flexDirection: 'row', alignItems: 'center', gap: normalize(4) },
	liveDot:      { width: 6, height: 6, borderRadius: 3 },
	liveText:     { fontSize: normalize(11), fontWeight: '900' },
	viewerText:   { fontSize: normalize(11) },
	comingText:   { fontSize: normalize(11), fontWeight: '800' },
	comingCard: {
		flexDirection:  'row',
		alignItems:     'center',
		gap:            normalize(10),
		marginTop:      normalize(10),
		padding:        normalize(10),
		borderRadius:   14,
	},
	avatarsRow:    { flexDirection: 'row' },
	comingAvatar: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
	comingLabel:  { fontSize: normalize(12), fontWeight: '700' },
	ctaRow:       { flexDirection: 'row', gap: normalize(8), marginTop: normalize(10) },
	ctaPrimary: {
		height:         normalize(44),
		borderRadius:   99,
		alignItems:     'center',
		justifyContent: 'center',
	},
	ctaPrimaryText: { fontSize: normalize(15), fontWeight: '800', color: '#2A1E14' },
	ctaGhost: {
		height:         normalize(44),
		paddingHorizontal: normalize(16),
		borderRadius:   99,
		borderWidth:    1.5,
		alignItems:     'center',
		justifyContent: 'center',
	},
	ctaGhostText:  { fontSize: normalize(14) },
	divider: {
		borderTopWidth:  1,
		paddingTop:      normalize(8),
		paddingHorizontal: normalize(16),
		marginTop:       normalize(4),
	},
	moreCasesLabel: { fontSize: normalize(11), fontWeight: '900', letterSpacing: 0.5, marginBottom: normalize(8) },
	cardsScroll:   { paddingHorizontal: normalize(16), paddingBottom: normalize(10), gap: normalize(8) },
	miniCard: {
		width:        130,
		padding:      normalize(8),
		borderRadius: 14,
		flexDirection: 'row',
		gap:          normalize(8),
	},
	miniPhoto:    { width: 40, height: 40, borderRadius: 10, borderWidth: 2, flexShrink: 0 },
	miniName:     { fontSize: normalize(12), fontWeight: '800' },
	miniUrgency:  { fontSize: normalize(10), fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3 },
	miniDist:     { fontSize: normalize(10) },
});
