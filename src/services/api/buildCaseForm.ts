import type { CreateCasePayload } from '@/types/backendCase';
import { appendPhotoToForm, assertPhotoSize, buildPhotoFile } from '@/services/api/upload';

/**
 * Builds multipart FormData for POST /api/cases per backend contract.
 * `location` is a JSON string: {"lat":…,"lng":…}
 */
export async function buildCaseFormData(
	payload: CreateCasePayload,
	photoUri?: string,
): Promise<FormData> {
	const form = new FormData();

	form.append('title', payload.title);
	if (payload.description) {
		form.append('description', payload.description);
	}
	form.append('urgency', payload.urgency);
	form.append('species', payload.species);
	form.append('location', JSON.stringify({ lat: payload.lat, lng: payload.lng }));

	if (payload.address) {
		form.append('address', payload.address);
	}

	payload.tags?.forEach((tag) => form.append('tags', tag));

	if (photoUri) {
		await assertPhotoSize(photoUri);
		appendPhotoToForm(form, buildPhotoFile(photoUri));
	}

	return form;
}
