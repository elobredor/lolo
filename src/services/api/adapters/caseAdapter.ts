import type { BackendCase, BackendTimelineEvent } from '@/types/backendCase';
import type { CaseStatus, CaseTimelineEvent, CaseUrgency, RescueCase } from '@/types/case';

const VALID_STATUSES: CaseStatus[] = [
	'avistado', 'en_camino', 'en_rescate', 'rescatado', 'hogar_temporal', 'adoptado',
];
const VALID_URGENCIES: CaseUrgency[] = ['critico', 'urgente', 'observacion'];

function relativeTime(iso: string): string {
	const diff = Date.now() - new Date(iso).getTime();
	const m = Math.floor(diff / 60_000);
	if (m < 1)  return 'ahora';
	if (m < 60) return `${m} min`;
	const h = Math.floor(m / 60);
	if (h < 24) return `${h} h`;
	return `${Math.floor(h / 24)} d`;
}

/**
 * Mapa de eventType del backend → icon del frontend.
 * Fuente primaria: eventType (semántico y estable).
 */
const EVENT_TYPE_ICON: Record<string, CaseTimelineEvent['icon']> = {
	reporte:        'report',
	avistado:       'eye',
	en_camino:      'run',
	en_rescate:     'run',
	llegada:        'check',
	rescatado:      'check',
	hogar_temporal: 'home',
	adoptado:       'home',
	atencion_vet:   'med',
	observacion:    'eye',
};

/**
 * Fallback: mapeo del campo `icon` que retorna el backend
 * (e.g. "flag", "walking") → icon interno del frontend.
 */
const BACKEND_ICON_MAP: Record<string, CaseTimelineEvent['icon']> = {
	flag:    'report',
	walking: 'run',
	run:     'run',
	eye:     'eye',
	check:   'check',
	home:    'home',
	med:     'med',
	shield:  'run',
};

function adaptTimelineEvent(ev: BackendTimelineEvent): CaseTimelineEvent {
	const icon: CaseTimelineEvent['icon'] =
		EVENT_TYPE_ICON[ev.eventType] ??
		BACKEND_ICON_MAP[ev.icon]    ??
		'report'; // fallback seguro

	return {
		t:      relativeTime(ev.createdAt),
		who:    ev.who?.name ?? 'Alguien',
		action: ev.action ?? ev.description ?? '',
		icon,
	};
}

export function adaptBackendCase(raw: BackendCase): RescueCase {
	const photo = raw.photoUrls?.[0] ?? raw.photos?.[0] ?? '';

	const status: CaseStatus = VALID_STATUSES.includes(raw.status as CaseStatus)
		? (raw.status as CaseStatus)
		: 'avistado';

	const urgency: CaseUrgency = VALID_URGENCIES.includes(raw.urgency as CaseUrgency)
		? (raw.urgency as CaseUrgency)
		: 'observacion';

	const coming = (raw.rescuers ?? []).map((r) => ({
		userId: r.userId ?? r.id,
		name:   r.name   ?? `Usuario #${r.id}`,
		avatar: r.avatar ?? '',
		eta:    r.eta    ?? '',
		mode:   r.mode   ?? 'a pie',
	}));

	const rawEvents =
		raw.timeline ??
		(raw as BackendCase & { events?: BackendTimelineEvent[] }).events ??
		[];
	const timeline = rawEvents.map(adaptTimelineEvent);

	return {
		id:             String(raw.id),
		name:           raw.title,
		species:        (raw.species as RescueCase['species']) ?? 'perro',
		urgency,
		status,
		photo,
		location:       raw.address ?? '',
		distance:       '',
		ago:            relativeTime(raw.createdAt),
		reporter:       `Usuario #${raw.reporterId}`,
		reporterAvatar: '',
		reporterId:     String(raw.reporterId),
		description:    raw.description ?? '',
		viewers:        0,
		comingCount:    coming.length,
		coming,
		timeline,
		latitude:       raw.location.lat,
		longitude:      raw.location.lng,
		critical:       urgency === 'critico',
	};
}
