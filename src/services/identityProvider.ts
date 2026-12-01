/** Punto de integración del servicio OAuth/OIDC elegido por el nuevo backend.
 * El adaptador valida state/nonce/PKCE con su SDK y entrega una sesión aceptada por la API.
 * No se aceptan email, subject o tokens de un proveedor sin verificación del servidor.
 */
export interface IdentitySession { accessToken: string; refreshToken: string }
export interface IdentityProvider {
  label: string;
  signIn(): Promise<IdentitySession>;
  signOut(): Promise<void>;
  refresh(refreshToken: string): Promise<IdentitySession>;
}
// Configurar aquí el adaptador cuando se elija proveedor y estrategia de sesión.
export const identityProvider: IdentityProvider | null = null;
