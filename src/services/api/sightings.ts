import { httpClient } from '@/services/httpClient';
import type { RescueCase } from '@/types/case';

export interface CreateSightingPayload {
	urgency:      'critico' | 'urgente' | 'observacion';
	species:      'perro' | 'gato' | 'otro';
	description?: string;
	latitude:     number;
	longitude:    number;
	location:     string;
	photoUri:     string;
}

export const sightingsApi = {
	create: (payload: CreateSightingPayload) => {
		const form = new FormData();
		(Object.keys(payload) as (keyof CreateSightingPayload)[]).forEach((k) =>
			form.append(k, String(payload[k])),
		);
		return httpClient.post<RescueCase>('/sightings', form, {
			headers: { 'Content-Type': 'multipart/form-data' },
		});
	},
};
