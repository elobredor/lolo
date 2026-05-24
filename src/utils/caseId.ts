/** Parses a route/API case id string into a finite number, or undefined if invalid. */
export function parseCaseId(id: string | undefined | null): number | undefined {
	if (id == null || !String(id).trim()) return undefined;
	const n = Number(String(id).trim());
	return Number.isFinite(n) ? n : undefined;
}
