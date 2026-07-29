import { httpClient } from '@/services/httpClient';
import { buildPhotoFile } from '@/services/api/upload';
import { AI_TIMEOUT } from '@/services/constants';

export interface PhotoAnalysis {
	species:     'perro' | 'gato' | 'otro';
	urgency:     'critico' | 'urgente' | 'observacion';
	description: string;
	tags:        string[];
}

export interface AnalyzePhotoResponse {
	data: PhotoAnalysis;
}

export const aiPhotoApi = {
	analyze: async (photoUri: string): Promise<PhotoAnalysis> => {
		const form = new FormData();
		const file = buildPhotoFile(photoUri);
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		form.append('photo', file as any);

		const res = await httpClient.post<AnalyzePhotoResponse>(
			'/ai/analyze-photo',
			form,
			{
				headers: { 'Content-Type': 'multipart/form-data' },
				timeout: AI_TIMEOUT,
			},
		);
		return res.data.data;
	},
};
