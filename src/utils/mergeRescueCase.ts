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
		timeline:    incoming.timeline ?? existing.timeline,
		coming:      incoming.coming ?? existing.coming,
		comingCount: incoming.coming ? incoming.coming.length : existing.comingCount,
		description: incoming.description || existing.description,
		reporterId:  incoming.reporterId ?? existing.reporterId,
		photo:       incoming.photo || existing.photo,
		viewers:     incoming.viewers ?? existing.viewers,
	};
}
