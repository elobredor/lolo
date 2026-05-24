import type { BackendCase } from '@/types/backendCase';
import type { CaseStatus, CaseUrgency, RescueCase } from '@/types/case';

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

export function adaptBackendCase(raw: BackendCase): RescueCase {
	const photo = raw.photoUrls?.[0] ?? raw.photos?.[0] ?? '';

	const status: CaseStatus = VALID_STATUSES.includes(raw.status as CaseStatus)
		? (raw.status as CaseStatus)
		: 'avistado';

	const urgency: CaseUrgency = VALID_URGENCIES.includes(raw.urgency as CaseUrgency)
		? (raw.urgency as CaseUrgency)
		: 'observacion';

	const coming = (raw.rescuers ?? []).map((r) => ({
		name:   r.name   ?? `Usuario #${r.id}`,
		avatar: r.avatar ?? '',
		eta:    '',
		mode:   'a pie',
	}));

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
		description:    raw.description ?? '',
		viewers:        0,
		comingCount:    coming.length,
		coming,
		timeline:       [],
		latitude:       raw.location.lat,
		longitude:      raw.location.lng,
		critical:       urgency === 'critico',
	};
}
