/**
 * Hook: fetches nearby cases from the backend and stores them in Redux.
 *
 * - Fetches on mount and when coordinates change significantly.
 * - Falls back to showing stale data while re-fetching.
 * - Exposes refresh() for pull-to-refresh.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchStart, fetchSuccess, fetchError } from '@/store/slices/casesSlice';
import { casesApi } from '@/services/api/cases';
import { MOCK_CASES } from '@/mocks/cases';
import type { RescueCase } from '@/types/case';

const STALE_MS   = 30_000;   // refetch if data is older than 30 s
const RADIUS_KM  = 5;

interface UseCasesReturn {
	cases:    RescueCase[];
	loading:  boolean;
	error:    string | null;
	refresh:  (lat: number, lng: number) => Promise<void>;
}

export function useCases(lat: number, lng: number): UseCasesReturn {
	const dispatch  = useAppDispatch();
	const items     = useAppSelector((s) => s.cases.items);
	const loading   = useAppSelector((s) => s.cases.loading);
	const error     = useAppSelector((s) => s.cases.error);
	const lastFetch = useAppSelector((s) => s.cases.lastFetch);

	// Track last fetched coords to avoid redundant calls
	const lastCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

	const fetch = useCallback(async (latitude: number, longitude: number) => {
		dispatch(fetchStart());
		try {
			const data = await casesApi.getNearby(latitude, longitude, RADIUS_KM);
			// If backend returns nothing, fall back to mocks so map is never empty
			dispatch(fetchSuccess(data.length > 0 ? data : MOCK_CASES));
		} catch (err: unknown) {
			const msg = err instanceof Error ? err.message : 'Error cargando casos';
			dispatch(fetchError(msg));
			// On error, keep existing items — don't blank the map
			// If first load, populate with mocks
			if (items.length === 0) dispatch(fetchSuccess(MOCK_CASES));
		}
	}, [dispatch, items.length]);

	useEffect(() => {
		const coords     = lastCoordsRef.current;
		const isStale    = !lastFetch || Date.now() - lastFetch > STALE_MS;
		const hasMoved   = !coords || Math.abs(coords.lat - lat) > 0.005 || Math.abs(coords.lng - lng) > 0.005;

		if (isStale || hasMoved) {
			lastCoordsRef.current = { lat, lng };
			fetch(lat, lng);
		}
	}, [lat, lng, fetch, lastFetch]);

	return {
		cases:   items.length > 0 ? items : MOCK_CASES,
		loading,
		error,
		refresh: fetch,
	};
}
