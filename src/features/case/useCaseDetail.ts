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
import { useCallback, useState } from 'react';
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
	const storeCase  = useAppSelector(selectCaseById(id));

	const [loading, setLoading] = useState(!storeCase); // no spinner si ya hay dato
	const [error,   setError]   = useState<string | null>(null);

	const fetchCase = useCallback(async () => {
		if (!id) return;
		setLoading(true);
		setError(null);
		try {
			const data = await casesApi.getById(id);
			dispatch(upsertCase(data));
		} catch (err: unknown) {
			const msg = err instanceof Error ? err.message : 'Error cargando el caso';
			setError(msg);
		} finally {
			setLoading(false);
		}
	}, [id, dispatch]);

	// Refetch al entrar o volver a la pantalla (timeline y estado actualizado).
	useFocusEffect(
		useCallback(() => {
			fetchCase();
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
