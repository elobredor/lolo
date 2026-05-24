import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
	Animated,
	Linking,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { useCaseDetail } from '@/features/case/useCaseDetail';
import { api } from '@/services/api';
import { tokens } from '@/theme/tokens';
import type { CaseStatus, CaseTimelineEvent, CaseUrgency } from '@/types/case';

const URGENCY_COLOR: Record<CaseUrgency, string> = {
	critico:     tokens.color.danger,
	urgente:     tokens.color.accent,
	observacion: tokens.color.success,
};

const URGENCY_LABEL: Record<CaseUrgency, string> = {
	critico:     'CRÍTICO',
	urgente:     'URGENTE',
	observacion: 'OBSERVAR',
};

const STATUS_STYLE: Record<CaseStatus, { label: string; color: string; textColor: string }> = {
	avistado:       { label: 'Avistado',       color: tokens.color.surfaceAlt,  textColor: tokens.color.text },
	en_camino:      { label: 'Alguien va',     color: tokens.color.accent,      textColor: '#1A1A2E' },
	en_rescate:     { label: 'En rescate',     color: tokens.color.accent,      textColor: '#1A1A2E' },
	rescatado:      { label: 'Rescatado',      color: tokens.color.success,     textColor: '#fff' },
	hogar_temporal: { label: 'Hogar temporal', color: tokens.color.primarySoft, textColor: tokens.color.primary },
	adoptado:       { label: 'Adoptado',       color: tokens.color.primary,     textColor: tokens.color.textOnDark },
};

const TIMELINE_ICON: Record<CaseTimelineEvent['icon'], IconName> = {
	report: 'flag',
	eye:    'eye',
	run:    'run',
	check:  'checkCircle',
	home:   'home',
	med:    'med',
};

const HIDDEN_BAR_STATUSES: CaseStatus[] = ['rescatado', 'hogar_temporal', 'adoptado'];

export default function CaseDetailScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets  = useSafeAreaInsets();
	const { caseItem, loading, error, refresh } = useCaseDetail(id);
	const [going, setGoing] = useState(false);
	const [goingLoading, setGoingLoading] = useState(false);
	const blink = useRef(new Animated.Value(1)).current;

	useEffect(() => {
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(blink, { toValue: 0, duration: 600, useNativeDriver: true }),
				Animated.timing(blink, { toValue: 1, duration: 600, useNativeDriver: true }),
			]),
		);
		loop.start();
		return () => loop.stop();
	}, [blink]);

	// Loading state — first fetch, no cached data yet
	if (loading && !caseItem) {
		return (
			<SafeAreaView style={styles.safe}>
				<View style={[styles.notFound, { gap: 12 }]}>
					<Icon name="flag" size={32} color={tokens.color.textSoft} />
					<Text style={styles.notFoundTitle}>Cargando caso…</Text>
				</View>
			</SafeAreaView>
		);
	}

	// Error state — fetch failed and no cached data to show
	if (error && !caseItem) {
		return (
			<SafeAreaView style={styles.safe}>
				<View style={styles.notFound}>
					<Icon name="flag" size={32} color={tokens.color.danger} />
					<Text style={styles.notFoundTitle}>No se pudo cargar el caso</Text>
					<Text style={styles.notFoundSub}>{error}</Text>
					<Button label="Reintentar" onPress={() => refresh()} />
					<Button label="Volver" onPress={() => router.back()} variant="ghost" />
				</View>
			</SafeAreaView>
		);
	}

	// Not found — id inválido o caso inexistente
	if (!caseItem) {
		return (
			<SafeAreaView style={styles.safe}>
				<View style={styles.notFound}>
					<Text style={styles.notFoundTitle}>Caso no encontrado</Text>
					<Button label="Volver" onPress={() => router.back()} variant="ghost" />
				</View>
			</SafeAreaView>
		);
	}

	const statusStyle = STATUS_STYLE[caseItem.status];
	const showBottomBar = !HIDDEN_BAR_STATUSES.includes(caseItem.status);
	const showDonation = caseItem.status === 'rescatado' || caseItem.status === 'en_rescate';

	return (
		<View style={styles.root}>
			<ScrollView
				contentContainerStyle={{ paddingBottom: showBottomBar ? 100 + insets.bottom : 24 }}
				showsVerticalScrollIndicator={false}
			>
				{/* Sección 1 — Hero */}
				<View style={styles.heroWrap}>
					<Image
						source={{ uri: caseItem.photo }}
						style={StyleSheet.absoluteFill}
						contentFit="cover"
					/>
					<LinearGradient
						colors={['transparent', tokens.color.bg]}
						style={[StyleSheet.absoluteFill, styles.heroGradient]}
					/>

					{/* Sección 2 — Top nav */}
					<View style={[styles.topNav, { top: insets.top + 8 }]}>
						<Pressable style={styles.navBtn} onPress={() => router.back()}>
							<Icon name="arrowLeft" size={18} color={tokens.color.text} />
						</Pressable>
						<View style={styles.topNavRight}>
							<Pressable style={styles.navBtn}>
								<Icon name="share" size={17} color={tokens.color.text} />
							</Pressable>
							<Pressable style={styles.navBtn}>
								<Icon name="heart" size={17} color={tokens.color.danger} />
							</Pressable>
						</View>
					</View>

					{/* Sección 3 — EN VIVO badge */}
					<View style={[styles.liveBadge, { top: insets.top + 10 }]}>
						<Animated.View style={[styles.liveDot, { opacity: blink }]} />
						<Text style={styles.liveText}>EN VIVO · {caseItem.viewers} viendo</Text>
					</View>
				</View>

				<View style={styles.content}>
					{/* Sección 4 — Main card */}
					<View style={styles.card}>
						<View style={styles.nameRow}>
							<Text style={styles.name}>{caseItem.name}</Text>
							<Pill
								label={URGENCY_LABEL[caseItem.urgency]}
								color={URGENCY_COLOR[caseItem.urgency]}
								textColor={caseItem.urgency === 'observacion' ? '#fff' : '#1A1A2E'}
							/>
							<Pill
								label={statusStyle.label}
								color={statusStyle.color}
								textColor={statusStyle.textColor}
							/>
						</View>
						<View style={styles.metaRow}>
							<Icon name="location" size={13} color={tokens.color.textSoft} />
							<Text style={styles.metaText}>
								{caseItem.location} · a {caseItem.distance} · hace {caseItem.ago}
							</Text>
						</View>
						<Text style={styles.description}>{caseItem.description}</Text>
						<View style={styles.reporterRow}>
							<Avatar uri={caseItem.reporterAvatar} size={36} />
							<View style={styles.reporterInfo}>
								<Text style={styles.reporterLabel}>REPORTADO POR</Text>
								<Text style={styles.reporterName}>{caseItem.reporter}</Text>
							</View>
							<Pressable style={styles.followBtn}>
								<Text style={styles.followBtnText}>Seguir</Text>
							</Pressable>
						</View>
					</View>

					{/* Sección 5 — Coming card */}
					{caseItem.comingCount > 0 && (
						<View style={styles.comingCard}>
							<View style={styles.comingHeader}>
								<Icon name="run" size={20} color="#1A1A2E" />
								<Text style={styles.comingTitle}>
									{caseItem.comingCount}{' '}
									{caseItem.comingCount === 1 ? 'rescatista va' : 'rescatistas van'} en camino
								</Text>
							</View>
							{caseItem.coming.map((person, i) => (
								<View
									key={person.name}
									style={[styles.comingRow, i > 0 && styles.comingRowBorder]}
								>
									<Avatar uri={person.avatar} size={36} />
									<View style={styles.comingInfo}>
										<Text style={styles.comingName}>{person.name}</Text>
										<Text style={styles.comingEta}>
											{person.mode} · llega en <Text style={styles.comingEtaBold}>{person.eta}</Text>
										</Text>
									</View>
									<Pressable
										style={styles.comingChatBtn}
										onPress={() => router.push({ pathname: '/(main)/chat', params: { caseId: id, lat: String(caseItem.latitude), lng: String(caseItem.longitude), address: caseItem.location } })}
									>
										<Icon name="chat" size={16} color="#fff" />
									</Pressable>
								</View>
							))}
						</View>
					)}

					{/* Sección 6 — Timeline */}
					<View style={styles.card}>
						<View style={styles.sectionHeader}>
							<Icon name="clock" size={18} color={tokens.color.primary} />
							<Text style={styles.sectionTitle}>Línea de tiempo</Text>
						</View>
						<View style={styles.timelineWrap}>
							<View style={styles.timelineLine} />
							{caseItem.timeline.map((event, i) => {
								const isLast = i === caseItem.timeline.length - 1;
								const iconName = TIMELINE_ICON[event.icon];
								return (
									<View key={`${event.t}-${i}`} style={styles.timelineItem}>
										<View
											style={[
												styles.timelineNode,
												{ backgroundColor: isLast ? tokens.color.accent : tokens.color.primarySoft },
											]}
										>
											<Icon
												name={iconName}
												size={15}
												color={isLast ? '#1A1A2E' : tokens.color.primary}
											/>
										</View>
										<View style={styles.timelineContent}>
											<Text style={styles.timelineText}>
												<Text style={styles.timelineWho}>{event.who}</Text>
												{' '}{event.action}
											</Text>
											<Text style={styles.timelineTime}>{event.t}</Text>
										</View>
									</View>
								);
							})}
						</View>
					</View>

					{/* Sección 7 — Location */}
					<View style={styles.card}>
						<View style={styles.locationHeader}>
							<Text style={styles.sectionTitle}>Ubicación</Text>
							<Pressable
								onPress={() =>
									Linking.openURL(
										`https://maps.google.com/?q=${caseItem.latitude},${caseItem.longitude}`,
									)
								}
							>
								<Text style={styles.mapLink}>Abrir en mapa →</Text>
							</Pressable>
						</View>
						<View style={styles.mapPlaceholder}>
							<Icon name="flag" size={24} color={tokens.color.danger} />
						</View>
					</View>

					{/* Sección 8 — Donation */}
					{showDonation && (
						<LinearGradient
							colors={[tokens.color.primary, tokens.color.primaryDeep]}
							style={styles.donationCard}
						>
							<View style={styles.donationHeader}>
								<Icon name="gift" size={20} color="#fff" />
								<Text style={styles.donationTitle}>Ayuda con sus gastos vet</Text>
							</View>
							<Text style={styles.donationSub}>
								Meta: $450.000 · Van $180.000 de 23 personas
							</Text>
							<View style={styles.progressTrack}>
								<View style={styles.progressFill} />
							</View>
							<Pressable style={styles.donateBtn}>
								<Text style={styles.donateBtnText}>Donar · desde $5.000</Text>
							</Pressable>
						</LinearGradient>
					)}
				</View>
			</ScrollView>

			{/* Sección 9 — Sticky bottom bar */}
			{showBottomBar && (
				<View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
					<Pressable
						style={[
							styles.goBtn,
							{ backgroundColor: going ? tokens.color.success : tokens.color.accent },
							goingLoading && { opacity: 0.7 },
						]}
						disabled={goingLoading}
						onPress={async () => {
							const next = !going;
							setGoingLoading(true);
							try {
								if (next) await api.cases.markComing(id);
								setGoing(next);
							} catch {
								setGoing(next);
							} finally {
								setGoingLoading(false);
							}
						}}
					>
						<Icon
							name={going ? 'checkCircle' : 'run'}
							size={20}
							color={going ? '#fff' : tokens.color.text}
						/>
						<Text style={[styles.goBtnText, going && styles.goBtnTextActive]}>
							{going ? '¡Vas en camino!' : 'Voy por él'}
						</Text>
					</Pressable>
					<Pressable
						style={[styles.chatBtn, !going && { opacity: 0.4 }]}
						disabled={!going}
						onPress={() => router.push({ pathname: '/(main)/chat', params: { caseId: id, lat: String(caseItem.latitude), lng: String(caseItem.longitude), address: caseItem.location } })}
					>
						<Icon name="chat" size={22} color="#fff" />
					</Pressable>
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	root: {
		flex: 1,
		backgroundColor: tokens.color.bg,
	},
	safe: {
		flex: 1,
		backgroundColor: tokens.color.bg,
	},
	notFound: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 16,
	},
	notFoundTitle: {
		fontFamily: tokens.font.head,
		fontSize: 18,
		color: tokens.color.text,
	},
	notFoundSub: {
		fontFamily: tokens.font.soft,
		fontSize: 13,
		color: tokens.color.textSoft,
		textAlign: 'center',
		paddingHorizontal: 24,
	},
	heroWrap: {
		position: 'relative',
		height: 280,
	},
	heroGradient: {
		top: '40%',
	},
	topNav: {
		position: 'absolute',
		left: 12,
		right: 12,
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
	},
	topNavRight: {
		flexDirection: 'row',
		gap: 8,
	},
	navBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: tokens.color.surface,
		alignItems: 'center',
		justifyContent: 'center',
		...tokens.shadow.sm,
	},
	liveBadge: {
		position: 'absolute',
		alignSelf: 'center',
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		backgroundColor: tokens.color.danger,
		paddingHorizontal: 12,
		paddingVertical: 5,
		borderRadius: tokens.radius.pill,
	},
	liveDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		backgroundColor: '#fff',
	},
	liveText: {
		fontFamily: tokens.font.head,
		fontSize: 11,
		color: '#fff',
		letterSpacing: 0.8,
	},
	content: {
		paddingHorizontal: 16,
		marginTop: -40,
		zIndex: 2,
		gap: 14,
	},
	card: {
		backgroundColor: tokens.color.surface,
		borderRadius: tokens.radius.lg,
		padding: 16,
		...tokens.shadow.sm,
	},
	nameRow: {
		flexDirection: 'row',
		alignItems: 'center',
		flexWrap: 'wrap',
		gap: 8,
		marginBottom: 8,
	},
	name: {
		fontFamily: tokens.font.head,
		fontSize: 26,
		color: tokens.color.text,
		letterSpacing: -0.5,
	},
	metaRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		marginBottom: 10,
	},
	metaText: {
		flex: 1,
		fontFamily: tokens.font.soft,
		fontSize: 13,
		color: tokens.color.textSoft,
	},
	description: {
		fontFamily: tokens.font.body,
		fontSize: 15,
		lineHeight: 22,
		color: tokens.color.text,
		marginBottom: 14,
	},
	reporterRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		padding: 12,
		backgroundColor: tokens.color.surfaceAlt,
		borderRadius: tokens.radius.sm,
	},
	reporterInfo: {
		flex: 1,
	},
	reporterLabel: {
		fontFamily: tokens.font.soft,
		fontSize: 11,
		color: tokens.color.textSoft,
	},
	reporterName: {
		fontFamily: tokens.font.head,
		fontSize: 14,
		color: tokens.color.text,
	},
	followBtn: {
		paddingHorizontal: 14,
		paddingVertical: 6,
		borderRadius: tokens.radius.pill,
		backgroundColor: tokens.color.primarySoft,
	},
	followBtnText: {
		fontFamily: tokens.font.head,
		fontSize: 12,
		color: tokens.color.primary,
	},
	comingCard: {
		backgroundColor: tokens.color.accent,
		borderRadius: tokens.radius.lg,
		padding: 16,
	},
	comingHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		marginBottom: 10,
	},
	comingTitle: {
		flex: 1,
		fontFamily: tokens.font.head,
		fontSize: 15,
		color: '#1A1A2E',
	},
	comingRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		paddingVertical: 8,
	},
	comingRowBorder: {
		borderTopWidth: 1,
		borderColor: 'rgba(0,0,0,0.08)',
	},
	comingInfo: {
		flex: 1,
	},
	comingName: {
		fontFamily: tokens.font.head,
		fontSize: 14,
		color: '#1A1A2E',
	},
	comingEta: {
		fontFamily: tokens.font.soft,
		fontSize: 12,
		color: '#5C5C70',
	},
	comingEtaBold: {
		fontFamily: tokens.font.head,
	},
	comingChatBtn: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: '#1A1A2E',
		alignItems: 'center',
		justifyContent: 'center',
	},
	sectionHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		marginBottom: 12,
	},
	sectionTitle: {
		fontFamily: tokens.font.head,
		fontSize: 15,
		color: tokens.color.text,
	},
	timelineWrap: {
		position: 'relative',
	},
	timelineLine: {
		position: 'absolute',
		left: 16,
		top: 8,
		bottom: 8,
		width: 2,
		backgroundColor: tokens.color.border,
	},
	timelineItem: {
		flexDirection: 'row',
		gap: 12,
		alignItems: 'flex-start',
		marginBottom: 14,
	},
	timelineNode: {
		width: 34,
		height: 34,
		borderRadius: 17,
		alignItems: 'center',
		justifyContent: 'center',
		zIndex: 1,
		borderWidth: 3,
		borderColor: tokens.color.surface,
	},
	timelineContent: {
		flex: 1,
		paddingTop: 4,
	},
	timelineText: {
		fontFamily: tokens.font.body,
		fontSize: 14,
		color: tokens.color.text,
	},
	timelineWho: {
		fontFamily: tokens.font.head,
	},
	timelineTime: {
		fontFamily: tokens.font.soft,
		fontSize: 12,
		color: tokens.color.textSoft,
		marginTop: 2,
	},
	locationHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: 10,
	},
	mapLink: {
		fontFamily: tokens.font.head,
		fontSize: 12,
		color: tokens.color.primary,
	},
	mapPlaceholder: {
		height: 120,
		borderRadius: tokens.radius.sm,
		backgroundColor: tokens.color.surfaceAlt,
		alignItems: 'center',
		justifyContent: 'center',
	},
	donationCard: {
		borderRadius: tokens.radius.lg,
		padding: 16,
	},
	donationHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		marginBottom: 6,
	},
	donationTitle: {
		fontFamily: tokens.font.head,
		fontSize: 16,
		color: '#fff',
	},
	donationSub: {
		fontFamily: tokens.font.soft,
		fontSize: 13,
		color: 'rgba(255,255,255,0.9)',
		marginBottom: 10,
	},
	progressTrack: {
		height: 8,
		borderRadius: 4,
		backgroundColor: 'rgba(255,255,255,0.25)',
		overflow: 'hidden',
	},
	progressFill: {
		height: '100%',
		width: '40%',
		backgroundColor: tokens.color.accent,
		borderRadius: 4,
	},
	donateBtn: {
		marginTop: 12,
		paddingVertical: 12,
		borderRadius: tokens.radius.pill,
		backgroundColor: '#fff',
		alignItems: 'center',
	},
	donateBtnText: {
		fontFamily: tokens.font.head,
		fontSize: 14,
		color: tokens.color.primary,
	},
	bottomBar: {
		position: 'absolute',
		bottom: 0,
		left: 0,
		right: 0,
		flexDirection: 'row',
		gap: 8,
		paddingHorizontal: 12,
		paddingTop: 12,
		backgroundColor: `${tokens.color.surface}f0`,
		borderTopWidth: 1,
		borderTopColor: tokens.color.border,
	},
	goBtn: {
		flex: 1,
		height: 54,
		borderRadius: 27,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 8,
	},
	goBtnText: {
		fontFamily: tokens.font.head,
		fontSize: 16,
		color: tokens.color.text,
	},
	goBtnTextActive: {
		color: '#fff',
	},
	chatBtn: {
		width: 54,
		height: 54,
		borderRadius: 27,
		backgroundColor: tokens.color.primary,
		alignItems: 'center',
		justifyContent: 'center',
	},
});
