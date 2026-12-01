import { router, useLocalSearchParams } from 'expo-router';
import { Button } from '@/components/ui/Button';
import { MvpScreen, Notice } from '@/components/ui/MvpScreen';
import { useAuth } from '@/hooks/auth/useAuth';
export default function LoginScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { login, loginWithMockData, loading, error, providerLabel } = useAuth();
  const destination = returnTo && /^\/posts\/[^/?#]+$/.test(returnTo) ? returnTo : '/(main)/home';
  async function enter(explore: boolean) {
    try { if (explore) await loginWithMockData(); else await login(); router.replace(destination as '/(main)/home'); } catch { /* El hook muestra el error. */ }
  }
  return <MvpScreen title="Bienvenido a Lolo">
    <Notice text="Consulta casos, participa en rescates y acompaña sus cuidados." />
    <Notice error text={error} />
    <Button label={providerLabel ? `Continuar con ${providerLabel}` : 'Inicio de sesión próximamente'} loading={loading} disabled={!providerLabel || loading} onPress={() => enter(false)} />
    {!providerLabel && <Notice text="Estamos preparando el inicio de sesión. Mientras tanto, puedes consultar el contenido público." />}
    <Button variant="ghost" label="Explorar sin cuenta" disabled={loading} onPress={() => enter(true)} />
  </MvpScreen>;
}
