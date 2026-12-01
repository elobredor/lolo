import type { RescueCase } from '@/types/case';
export function mergeRescueCase(incoming: RescueCase, existing?: RescueCase): RescueCase {
  if (!existing) return incoming;
  if ((incoming.version ?? 0) < (existing.version ?? 0)) return existing;
  // Un listado no elimina el detalle autorizado; arrays explícitos vacíos sí lo hacen.
  const detail = incoming.capabilities !== undefined;
  const defined = Object.fromEntries(Object.entries(incoming).filter(([, value]) => value !== undefined));
  return {
    ...existing, ...defined,
    capabilities: incoming.capabilities ?? existing.capabilities,
    participants: incoming.participants ?? existing.participants,
    recentEvents: incoming.recentEvents ?? existing.recentEvents,
    timeline: incoming.recentEvents === undefined ? existing.timeline : incoming.timeline,
    coming: incoming.participants === undefined ? existing.coming : incoming.coming,
    description: detail ? incoming.description : existing.description,
    // El pin público nunca sobrescribe coordenadas de un detalle autorizado.
    latitude: detail ? incoming.latitude : existing.latitude,
    longitude: detail ? incoming.longitude : existing.longitude,
    location: detail ? incoming.location : existing.location,
  };
}
