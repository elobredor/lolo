/**
 * EvolutionScreen — Pantalla 6
 * Galería de evolución + reacciones de la comunidad + cierre del ciclo.
 */
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
	ActivityIndicator,
	Alert,
	Dimensions,
	KeyboardAvoidingView,
	Modal,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { inputBarBottomPadding, useKeyboardInset } from '@/hooks/useKeyboardInset';

import { LoloMark } from '@/brand/LoloMark';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { useCaseDetail } from '@/features/case/useCaseDetail';
import { casesApi } from '@/services/api/cases';
import { tokens } from '@/theme/tokens';
import type { CaseFeedComment, EvolutionPhoto } from '@/types/case';

const MOCK_COMMENTS: CaseFeedComment[] = [
	{ author: 'Carlos R.', text: 'Qué felicidad ver cómo está hoy' },
	{ author: 'Sofía M.', text: 'Si necesitan hogar definitivo, escríbanme!' },
	{ author: 'Diego R.',  text: 'Ese rabo contento lo dice todo ♥️' },
];

/** Imágenes locales del mockup (assets/images). */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MOCK_IMAGES = {
	astro1: require('../../../../../assets/images/astro.jpeg'),
	astro2: require('../../../../../assets/images/astro2.png'),
	astro3: require('../../../../../assets/images/astro3.jpeg'),
} as const;

/** MVP: mosaico fijo con imágenes locales hasta que exista timeline real. */
const USE_MOCK_TIMELINE = true;

/** Foto de evolución del mockup — incluye source local opcional para no depender de la red. */
type DemoEvolutionPhoto = EvolutionPhoto & { localSource?: number };

/** Fotos de demo: 1 fila ancha + par en 2 columnas (sin huecos). */
const DEMO_PHOTOS: DemoEvolutionPhoto[] = [
	{ day: 1, tag: 'Primer día',        uri: '', localSource: MOCK_IMAGES.astro1, big: true },
	{ day: 3, tag: 'Primeros cuidados', uri: '', localSource: MOCK_IMAGES.astro2 },
	{ day: 8, tag: 'Mucho mejor',       uri: '', localSource: MOCK_IMAGES.astro3 },
];

const COMMUNITY_AVATARS = [
	'https://i.pravatar.cc/60?img=47',
	'https://i.pravatar.cc/60?img=12',
	'https://i.pravatar.cc/60?img=25',
	'https://i.pravatar.cc/60?img=33',
	'https://i.pravatar.cc/60?img=5',
];

const GRID_GAP = 10;
const H_PAD = 14;
const SCREEN_W = Dimensions.get('window').width;
const CONTENT_W = SCREEN_W - H_PAD * 2;
/** Ancho de celda en columna doble (dos medias + gap = CONTENT_W). */
const CELL_W = (CONTENT_W - GRID_GAP) / 2;

const MOSAIC_H = {
	big:    200,
	half:   180,
	wide:   160,
	single: 180,
} as const;

function mosaicSpansFull(item: DemoEvolutionPhoto): boolean {
	return Boolean(item.big || item.wide);
}

/** Evita huecos: una media celda sin pareja en la fila ocupa todo el ancho. */
function mosaicCellSize(
	item: DemoEvolutionPhoto,
	index: number,
	items: DemoEvolutionPhoto[],
): { width: number; height: number } {
	if (mosaicSpansFull(item)) {
		return {
			width: CONTENT_W,
			height: item.big ? MOSAIC_H.big : MOSAIC_H.wide,
		};
	}
	const next = items[index + 1];
	const hasPair = next != null && !mosaicSpansFull(next);
	if (!hasPair) {
		return { width: CONTENT_W, height: MOSAIC_H.single };
	}
	return { width: CELL_W, height: MOSAIC_H.half };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function pickPhoto(): Promise<string | null> {
	return new Promise((resolve) => {
		Alert.alert('Subir foto', '¿De dónde quieres subir la foto?', [
			{
				text: 'Cámara',
				onPress: async () => {
					const perm = await ImagePicker.requestCameraPermissionsAsync();
					if (!perm.granted) {
						resolve(null);
						return;
					}
					const result = await ImagePicker.launchCameraAsync({
						mediaTypes: ImagePicker.MediaTypeOptions.Images,
						quality: 0.85,
					});
					resolve(result.canceled ? null : result.assets[0]?.uri ?? null);
				},
			},
			{
				text: 'Galería',
				onPress: async () => {
					const result = await ImagePicker.launchImageLibraryAsync({
						mediaTypes: ImagePicker.MediaTypeOptions.Images,
						quality: 0.85,
					});
					resolve(result.canceled ? null : result.assets[0]?.uri ?? null);
				},
			},
			{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
		]);
	});
}

// ── Sub-componentes ───────────────────────────────────────────────────────────

function MosaicSkeleton() {
	return (
		<View style={styles.mosaicGrid}>
			<View
				style={[
					styles.mosaicCell,
					styles.skeletonCell,
					{ width: CONTENT_W, height: MOSAIC_H.big },
				]}
			/>
			{[0, 1].map((i) => (
				<View
					key={i}
					style={[
						styles.mosaicCell,
						styles.skeletonCell,
						{ width: CELL_W, height: MOSAIC_H.half },
					]}
				/>
			))}
		</View>
	);
}

function StackedAvatars({ uris, size = 30 }: { uris: string[]; size?: number }) {
	return (
		<View style={styles.stackedRow}>
			{uris.map((uri, i) => (
				<View
					key={uri}
					style={[
						styles.stackedItem,
						{
							marginLeft: i === 0 ? 0 : -10,
							borderColor: tokens.color.surface,
						},
					]}
				>
					<Avatar uri={uri} size={size} />
				</View>
			))}
		</View>
	);
}

function MosaicCell({
	item,
	index,
	items,
}: {
	item: DemoEvolutionPhoto;
	index: number;
	items: DemoEvolutionPhoto[];
}) {
	const { width, height } = mosaicCellSize(item, index, items);
	const imgSource = item.localSource != null ? item.localSource : { uri: item.uri };
	return (
		<View
			style={[
				styles.mosaicCell,
				{ width, height },
			]}
		>
			<Image source={imgSource} style={StyleSheet.absoluteFill} contentFit="cover" />
			<LinearGradient
				colors={['rgba(0,0,0,0.55)', 'transparent']}
				style={styles.mosaicGradient}
				start={{ x: 0.5, y: 1 }}
				end={{ x: 0.5, y: 0 }}
			/>
			<View style={styles.dayPill}>
				<Text style={styles.dayPillText}>Día {item.day}</Text>
			</View>
			{item.tag ? <Text style={styles.mosaicTag}>{item.tag}</Text> : null}
		</View>
	);
}

// ── Pantalla ──────────────────────────────────────────────────────────────────

export default function EvolutionScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();
	const keyboardInset = useKeyboardInset();
	const { caseItem } = useCaseDetail(id);

	const petName = caseItem?.name ?? 'el caso';
	const dayCount = 12;

	const [photos, setPhotos] = useState<DemoEvolutionPhoto[]>(DEMO_PHOTOS);
	const [loadingTimeline, setLoadingTimeline] = useState(true);
	const [timelineError, setTimelineError] = useState(false);
	const [uploading, setUploading] = useState(false);

	const [closeModalOpen, setCloseModalOpen] = useState(false);
	const [finalPhoto, setFinalPhoto] = useState<string | null>(null);
	const [caption, setCaption] = useState('');
	const [closing, setClosing] = useState(false);

	const loadTimeline = useCallback(async () => {
		if (!id) return;
		setLoadingTimeline(true);
		setTimelineError(false);
		try {
			if (USE_MOCK_TIMELINE) {
				setPhotos(DEMO_PHOTOS);
				return;
			}
			const data = await casesApi.getTimeline(id);
			if (data.length > 0) {
				setPhotos(
					data.map((p) => ({
						...p,
						localSource: MOCK_IMAGES.astro1,
					})),
				);
			} else {
				setPhotos(DEMO_PHOTOS);
			}
		} catch {
			setPhotos(DEMO_PHOTOS);
			setTimelineError(false);
		} finally {
			setLoadingTimeline(false);
		}
	}, [id]);

	useEffect(() => {
		loadTimeline();
	}, [loadTimeline]);

	async function handleUploadPhoto() {
		if (!id || uploading) return;
		const uri = await pickPhoto();
		if (!uri) return;

		setUploading(true);
		try {
			await casesApi.addEvolutionPhoto(id, uri);
			await loadTimeline();
		} catch {
			const nextDay = Math.max(...photos.map((p) => p.day), 0) + 1;
			setPhotos((prev) => [
				...prev,
				{ day: nextDay, tag: 'Actualización', uri, wide: true },
			]);
		} finally {
			setUploading(false);
		}
	}

	async function handleCloseCycle() {
		if (!id || !finalPhoto || closing) return;
		setClosing(true);
		try {
			await casesApi.closeCycle(id, { finalPhoto, caption });
		} catch {
			// MVP: mock — navegar igual
		} finally {
			setClosing(false);
			setCloseModalOpen(false);
			router.replace('/(main)/home');
		}
	}

	return (
		<View style={[styles.root, { paddingTop: insets.top }]}>
			{/* Header */}
			<View style={styles.header}>
				<Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={12}>
					<Icon name="arrowLeft" size={20} color={tokens.color.text} />
				</Pressable>
				<View style={styles.headerCenter}>
					<Text style={styles.headerTitle} numberOfLines={1}>{petName}</Text>
					<Text style={styles.headerSub}>
						<Text style={styles.headerSubDot}>● </Text>
						Día {dayCount} · ciclo casi completo
					</Text>
				</View>
				<Pressable style={styles.shareBtn}>
					<Icon name="share" size={17} color={tokens.color.text} />
				</Pressable>
			</View>

			<ScrollView
				contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}
				showsVerticalScrollIndicator={false}
			>
				{/* B1 — Lolo pide foto */}
				<View style={styles.card}>
					<LoloMark size={36} />
					<View style={styles.loloCardBody}>
						<Text style={styles.loloLabel}>Lolo · hace 2 min</Text>
						<Text style={styles.loloText}>
							¡Hola! Pasaron 3 días desde la última foto.{' '}
							<Text style={styles.loloTextBold}>
								¿Puedes enviarme una de cómo sigue {petName}?
							</Text>
						</Text>
						<Pressable
							style={[styles.uploadBtn, uploading && { opacity: 0.7 }]}
							onPress={handleUploadPhoto}
							disabled={uploading}
						>
							{uploading ? (
								<ActivityIndicator color="#fff" size="small" />
							) : (
								<>
									<Icon name="camera" size={15} color="#fff" />
									<Text style={styles.uploadBtnText}>Subir foto de evolución</Text>
								</>
							)}
						</Pressable>
					</View>
				</View>

				{/* B2 — Mosaico */}
				<Text style={styles.sectionLabel}>Cómo va {petName}</Text>
				{loadingTimeline ? (
					<MosaicSkeleton />
				) : timelineError || photos.length === 0 ? (
					<View style={styles.emptyTimeline}>
						<Icon name="camera" size={28} color={tokens.color.textSoft} />
						<Text style={styles.emptyTimelineText}>
							No hay fotos aún · sé el primero en documentar
						</Text>
						<Pressable
							style={[styles.emptyTimelineBtn, uploading && { opacity: 0.7 }]}
							onPress={handleUploadPhoto}
							disabled={uploading}
						>
							{uploading ? (
								<ActivityIndicator color="#fff" size="small" />
							) : (
								<Text style={styles.emptyTimelineBtnText}>Subir primera foto</Text>
							)}
						</Pressable>
					</View>
				) : (
					<View style={styles.mosaicGrid}>
						{photos.map((item, i) => (
							<MosaicCell
								key={`${item.day}-${i}`}
								item={item}
								index={i}
								items={photos}
							/>
						))}
					</View>
				)}

				{/* B3 — Comunidad */}
				<View style={[styles.card, styles.communityCard]}>
					<View style={styles.communityTitleRow}>
						<Icon name="heart" size={15} color={tokens.color.danger} />
						<Text style={styles.communityTitle}>La comunidad celebra</Text>
					</View>
					<View style={styles.communityMeta}>
						<StackedAvatars uris={COMMUNITY_AVATARS} />
						<Text style={styles.communityCount}>
							<Text style={styles.communityBold}>María, Carlos</Text>
							{' '}y <Text style={styles.communityBold}>118 más</Text>
						</Text>
					</View>
					{MOCK_COMMENTS.map((c) => (
						<View key={c.author ?? c.id ?? c.text} style={styles.commentBubble}>
							<Text style={styles.commentText}>
								<Text style={styles.commentAuthor}>{c.author ?? c.user}</Text>
								{' · '}{c.text}
							</Text>
						</View>
					))}
				</View>

				{/* B4 — Cerrar el ciclo */}
				<LinearGradient
					colors={[tokens.color.success, '#1F8A5B']}
					start={{ x: 0, y: 0 }}
					end={{ x: 1, y: 1 }}
					style={styles.closeCard}
				>
					<View style={styles.closeHeader}>
						<View style={styles.closeIconWrap}>
							<Icon name="flag" size={20} color="#fff" />
						</View>
						<View style={styles.closeHeaderText}>
							<Text style={styles.closeTitle}>Cerrar el ciclo</Text>
							<Text style={styles.closeSub}>
								Comparte el final feliz con la comunidad
							</Text>
						</View>
					</View>
					<Pressable
						style={styles.closeBtn}
						onPress={() => setCloseModalOpen(true)}
					>
						<Text style={styles.closeBtnText}>
							Publicar historia de {petName}
						</Text>
					</Pressable>
				</LinearGradient>
			</ScrollView>

			{/* Modal — composer cierre del ciclo */}
			<Modal
				visible={closeModalOpen}
				animationType="slide"
				transparent
				onRequestClose={() => setCloseModalOpen(false)}
			>
				<View style={styles.modalOverlay}>
					<KeyboardAvoidingView
						behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
					>
						<View style={[styles.modalSheet, { paddingBottom: inputBarBottomPadding(insets.bottom, keyboardInset, 20) }]}>
						<View style={styles.modalHeader}>
							<Text style={styles.modalTitle}>Publicar historia</Text>
							<Pressable onPress={() => setCloseModalOpen(false)} hitSlop={12}>
								<Icon name="close" size={20} color={tokens.color.text} />
							</Pressable>
						</View>

						<Pressable
							style={styles.modalPhotoBox}
							onPress={async () => {
								const uri = await pickPhoto();
								if (uri) setFinalPhoto(uri);
							}}
						>
							{finalPhoto ? (
								<Image
									source={{ uri: finalPhoto }}
									style={styles.modalPhoto}
									contentFit="cover"
								/>
							) : (
								<View style={styles.modalPhotoPlaceholder}>
									<Icon name="camera" size={28} color={tokens.color.textSoft} />
									<Text style={styles.modalPhotoHint}>Toca para elegir foto final</Text>
								</View>
							)}
						</Pressable>

						<TextInput
							style={styles.modalInput}
							placeholder={`Comparte con la comunidad el final feliz de ${petName}…`}
							placeholderTextColor={tokens.color.textSoft}
							multiline
							value={caption}
							onChangeText={setCaption}
							textAlignVertical="top"
						/>

						<Pressable
							style={[
								styles.modalSubmit,
								(!finalPhoto || closing) && { opacity: 0.5 },
							]}
							onPress={handleCloseCycle}
							disabled={!finalPhoto || closing}
						>
							{closing ? (
								<ActivityIndicator color="#fff" />
							) : (
								<Text style={styles.modalSubmitText}>Publicar y cerrar ciclo</Text>
							)}
						</Pressable>
						</View>
					</KeyboardAvoidingView>
				</View>
			</Modal>
		</View>
	);
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	root: {
		flex:            1,
		backgroundColor: tokens.color.bg,
	},
	header: {
		flexDirection:  'row',
		alignItems:     'center',
		paddingHorizontal: H_PAD,
		paddingVertical: 10,
		gap:            10,
	},
	backBtn: {
		width:           40,
		height:          40,
		borderRadius:    20,
		backgroundColor: tokens.color.surface,
		alignItems:      'center',
		justifyContent:  'center',
		...tokens.shadow.sm,
	},
	headerCenter: {
		flex: 1,
	},
	headerTitle: {
		fontFamily: tokens.font.head,
		fontSize:   17,
		color:      tokens.color.text,
	},
	headerSub: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.textSoft,
		marginTop:  2,
	},
	headerSubDot: {
		color: tokens.color.success,
		fontFamily: tokens.font.head,
	},
	shareBtn: {
		width:           40,
		height:          40,
		borderRadius:    20,
		backgroundColor: tokens.color.surface,
		alignItems:      'center',
		justifyContent:  'center',
		...tokens.shadow.sm,
	},
	scroll: {
		paddingHorizontal: H_PAD,
		paddingTop:        4,
		gap:               0,
	},
	card: {
		flexDirection:   'row',
		gap:             10,
		padding:         14,
		borderRadius:    tokens.radius.md,
		backgroundColor: tokens.color.surface,
		marginBottom:    14,
		...tokens.shadow.md,
	},
	loloCardBody: {
		flex: 1,
	},
	loloLabel: {
		fontFamily:    tokens.font.head,
		fontSize:      11,
		color:         tokens.color.primaryDeep,
		letterSpacing: 0.4,
		textTransform: 'uppercase',
		marginBottom:  3,
	},
	loloText: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      tokens.color.text,
		lineHeight: 20,
	},
	loloTextBold: {
		fontFamily: tokens.font.head,
	},
	uploadBtn: {
		flexDirection:     'row',
		alignItems:        'center',
		gap:               6,
		alignSelf:         'flex-start',
		marginTop:         10,
		paddingVertical:   10,
		paddingHorizontal: 14,
		borderRadius:      tokens.radius.pill,
		backgroundColor:   tokens.color.primary,
	},
	uploadBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   13,
		color:      '#fff',
	},
	sectionLabel: {
		fontFamily:    tokens.font.head,
		fontSize:      13,
		color:         tokens.color.textSoft,
		letterSpacing: 0.5,
		textTransform: 'uppercase',
		marginBottom:  10,
		marginLeft:    4,
	},
	mosaicGrid: {
		flexDirection:  'row',
		flexWrap:       'wrap',
		gap:            GRID_GAP,
		marginBottom:   14,
	},
	mosaicCell: {
		borderRadius: tokens.radius.sm,
		overflow:     'hidden',
		...tokens.shadow.sm,
	},
	skeletonCell: {
		backgroundColor: tokens.color.surfaceAlt,
	},
	emptyTimeline: {
		alignItems:      'center',
		justifyContent:  'center',
		paddingVertical: 32,
		paddingHorizontal: 20,
		marginBottom:    14,
		gap:             12,
		backgroundColor: tokens.color.surface,
		borderRadius:    tokens.radius.md,
		...tokens.shadow.sm,
	},
	emptyTimelineText: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      tokens.color.textSoft,
		textAlign:  'center',
		lineHeight: 20,
	},
	emptyTimelineBtn: {
		paddingVertical:   10,
		paddingHorizontal: 18,
		borderRadius:      tokens.radius.pill,
		backgroundColor:   tokens.color.primary,
	},
	emptyTimelineBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   13,
		color:      '#fff',
	},
	mosaicGradient: {
		...StyleSheet.absoluteFillObject,
	},
	dayPill: {
		position:        'absolute',
		top:             8,
		left:            8,
		paddingVertical: 3,
		paddingHorizontal: 8,
		borderRadius:    tokens.radius.pill,
		backgroundColor: 'rgba(255,255,255,0.95)',
	},
	dayPillText: {
		fontFamily: tokens.font.head,
		fontSize:   10,
		color:      tokens.color.text,
		letterSpacing: 0.4,
	},
	mosaicTag: {
		position:     'absolute',
		bottom:       8,
		left:         8,
		fontFamily:   tokens.font.head,
		fontSize:     14,
		color:        '#fff',
	},
	communityCard: {
		flexDirection: 'column',
	},
	communityTitleRow: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           6,
		marginBottom:  10,
	},
	communityTitle: {
		fontFamily: tokens.font.head,
		fontSize:   13,
		color:      tokens.color.text,
	},
	communityMeta: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           8,
		marginBottom:  8,
	},
	communityCount: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.text,
	},
	communityBold: {
		fontFamily: tokens.font.head,
	},
	stackedRow: {
		flexDirection: 'row',
	},
	stackedItem: {
		borderWidth: 2,
		borderRadius: 999,
	},
	commentBubble: {
		backgroundColor: tokens.color.surfaceAlt,
		borderRadius:    10,
		paddingVertical: 8,
		paddingHorizontal: 10,
		marginBottom:    6,
	},
	commentText: {
		fontFamily: tokens.font.soft,
		fontSize:   12.5,
		color:      tokens.color.text,
		lineHeight: 18,
	},
	commentAuthor: {
		fontFamily: tokens.font.head,
	},
	closeCard: {
		borderRadius: tokens.radius.md,
		padding:      18,
		marginBottom: 8,
	},
	closeHeader: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           10,
	},
	closeIconWrap: {
		width:           42,
		height:          42,
		borderRadius:    21,
		backgroundColor: 'rgba(255,255,255,0.22)',
		alignItems:      'center',
		justifyContent:  'center',
	},
	closeHeaderText: {
		flex: 1,
	},
	closeTitle: {
		fontFamily: tokens.font.head,
		fontSize:   17,
		color:      '#fff',
		lineHeight: 20,
	},
	closeSub: {
		fontFamily: tokens.font.soft,
		fontSize:   12.5,
		color:      'rgba(255,255,255,0.92)',
		marginTop:  2,
	},
	closeBtn: {
		marginTop:       12,
		height:          44,
		borderRadius:    22,
		backgroundColor: '#fff',
		alignItems:      'center',
		justifyContent:  'center',
	},
	closeBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      tokens.color.success,
	},
	modalOverlay: {
		flex:            1,
		backgroundColor: 'rgba(0,0,0,0.45)',
		justifyContent:  'flex-end',
	},
	modalSheet: {
		backgroundColor: tokens.color.surface,
		borderTopLeftRadius:  tokens.radius.lg,
		borderTopRightRadius: tokens.radius.lg,
		padding:              20,
		gap:                  14,
	},
	modalHeader: {
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
	},
	modalTitle: {
		fontFamily: tokens.font.head,
		fontSize:   18,
		color:      tokens.color.text,
	},
	modalPhotoBox: {
		height:       180,
		borderRadius: tokens.radius.md,
		overflow:     'hidden',
		borderWidth:  1,
		borderColor:  tokens.color.border,
	},
	modalPhoto: {
		width:  '100%',
		height: '100%',
	},
	modalPhotoPlaceholder: {
		flex:            1,
		alignItems:      'center',
		justifyContent:  'center',
		gap:             8,
		backgroundColor: tokens.color.surfaceAlt,
	},
	modalPhotoHint: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
	},
	modalInput: {
		minHeight:       90,
		borderRadius:    tokens.radius.md,
		borderWidth:     1,
		borderColor:     tokens.color.border,
		padding:         14,
		fontFamily:      tokens.font.soft,
		fontSize:        14,
		color:           tokens.color.text,
		backgroundColor: tokens.color.bg,
	},
	modalSubmit: {
		height:          52,
		borderRadius:    tokens.radius.pill,
		backgroundColor: tokens.color.success,
		alignItems:      'center',
		justifyContent:  'center',
	},
	modalSubmitText: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      '#fff',
	},
});
