import { buildCaseFormData } from '@/services/api/buildCaseForm';
import { appendPhotoToForm, buildPhotoFile } from '@/services/api/upload';
import { UPLOAD_TIMEOUT } from '@/services/constants';
import { httpClient } from '@/services/httpClient';
import type { BackendCase, CreateCasePayload } from '@/types/backendCase';
import type { EvolutionPhoto, RescueCase } from '@/types/case';
import { adaptBackendCase } from './adapters/caseAdapter';

export const casesApi = {
	getNearby: (lat: number, lng: number, radiusKm = 5) =>
		httpClient
			.get<{ data: BackendCase[] }>(`/cases/nearby?lat=${lat}&lng=${lng}&radius=${radiusKm}`)
			.then((r) => r.data.data.map(adaptBackendCase)),

	getById: (id: string) =>
		httpClient
			.get<{ data: BackendCase }>(`/cases/${id}`)
			.then((r) => adaptBackendCase(r.data.data)),

	/**
	 * Creates a new rescue case with an optional photo.
	 * Uses multipart/form-data — the backend handles S3 upload internally.
	 *
	 * @param payload  Case fields
	 * @param photoUri Local URI from expo-camera / expo-image-picker (optional)
	 */
	create: async (payload: CreateCasePayload, photoUri?: string): Promise<RescueCase> => {
		const form = await buildCaseFormData(payload, photoUri);

		const res = await httpClient.post<{ data: BackendCase }>('/cases', form, {
			headers: { 'Content-Type': 'multipart/form-data' },
			timeout: UPLOAD_TIMEOUT,
		});

		return adaptBackendCase(res.data.data);
	},

	markComing:  (id: string) => httpClient.post(`/cases/${id}/coming`),
	markArrived: (id: string) => httpClient.post(`/cases/${id}/arrived`),
	markRescued: (id: string) => httpClient.post(`/cases/${id}/rescue`),
	markFoster:  (id: string) => httpClient.post(`/cases/${id}/foster-home`),
	markAdopted: (id: string) => httpClient.post(`/cases/${id}/adopted`),

	getTimeline: (id: string) =>
		httpClient
			.get<{ data: EvolutionPhoto[] }>(`/cases/${id}/timeline`)
			.then((r) => r.data.data),

	addEvolutionPhoto: async (
		id: string,
		photoUri: string,
		caption?: string,
	): Promise<void> => {
		const form = new FormData();
		appendPhotoToForm(form, buildPhotoFile(photoUri));
		if (caption) form.append('caption', caption);

		await httpClient.post(`/cases/${id}/evolution`, form, {
			headers: { 'Content-Type': 'multipart/form-data' },
			timeout: UPLOAD_TIMEOUT,
		});
	},

	closeCycle: (id: string, payload: { finalPhoto: string; caption: string }) =>
		httpClient.post(`/cases/${id}/close`, payload, { timeout: UPLOAD_TIMEOUT }),
};

export type { RescueCase };
