/**
 * CameraScreen — Pantalla 2
 *
 * Flujo:
 *   1. Pide permiso de cámara (rationale screen si no fue concedido)
 *   2. Muestra viewfinder full-screen con reticle de foco, GPS pill en vivo,
 *      botón flip, botón galería, y shutter
 *   3. Al disparar: comprime la foto (1600px, q=0.8) y navega a /report
 *      pasando { photoUri, lat, lng, address } como params
 */
import { CameraView, type FlashMode, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { createReportFlowId } from '@/diagnostics/flowLogger';
import { useLocation } from '@/hooks/useLocation';
import { useAppDispatch } from '@/store/hooks';
import {
	reportDraftPatched,
	reportFlowCancelled,
	reportFlowStarted,
	reportInteractionRecorded,
	reportScreenEntered,
} from '@/store/slices/reportFlowSlice';
import { tokens } from '@/theme/tokens';

// ── Reticle — 4 corner brackets ──────────────────────────────────────────────
function FocusReticle() {
	return (
		<View style={styles.reticle} pointerEvents="none">
			<View style={[styles.corner, styles.cornerTL]} />
			<View style={[styles.corner, styles.cornerTR]} />
			<View style={[styles.corner, styles.cornerBL]} />
			<View style={[styles.corner, styles.cornerBR]} />
		</View>
	);
}

// ── GPS pill ──────────────────────────────────────────────────────────────────
function GpsPill({ address, loading }: { address: string; loading: boolean }) {
	return (
		<View style={styles.gpsPill}>
			<View style={styles.gpsDot} />
			<Icon name="location" size={14} color="#fff" />
			<Text style={styles.gpsText} numberOfLines={1}>
				{loading ? 'Obteniendo ubicación…' : address}
			</Text>
		</View>
	);
}

// ── Permission rationale ──────────────────────────────────────────────────────
function PermissionRationale({ onRequest, onClose }: { onRequest: () => void; onClose: () => void }) {
	const insets = useSafeAreaInsets();
	return (
		<View style={[styles.rationaleWrap, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
			<Icon name="camera" size={48} color={tokens.color.primary} />
			<Text style={styles.rationaleTitle}>Lolo necesita la cámara</Text>
			<Text style={styles.rationaleSub}>
				Para tomar la foto del animal y registrar automáticamente dónde fue avistado.
			</Text>
			<Pressable style={styles.rationaleBtn} onPress={onRequest}>
				<Text style={styles.rationaleBtnText}>Permitir cámara</Text>
			</Pressable>
			<Pressable style={styles.rationaleCancelBtn} onPress={onClose}>
				<Text style={styles.rationaleCancelText}>Ahora no</Text>
			</Pressable>
		</View>
	);
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function CameraScreen() {
	const dispatch = useAppDispatch();
	const insets  = useSafeAreaInsets();
	const camRef  = useRef<CameraView>(null);
	const [facing, setFacing] = useState<'back' | 'front'>('back');
	const [flash, setFlash] = useState<FlashMode>('off');
	const [shooting, setShooting] = useState(false);

	function cycleFlash() {
		setFlash((current) => {
			const next = current === 'off' ? 'on' : current === 'on' ? 'auto' : 'off';
			dispatch(reportInteractionRecorded({
				name:    'camera_flash_changed',
				details: { before: current, after: next },
			}));
			return next;
		});
	}

	const [permission, requestPermission] = useCameraPermissions();
	const { coords, address, hasRealCoords, capturedAt, accuracy, loading: locLoading } = useLocation();

	useEffect(() => {
		dispatch(reportFlowStarted({
			flowId: createReportFlowId(),
			source: 'camera',
		}));
		dispatch(reportScreenEntered('camera'));
		dispatch(reportInteractionRecorded({ name: 'camera_screen_mounted' }));
	}, [dispatch]);

	useEffect(() => {
		dispatch(reportDraftPatched({
			latitude:  coords.latitude,
			longitude: coords.longitude,
			address,
		}));
		dispatch(reportInteractionRecorded({
			name:    locLoading ? 'location_resolving' : 'location_resolved',
			details: {
				latitude:          coords.latitude,
				longitude:         coords.longitude,
				address,
				usedFallbackValue: locLoading,
			},
		}));
	}, [address, coords.latitude, coords.longitude, dispatch, locLoading]);

	useEffect(() => {
		if (!permission) return;
		dispatch(reportInteractionRecorded({
			name:    'camera_permission_state',
			details: {
				granted:     permission.granted,
				canAskAgain: permission.canAskAgain,
				status:      permission.status,
			},
		}));
	}, [dispatch, permission]);

	async function handlePermissionRequest() {
		dispatch(reportInteractionRecorded({ name: 'camera_permission_requested' }));
		const result = await requestPermission();
		dispatch(reportInteractionRecorded({
			name:    'camera_permission_result',
			details: {
				granted:     result.granted,
				canAskAgain: result.canAskAgain,
				status:      result.status,
			},
		}));
	}

	function closeCamera(reason: string) {
		dispatch(reportFlowCancelled({ reason }));
		router.back();
	}

	// ── Permission not determined yet ────────────────────────────────────────
	if (!permission) {
		return <View style={styles.black} />;
	}

	// ── Permission denied / not granted ─────────────────────────────────────
	if (!permission.granted) {
		return (
			<PermissionRationale
				onRequest={() => void handlePermissionRequest()}
				onClose={() => closeCamera('camera_permission_declined')}
			/>
		);
	}

	// ── Take picture ─────────────────────────────────────────────────────────
	async function shoot() {
		if (shooting || !camRef.current) {
			dispatch(reportInteractionRecorded({
				name:    'camera_shutter_ignored',
				details: { shooting, cameraReady: !!camRef.current },
			}));
			return;
		}
		dispatch(reportInteractionRecorded({
			name:    'camera_shutter_pressed',
			details: { facing, flash },
		}));
		setShooting(true);
		try {
			const photo = await camRef.current.takePictureAsync({ quality: 0.9 });
			if (!photo) {
				dispatch(reportInteractionRecorded({ name: 'camera_photo_missing' }));
				return;
			}

			const compressed = await ImageManipulator.manipulateAsync(
				photo.uri,
				[{ resize: { width: 1600 } }],
				{ compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
			);

			dispatch(reportDraftPatched({
				photoUri:  compressed.uri,
				latitude:  coords.latitude,
				longitude: coords.longitude,
				address,
			}));
			dispatch(reportInteractionRecorded({
				name:    'camera_photo_prepared',
				details: {
					source:         'camera',
					originalWidth:  photo.width,
					originalHeight: photo.height,
					outputWidth:    compressed.width,
					outputHeight:   compressed.height,
					latitude:       coords.latitude,
					longitude:      coords.longitude,
				},
			}));
			router.replace({
				pathname: '/(main)/report',
				params: {
					photoUri: compressed.uri,
					lat: hasRealCoords ? String(coords.latitude) : '',
					lng: hasRealCoords ? String(coords.longitude) : '',
					address: hasRealCoords ? address : '',
					locationSource: hasRealCoords ? 'device' : 'manual_pin',
					capturedAt: capturedAt ?? '',
					accuracyM: accuracy == null ? '' : String(accuracy),
				},
			});
		} catch (error) {
			dispatch(reportInteractionRecorded({
				name:    'camera_capture_failed',
				details: {
					message: error instanceof Error ? error.message : 'Error desconocido',
				},
			}));
		} finally {
			setShooting(false);
		}
	}

	// ── Pick from gallery ────────────────────────────────────────────────────
	async function pickFromGallery() {
		dispatch(reportInteractionRecorded({ name: 'gallery_opened' }));
		try {
			const result = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ['images'],
				quality:    0.9,
			});
			if (result.canceled || !result.assets[0]) {
				dispatch(reportInteractionRecorded({ name: 'gallery_selection_cancelled' }));
				return;
			}

			const selected = result.assets[0];
			const compressed = await ImageManipulator.manipulateAsync(
				selected.uri,
				[{ resize: { width: 1600 } }],
				{ compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
			);

			dispatch(reportDraftPatched({
				photoUri:  compressed.uri,
				latitude:  coords.latitude,
				longitude: coords.longitude,
				address,
			}));
			dispatch(reportInteractionRecorded({
				name:    'gallery_photo_prepared',
				details: {
					source:         'gallery',
					originalWidth:  selected.width,
					originalHeight: selected.height,
					outputWidth:    compressed.width,
					outputHeight:   compressed.height,
				},
			}));
			router.replace({
				pathname: '/(main)/report',
				params: {
					photoUri: compressed.uri,
					lat: hasRealCoords ? String(coords.latitude) : '',
					lng: hasRealCoords ? String(coords.longitude) : '',
					address: hasRealCoords ? address : '',
					locationSource: hasRealCoords ? 'device' : 'manual_pin',
					capturedAt: capturedAt ?? '',
					accuracyM: accuracy == null ? '' : String(accuracy),
				},
			});
		} catch (error) {
			dispatch(reportInteractionRecorded({
				name:    'gallery_selection_failed',
				details: {
					message: error instanceof Error ? error.message : 'Error desconocido',
				},
			}));
		}
	}

	return (
		<View style={styles.root}>
			<CameraView
				ref={camRef}
				style={StyleSheet.absoluteFill}
				facing={facing}
				flash={flash}
			/>

			{/* Top gradient */}
			<LinearGradient
				colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
				style={styles.topGradient}
				pointerEvents="none"
			/>

			{/* Top bar */}
			<View style={[styles.topBar, { top: insets.top + 8 }]}>
				<Pressable style={styles.iconBtn} onPress={() => closeCamera('camera_closed')}>
					<Icon name="close" size={18} color="#fff" />
				</Pressable>
				<GpsPill address={address} loading={locLoading} />
				<Pressable style={styles.iconBtn} onPress={cycleFlash}>
					<View style={flash === 'off' ? { opacity: 0.5 } : undefined}>
						<Icon
							name="bolt"
							size={18}
							color={flash === 'on' ? tokens.color.primary : '#fff'}
						/>
					</View>
				</Pressable>
			</View>

			{/* Focus reticle */}
			<FocusReticle />

			{/* Bottom gradient */}
			<LinearGradient
				colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
				style={styles.bottomGradient}
				pointerEvents="none"
			/>

			{/* Bottom dock */}
			<View style={[styles.bottomDock, { paddingBottom: insets.bottom + 20 }]}>
				<Text style={styles.hintText}>
					La ubicación se registra{'\n'}<Text style={styles.hintBold}>automáticamente</Text> con la foto
				</Text>

				<View style={styles.shutterRow}>
					{/* Gallery */}
					<Pressable style={styles.sideBtn} onPress={pickFromGallery}>
						<Icon name="gallery" size={22} color="#fff" />
					</Pressable>

					{/* Shutter */}
					<Pressable style={styles.shutterOuter} onPress={shoot} disabled={shooting}>
						{shooting
							? <ActivityIndicator color={tokens.color.primary} size="small" />
							: <View style={styles.shutterInner} />
						}
					</Pressable>

					{/* Flip */}
					<Pressable
						style={styles.sideBtn}
						onPress={() => setFacing((current) => {
							const next = current === 'back' ? 'front' : 'back';
							dispatch(reportInteractionRecorded({
								name:    'camera_facing_changed',
								details: { before: current, after: next },
							}));
							return next;
						})}
					>
						<Icon name="flip" size={22} color="#fff" />
					</Pressable>
				</View>
			</View>
		</View>
	);
}

const CORNER_SIZE = 34;
const CORNER_WIDTH = 3;

const styles = StyleSheet.create({
	root: {
		flex:            1,
		backgroundColor: '#000',
	},
	black: {
		flex:            1,
		backgroundColor: '#000',
	},

	// ── Gradients ─────────────────────────────────────────────────────────────
	topGradient: {
		position: 'absolute',
		top:      0,
		left:     0,
		right:    0,
		height:   200,
	},
	bottomGradient: {
		position: 'absolute',
		bottom:   0,
		left:     0,
		right:    0,
		height:   280,
	},

	// ── Top bar ───────────────────────────────────────────────────────────────
	topBar: {
		position:       'absolute',
		left:           14,
		right:          14,
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
		gap:            10,
		zIndex:         10,
	},
	iconBtn: {
		width:          40,
		height:         40,
		borderRadius:   20,
		backgroundColor: 'rgba(0,0,0,0.4)',
		alignItems:     'center',
		justifyContent: 'center',
	},

	// ── GPS pill ──────────────────────────────────────────────────────────────
	gpsPill: {
		flex:            1,
		flexDirection:   'row',
		alignItems:      'center',
		gap:             6,
		paddingVertical: 8,
		paddingHorizontal: 12,
		borderRadius:    tokens.radius.pill,
		backgroundColor: 'rgba(0,0,0,0.5)',
	},
	gpsDot: {
		width:           8,
		height:          8,
		borderRadius:    4,
		backgroundColor: tokens.color.success,
	},
	gpsText: {
		flex:       1,
		fontFamily: tokens.font.head,
		fontSize:   12,
		color:      '#fff',
	},

	// ── Reticle ───────────────────────────────────────────────────────────────
	reticle: {
		position:        'absolute',
		top:             '50%',
		left:            '50%',
		width:           220,
		height:          220,
		marginTop:       -110,
		marginLeft:      -110,
	},
	corner: {
		position: 'absolute',
		width:    CORNER_SIZE,
		height:   CORNER_SIZE,
	},
	cornerTL: {
		top:          0,
		left:         0,
		borderTopWidth:  CORNER_WIDTH,
		borderLeftWidth: CORNER_WIDTH,
		borderColor:  'rgba(255,255,255,0.85)',
		borderRadius: 10,
	},
	cornerTR: {
		top:           0,
		right:         0,
		borderTopWidth:   CORNER_WIDTH,
		borderRightWidth: CORNER_WIDTH,
		borderColor:   'rgba(255,255,255,0.85)',
		borderRadius:  10,
	},
	cornerBL: {
		bottom:        0,
		left:          0,
		borderBottomWidth: CORNER_WIDTH,
		borderLeftWidth:   CORNER_WIDTH,
		borderColor:   'rgba(255,255,255,0.85)',
		borderRadius:  10,
	},
	cornerBR: {
		bottom:         0,
		right:          0,
		borderBottomWidth:  CORNER_WIDTH,
		borderRightWidth:   CORNER_WIDTH,
		borderColor:    'rgba(255,255,255,0.85)',
		borderRadius:   10,
	},

	// ── Bottom dock ───────────────────────────────────────────────────────────
	bottomDock: {
		position:       'absolute',
		bottom:         0,
		left:           0,
		right:          0,
		alignItems:     'center',
		paddingTop:     16,
		gap:            16,
		zIndex:         10,
	},
	hintText: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      'rgba(255,255,255,0.85)',
		textAlign:  'center',
		lineHeight: 20,
	},
	hintBold: {
		fontFamily: tokens.font.head,
		color:      '#fff',
	},
	shutterRow: {
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-around',
		width:          '100%',
		paddingHorizontal: 40,
	},
	sideBtn: {
		width:          48,
		height:         48,
		borderRadius:   14,
		backgroundColor: 'rgba(255,255,255,0.18)',
		alignItems:     'center',
		justifyContent: 'center',
	},
	shutterOuter: {
		width:           84,
		height:          84,
		borderRadius:    42,
		borderWidth:     5,
		borderColor:     '#fff',
		alignItems:      'center',
		justifyContent:  'center',
		backgroundColor: 'transparent',
	},
	shutterInner: {
		width:           68,
		height:          68,
		borderRadius:    34,
		backgroundColor: '#fff',
	},

	// ── Permission rationale ──────────────────────────────────────────────────
	rationaleWrap: {
		flex:            1,
		backgroundColor: tokens.color.bg,
		alignItems:      'center',
		justifyContent:  'center',
		paddingHorizontal: 32,
		gap:             16,
	},
	rationaleTitle: {
		fontFamily: tokens.font.head,
		fontSize:   22,
		color:      tokens.color.text,
		textAlign:  'center',
	},
	rationaleSub: {
		fontFamily: tokens.font.soft,
		fontSize:   15,
		color:      tokens.color.textSoft,
		textAlign:  'center',
		lineHeight: 22,
	},
	rationaleBtn: {
		marginTop:       8,
		width:           '100%',
		height:          52,
		borderRadius:    tokens.radius.pill,
		backgroundColor: tokens.color.primary,
		alignItems:      'center',
		justifyContent:  'center',
		...tokens.shadow.sm,
	},
	rationaleBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      '#fff',
	},
	rationaleCancelBtn: {
		paddingVertical: 10,
	},
	rationaleCancelText: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      tokens.color.textSoft,
	},
});
