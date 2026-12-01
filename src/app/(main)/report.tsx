/**
 * ReportScreen — Pantalla 3
 *
 * Flujo: recibe { photoUri, lat, lng, address } desde camera.tsx,
 * presenta el formulario de avistamiento (RHF + Zod) y llama a
 * api.cases.create() en el submit.
 *
 * Secciones:
 *   1. Header — cerrar + título + "Paso 2 de 3"
 *   1b. Título editable del reporte
 *   2. Foto preview — 260px + botón de retomar
 *   3. Urgencia — 3 tarjetas
 *   4. Especie — 3 botones
 *   5. Ubicación — pill con dirección GPS
 *   6. Descripción — TextInput multiline + chips rápidos
 *   7. Tip card — consejo de seguridad
 *   ── Sticky bottom: "Publicar reporte"
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useController, useForm, type FieldErrors } from 'react-hook-form';
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import MapView, { Marker } from 'react-native-maps';
import { BARRANQUILLA_DEFAULT } from '@/hooks/useLocation';

import { LoloMark } from '@/brand/LoloMark';
import { Icon } from '@/components/ui/Icon';
import { SignalBeam } from '@/components/ui/SignalBeam';
import { createReportFlowId } from '@/diagnostics/flowLogger';
import { usePhotoAnalysis } from '@/hooks/usePhotoAnalysis';
import { PendingOperation } from '@/services/api/operation';
import { AI_ENABLED } from '@/services/constants';
import { casesApi } from '@/services/api/cases';
import { useAppDispatch } from '@/store/hooks';
import { upsertCase } from '@/store/slices/casesSlice';
import {
	reportAnalysisCompleted,
	reportAnalysisFailed,
	reportAnalysisStarted,
	reportCaseCreated,
	reportDraftPatched,
	reportFlowCancelled,
	reportFlowStarted,
	reportInteractionRecorded,
	reportScreenEntered,
	reportSubmissionFailed,
	reportSubmissionStarted,
} from '@/store/slices/reportFlowSlice';
import { tokens } from '@/theme/tokens';

// ── Schema ────────────────────────────────────────────────────────────────────

const schema = z.object({
	name: z
		.string()
		.min(3, 'Mínimo 3 caracteres')
		.max(40, 'Máximo 40 caracteres'),
	urgency:     z.enum(['critico', 'urgente', 'observacion']),
	species:     z.enum(['perro', 'gato', 'otro']),
	description: z
		.string()
		.max(300)
		.refine((s) => s.length === 0 || s.length >= 10, {
			message: 'Mínimo 10 caracteres',
		}),
	tags:     z.array(z.string()).max(5).optional(),
	lat: z.string().refine(v => v.trim() !== '' && Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 90, 'Confirma la latitud.'),
	lng: z.string().refine(v => v.trim() !== '' && Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 180, 'Confirma la longitud.'),
	address:  z.string(),
	photoUri: z.string().min(1, 'Agrega una foto del animal.'),
});

type FormValues = z.infer<typeof schema>;

// ── Constantes ────────────────────────────────────────────────────────────────

const URGENCY_OPTIONS: {
	value: FormValues['urgency'];
	label: string;
	emoji: string;
	color: string;
	bg: string;
}[] = [
	{ value: 'critico',     label: 'Crítico',     emoji: '🔴', color: tokens.color.danger,  bg: '#FFF0F0' },
	{ value: 'urgente',     label: 'Urgente',     emoji: '🟡', color: '#B45309',            bg: '#FFFBEB' },
	{ value: 'observacion', label: 'Observación', emoji: '🟢', color: tokens.color.success, bg: '#F0FDF4' },
];

const SPECIES_OPTIONS: {
	value: FormValues['species'];
	label: string;
	emoji: string;
}[] = [
	{ value: 'perro', label: 'Perro', emoji: '🐶' },
	{ value: 'gato',  label: 'Gato',  emoji: '🐱' },
	{ value: 'otro',  label: 'Otro',  emoji: '🐾' },
];

const QUICK_TAGS = ['Herido', 'Asustado', 'Flaco', 'Con collar', 'Parece perdido'];

const TITLE_MAX_LEN = 35;

/** Título corto a partir de la descripción IA (corta en límite de palabra). */
function buildReportTitle(description: string, maxLen = TITLE_MAX_LEN): string {
	const trimmed = description.trim();
	if (trimmed.length <= maxLen) return trimmed;
	const cut = trimmed.slice(0, maxLen);
	const lastSpace = cut.lastIndexOf(' ');
	if (lastSpace >= Math.floor(maxLen * 0.45)) {
		return cut.slice(0, lastSpace).trimEnd();
	}
	return cut.trimEnd();
}

function mapAiTags(tags: string[]): string[] {
	return tags
		.map((apiTag) => {
			const norm = apiTag.toLowerCase().replace(/_/g, ' ').trim();
			return QUICK_TAGS.find(
				(t) =>
					t.toLowerCase() === norm ||
					t.toLowerCase().replace(/\s/g, '') === norm.replace(/\s/g, ''),
			);
		})
		.filter((t): t is string => !!t);
}

// ── Sub-componentes ───────────────────────────────────────────────────────────

function SectionTitle({ label }: { label: string }) {
	return <Text style={styles.sectionTitle}>{label}</Text>;
}

// ── Pantalla ──────────────────────────────────────────────────────────────────

export default function ReportScreen() {
	const dispatch = useAppDispatch();
	const insets   = useSafeAreaInsets();
	const params   = useLocalSearchParams<{
		photoUri: string;
		lat:      string;
		lng:      string;
		address:  string;
		locationSource?: string;
		capturedAt?: string;
		accuracyM?: string;
	}>();

	const {
		control,
		handleSubmit,
		formState: { isSubmitting, errors },
		setValue,
	} = useForm<FormValues>({
		resolver:      zodResolver(schema),
		defaultValues: {
			name:        '',
			urgency:     'urgente',
			species:     'perro',
			description: '',
			tags:        [],
			lat:         params.lat      ?? '',
			lng:         params.lng      ?? '',
			address:     params.address  ?? '',
			photoUri:    params.photoUri ?? '',
		},
	});

	const { field: latField } = useController({ name: 'lat', control });
  const { field: lngField } = useController({ name: 'lng', control });
  const { field: addressField } = useController({ name: 'address', control });
  const [locationSource, setLocationSource] = useState<'device' | 'manual_pin'>(params.locationSource === 'device' ? 'device' : 'manual_pin');
  const [addressSource, setAddressSource] = useState<'user' | 'reverse_geocoded'>('reverse_geocoded');
  const [locationCapturedAt, setLocationCapturedAt] = useState(params.capturedAt || new Date().toISOString());
  const { field: nameField    } = useController({ name: 'name',        control });
	const { field: urgencyField } = useController({ name: 'urgency',     control });
	const { field: speciesField } = useController({ name: 'species',     control });
	const { field: descField    } = useController({ name: 'description', control });

	// Protege descripción y título de sobreescritura si el usuario ya editó
	const userEditedDesc = useRef(false);
	const userEditedName = useRef(false);

	const pendingOperation = useRef(new PendingOperation());
	const submitLock = useRef(false);
	const [submitError, setSubmitError]     = useState<string | null>(null);
	const [beamActive, setBeamActive]       = useState(false);
	const [justPublished, setJustPublished] = useState(false);

	const photoUri = params.photoUri ?? '';
	const {
		analyze,
		status: analysisStatus,
		analysis,
		error: analysisError,
	} = usePhotoAnalysis();
	const isAnalyzing  = analysisStatus === 'loading';
	const analysisDone = analysisStatus === 'done';

	useEffect(() => {
		dispatch(reportFlowStarted({
			flowId: createReportFlowId(),
			source: 'report_direct_entry',
		}));
		dispatch(reportScreenEntered('report'));
		dispatch(reportDraftPatched({
			photoUri:  photoUri || null,
			latitude:  Number.isFinite(Number(params.lat)) ? Number(params.lat) : null,
			longitude: Number.isFinite(Number(params.lng)) ? Number(params.lng) : null,
			address:   params.address ?? '',
		}));
		dispatch(reportInteractionRecorded({
			name:    'report_screen_mounted',
			details: {
				hasPhoto:  !!photoUri,
				hasCoords: Number.isFinite(Number(params.lat)) && Number.isFinite(Number(params.lng)),
				address:   params.address ?? '',
			},
		}));
	}, [dispatch, params.address, params.lat, params.lng, photoUri]);

	// Disparar análisis al montar
	useEffect(() => {
		if (!AI_ENABLED) return;
		if (!photoUri) {
			dispatch(reportInteractionRecorded({ name: 'photo_analysis_skipped_no_photo' }));
			return;
		}
		dispatch(reportAnalysisStarted());
		dispatch(reportInteractionRecorded({ name: 'photo_analysis_requested' }));
		void analyze(photoUri);
	}, [photoUri, analyze, dispatch]);

	// Aplicar resultados IA al formulario
	useEffect(() => {
		if (analysisStatus !== 'done' || !analysis) return;

		const draftPatch: Parameters<typeof reportDraftPatched>[0] = {
			urgency: analysis.urgency,
			species: analysis.species,
		};

		// Urgencia y especie: siempre se aplican (son selecciones, no texto libre)
		setValue('urgency', analysis.urgency, { shouldDirty: false });
		setValue('species', analysis.species, { shouldDirty: false });

		// Descripción: solo si el usuario no la tocó
		if (!userEditedDesc.current) {
			setValue('description', analysis.description, { shouldDirty: false });
			draftPatch.description = analysis.description;
		}

		// Título: resumen corto de la descripción IA, solo si el usuario no lo tocó
		let aiTitle = '';
		if (!userEditedName.current) {
			const raw = analysis.description?.trim() ?? '';
			aiTitle = raw ? buildReportTitle(raw) : '';
			if (aiTitle.length >= 3) {
				setValue('name', aiTitle, { shouldDirty: false });
				draftPatch.title = aiTitle;
			}
		}

		const mapped = mapAiTags(analysis.tags ?? []);
		if (mapped.length > 0) {
			setValue('tags', mapped, { shouldDirty: false });
			draftPatch.tags = mapped;
		}
		dispatch(reportAnalysisCompleted(analysis));
		dispatch(reportDraftPatched(draftPatch));
		dispatch(reportInteractionRecorded({
			name:    'photo_analysis_applied',
			details: {
				appliedDescription: !userEditedDesc.current,
				appliedTitle:       !userEditedName.current && aiTitle.length >= 3,
				mappedTags:         mapped,
			},
		}));
	}, [analysisStatus, analysis, dispatch, setValue]);

	useEffect(() => {
		if (analysisStatus !== 'error') return;
		const message = analysisError ?? 'Error al analizar la foto';
		dispatch(reportAnalysisFailed(message));
		dispatch(reportInteractionRecorded({
			name:    'photo_analysis_failed',
			details: { message },
		}));
	}, [analysisError, analysisStatus, dispatch]);

	async function onSubmit(values: FormValues) {
		if (submitLock.current) return;
		submitLock.current = true;
		setSubmitError(null);
		setBeamActive(true);
		dispatch(reportDraftPatched({
			photoUri:   values.photoUri || null,
			latitude:   Number.isFinite(Number(values.lat)) ? Number(values.lat) : null,
			longitude:  Number.isFinite(Number(values.lng)) ? Number(values.lng) : null,
			address:    values.address,
			title:      values.name,
			description: values.description,
			urgency:    values.urgency,
			species:    values.species,
			tags:       values.tags ?? [],
		}));
		dispatch(reportSubmissionStarted());
		dispatch(reportInteractionRecorded({
			name:    'report_submit_started',
			details: {
				hasPhoto:         !!values.photoUri,
				titleLength:      values.name.length,
				descriptionLength: values.description.length,
				urgency:          values.urgency,
				species:          values.species,
				tags:             values.tags ?? [],
			},
		}));
		try {
			const created = await casesApi.create(
				{
					title:       values.name.trim(),
					description: values.description ?? '',
					urgency:     values.urgency,
					species:     values.species,
					lat:         parseFloat(values.lat),
					lng:         parseFloat(values.lng),
					address: values.address,
          locationSource, capturedAt: locationCapturedAt,
          accuracyM: locationSource === 'device' && params.accuracyM ? Number(params.accuracyM) : null,
          addressSource,
          tags:        values.tags ?? [],
				},
				values.photoUri,
				pendingOperation.current.key({ values, locationSource, locationCapturedAt, addressSource, accuracyM: params.accuracyM ?? null }),
			);
			pendingOperation.current.clear();
			dispatch(upsertCase(created));
			dispatch(reportCaseCreated(created));
			dispatch(reportInteractionRecorded({
				name:    'report_submit_succeeded',
				details: {
					caseId: created.id,
					status: created.status,
				},
			}));
			setJustPublished(true);
			await new Promise((resolve) => setTimeout(resolve, 450));
			router.replace(`/(main)/case/${created.id}`);
		} catch (err: unknown) {
			const msg = err instanceof Error ? err.message : 'Error al publicar el reporte';
			setSubmitError(msg);
			dispatch(reportSubmissionFailed(msg));
			dispatch(reportInteractionRecorded({
				name:    'report_submit_failed',
				details: { message: msg },
			}));
		} finally {
			submitLock.current = false;
			setBeamActive(false);
			setJustPublished(false);
		}
	}

	function onInvalid(errorsFound: FieldErrors<FormValues>) {
		dispatch(reportInteractionRecorded({
			name:    'report_validation_failed',
			details: { fields: Object.keys(errorsFound) },
		}));
	}

	function closeReport() {
		dispatch(reportFlowCancelled({ reason: 'report_closed' }));
		router.back();
	}

	function retakePhoto() {
		dispatch(reportInteractionRecorded({ name: 'report_retake_photo_pressed' }));
		router.replace('/(main)/camera');
	}


	return (
		<View style={[styles.root, { paddingBottom: insets.bottom + 88 }]}>
			<SignalBeam active={beamActive} />
			{justPublished && (
				<View style={styles.publishedBanner} pointerEvents="none">
					<Icon name="checkCircle" size={16} color="#fff" />
					<Text style={styles.publishedBannerText}>¡Reporte publicado!</Text>
				</View>
			)}

			{/* ── Scroll body ───────────────────────────────────────────────── */}
			<ScrollView
				style={styles.scroll}
				contentContainerStyle={styles.scrollContent}
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
			>
				{/* 1 · Header */}
				<View style={styles.header}>
					<Pressable style={styles.closeBtn} onPress={closeReport} hitSlop={12}>
						<Icon name="close" size={20} color={tokens.color.text} />
					</Pressable>
					<View style={styles.headerCenter}>
						<Text style={styles.headerTitle}>{'Reportar avistamiento'}</Text>
						<Text style={styles.headerStep}>{'Paso 2 de 3'}</Text>
					</View>
					<View style={{ width: 36 }} />
				</View>

				{/* ── Banner de estado del análisis IA ─────────────────────── */}
				{isAnalyzing && (
					<View style={styles.aiBannerLoading}>
						<LoloMark size={22} />
						<Text style={styles.aiBannerLoadingText}>{'Lolo está analizando la foto…'}</Text>
						<ActivityIndicator color={tokens.color.primary} size="small" />
					</View>
				)}
				{analysisDone && (
					<View style={styles.aiBannerDone}>
						<Icon name="checkCircle" size={15} color={tokens.color.success} />
						<Text style={styles.aiBannerDoneText}>{'Análisis completado · puedes editar los campos'}</Text>
					</View>
				)}
				{analysisStatus === 'error' && (
					<View style={styles.aiBannerError}>
						<Icon name="bolt" size={15} color="#92400E" />
						<Text style={styles.aiBannerErrorText}>{'No pudimos analizar la foto. Completa los campos manualmente.'}</Text>
					</View>
				)}

				{/* 1b · Título editable */}
				<SectionTitle label="Título del reporte" />
				<TextInput
					style={[
						styles.titleInput,
						errors.name    && styles.inputError,
						isAnalyzing    && styles.inputDisabled,
					]}
					placeholder={isAnalyzing ? 'Esperando análisis…' : 'Ej: Perro herido en el parque'}
					placeholderTextColor={tokens.color.textSoft}
					maxLength={40}
					editable={!isAnalyzing}
					value={nameField.value}
					onChangeText={(t) => {
						userEditedName.current = true;
						nameField.onChange(t);
						dispatch(reportDraftPatched({ title: t }));
						dispatch(reportInteractionRecorded({
							name:    'report_title_changed',
							details: { length: t.length },
						}));
					}}
					returnKeyType="done"
				/>
				{errors.name && (
					<Text style={styles.fieldError}>{errors.name.message}</Text>
				)}

				{/* 2 · Foto preview */}
				<View style={styles.photoCard}>
					{params.photoUri ? (
						<>
							<Image
								source={{ uri: params.photoUri }}
								style={styles.photoImg}
								contentFit="cover"
							/>
							<Pressable
								style={styles.retakeBtn}
								onPress={retakePhoto}
							>
								<Icon name="flip" size={14} color="#fff" />
								<Text style={styles.retakeLabel}>{'Repetir'}</Text>
							</Pressable>
						</>
					) : (
						<View style={[styles.photoImg, styles.photoPlaceholder]}>
							<Icon name="camera" size={32} color={tokens.color.textSoft} />
							<Text style={styles.photoPlaceholderText}>{'Sin foto'}</Text>
						</View>
					)}
				</View>

				{/* 3 · Urgencia */}
				<SectionTitle label="¿Qué tan urgente es?" />
				<View style={styles.urgencyRow}>
					{URGENCY_OPTIONS.map((opt) => {
						const selected = urgencyField.value === opt.value;
						return (
							<Pressable
								key={opt.value}
								style={[
									styles.urgencyCard,
									{ backgroundColor: opt.bg },
									selected && { borderColor: opt.color, borderWidth: 2 },
								]}
								onPress={() => {
									urgencyField.onChange(opt.value);
									dispatch(reportDraftPatched({ urgency: opt.value }));
									dispatch(reportInteractionRecorded({
										name:    'report_urgency_selected',
										details: { value: opt.value },
									}));
								}}
							>
								<Text style={styles.urgencyEmoji}>{opt.emoji}</Text>
								<Text style={[styles.urgencyLabel, selected && { color: opt.color }]}>
									{opt.label}
								</Text>
							</Pressable>
						);
					})}
				</View>

				{/* 4 · Especie */}
				<SectionTitle label="¿Qué animal es?" />
				<View style={styles.speciesRow}>
					{SPECIES_OPTIONS.map((opt) => {
						const selected = speciesField.value === opt.value;
						return (
							<Pressable
								key={opt.value}
								style={[
									styles.speciesBtn,
									selected && styles.speciesBtnSelected,
								]}
								onPress={() => {
									speciesField.onChange(opt.value);
									dispatch(reportDraftPatched({ species: opt.value }));
									dispatch(reportInteractionRecorded({
										name:    'report_species_selected',
										details: { value: opt.value },
									}));
								}}
							>
								<Text style={styles.speciesEmoji}>{opt.emoji}</Text>
								<Text style={[
									styles.speciesLabel,
									selected && styles.speciesLabelSelected,
								]}>
									{opt.label}
								</Text>
							</Pressable>
						);
					})}
				</View>

				{/* 5 · Ubicación */}
				<SectionTitle label="Ubicación" />
				<View style={styles.locationRow}>
					<Icon name="location" size={15} color={tokens.color.primary} />
					<Text style={styles.locationText} numberOfLines={2}>
						{addressField.value || 'Selecciona el lugar del avistamiento en el mapa'}
					</Text>
				</View>

        <Text style={styles.locationText}>Toca el mapa para confirmar dónde viste al animal.</Text>
        <MapView style={{ height: 200, borderRadius: 14 }} initialRegion={{ latitude: latField.value ? Number(latField.value) : BARRANQUILLA_DEFAULT.latitude, longitude: lngField.value ? Number(lngField.value) : BARRANQUILLA_DEFAULT.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
          onPress={event => { latField.onChange(String(event.nativeEvent.coordinate.latitude)); lngField.onChange(String(event.nativeEvent.coordinate.longitude)); setLocationSource('manual_pin'); setLocationCapturedAt(new Date().toISOString()); addressField.onChange(''); setAddressSource('user'); }}>
          {!!latField.value && !!lngField.value && Number.isFinite(Number(latField.value)) && Number.isFinite(Number(lngField.value)) && <Marker coordinate={{ latitude: Number(latField.value), longitude: Number(lngField.value) }} />}
        </MapView>
        <TextInput accessibilityLabel="Referencia de ubicación (opcional)" style={styles.textarea} placeholder="Referencia de ubicación (opcional)" value={addressField.value} onChangeText={value => { addressField.onChange(value); setAddressSource('user'); }} />

				{/* 6 · Descripción */}
				<SectionTitle label="Descripción (opcional)" />
				<View style={styles.textareaWrap}>
					<TextInput
						style={[
							styles.textarea,
							errors.description && styles.inputError,
							isAnalyzing        && styles.inputDisabled,
						]}
						placeholder={
							isAnalyzing
								? 'Lolo está generando una descripción…'
								: 'Describe el estado del animal: dónde está, qué hace, si hay personas cerca…'
						}
						placeholderTextColor={tokens.color.textSoft}
						multiline
						maxLength={300}
						editable={!isAnalyzing}
						value={descField.value}
						onChangeText={(t) => {
							userEditedDesc.current = true;
							descField.onChange(t);
							dispatch(reportDraftPatched({ description: t }));
							dispatch(reportInteractionRecorded({
								name:    'report_description_changed',
								details: { length: t.length },
							}));
						}}
						textAlignVertical="top"
					/>
					{isAnalyzing && (
						<View style={styles.textareaOverlay} pointerEvents="none">
							<ActivityIndicator color={tokens.color.primary} size="small" />
						</View>
					)}
				</View>
				{errors.description && (
					<Text style={styles.fieldError}>{errors.description.message}</Text>
				)}

				{/* Chips rápidos */}
				{/* 7 · Tip card */}
				<View style={styles.tipCard}>
					<Icon name="bolt" size={16} color="#92400E" />
					<Text style={styles.tipText}>
						{'No te acerques demasiado si el animal está asustado. Tu seguridad primero.'}
					</Text>
				</View>

				{/* Error de submit */}
				{submitError != null && (
					<Text style={styles.errorText}>{submitError}</Text>
				)}
			</ScrollView>

			{/* ── Sticky bottom ─────────────────────────────────────────────── */}
			<View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
				<Pressable
					style={[styles.submitBtn, isSubmitting && { opacity: 0.7 }]}
					onPress={handleSubmit(onSubmit, onInvalid)}
					disabled={isSubmitting}
				>
					{isSubmitting ? (
						<ActivityIndicator color="#fff" />
					) : (
						<>
							<Icon name="rays" size={18} color="#fff" />
							<Text style={styles.submitLabel}>{'Encender la señal · publicar'}</Text>
						</>
					)}
				</Pressable>
			</View>
		</View>
	);
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	root: {
		flex:            1,
		backgroundColor: tokens.color.bg,
	},
	scroll: {
		flex: 1,
	},
	scrollContent: {
		padding:    20,
		paddingTop: 56,
		gap:        4,
	},

	publishedBanner: {
		position:        'absolute',
		bottom:          110,
		left:            20,
		right:           20,
		flexDirection:   'row',
		alignItems:      'center',
		justifyContent:  'center',
		gap:             8,
		paddingVertical: 12,
		borderRadius:    tokens.radius.pill,
		backgroundColor: tokens.color.success,
		zIndex:          51,
		...tokens.shadow.md,
	},
	publishedBannerText: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      '#fff',
	},

	// ── Header ────────────────────────────────────────────────────────────────
	header: {
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
		marginBottom:   20,
	},
	closeBtn: {
		width:           36,
		height:          36,
		borderRadius:    18,
		backgroundColor: tokens.color.surface,
		alignItems:      'center',
		justifyContent:  'center',
		...tokens.shadow.sm,
	},
	headerCenter: {
		alignItems: 'center',
		gap:        2,
	},
	headerTitle: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      tokens.color.text,
	},
	headerStep: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.textSoft,
	},

	// ── Banners de análisis IA ────────────────────────────────────────────────
	aiBannerLoading: {
		flexDirection:     'row',
		alignItems:        'center',
		gap:               8,
		backgroundColor:   tokens.color.surfaceAlt,
		borderRadius:      tokens.radius.md,
		paddingVertical:   10,
		paddingHorizontal: 12,
		marginBottom:      12,
		borderWidth:       1,
		borderColor:       tokens.color.border,
	},
	aiBannerLoadingText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
	},
	aiBannerDone: {
		flexDirection:     'row',
		alignItems:        'center',
		gap:               6,
		backgroundColor:   tokens.color.pastelMint,
		borderRadius:      tokens.radius.md,
		paddingVertical:   8,
		paddingHorizontal: 12,
		marginBottom:      12,
		borderWidth:       1,
		borderColor:       '#86EFAC',
	},
	aiBannerDoneText: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.success,
	},
	aiBannerError: {
		flexDirection:     'row',
		alignItems:        'flex-start',
		gap:               8,
		backgroundColor:   '#FFFBEB',
		borderRadius:      tokens.radius.md,
		paddingVertical:   10,
		paddingHorizontal: 12,
		marginBottom:      12,
		borderWidth:       1,
		borderColor:       '#FDE68A',
	},
	aiBannerErrorText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      '#78350F',
		lineHeight: 19,
	},

	// ── Título editable ───────────────────────────────────────────────────────
	titleInput: {
		backgroundColor:   tokens.color.surface,
		borderRadius:      tokens.radius.md,
		borderWidth:       1,
		borderColor:       tokens.color.border,
		paddingHorizontal: tokens.spacing.md,
		paddingVertical:   tokens.spacing.sm + 2,
		fontFamily:        tokens.font.body,
		fontSize:          15,
		color:             tokens.color.text,
	},

	// ── Foto preview ──────────────────────────────────────────────────────────
	photoCard: {
		height:       260,
		borderRadius: tokens.radius.lg,
		overflow:     'hidden',
		marginBottom: 4,
		marginTop:    8,
		...tokens.shadow.md,
	},
	photoImg: {
		width:  '100%',
		height: '100%',
	},
	photoPlaceholder: {
		backgroundColor: tokens.color.surfaceAlt,
		alignItems:      'center',
		justifyContent:  'center',
		gap:             8,
	},
	photoPlaceholderText: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
	},
	retakeBtn: {
		position:          'absolute',
		bottom:            12,
		right:             12,
		flexDirection:     'row',
		alignItems:        'center',
		gap:               6,
		backgroundColor:   'rgba(0,0,0,0.55)',
		paddingVertical:   6,
		paddingHorizontal: 12,
		borderRadius:      tokens.radius.pill,
	},
	retakeLabel: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      '#fff',
	},

	// ── Sección ───────────────────────────────────────────────────────────────
	sectionTitle: {
		fontFamily:   tokens.font.head,
		fontSize:     14,
		color:        tokens.color.text,
		marginTop:    16,
		marginBottom: 10,
	},

	// ── Urgencia ──────────────────────────────────────────────────────────────
	urgencyRow: {
		flexDirection: 'row',
		gap:           10,
	},
	urgencyCard: {
		flex:            1,
		paddingVertical: 14,
		borderRadius:    tokens.radius.md,
		alignItems:      'center',
		gap:             6,
		borderWidth:     1.5,
		borderColor:     tokens.color.border,
	},
	urgencyEmoji: {
		fontSize: 22,
	},
	urgencyLabel: {
		fontFamily: tokens.font.head,
		fontSize:   11,
		color:      tokens.color.textSoft,
	},

	// ── Especie ───────────────────────────────────────────────────────────────
	speciesRow: {
		flexDirection: 'row',
		gap:           10,
	},
	speciesBtn: {
		flex:            1,
		flexDirection:   'row',
		alignItems:      'center',
		justifyContent:  'center',
		gap:             6,
		paddingVertical: 12,
		borderRadius:    tokens.radius.md,
		backgroundColor: tokens.color.surface,
		borderWidth:     1.5,
		borderColor:     tokens.color.border,
	},
	speciesBtnSelected: {
		backgroundColor: tokens.color.primarySoft,
		borderColor:     tokens.color.primary,
	},
	speciesEmoji: {
		fontSize: 18,
	},
	speciesLabel: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
	},
	speciesLabelSelected: {
		color:      tokens.color.primary,
		fontFamily: tokens.font.head,
	},

	// ── Ubicación ─────────────────────────────────────────────────────────────
	locationRow: {
		flexDirection:   'row',
		alignItems:      'flex-start',
		gap:             8,
		backgroundColor: tokens.color.surface,
		borderRadius:    tokens.radius.md,
		padding:         14,
		borderWidth:     1,
		borderColor:     tokens.color.border,
	},
	locationText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.text,
		lineHeight: 19,
	},

	// ── Descripción ───────────────────────────────────────────────────────────
	textareaWrap: {
		position: 'relative',
	},
	textarea: {
		backgroundColor: tokens.color.surface,
		borderRadius:    tokens.radius.md,
		borderWidth:     1,
		borderColor:     tokens.color.border,
		padding:         14,
		fontFamily:      tokens.font.soft,
		fontSize:        14,
		color:           tokens.color.text,
		minHeight:       100,
		lineHeight:      21,
	},
	textareaOverlay: {
		position:        'absolute',
		top:             0,
		left:            0,
		right:           0,
		bottom:          0,
		borderRadius:    tokens.radius.md,
		backgroundColor: 'rgba(255,244,224,0.65)',
		alignItems:      'center',
		justifyContent:  'center',
	},

	// ── Estados compartidos de input ──────────────────────────────────────────
	inputError: {
		borderColor: tokens.color.danger,
	},
	inputDisabled: {
		opacity: 0.55,
	},
	fieldError: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.danger,
		marginTop:  6,
	},

	// ── Chips ─────────────────────────────────────────────────────────────────
	chipsRow: {
		flexDirection: 'row',
		flexWrap:      'wrap',
		gap:           8,
		marginTop:     10,
	},
	chip: {
		paddingVertical:   6,
		paddingHorizontal: 14,
		borderRadius:      tokens.radius.pill,
		backgroundColor:   tokens.color.surface,
		borderWidth:       1.5,
		borderColor:       tokens.color.border,
	},
	chipActive: {
		backgroundColor: tokens.color.primarySoft,
		borderColor:     tokens.color.primary,
	},
	chipLabel: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.textSoft,
	},
	chipLabelActive: {
		color:      tokens.color.primary,
		fontFamily: tokens.font.head,
	},

	// ── Tip card ──────────────────────────────────────────────────────────────
	tipCard: {
		flexDirection:   'row',
		alignItems:      'flex-start',
		gap:             10,
		backgroundColor: '#FFFBEB',
		borderRadius:    tokens.radius.md,
		padding:         14,
		marginTop:       16,
		borderWidth:     1,
		borderColor:     '#FDE68A',
	},
	tipText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      '#78350F',
		lineHeight: 19,
	},

	// ── Error submit ──────────────────────────────────────────────────────────
	errorText: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.danger,
		textAlign:  'center',
		marginTop:  12,
	},

	// ── Sticky bottom ─────────────────────────────────────────────────────────
	bottomBar: {
		position:          'absolute',
		bottom:            0,
		left:              0,
		right:             0,
		paddingHorizontal: 20,
		paddingTop:        12,
		backgroundColor:   `${tokens.color.surface}f2`,
		borderTopWidth:    1,
		borderTopColor:    tokens.color.border,
	},
	submitBtn: {
		flexDirection:   'row',
		alignItems:      'center',
		justifyContent:  'center',
		gap:             10,
		height:          54,
		borderRadius:    tokens.radius.pill,
		backgroundColor: tokens.color.danger,
		shadowColor:     tokens.color.danger,
		shadowOpacity:   0.45,
		shadowRadius:    22,
		shadowOffset:    { width: 0, height: 10 },
		elevation:       8,
	},
	submitLabel: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      '#fff',
	},
});
