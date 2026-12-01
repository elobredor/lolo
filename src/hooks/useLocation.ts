import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import { haversineMeters } from '@/utils/geo';

const ADDRESS_REFRESH_DISTANCE_M = 75;

interface LocationState {
	coords: {
		latitude: number;
		longitude: number;
	} | null;
	accuracy: number | null;
	capturedAt: string | null;
	address: string;
	permissionGranted: boolean;
	loading: boolean;
}

// Catedral Metropolitana de Barranquilla — fallback sin permiso
export const BARRANQUILLA_DEFAULT = {
	latitude:  10.9959,
	longitude: -74.7898,
};

export function useLocation() {
	const [state, setState] = useState<LocationState>({
		coords:           null,
		accuracy:         null,
		capturedAt: null,
		address:          'Barranquilla, Colombia',
		permissionGranted: false,
		loading:          true,
	});

	const watchRef        = useRef<Location.LocationSubscription | null>(null);
	const geocodeReqRef    = useRef(0);
	const lastResolvedAtRef = useRef<{ latitude: number; longitude: number } | null>(null);

	const reverseGeocode = useCallback(async (lat: number, lng: number) => {
		try {
			const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
			if (results[0]) {
				const r = results[0];
				const parts = [r.street, r.district ?? r.subregion].filter(Boolean);
				return parts.join(' · ') || r.city || 'Barranquilla';
			}
		} catch {
			// silencioso — mantenemos el address anterior
		}
		return null;
	}, []);

	// Resuelve address descartando respuestas fuera de orden (una petición lenta
	// no debe pisar a una más nueva).
	const resolveAddress = useCallback(async (lat: number, lng: number) => {
		const reqId = ++geocodeReqRef.current;
		lastResolvedAtRef.current = { latitude: lat, longitude: lng };
		const addr = await reverseGeocode(lat, lng);
		if (reqId !== geocodeReqRef.current || !addr) return;
		setState(s => ({ ...s, address: addr }));
	}, [reverseGeocode]);

	useEffect(() => {
		let cancelled = false;

		(async () => {
			try {
				const { status } = await Location.requestForegroundPermissionsAsync();
				if (cancelled) return;

				if (status !== 'granted') {
					setState(s => ({ ...s, permissionGranted: false, loading: false }));
					return;
				}

				setState(s => ({ ...s, permissionGranted: true }));

				// Posición inicial rápida
				const initial = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
				if (cancelled) return;

				setState(s => ({
					...s,
					coords:   { latitude: initial.coords.latitude, longitude: initial.coords.longitude },
					accuracy: initial.coords.accuracy ?? null,
					capturedAt: new Date(initial.timestamp).toISOString(),
					loading:  false,
				}));
				await resolveAddress(initial.coords.latitude, initial.coords.longitude);
				if (cancelled) return;

				// Watch continuo — coords se actualizan cada ~5 m; address solo se
				// re-resuelve cuando el desplazamiento acumulado supera el umbral.
				const subscription = await Location.watchPositionAsync(
					{ accuracy: Location.Accuracy.Balanced, distanceInterval: 5 },
					(loc) => {
						if (cancelled) return;
						setState(s => ({
							...s,
							coords:   { latitude: loc.coords.latitude, longitude: loc.coords.longitude },
							accuracy: loc.coords.accuracy ?? null,
							 capturedAt: new Date(loc.timestamp).toISOString(),
						}));

						const last = lastResolvedAtRef.current;
						const moved = last
							? haversineMeters(last, { latitude: loc.coords.latitude, longitude: loc.coords.longitude })
							: Infinity;
						if (moved >= ADDRESS_REFRESH_DISTANCE_M) {
							resolveAddress(loc.coords.latitude, loc.coords.longitude);
						}
					},
				);
				if (cancelled) subscription.remove();
				else watchRef.current = subscription;
			} catch {
				// Permiso concedido pero ubicación no disponible (simulador, GPS apagado, etc.)
				if (cancelled) return;
				setState(s => ({ ...s, loading: false }));
			}
		})();

		return () => {
			cancelled = true;
			watchRef.current?.remove();
		};
	}, [resolveAddress]);

	return {
		coords:            state.coords ?? BARRANQUILLA_DEFAULT,
		hasRealCoords: !!state.coords,
		capturedAt: state.capturedAt,
		accuracy:          state.accuracy,
		address:           state.address,
		permissionGranted: state.permissionGranted,
		loading:           state.loading,
	};
}
