/**
 * useCaseDetail(id)
 *
 * Estrategia: stale-while-revalidate contra el store de Redux.
 *
 *  1. Si el caso ya está en el store (cargado previamente por el mapa),
 *     se expone de inmediato como dato optimista.
 *  2. Siempre se lanza un fetch a casesApi.getById(id) en background.
 *  3. La respuesta se despacha con upsertCase → actualiza el store y
 *     re-renderiza la pantalla de forma transparente.
 *  4. Si el fetch falla y ya había dato en el store, se mantiene ese dato
 *     y se expone el error sin blanquear la UI.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectCaseById, upsertCase } from '@/store/slices/casesSlice';
import { socketClient } from '@/realtime/socketClient';
import { casesApi } from '@/services/api/cases';
import type { RescueCase } from '@/types/case';

interface UseCaseDetailReturn {
	caseItem: RescueCase | undefined;
	loading:  boolean;
	error:    string | null;
	refresh:  () => Promise<void>;
}

export function useCaseDetail(id: string | undefined): UseCaseDetailReturn {
	const dispatch   = useAppDispatch();
	// Selector is stable per id — memoised inside createSelector
	const selector = useMemo(() => selectCaseById(id), [id]);
	const storeCase = useAppSelector(selector);
	const revision = useAppSelector(s => s.auth.sessionRevision);
	const generation = useRef(0);
	const activeRevision = useRef(revision);
	activeRevision.current = revision;

	const [loading, setLoading] = useState(!storeCase); // no spinner si ya hay dato
	const [error,   setError]   = useState<string | null>(null);

	const fetchCase = useCallback(async () => {
		if (!id) return;
		const request = ++generation.current;
		const expectedRevision = revision;
		setLoading(true);
		setError(null);
		try {
			const data = await casesApi.getById(id);
			if (request !== generation.current || expectedRevision !== activeRevision.current) return;
			dispatch(upsertCase(data));
		} catch (err: unknown) {
			if (request !== generation.current || expectedRevision !== activeRevision.current) return;
			const msg = err instanceof Error ? err.message : 'Error cargando el caso';
			setError(msg);
		} finally {
			if (request === generation.current && expectedRevision === activeRevision.current) setLoading(false);
		}
	}, [id, dispatch, revision]);

	// Refetch al entrar o volver a la pantalla (timeline y estado actualizado).
	useFocusEffect(
		useCallback(() => {
			fetchCase();
			return () => { generation.current++; };
		}, [fetchCase]),
	);

	// Refetch cuando el caso cambia en tiempo real (nuevo evento en timeline).
	useFocusEffect(
		useCallback(() => {
			if (!id) return;
			const numericId = Number(id);
			const socket = socketClient.socket;
			if (!socket) return;

			const refetchIfMatch = (data: { caseId: number }) => {
				if (data.caseId === numericId) fetchCase();
			};

			socket.on('case:statusChanged', refetchIfMatch);
			socket.on('case:newComing', refetchIfMatch);
			socket.on('case:rescued', refetchIfMatch);

			return () => {
				socket.off('case:statusChanged', refetchIfMatch);
				socket.off('case:newComing', refetchIfMatch);
				socket.off('case:rescued', refetchIfMatch);
			};
		}, [id, fetchCase]),
	);

	return {
		caseItem: storeCase,
		loading,
		error,
		refresh: fetchCase,
	};
}
