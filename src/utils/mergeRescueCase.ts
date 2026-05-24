import type { RescueCase } from '@/types/case';

/**
 * Fusiona un caso del listado (p. ej. nearby) con uno ya en store.
 * El listado suele venir sin timeline ni coming enriquecido; no debemos
 * pisar esos campos si el fetch de detalle ya los trajo.
 */
export function mergeRescueCase(incoming: RescueCase, existing?: RescueCase): RescueCase {
	if (!existing) return incoming;

	return {
		...incoming,
		timeline:
			incoming.timeline.length > 0 ? incoming.timeline : existing.timeline,
		coming:
			incoming.coming.length > 0 ? incoming.coming : existing.coming,
		comingCount:
			incoming.coming.length > 0 ? incoming.comingCount : existing.comingCount,
		description: incoming.description || existing.description,
		reporterId:  incoming.reporterId ?? existing.reporterId,
		photo:       incoming.photo || existing.photo,
		viewers:
			incoming.viewers > 0 ? incoming.viewers : existing.viewers,
	};
}
