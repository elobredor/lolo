export interface BackendCaseLocation {
	lat: number;
	lng: number;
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
	rescuers:    { id: number; name?: string; avatar?: string }[];
	// future fields — not present yet
	urgency?:    string;
	species?:    string;
}
