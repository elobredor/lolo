import { useEffect, useRef, useState } from 'react';
import { PendingOperation } from '@/services/api/operation';

/** Bloquea doble toque y retiene la clave y el formulario ante un timeout. */
export function useMutation() {
  const pending = useRef(new PendingOperation());
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(payload: unknown, action: (key: string) => Promise<T>): Promise<T | undefined> {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    try {
      const value = await action(pending.current.key(payload));
      pending.current.clear();
      return mounted.current ? value : undefined;
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'No se pudo guardar. Intenta de nuevo.');
      return undefined;
    } finally { lock.current = false; if (mounted.current) setBusy(false); }
  }
  return { run, busy, error };
}
