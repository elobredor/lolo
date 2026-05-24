export type CaseUrgency = 'critico' | 'urgente' | 'observacion';

export type CaseStatus =
	| 'avistado'
	| 'en_camino'
	| 'en_rescate'
	| 'rescatado'
	| 'hogar_temporal'
	| 'adoptado';

export interface CaseComing {
	name: string;
	avatar: string;
	eta: string;
	mode: string;
}

export interface CaseTimelineEvent {
	t:      string;
	who:    string;
	action: string;
	icon:   'report' | 'eye' | 'run' | 'check' | 'home' | 'med';
}

export interface RescueCase {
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
