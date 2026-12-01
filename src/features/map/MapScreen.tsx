import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps';

import { createReportFlowId } from '@/diagnostics/flowLogger';
import { useLocation } from '@/hooks/useLocation';
import { socketClient } from '@/realtime/socketClient';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/MvpScreen';
import { useAppDispatch } from '@/store/hooks';
import { upsertCase } from '@/store/slices/casesSlice';
import {
	reportFlowStarted,
	reportInteractionRecorded,
} from '@/store/slices/reportFlowSlice';
import { tokens } from '@/theme/tokens';
import { BARRANQUILLA_REGION } from '@/types/case';
import { adaptBackendCase } from '@/services/api/adapters/caseAdapter';
import type { BackendCase } from '@/types/backendCase';

import type { RescueCase } from '@/types/case';
import { useCases } from './useCases';
import { MapFab } from './components/MapFab';
import { MapHeader } from './components/MapHeader';
import { MapLegendChips } from './components/MapLegendChips';
import { MapPinMarker } from './components/MapPinMarker';
import { MapSelectedCard } from './components/MapSelectedCard';

// ── PinMarker: wrapper que resuelve el bug tracksViewChanges en Android ───────
//
// En Android, los Marker con children JSX personalizados deben tener
// tracksViewChanges=true mientras el contenido se renderiza. Una vez
// que la imagen cargó (onImageLoad) congela el snapshot con false.
// Si no hay foto o tarda más de 3 s, el fallback congela igual.
//
// Cuando la selección cambia (tamaño del pin cambia) reactiva brevemente
// para capturar el nuevo snapshot y vuelve a congelar.
function PinMarker({
	caseItem,
	selected,
	onPress,
}: {
	caseItem: RescueCase;
	selected: boolean;
	onPress:  () => void;
}) {
	const [tracks, setTracks] = useState(true);
	const freezeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const prevSelected = useRef(selected);

	const freeze = useCallback(() => {
		if (freezeTimer.current) clearTimeout(freezeTimer.current);
		setTracks(false);
	}, []);

	// Congelar cuando la imagen termina de cargar
	const handleImageLoad = useCallback(() => {
		// Pequeño delay para que el frame con la imagen ya esté pintado
		freezeTimer.current = setTimeout(freeze, 120);
	}, [freeze]);

	// Fallback: si la imagen no dispara onLoad en 3 s (sin foto, error de red, etc.)
	// congelamos igual para no dejar el pin parpadeando.
	useEffect(() => {
		const fallback = setTimeout(freeze, 3000);
		return () => {
			clearTimeout(fallback);
			if (freezeTimer.current) clearTimeout(freezeTimer.current);
		};
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Reactivar tracking cuando cambia la selección (tamaño del pin cambia)
	// y volver a congelar después de que el nuevo snapshot se captura.
	useEffect(() => {
		if (prevSelected.current !== selected) {
			prevSelected.current = selected;
			setTracks(true);
			freezeTimer.current = setTimeout(freeze, 400);
		}
	}, [selected, freeze]);

	return (
		<Marker
			coordinate={{ latitude: caseItem.mapLocation?.lat ?? caseItem.latitude, longitude: caseItem.mapLocation?.lng ?? caseItem.longitude }}
			onPress={onPress}
			tracksViewChanges={tracks}
			anchor={{ x: 0.5, y: 1 }}
		>
			<MapPinMarker
				caseItem={caseItem}
				selected={selected}
				onImageLoad={handleImageLoad}
			/>
		</Marker>
	);
}

// ── Geohash mínimo (precisión 5 ≈ 4.9km × 4.9km) ────────────────────────────
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
function encodeGeohash(lat: number, lng: number, precision = 5): string {
	let idx = 0, bit = 0, evenBit = true, geohash = '';
	let minLat = -90, maxLat = 90, minLng = -180, maxLng = 180;
	while (geohash.length < precision) {
		if (evenBit) {
			const mid = (minLng + maxLng) / 2;
			if (lng >= mid) { idx = idx * 2 + 1; minLng = mid; }
			else            { idx = idx * 2;     maxLng = mid; }
		} else {
			const mid = (minLat + maxLat) / 2;
			if (lat >= mid) { idx = idx * 2 + 1; minLat = mid; }
			else            { idx = idx * 2;     maxLat = mid; }
		}
		evenBit = !evenBit;
		if (++bit === 5) { geohash += BASE32[idx]; bit = 0; idx = 0; }
	}
	return geohash;
}

const MAP_STYLE = require('../../../assets/map-style.json');

export function MapScreen() {
	const mapRef  = useRef<MapView>(null);
	const dispatch = useAppDispatch();

	const { coords } = useLocation();
	const { cases, loading, error, refresh, hasMore, loadMore } = useCases(coords.latitude, coords.longitude);

	const [selectedId, setSelectedId] = useState<string>(cases[0]?.id ?? '');

	// ── Zone subscribe: recibir nuevos pins en tiempo real ───────────────────
	useEffect(() => {
		const socket = socketClient.socket;
		if (!socket || !coords.latitude || !coords.longitude) return;

		const geohash = encodeGeohash(coords.latitude, coords.longitude, 5);

		// Suscribirse a la zona del usuario
		socket.emit('zone:subscribe', { geohashes: [geohash] });

		// Nuevo caso en la zona → upsert en Redux → pin aparece en el mapa
		const onNewCase = ({ case: raw }: { case: unknown }) => {
			try {
				const adapted = adaptBackendCase(raw as BackendCase);
				dispatch(upsertCase(adapted));
			} catch {
				// caso con shape desconocido — ignorar
			}
		};
		socket.on('zone:newCase', onNewCase);

		return () => {
			socket.off('zone:newCase', onNewCase);
			// No emitir zone:subscribe vacío al desmontar — el servidor
			// limpia las subscripciones cuando el socket se desconecta.
		};
	}, [coords.latitude, coords.longitude, dispatch]);

	const selectedCase = useMemo(
		() => cases.find((c) => c.id === selectedId) ?? cases[0],
		[cases, selectedId],
	);

	const stats = useMemo(() => ({
		criticalCount: cases.filter((c) => c.critical || c.urgency === 'critico').length,
		reportedCount: cases.filter((c) => c.status === 'avistado').length,
		rescueCount:   cases.filter((c) => ['en_camino', 'en_rescate'].includes(c.status)).length,
	}), [cases]);

	// Android siempre usa Google Maps (SDK nativo ya instalado).
	// iOS usa Apple Maps por defecto (undefined) — no requiere API key.
	const mapProvider = Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined;

	const handleRecenter = () => {
		mapRef.current?.animateToRegion(
			{
				latitude:       coords.latitude,
				longitude:      coords.longitude,
				latitudeDelta:  0.018,
				longitudeDelta: 0.018,
			} as Region,
			450,
		);
	};

	const handleReport = () => {
		dispatch(reportFlowStarted({
			flowId: createReportFlowId(),
			source: 'map_report_button',
		}));
		dispatch(reportInteractionRecorded({
			name:    'map_report_button_pressed',
			details: {
				latitude:  coords.latitude,
				longitude: coords.longitude,
			},
		}));
		router.push('/(main)/camera');
	};

	return (
		<View style={styles.container}>
			<MapView
				ref={mapRef}
				style={StyleSheet.absoluteFill}
				provider={mapProvider}
				customMapStyle={MAP_STYLE}
				initialRegion={
					coords.latitude !== 0 && coords.longitude !== 0
						? {
								latitude:       coords.latitude,
								longitude:      coords.longitude,
								latitudeDelta:  0.012,
								longitudeDelta: 0.012,
							}
						: BARRANQUILLA_REGION
				}
				showsUserLocation
				showsMyLocationButton={false}
				showsCompass={false}
				toolbarEnabled={false}
			>
				{cases.map((caseItem) => (
					<PinMarker
						key={caseItem.id}
						caseItem={caseItem}
						selected={selectedId === caseItem.id}
						onPress={() => setSelectedId(caseItem.id)}
					/>
				))}
			</MapView>

			<MapHeader activeCount={cases.length} />
      {hasMore && <View style={{ position: 'absolute', top: 145, right: 16 }}><Button label="Más casos" size="sm" disabled={loading} onPress={loadMore} /></View>}
      {error && <View style={{ position: 'absolute', top: 200, left: 16, right: 16, backgroundColor: tokens.color.surface, padding: 12, borderRadius: 12 }}><Notice error text={error} /></View>}
			<MapLegendChips
				criticalCount={stats.criticalCount}
				reportedCount={stats.reportedCount}
				rescueCount={stats.rescueCount}
				topOffset={96}
			/>

			{loading && cases.length === 0 && (
				<View style={styles.loadingOverlay}>
					<ActivityIndicator size="large" color={tokens.color.primary} />
				</View>
			)}

			{selectedCase && (
				<MapSelectedCard
					caseItem={selectedCase}
					onOpenDetail={() => router.push(`/(main)/case/${selectedCase.id}`)}
				/>
			)}

			<MapFab
				onReport={handleReport}
				onRecenter={handleRecenter}
				onRefresh={() => refresh(coords.latitude, coords.longitude)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex:            1,
		backgroundColor: tokens.color.bg,
	},
	loadingOverlay: {
		...StyleSheet.absoluteFillObject,
		alignItems:      'center',
		justifyContent:  'center',
		backgroundColor: 'rgba(255,244,224,0.6)',
	},
});
