export interface BackendCaseLocation {
	lat: number;
	lng: number;
}

/**
 * Payload for POST /api/cases (multipart/form-data).
 * Photos are appended separately via FormData.
 */
export interface CreateCasePayload {
	title:       string;
	description: string;
	urgency:     string;          // 'critico' | 'urgente' | 'observacion'
	species:     string;          // 'perro' | 'gato' | 'otro'
	lat:         number;
	lng:         number;
	address:     string;
	tags?:       string[];        // e.g. ['Herido', 'Asustado']
}

/**
 * Un evento de la línea de tiempo tal como lo retorna el backend.
 * Shape confirmada en GET /api/cases/:id → data.timeline[]
 */
export interface BackendTimelineEvent {
	id:          number;
	eventType:   string;   // 'reporte' | 'en_camino' | 'en_rescate' | 'rescatado' | etc.
	icon:        string;   // 'flag' | 'walking' | 'eye' | 'check' | 'home' | 'med' | ...
	action:      string;   // texto corto de la acción, e.g. "Va en camino"
	description: string;   // texto largo (por ahora igual a action)
	who:         { id: number; name: string };
	createdAt:   string;   // ISO 8601
}

export interface BackendCase {
	id:          number;
	title:       string;
	description: string;
	status:      string;
	location:    BackendCaseLocation;
	geohash:     string;
	reporterId:  number;
	photos:      string[];
	photoUrls:   string[];
	address:     string;
	createdAt:   string;
	updatedAt:   string;
	rescuers:    {
		id:      number;
		userId?: number;
		name?:   string;
		avatar?: string;
		eta?:    string;
		mode?:   string;
	}[];
	timeline?:   BackendTimelineEvent[];   // enriquecido desde backend (mayo 2026)
	// future fields — not present yet
	urgency?:    string;
	species?:    string;
}
