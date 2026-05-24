import { useCallback, useState } from 'react';

import { aiPhotoApi, type PhotoAnalysis } from '@/services/api/aiPhoto';

type Status = 'idle' | 'loading' | 'done' | 'error';

export function usePhotoAnalysis() {
	const [status, setStatus]     = useState<Status>('idle');
	const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);
	const [error, setError]       = useState<string | null>(null);

	const analyze = useCallback(async (photoUri: string) => {
		setStatus('loading');
		setError(null);
		try {
			const result = await aiPhotoApi.analyze(photoUri);
			setAnalysis(result);
			setStatus('done');
			return result;
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Error al analizar la foto');
			setStatus('error');
			return null;
		}
	}, []);

	const reset = useCallback(() => {
		setStatus('idle');
		setAnalysis(null);
		setError(null);
	}, []);

	return { analyze, reset, status, analysis, error };
}
