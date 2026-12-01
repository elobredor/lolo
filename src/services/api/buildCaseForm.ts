import type { CreateCasePayload } from '@/types/backendCase';
import { appendPhotoToForm, assertPhotoSize, buildPhotoFile } from './upload';
export async function buildCaseFormData(payload: CreateCasePayload, photoUri?: string): Promise<FormData> {
  if (!photoUri) throw new Error('Agrega una foto del animal para enviar el reporte.');
  if (!Number.isFinite(payload.lat) || Math.abs(payload.lat) > 90 || !Number.isFinite(payload.lng) || Math.abs(payload.lng) > 180) throw new Error('Confirma una ubicación válida.');
  const form = new FormData();
  form.append('metadata', JSON.stringify({
    title: payload.title.trim(), description: payload.description.trim(), species: payload.species, urgency: payload.urgency,
    location: { lat: payload.lat, lng: payload.lng, source: payload.locationSource ?? 'manual_pin', capturedAt: payload.capturedAt ?? null,
      accuracyM: payload.accuracyM ?? null, address: payload.address || null, addressSource: payload.address ? (payload.addressSource ?? 'user') : null },
  }));
  await assertPhotoSize(photoUri);
  await appendPhotoToForm(form, buildPhotoFile(photoUri), 'photo');
  return form;
}
