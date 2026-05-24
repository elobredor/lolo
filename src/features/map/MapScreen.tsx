import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps';

import { useLocation } from '@/hooks/useLocation';
import { GOOGLE_MAPS_API_KEY } from '@/services/constants';
import { tokens } from '@/theme/tokens';
import { BARRANQUILLA_REGION } from '@/types/case';

import { useCases } from './useCases';
import { MapFab } from './components/MapFab';
import { MapHeader } from './components/MapHeader';
import { MapLegendChips } from './components/MapLegendChips';
import { MapPinMarker } from './components/MapPinMarker';
import { MapSelectedCard } from './components/MapSelectedCard';

const MAP_STYLE = require('../../../assets/map-style.json');

export function MapScreen() {
	const mapRef = useRef<MapView>(null);

	const { coords } = useLocation();
	const { cases, loading } = useCases(coords.latitude, coords.longitude);

	const [selectedId, setSelectedId] = useState<string>(cases[0]?.id ?? '');

	const selectedCase = useMemo(
		() => cases.find((c) => c.id === selectedId) ?? cases[0],
		[cases, selectedId],
	);

	const stats = useMemo(() => ({
		criticalCount: cases.filter((c) => c.critical || c.urgency === 'critico').length,
		reportedCount: cases.filter((c) => c.status === 'avistado').length,
		rescueCount:   cases.filter((c) => ['en_camino', 'en_rescate'].includes(c.status)).length,
	}), [cases]);

	const mapProvider =
		GOOGLE_MAPS_API_KEY && Platform.OS !== 'web' ? PROVIDER_GOOGLE : undefined;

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

	return (
		<View style={styles.container}>
			<MapView
				ref={mapRef}
				style={StyleSheet.absoluteFill}
				provider={mapProvider}
				customMapStyle={MAP_STYLE}
				initialRegion={BARRANQUILLA_REGION}
				showsUserLocation
				showsMyLocationButton={false}
				showsCompass={false}
				toolbarEnabled={false}
			>
				{cases.map((caseItem) => (
					<Marker
						key={caseItem.id}
						coordinate={{ latitude: caseItem.latitude, longitude: caseItem.longitude }}
						onPress={() => setSelectedId(caseItem.id)}
						tracksViewChanges={selectedId === caseItem.id}
					>
						<MapPinMarker
							caseItem={caseItem}
							selected={selectedId === caseItem.id}
						/>
					</Marker>
				))}
			</MapView>

			<MapHeader activeCount={cases.length} />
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
				onReport={() => router.push('/(main)/camera')}
				onRecenter={handleRecenter}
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
