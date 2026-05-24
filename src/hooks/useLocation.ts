import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

interface LocationState {
	coords: {
		latitude: number;
		longitude: number;
	} | null;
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
		address:          'Barranquilla, Colombia',
		permissionGranted: false,
		loading:          true,
	});

	const watchRef = useRef<Location.LocationSubscription | null>(null);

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

				const addr = await reverseGeocode(initial.coords.latitude, initial.coords.longitude);
				if (cancelled) return;

				setState(s => ({
					...s,
					coords:  { latitude: initial.coords.latitude, longitude: initial.coords.longitude },
					address: addr ?? s.address,
					loading: false,
				}));

				// Watch continuo — actualiza cada ~5 m
				watchRef.current = await Location.watchPositionAsync(
					{ accuracy: Location.Accuracy.Balanced, distanceInterval: 5 },
					async (loc) => {
						if (cancelled) return;
						setState(s => ({
							...s,
							coords: { latitude: loc.coords.latitude, longitude: loc.coords.longitude },
						}));
						const a = await reverseGeocode(loc.coords.latitude, loc.coords.longitude);
						if (!cancelled && a) setState(s => ({ ...s, address: a }));
					},
				);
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
	}, [reverseGeocode]);

	return {
		coords:            state.coords ?? BARRANQUILLA_DEFAULT,
		address:           state.address,
		permissionGranted: state.permissionGranted,
		loading:           state.loading,
	};
}
