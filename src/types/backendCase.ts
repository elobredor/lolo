import type { CaseDto } from './mvp';
import type { CaseUrgency, RescueCase } from './case';
export type BackendCase = CaseDto;
export interface CreateCasePayload {
  title: string; description: string; urgency: CaseUrgency; species: RescueCase['species'];
  lat: number; lng: number; address: string; tags?: string[];
  locationSource?: 'device' | 'manual_pin'; capturedAt?: string; accuracyM?: number | null;
  addressSource?: 'user' | 'reverse_geocoded';
}
