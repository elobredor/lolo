import { randomUUID } from 'expo-crypto';

/** Una clave pertenece a una carga concreta; un reintento conserva ambas. */
export function operationHeaders(key: string, version?: number) {
  return { 'Idempotency-Key': key, ...(version == null ? {} : { 'If-Match': `"${version}"` }) };
}
export function createOperationKey(): string { return randomUUID(); }

export class PendingOperation {
  private pending: { fingerprint: string; key: string } | null = null;
  key(payload: unknown): string {
    const fingerprint = JSON.stringify(payload);
    if (!this.pending || this.pending.fingerprint !== fingerprint) this.pending = { fingerprint, key: createOperationKey() };
    return this.pending.key;
  }
  clear() { this.pending = null; }
}
