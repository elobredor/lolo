import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Field, MvpScreen, Notice, ui } from '@/components/ui/MvpScreen';
import { useAuth } from '@/hooks/auth/useAuth';
import { useCursorList } from '@/hooks/useCursorList';
import { useMutation } from '@/hooks/useMutation';
import { accountApi } from '@/services/api/account';
import { authApi, type Account } from '@/services/api/auth';
import { casesApi } from '@/services/api/cases';
import { useAppDispatch } from '@/store/hooks';
import { updateUserData } from '@/store/slices/authSlice';
import { setData, STORAGE_KEYS } from '@/utils/storageUtils';

export default function AccountScreen() {
  const { userData, logout, isMockSession } = useAuth();
  const [relation, setRelation] = useState('all');
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dispatch = useAppDispatch();
  const mutation = useMutation();
  const fetchPage = useCallback((cursor?: string) => casesApi.myCases({ cursor, ...(relation === 'all' ? {} : { relation }) }), [relation]);
  const list = useCursorList(fetchPage, !isMockSession);
  const load = useCallback(async () => {
    if (isMockSession) return;
    try { const result = await authApi.me(); setAccount(result.data.data); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo cargar tu cuenta.'); }
  }, [isMockSession]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function save() {
    if (!account) return;
    const result = await mutation.run({ name: name.trim(), version: account.version }, () => accountApi.updateName(name.trim(), account.version));
    if (result) {
      setAccount(result); setName('');
      const updated = { ...userData!, id: String(result.id), name: result.name };
      dispatch(updateUserData(updated)); await setData(STORAGE_KEYS.userData, updated);
    } else await load();
  }
  return <MvpScreen title="Mi cuenta">
    <Notice error text={error ?? mutation.error} />
    <Text style={ui.subtitle}>{account?.name ?? userData?.name ?? 'Explorador'}</Text>
    {isMockSession ? <Notice text="Estás explorando sin una cuenta. Inicia sesión para guardar tu participación." /> : <>
      <Field label="Nuevo nombre público" value={name} maxLength={100} onChangeText={setName} editable={!mutation.busy} />
      <Button label="Guardar nombre" disabled={mutation.busy || !account || !name.trim()} onPress={save} />
      <Notice text="La eliminación de cuenta se habilitará cuando se defina la política de conservación de datos y continuidad de casos activos." />
      <Text style={ui.subtitle}>Mis casos</Text>
      <View style={ui.row}>{[['all','Todos'],['reported','Reportados'],['participating','Participo'],['caregiving','Cuido'],['following','Sigo']].map(([value,label]) => <Button size="sm" key={value} variant={relation === value ? 'primary' : 'ghost'} label={label} onPress={() => setRelation(value)} />)}</View>
      <Notice error text={list.error} />
      {!list.loading && !list.error && !list.items.length && <Notice text="No hay casos para este filtro." />}
      {list.items.map(item => <View key={item.id} style={ui.card}><Text style={ui.label}>{item.title}</Text><Notice text={item.status.replaceAll('_', ' ')} /><Button label="Abrir caso" onPress={() => router.push(`/(main)/case/${item.id}`)} /></View>)}
      {list.hasMore && <Button disabled={list.loading} label="Cargar más casos" onPress={list.more} />}
      <Button disabled={list.loading} variant="ghost" label="Actualizar mis casos" onPress={list.reload} />
    </>}
    <Button variant="ghost" label={isMockSession ? 'Salir de exploración' : 'Cerrar sesión'} onPress={async () => { try { await logout(); } catch { /* El hook elimina la sesión local en todos los casos. */ } }} />
  </MvpScreen>;
}
