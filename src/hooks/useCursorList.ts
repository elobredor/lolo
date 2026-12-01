import { useCallback, useEffect, useRef, useState } from 'react';
import type { Page } from '@/types/mvp';

export function useCursorList<T extends { id: string | number }>(fetchPage: (cursor?: string) => Promise<Page<T>>, enabled = true) {
  const [items, setItems] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestState = useRef({ generation: 0, locked: false }).current;
  const load = useCallback(async (after?: string) => {
    if (!enabled || (after && requestState.locked)) return;
    const request = after ? requestState.generation : ++requestState.generation;
    requestState.locked = true; setLoading(true); setError(null);
    try {
      const page = await fetchPage(after);
      if (request !== requestState.generation) return;
      setItems(previous => [...new Map([...(after ? previous : []), ...page.data].map(item => [item.id, item])).values()]);
      setCursor(page.meta.nextCursor); setHasMore(page.meta.hasMore && !!page.meta.nextCursor);
    } catch (err) {
      if (request === requestState.generation) setError(err instanceof Error ? err.message : 'No se pudo cargar la lista.');
    } finally { if (request === requestState.generation) { setLoading(false); requestState.locked = false; } }
  }, [fetchPage, enabled, requestState]);
  useEffect(() => { setItems([]); setCursor(null); setHasMore(false); setLoading(false); setError(null); void load(); return () => { requestState.generation++; requestState.locked = false; }; }, [load, requestState]);
  return { items, loading, error, hasMore, reload: () => load(), more: () => cursor ? load(cursor) : Promise.resolve() };
}
