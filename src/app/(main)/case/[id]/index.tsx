import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import Reanimated, {
	useAnimatedStyle,
	useSharedValue,
	withSequence,
	withTiming,
} from 'react-native-reanimated';
import {
	Animated,
	Alert,
	Linking,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { useCaseDetail } from '@/features/case/useCaseDetail';
import { useLocation } from '@/hooks/useLocation';
import { formatDistance, haversineMeters } from '@/utils/geo';
import { socketClient } from '@/realtime/socketClient';
import { PendingOperation } from '@/services/api/operation';
import { CasePosts } from '@/features/posts/CasePosts';
import { api } from '@/services/api';
import { useAppSelector } from '@/store/hooks';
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

// G3 — íconos por status para la pill standalone
const STATUS_ICON: Record<CaseStatus, IconName> = {
	avistado:       'eye',
	en_camino:      'run',
	en_rescate:     'shield',
	rescatado:      'checkCircle',
	hogar_temporal: 'home',
	adoptado:       'heart',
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

type CaseDetailHeaderProps = {
	title: string;
	paddingTop: number;
	urgency?: CaseUrgency;
	liveCount?: number;
	bumpStyle?: ReturnType<typeof useAnimatedStyle>;
	blink?: Animated.Value;
	onBack: () => void;
};

function CaseDetailHeader({
	title,
	paddingTop,
	urgency,
	liveCount = 0,
	bumpStyle,
	blink,
	onBack,
}: CaseDetailHeaderProps) {
	return (
		<View style={[styles.detailHeader, { paddingTop: paddingTop + 8 }]}>
			<Pressable
				style={styles.backBtn}
				onPress={onBack}
				hitSlop={12}
				accessibilityRole="button"
				accessibilityLabel="Volver"
			>
				<Icon name="arrowLeft" size={20} color={tokens.color.text} />
			</Pressable>
			<Text style={styles.detailHeaderTitle} numberOfLines={1}>
				{title}
			</Text>
			<View style={styles.detailHeaderRight}>
				{liveCount > 0 && bumpStyle && blink != null && (
					<Reanimated.View style={[styles.liveSmallBadge, bumpStyle as object]}>
						<Animated.View style={[styles.liveSmallDot, { opacity: blink }]} />
						<Text style={styles.liveSmallText}>{liveCount}</Text>
					</Reanimated.View>
				)}
				{urgency != null && (
					<Pill
						label={URGENCY_LABEL[urgency]}
						color={URGENCY_COLOR[urgency]}
						textColor={urgency === 'observacion' ? '#fff' : '#1A1A2E'}
					/>
				)}
			</View>
		</View>
	);
}

export default function CaseDetailScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();
	const userData = useAppSelector((s) => s.auth.userData);
	const { caseItem, loading, error, refresh } = useCaseDetail(id);
	const {
		coords:            userCoords,
		accuracy:          userAccuracy,
		permissionGranted: locationPermissionGranted,
		loading:           locationLoading,
		hasRealCoords: gpsHasRealCoords,
	} = useLocation();

	// Distancia calculada localmente; la dirección siempre viene del servidor.
	// Sin coords reales del GPS, useLocation() cae a un punto fijo de referencia
	// (BARRANQUILLA_DEFAULT) — no lo mostramos como si fuera una distancia real.
	const hasRealCoords = gpsHasRealCoords && locationPermissionGranted && !locationLoading;
	const liveDistance = useMemo(() => {
		if (!caseItem || !hasRealCoords) return null;
		return formatDistance(
			haversineMeters(userCoords, { latitude: caseItem.latitude, longitude: caseItem.longitude }),
		);
	}, [userCoords, caseItem, hasRealCoords]);
	const approxLocation = hasRealCoords && userAccuracy != null && userAccuracy > 50;
	const isAlreadyGoing = Boolean(
		userData?.id &&
		caseItem?.coming?.some((c) => String(c.userId) === String(userData.id)),
	);
	const goingOperation = useRef(new PendingOperation());
	const goingLock = useRef(false);
	const [going, setGoing] = useState(isAlreadyGoing);
	const [goingLoading, setGoingLoading] = useState(false);
	const [viewers, setViewers] = useState<number | null>(null);
	const [timelineOpen, setTimelineOpen] = useState(false);

	// Abrir la sección cuando llegan eventos (suele estar colapsada por defecto).
	useEffect(() => {
		if ((caseItem?.timeline.length ?? 0) > 0) {
			setTimelineOpen(true);
		}
	}, [id, caseItem?.timeline.length]);
	const blink = useRef(new Animated.Value(1)).current;

	// A5 — Scale-bump cuando llega un nuevo evento de viewers
	const bumpScale = useSharedValue(1);
	const bumpStyle = useAnimatedStyle(() => ({
		transform: [{ scale: bumpScale.value }],
	}));

	// Parpadeo para el badge EN VIVO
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

	// Socket: viewers en tiempo real — A5: dispara scale-bump al recibir el evento
	useEffect(() => {
		if (!id) return;
		const numericId = Number(id);
		const socket = socketClient.socket;
		if (!socket) return;

		socket.emit('case:join', { caseId: numericId });

		const onViewers = (data: { caseId: number; count: number }) => {
			if (data.caseId === numericId) {
				setViewers(data.count);
				bumpScale.value = withSequence(
					withTiming(1.35, { duration: 120 }),
					withTiming(1,    { duration: 180 }),
				);
			}
		};
		socket.on('case:viewersCount', onViewers);

		return () => {
			socket.emit('case:leave', { caseId: numericId });
			socket.off('case:viewersCount', onViewers);
		};
	}, [id, bumpScale]);

	// Sincronizar going cuando el caso carga (stale-while-revalidate)
	useEffect(() => {
		if (!caseItem || !userData?.id) return;
		const alreadyGoing = caseItem.coming.some(
			(c) => String(c.userId) === String(userData.id),
		);
		setGoing(alreadyGoing);
	}, [caseItem, userData?.id]);

	// Loading state
	if (loading && !caseItem) {
		return (
			<View style={styles.root}>
				<CaseDetailHeader
					title="Cargando…"
					paddingTop={insets.top}
					onBack={() => router.back()}
				/>
				<View style={[styles.notFound, { gap: 12 }]}>
					<Icon name="flag" size={32} color={tokens.color.textSoft} />
					<Text style={styles.notFoundTitle}>Cargando caso…</Text>
				</View>
			</View>
		);
	}

	// Error state
	if (error && !caseItem) {
		return (
			<View style={styles.root}>
				<CaseDetailHeader
					title="Detalle del caso"
					paddingTop={insets.top}
					onBack={() => router.back()}
				/>
				<View style={styles.notFound}>
					<Icon name="flag" size={32} color={tokens.color.danger} />
					<Text style={styles.notFoundTitle}>No se pudo cargar el caso</Text>
					<Text style={styles.notFoundSub}>{error}</Text>
					<Button label="Reintentar" onPress={() => refresh()} />
				</View>
			</View>
		);
	}

	// Not found
	if (!caseItem) {
		return (
			<View style={styles.root}>
				<CaseDetailHeader
					title="Caso no encontrado"
					paddingTop={insets.top}
					onBack={() => router.back()}
				/>
				<View style={styles.notFound}>
					<Text style={styles.notFoundTitle}>Caso no encontrado</Text>
				</View>
			</View>
		);
	}

	const statusStyle = STATUS_STYLE[caseItem.status];
	const isOwnCase = Boolean(
		userData?.id &&
		caseItem.reporterId &&
		String(userData.id) === String(caseItem.reporterId),
	);
	const showBottomBar = !HIDDEN_BAR_STATUSES.includes(caseItem.status);

	const openCaseActions = () => {
		router.push({
			pathname: '/(main)/case/[id]/rescue',
			params: {
				id,
				lat:     String(caseItem.latitude),
				lng:     String(caseItem.longitude),
				address: caseItem.location,
			},
		});
	};
	const showDonation = caseItem.status === 'rescatado' || caseItem.status === 'en_rescate';

	const liveCount = viewers ?? caseItem.viewers;

	return (
		<View style={styles.root}>
			<CaseDetailHeader
				title={caseItem.name}
				paddingTop={insets.top}
				urgency={caseItem.urgency}
				liveCount={liveCount}
				bumpStyle={bumpStyle}
				blink={blink}
				onBack={() => router.back()}
			/>
			<ScrollView
				contentContainerStyle={[
					styles.scrollContent,
					{ paddingBottom: showBottomBar ? 100 : 24 },
				]}
				showsVerticalScrollIndicator={false}
			>
				{caseItem.photo ? (
					<View style={styles.photoHero}>
						<Image
							source={{ uri: caseItem.photo }}
							style={styles.photoHeroImg}
							contentFit="cover"
						/>
					</View>
				) : (
					<View style={[styles.photoHero, styles.photoHeroPlaceholder]}>
						<Icon name="camera" size={32} color={tokens.color.textSoft} />
						<Text style={styles.photoHeroPlaceholderText}>Sin foto</Text>
					</View>
				)}

				{isOwnCase && (
					<Pressable style={styles.ownCaseBanner} onPress={openCaseActions}>
						<Icon name="flag" size={16} color={tokens.color.primary} />
						<View style={styles.ownCaseBannerTextWrap}>
							<Text style={styles.ownCaseBannerText}>
								Reportaste este caso · gracias por encender la señal
							</Text>
							<Text style={styles.ownCaseChatHint}>Ver rescate y cuidado →</Text>
						</View>
					</Pressable>
				)}

				{/* G3 — Status pill standalone (no en avistado puro) */}
				{caseItem.status !== 'avistado' && (
					<View style={styles.statusPillWrap}>
						<View style={[styles.statusPill, { backgroundColor: statusStyle.color }]}>
							<Icon name={STATUS_ICON[caseItem.status]} size={15} color={statusStyle.textColor} />
							<Text style={[styles.statusPillText, { color: statusStyle.textColor }]}>
								{statusStyle.label}
							</Text>
						</View>
					</View>
				)}

				{/* G10 — Dirección completa multi-línea */}
				<View style={styles.addressRow}>
					<View style={{ marginTop: 2 }}>
					<Icon name="location" size={14} color={tokens.color.textSoft} />
				</View>
					<Text style={styles.addressText}>
						{caseItem.location}
						{liveDistance ? ` · a ${liveDistance}` : ''}
						{caseItem.ago ? ` · ${caseItem.ago}` : ''}
						{approxLocation ? ' · ubicación aproximada' : ''}
					</Text>
				</View>

				{/* Sección 4 — Main card (sin reporter, sin status pill) */}
				<View style={styles.card}>
					<View style={styles.nameRow}>
						<Text style={styles.name}>{caseItem.name}</Text>
					</View>
					<Text style={styles.description}>{caseItem.description}</Text>
				</View>

				{/* A8 — Card "N personas viendo" con avatares apilados */}
				{(viewers ?? caseItem.viewers) > 0 && (
					<View style={styles.card}>
						<View style={styles.viewersRow}>
							<View style={styles.stackedAvatars}>
								{[...Array(Math.min(viewers ?? caseItem.viewers, 4))].map((_, i) => (
									<View key={i} style={[styles.stackedAvatar, { marginLeft: i === 0 ? 0 : -10 }]}>
										<Avatar size={32} name={`V${i + 1}`} />
									</View>
								))}
							</View>
							<Text style={styles.viewersText}>
								<Text style={styles.viewersBold}>{viewers ?? caseItem.viewers} personas</Text>
								{' '}de la zona están viendo este caso
							</Text>
						</View>
					</View>
				)}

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
									{/* G6 — ETA graceful cuando viene vacío */}
									<Text style={styles.comingEta}>
										{person.mode || 'a pie'}
										{person.eta ? <Text style={styles.comingEtaBold}>{` · llega en ${person.eta}`}</Text> : null}
									</Text>
								</View>
								{/* G6 — Chat btn oscuro siempre activo */}
								<Pressable
									style={styles.comingChatBtn}
									onPress={() => router.push({
										pathname: '/(main)/case/[id]/rescue',
										params: { id, lat: String(caseItem.latitude), lng: String(caseItem.longitude), address: caseItem.location },
									})}
								>
									<Icon name="chat" size={16} color="#fff" />
								</Pressable>
							</View>
						))}
					</View>
				)}

				{/* Sección 6 — Timeline colapsable */}
				<View style={styles.card}>
					<Pressable
						style={styles.sectionHeader}
						onPress={() => setTimelineOpen(o => !o)}
						hitSlop={8}
					>
						<Icon name="clock" size={18} color={tokens.color.primary} />
						<Text style={[styles.sectionTitle, { flex: 1 }]}>Línea de tiempo</Text>
						{caseItem.timeline.length > 0 && (
							<Text style={styles.timelineCount}>
								{caseItem.timeline.length} evento{caseItem.timeline.length !== 1 ? 's' : ''}
							</Text>
						)}
						<Icon
							name={timelineOpen ? 'close' : 'arrow'}
							size={16}
							color={tokens.color.textSoft}
						/>
					</Pressable>

					{timelineOpen && (
						<View style={{ marginTop: 12 }}>
							{loading && caseItem.timeline.length === 0 ? (
								<Text style={styles.emptyTimeline}>
									Cargando eventos…
								</Text>
							) : caseItem.timeline.length === 0 ? (
								<Text style={styles.emptyTimeline}>
									Aún no hay eventos registrados.
								</Text>
							) : (
								<View style={styles.timelineWrap}>
									<View style={styles.timelineLine} />
									{caseItem.timeline.map((event, i) => {
										const isLast = i === caseItem.timeline.length - 1;
										const iconName = TIMELINE_ICON[event.icon];
										return (
											<View key={`${event.t}-${i}`} style={styles.timelineItem}>
												<View style={[
													styles.timelineNode,
													{ backgroundColor: isLast ? tokens.color.accent : tokens.color.primarySoft },
												]}>
													<Icon name={iconName} size={15} color={isLast ? '#1A1A2E' : tokens.color.primary} />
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
							)}
						</View>
					)}
				</View>

				{/* Enlace a evolución (post-rescate) */}
				{(caseItem.status === 'rescatado'
					|| caseItem.status === 'hogar_temporal'
					|| caseItem.status === 'adoptado') && (
					<Pressable
						style={styles.evolutionLink}
						onPress={() => router.push(`/(main)/case/${id}/evolution`)}
					>
						<Icon name="camera" size={16} color={tokens.color.primary} />
						<Text style={styles.evolutionLinkText}>
							Ver evolución de {caseItem.name} →
						</Text>
					</Pressable>
				)}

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
					<MapView
						style={styles.miniMap}
						provider={PROVIDER_GOOGLE}
						liteMode
						scrollEnabled={false}
						zoomEnabled={false}
						rotateEnabled={false}
						pitchEnabled={false}
						initialRegion={{
							// A7 — centrar entre el usuario y el pin cuando tenemos ubicación
							latitude: userCoords
								? (userCoords.latitude + caseItem.latitude) / 2
								: caseItem.latitude,
							longitude: userCoords
								? (userCoords.longitude + caseItem.longitude) / 2
								: caseItem.longitude,
							latitudeDelta: userCoords
								? Math.abs(userCoords.latitude - caseItem.latitude) * 2 + 0.004
								: 0.004,
							longitudeDelta: userCoords
								? Math.abs(userCoords.longitude - caseItem.longitude) * 2 + 0.004
								: 0.004,
						}}
					>
						<Marker
							coordinate={{ latitude: caseItem.latitude, longitude: caseItem.longitude }}
							pinColor={tokens.color.danger}
						/>
						{/* A7 — Polyline dasheada caramelo del usuario al caso */}
						{userCoords && (
							<Polyline
								coordinates={[
									{ latitude: userCoords.latitude,  longitude: userCoords.longitude },
									{ latitude: caseItem.latitude,    longitude: caseItem.longitude },
								]}
								strokeColor={tokens.color.primary}
								strokeWidth={2}
								lineDashPattern={[6, 6]}
							/>
						)}
					</MapView>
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
        <View style={{ padding: 16, gap: 12 }}>
          <Button label="Rescate y cuidado" onPress={() => router.push(`/(main)/case/${id}/rescue`)} />
          <Button label="Ver avances" onPress={() => router.push(`/(main)/case/${id}/evolution`)} />
          {caseItem.capabilities?.includes('publish_post') && <Button label="Crear publicación" onPress={() => router.push({ pathname: '/(main)/post-compose', params: { caseId: id } })} />}
          <CasePosts caseId={id} />
        </View>
			</ScrollView>

			{/* Sección 9 — Sticky bottom bar */}
			{showBottomBar && (
				<View style={styles.bottomBar}>
					{!isOwnCase && (
						<Pressable
							style={[
								styles.goBtn,
								{ backgroundColor: going ? tokens.color.success : tokens.color.accent },
								goingLoading && { opacity: 0.7 },
							]}
							disabled={goingLoading || !caseItem.capabilities?.includes('coming') && !going}
							onPress={async () => {
								if (going) {
									router.push(`/(main)/case/${id}/rescue`);
									return;
								}
								if (goingLock.current) return;
								goingLock.current = true;
								setGoingLoading(true);
								try {
									await api.cases.markComing(id, goingOperation.current.key({ id, action: 'coming' }));
									goingOperation.current.clear();
									await refresh();
									setGoing(true);
								} catch (err) {
									Alert.alert('No se pudo confirmar', err instanceof Error ? err.message : 'Intenta de nuevo.');
								} finally {
									goingLock.current = false;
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
								{going ? 'Ver mi participación' : 'Voy en camino'}
							</Text>
						</Pressable>
					)}

					<Pressable
						style={isOwnCase ? styles.ownChatBtn : styles.chatBtn}
						onPress={openCaseActions}
					>
						<Icon name="chat" size={22} color={tokens.color.primary} />
						{isOwnCase ? (
							<Text style={styles.ownChatBtnText}>Rescate y cuidado</Text>
						) : null}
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
	detailHeader: {
		flexDirection:     'row',
		alignItems:        'center',
		paddingHorizontal: 12,
		paddingBottom:     10,
		backgroundColor:   tokens.color.bg,
		borderBottomWidth: 1,
		borderBottomColor: tokens.color.border,
		gap:               8,
	},
	backBtn: {
		width:           36,
		height:          36,
		borderRadius:    18,
		backgroundColor: tokens.color.surface,
		alignItems:      'center',
		justifyContent:  'center',
	},
	detailHeaderTitle: {
		flex:       1,
		fontFamily: tokens.font.head,
		fontSize:   17,
		color:      tokens.color.text,
	},
	detailHeaderRight: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           6,
	},
	notFound: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 16,
	},
	notFoundTitle: {
		fontFamily: tokens.font.head,
		fontSize:   18,
		color:      tokens.color.text,
	},
	notFoundSub: {
		fontFamily:      tokens.font.soft,
		fontSize:        13,
		color:           tokens.color.textSoft,
		textAlign:       'center',
		paddingHorizontal: 24,
	},
	scrollContent: {
		paddingHorizontal: 16,
		paddingTop:        0,
		gap:               14,
	},
	photoHero: {
		height:           240,
		marginHorizontal: -16,
		overflow:         'hidden',
		backgroundColor:  tokens.color.surfaceAlt,
	},
	photoHeroImg: {
		width:  '100%',
		height: '100%',
	},
	photoHeroPlaceholder: {
		alignItems:     'center',
		justifyContent: 'center',
		gap:            8,
	},
	photoHeroPlaceholderText: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
	},
	ownCaseBanner: {
		flexDirection:    'row',
		alignItems:       'center',
		gap:              8,
		backgroundColor:  tokens.color.primarySoft,
		borderRadius:     tokens.radius.md,
		padding:          12,
		marginBottom:     8,
	},
	ownCaseBannerTextWrap: {
		flex: 1,
		gap:  2,
	},
	ownCaseBannerText: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.primary,
	},
	ownCaseChatHint: {
		fontFamily: tokens.font.head,
		fontSize:   12,
		color:      tokens.color.primaryDeep,
	},

	// G3 — Status pill standalone
	statusPillWrap: {
		alignItems: 'flex-start',
	},
	statusPill: {
		flexDirection:  'row',
		alignItems:     'center',
		gap:            6,
		paddingHorizontal: 14,
		paddingVertical:   8,
		borderRadius:   tokens.radius.pill,
	},
	statusPillText: {
		fontFamily: tokens.font.head,
		fontSize:   14,
	},

	// G10 — Dirección multi-línea
	addressRow: {
		flexDirection: 'row',
		alignItems:    'flex-start',
		gap:           6,
	},
	addressText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
		lineHeight: 18,
	},

	// Cards
	card: {
		backgroundColor: tokens.color.surface,
		borderRadius:    tokens.radius.lg,
		padding:         16,
		...tokens.shadow.sm,
	},

	// Main card
	nameRow: {
		marginBottom: 8,
	},
	name: {
		fontFamily:    tokens.font.head,
		fontSize:      26,
		color:         tokens.color.text,
		letterSpacing: -0.5,
	},
	description: {
		fontFamily: tokens.font.body,
		fontSize:   15,
		lineHeight: 22,
		color:      tokens.color.text,
	},

	// A8 — Viewers card
	viewersRow: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           12,
	},
	stackedAvatars: {
		flexDirection: 'row',
		alignItems:    'center',
	},
	stackedAvatar: {
		borderRadius: 16,
		borderWidth:  2,
		borderColor:  tokens.color.surface,
		overflow:     'hidden',
	},
	viewersText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
		lineHeight: 18,
	},
	viewersBold: {
		fontFamily: tokens.font.head,
		color:      tokens.color.text,
	},

	// Coming card
	comingCard: {
		backgroundColor: tokens.color.accent,
		borderRadius:    tokens.radius.lg,
		padding:         16,
	},
	comingHeader: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           8,
		marginBottom:  10,
	},
	comingTitle: {
		flex:       1,
		fontFamily: tokens.font.head,
		fontSize:   15,
		color:      '#1A1A2E',
	},
	comingRow: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           10,
		paddingVertical: 8,
	},
	comingRowBorder: {
		borderTopWidth: 1,
		borderColor:    'rgba(0,0,0,0.08)',
	},
	comingInfo: {
		flex: 1,
	},
	comingName: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      '#1A1A2E',
	},
	comingEta: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      '#5C5C70',
	},
	comingEtaBold: {
		fontFamily: tokens.font.head,
	},
	// G6 — Chat btn oscuro 40×40
	comingChatBtn: {
		width:           40,
		height:          40,
		borderRadius:    20,
		backgroundColor: tokens.color.surfaceDeep,
		alignItems:      'center',
		justifyContent:  'center',
	},

	// Timeline
	sectionHeader: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           8,
		marginBottom:  12,
	},
	sectionTitle: {
		fontFamily: tokens.font.head,
		fontSize:   15,
		color:      tokens.color.text,
	},
	// G4 — Empty state
	emptyTimeline: {
		fontFamily:    tokens.font.soft,
		fontSize:      13,
		color:         tokens.color.textSoft,
		paddingVertical: 12,
		lineHeight:    19,
	},
	timelineWrap: {
		position: 'relative',
	},
	timelineLine: {
		position:        'absolute',
		left:            16,
		top:             8,
		bottom:          8,
		width:           2,
		backgroundColor: tokens.color.border,
	},
	timelineItem: {
		flexDirection: 'row',
		gap:           12,
		alignItems:    'flex-start',
		marginBottom:  14,
	},
	timelineNode: {
		width:        34,
		height:       34,
		borderRadius: 17,
		alignItems:   'center',
		justifyContent: 'center',
		zIndex:       1,
		borderWidth:  3,
		borderColor:  tokens.color.surface,
	},
	timelineContent: {
		flex:       1,
		paddingTop: 4,
	},
	timelineText: {
		fontFamily: tokens.font.body,
		fontSize:   14,
		color:      tokens.color.text,
	},
	timelineWho: {
		fontFamily: tokens.font.head,
	},
	timelineTime: {
		fontFamily:  tokens.font.soft,
		fontSize:    12,
		color:       tokens.color.textSoft,
		marginTop:   2,
	},

	// Location
	locationHeader: {
		flexDirection:  'row',
		justifyContent: 'space-between',
		alignItems:     'center',
		marginBottom:   10,
	},
	mapLink: {
		fontFamily: tokens.font.head,
		fontSize:   12,
		color:      tokens.color.primary,
	},
	miniMap: {
		height:       130,
		borderRadius: tokens.radius.sm,
		overflow:     'hidden',
	},
	timelineCount: {
		fontFamily:  tokens.font.soft,
		fontSize:    12,
		color:       tokens.color.textSoft,
		marginRight: 6,
	},
	evolutionLink: {
		flexDirection:   'row',
		alignItems:      'center',
		gap:             8,
		padding:         14,
		marginBottom:    12,
		borderRadius:    tokens.radius.md,
		backgroundColor: tokens.color.primarySoft,
		borderWidth:     1,
		borderColor:     tokens.color.primary,
	},
	evolutionLinkText: {
		flex:       1,
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      tokens.color.primaryDeep,
	},

	// Donation
	donationCard: {
		borderRadius: tokens.radius.lg,
		padding:      16,
	},
	donationHeader: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           8,
		marginBottom:  6,
	},
	donationTitle: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      '#fff',
	},
	donationSub: {
		fontFamily:   tokens.font.soft,
		fontSize:     13,
		color:        'rgba(255,255,255,0.9)',
		marginBottom: 10,
	},
	progressTrack: {
		height:          8,
		borderRadius:    4,
		backgroundColor: 'rgba(255,255,255,0.25)',
		overflow:        'hidden',
	},
	progressFill: {
		height:          '100%',
		width:           '40%',
		backgroundColor: tokens.color.accent,
		borderRadius:    4,
	},
	donateBtn: {
		marginTop:     12,
		paddingVertical: 12,
		borderRadius:  tokens.radius.pill,
		backgroundColor: '#fff',
		alignItems:    'center',
	},
	donateBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      tokens.color.primary,
	},

	// Bottom bar
	bottomBar: {
		position:        'absolute',
		bottom:          0,
		left:            0,
		right:           0,
		flexDirection:   'row',
		gap:             8,
		paddingHorizontal: 12,
		paddingTop:      12,
		paddingBottom:   28,
		backgroundColor: `${tokens.color.surface}f0`,
		borderTopWidth:  1,
		borderTopColor:  tokens.color.border,
	},
	goBtn: {
		flex:           1,
		height:         54,
		borderRadius:   27,
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'center',
		gap:            8,
	},
	goBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      tokens.color.text,
	},
	goBtnTextActive: {
		color: '#fff',
	},
	// G8 — siempre visible, fondo crema
	chatBtn: {
		width:           54,
		height:          54,
		borderRadius:    27,
		backgroundColor: tokens.color.primarySoft,
		alignItems:      'center',
		justifyContent:  'center',
	},
	ownChatBtn: {
		flex:            1,
		height:          54,
		borderRadius:    27,
		flexDirection:   'row',
		backgroundColor: tokens.color.primarySoft,
		alignItems:      'center',
		justifyContent:  'center',
		gap:             8,
		paddingHorizontal: tokens.spacing.md,
	},
	ownChatBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   15,
		color:      tokens.color.primary,
	},

	// G2 — EN VIVO pequeño en el header
	liveSmallBadge: {
		flexDirection:   'row',
		alignItems:      'center',
		gap:             4,
		backgroundColor: tokens.color.danger,
		paddingHorizontal: 8,
		paddingVertical:   3,
		borderRadius:    tokens.radius.pill,
	},
	liveSmallDot: {
		width:        5,
		height:       5,
		borderRadius: 2.5,
		backgroundColor: '#fff',
	},
	liveSmallText: {
		fontFamily:    tokens.font.head,
		fontSize:      11,
		color:         '#fff',
		letterSpacing: 0.5,
	},
});
