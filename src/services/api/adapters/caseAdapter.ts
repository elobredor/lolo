import { caseSchema, type CaseDto } from '@/types/mvp';
import type { CaseTimelineEvent, RescueCase } from '@/types/case';
import { formatAgo } from '@/utils/formatAgo';
import { formatDistance } from '@/utils/geo';
const icons: Record<string, CaseTimelineEvent['icon']> = { reporte: 'report', en_camino: 'run', llegada: 'check', rescatado: 'check', hogar_temporal: 'home', adoptado: 'home', atencion_vet: 'med' };
export function adaptBackendCase(input: CaseDto): RescueCase {
  const parsed = caseSchema.safeParse(input);
  if (!parsed.success) throw new Error('El servidor devolvió un caso incompatible. Actualiza e intenta de nuevo.');
  const raw = parsed.data;
  const point = raw.location ?? raw.mapLocation;
  return {
    id: String(raw.id), version: raw.version, name: raw.title, species: raw.species, urgency: raw.urgency,
    status: raw.status, photo: raw.cover?.url ?? '', coverMediaId: raw.cover?.id ?? null,
    location: raw.location?.address ?? raw.mapLocation.areaLabel ?? 'Zona aproximada',
    latitude: point.lat, longitude: point.lng, mapLocation: raw.mapLocation,
    distance: raw.distanceM == null ? '' : formatDistance(raw.distanceM), ago: formatAgo(raw.createdAt),
    reporter: raw.reporter.name, reporterAvatar: raw.reporter.avatarUrl ?? '', reporterId: raw.reporter.id,
    description: raw.description ?? '', viewers: raw.presence?.otherViewersCount ?? 0, presenceKnown: raw.presence !== undefined,
    comingCount: raw.comingCount,
    coming: (raw.participants ?? []).filter(p => p.state === 'en_camino').map(p => ({ userId: p.user.id, name: p.user.name, avatar: p.user.avatarUrl ?? '', eta: '', mode: p.travelMode ?? '' })),
    timeline: (raw.recentEvents ?? []).map(e => ({ id: String(e.id), seq: e.seq, occurredAt: e.occurredAt, t: formatAgo(e.occurredAt), who: e.actor?.name ?? 'Lolo', action: e.description, icon: icons[e.type] ?? 'report' })),
    recentEvents: raw.recentEvents, participants: raw.participants, capabilities: raw.capabilities,
    createdAt: raw.createdAt, updatedAt: raw.updatedAt, lastEventSeq: raw.lastEventSeq,
    careAnchorAt: raw.careAnchorAt, rescuedAt: raw.rescuedAt, currentCaregiverId: raw.currentCaregiverId,
    closedAt: raw.closedAt, resolution: raw.resolution, critical: raw.urgency === 'critico',
    following: raw.myContext?.roles.includes('seguidor'),
  };
}
