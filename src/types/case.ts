export type CaseUrgency = 'critico' | 'urgente' | 'observacion';

export type CaseStatus =
	| 'avistado'
	| 'en_camino'
	| 'en_rescate'
	| 'rescatado'
	| 'hogar_temporal'
	| 'adoptado';

export interface CaseComing {
	userId?: string | number;
	name:    string;
	avatar:  string;
	eta:     string;
	mode:    string;
}

export interface CaseTimelineEvent {
	id?: string;
	seq?: number;
	occurredAt?: string;
	t:      string;
	who:    string;
	action: string;
	icon:   'report' | 'eye' | 'run' | 'check' | 'home' | 'med';
}

/** Foto del mosaico de evolución (Pantalla 6) */
export interface EvolutionPhoto {
	day:      number;
	tag?:     string;
	uri:      string;
	wide?:    boolean;
	big?:     boolean;
	caption?: string;
}

/** Comentario en el feed de la comunidad (Pantalla 6) */
export interface CaseFeedComment {
	id?:      string;
	author?:  string;
	user?:    string;
	avatar?:  string;
	text:     string;
	ago?:     string;
}

export interface RescueCase {
  presenceKnown?: boolean;
  version?: number;
  updatedAt?: string;
  createdAt?: string;
  capabilities?: string[];
  participants?: import('./mvp').CaseDto['participants'];
  recentEvents?: import('./mvp').CaseEvent[];
  mapLocation?: import('./mvp').CaseDto['mapLocation'];
  careAnchorAt?: string | null;
  rescuedAt?: string | null;
  currentCaregiverId?: number | null;
  closedAt?: string | null;
  resolution?: string | null;
  coverMediaId?: string | null;
  lastEventSeq?: number;
  following?: boolean;
	id: string;
	name: string;
	species: 'perro' | 'gato' | 'otro';
	urgency: CaseUrgency;
	status: CaseStatus;
	photo: string;
	location: string;
	distance: string;
	ago: string;
	reporter: string;
	reporterAvatar: string;
	reporterId?: string | number;
	description: string;
	viewers: number;
	comingCount: number;
	coming: CaseComing[];
	latitude: number;
	longitude: number;
	critical?: boolean;
	timeline: CaseTimelineEvent[];
}

export const BARRANQUILLA_REGION = {
	latitude: 10.9959,
	longitude: -74.7898,
	latitudeDelta: 0.028,
	longitudeDelta: 0.028,
} as const;
