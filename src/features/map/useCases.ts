import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchStart, fetchSuccess, fetchError } from '@/store/slices/casesSlice';
import { casesApi } from '@/services/api/cases';
import { adaptBackendCase } from '@/services/api/adapters/caseAdapter';
import type { RescueCase } from '@/types/case';
const STALE_MS = 30000;
export function useCases(lat: number, lng: number) {
  const dispatch = useAppDispatch();
  const entities = useAppSelector(s => s.cases.items);
  const nearbyIds = useAppSelector(s => s.cases.nearbyIds);
  const loading = useAppSelector(s => s.cases.loading);
  const error = useAppSelector(s => s.cases.error);
  const lastFetch = useAppSelector(s => s.cases.lastFetch);
  const cases = useMemo(() => entities.filter(c => nearbyIds.includes(c.id)), [entities, nearbyIds]);
  const [hasMore, setHasMore] = useState(false);
  const query = useRef({ generation: 0, locked: false, lat, lng, cursor: null as string | null, items: [] as RescueCase[] }).current;
  const lastCoords = useRef<{ lat: number; lng: number } | null>(null);
  const refresh = useCallback(async (latitude: number, longitude: number) => {
    const generation = ++query.generation;
    query.locked = true; query.lat = latitude; query.lng = longitude;
    dispatch(fetchStart()); setHasMore(false);
    try {
      const page = await casesApi.nearbyPage(latitude, longitude, 5000);
      if (generation !== query.generation) return;
      query.items = page.data.map(adaptBackendCase); query.cursor = page.meta.nextCursor;
      setHasMore(page.meta.hasMore && !!page.meta.nextCursor);
      dispatch(fetchSuccess(query.items));
    } catch (err) { if (generation === query.generation) dispatch(fetchError(err instanceof Error ? err.message : 'No se pudieron cargar los casos.')); }
    finally { if (generation === query.generation) query.locked = false; }
  }, [dispatch, query]);
  const loadMore = useCallback(async () => {
    if (query.locked || !query.cursor) return;
    const generation = query.generation; query.locked = true; dispatch(fetchStart());
    try {
      const page = await casesApi.nearbyPage(query.lat, query.lng, 5000, { cursor: query.cursor });
      if (generation !== query.generation) return;
      query.items = [...new Map([...query.items, ...page.data.map(adaptBackendCase)].map(item => [item.id, item])).values()];
      query.cursor = page.meta.nextCursor; setHasMore(page.meta.hasMore && !!page.meta.nextCursor); dispatch(fetchSuccess(query.items));
    } catch (err) { if (generation === query.generation) dispatch(fetchError(err instanceof Error ? err.message : 'No se pudieron cargar más casos.')); }
    finally { if (generation === query.generation) query.locked = false; }
  }, [dispatch, query]);
  useEffect(() => {
    const previous = lastCoords.current;
    const moved = !previous || Math.abs(previous.lat-lat) > 0.005 || Math.abs(previous.lng-lng) > 0.005;
    if (moved || !lastFetch || Date.now()-lastFetch > STALE_MS) { lastCoords.current={lat,lng}; void refresh(lat,lng); }
  }, [lat,lng,lastFetch,refresh]);
  useEffect(() => () => { query.generation++; }, [query]);
  return { cases, loading, error, refresh, hasMore, loadMore };
}
