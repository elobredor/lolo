/** Frase completa y lista para pintar: no concatenar nada delante. */
export function formatAgo(iso: string): string {
	const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
	if (m < 1)  return 'ahora mismo';
	if (m < 60) return `hace ${m} min`;
	const h = Math.floor(m / 60);
	if (h < 24) return `hace ${h} h`;
	const d = Math.floor(h / 24);
	return d === 1 ? 'hace 1 día' : `hace ${d} días`;
}
