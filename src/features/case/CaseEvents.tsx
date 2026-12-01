import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Notice, ui } from '@/components/ui/MvpScreen';
import { casesApi } from '@/services/api/cases';
import type { CaseEvent } from '@/types/mvp';

export function CaseEvents({ caseId, refresh }: { caseId: string; refresh: () => Promise<void> }) {
  const [events, setEvents] = useState<CaseEvent[]>([]);
  const [afterSeq, setAfterSeq] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  async function load(reset = false) {
    if (lock.current) return;
    lock.current = true; setLoading(true); setError(null);
    try {
      const page = await casesApi.events(caseId, reset ? 0 : afterSeq);
      if (page.meta.requiresRefetch) await refresh();
      setEvents(previous => [...new Map([...(reset ? [] : previous), ...page.data].map(event => [event.id, event])).values()].sort((a,b) => a.seq - b.seq));
      setAfterSeq(page.meta.lastEventSeq); setHasMore(page.meta.hasMore);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo cargar el historial.'); }
    finally { lock.current = false; setLoading(false); }
  }
  return <View style={ui.card}>
    <Text style={ui.subtitle}>Historial del caso</Text>
    <Notice error text={error} />
    {events.map(event => <View key={event.id}><Text style={ui.label}>{event.actor?.name ?? 'Lolo'} · {new Date(event.occurredAt).toLocaleString('es-CO')}</Text><Text style={ui.text}>{event.description}</Text></View>)}
    {!hasMore && !events.length && <Notice text="No hay eventos disponibles para tu sesión." />}
    {hasMore && <Button label={events.length ? 'Cargar más historial' : 'Cargar historial'} disabled={loading} onPress={() => load()} />}
    <Button label="Actualizar historial" variant="ghost" disabled={loading} onPress={() => load(true)} />
  </View>;
}
