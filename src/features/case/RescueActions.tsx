import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Field, MvpScreen, Notice, ui } from '@/components/ui/MvpScreen';
import { useCaseDetail } from './useCaseDetail';
import { useMutation } from '@/hooks/useMutation';
import { casesApi } from '@/services/api/cases';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { upsertCase } from '@/store/slices/casesSlice';
import { CaseEvents } from './CaseEvents';
import type { RescueCase } from '@/types/case';

export function RescueActions({ id }: { id: string }) {
  const { caseItem: item, error, loading, refresh } = useCaseDetail(id);
  const dispatch = useAppDispatch();
  const session = useAppSelector(s => s.auth);
  const mutation = useMutation();
  const [note, setNote] = useState('');
  const [summary, setSummary] = useState('');
  const [resolution, setResolution] = useState('no_encontrado');
  const [duplicate, setDuplicate] = useState('');
  const [closureReason, setClosureReason] = useState('custodia_estable');
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const can = (capability: string) => !loading && !error && !session.isMockSession && !!item?.capabilities?.includes(capability);
  async function apply(action: string, data: unknown, call: (key: string) => Promise<RescueCase>) {
    const result = await mutation.run({ id, action, data }, call);
    if (result) dispatch(upsertCase(result));
    else await refresh();
  }
  const confirm = (title: string, text: string, callback: () => void) => Alert.alert(title, text, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', onPress: callback }]);
  return <MvpScreen title={item?.name ?? 'Rescate y cuidado'}>
    <Notice text={loading ? 'Actualizando caso…' : null} /><Notice error text={error ?? mutation.error} />
    <Button label="Actualizar estado" variant="ghost" onPress={refresh} disabled={mutation.busy} />
    {session.isMockSession && <Notice text="Puedes consultar el caso. Inicia sesión con una cuenta para participar." />}
    {can('edit_case') && <View style={ui.card}>
      <Button variant="ghost" label="Corregir reporte" disabled={mutation.busy} onPress={() => { setTitle(item!.name); setDescription(item!.description); setEditOpen(true); }} />
      {editOpen && <><Field label="Título" value={title} maxLength={200} onChangeText={setTitle} editable={!mutation.busy} />
        <Field label="Descripción" value={description} onChangeText={setDescription} multiline editable={!mutation.busy} />
        <Button label="Guardar corrección" disabled={mutation.busy || !title.trim() || !item?.version} onPress={async () => {
          const result = await mutation.run({ id, title, description, version: item!.version }, () => casesApi.edit(id, item!.version!, { title: title.trim(), description: description.trim() }));
          if (result) { dispatch(upsertCase(result)); setEditOpen(false); } else await refresh();
        }} />
        <Button label="Cancelar edición" variant="ghost" disabled={mutation.busy} onPress={() => setEditOpen(false)} /></>}
    </View>}
    <View style={ui.card}>
      <Text style={ui.subtitle}>Participación</Text>
      <Notice text="Confirma cada acción cuando ocurra. Abrir esta pantalla no registra una llegada ni un rescate." />
      {can('coming') && <Button disabled={mutation.busy} label="Voy en camino" onPress={() => apply('coming', {}, key => casesApi.markComing(id, key))} />}
      {can('cancel_coming') && <Button disabled={mutation.busy} variant="ghost" label="Cancelar mi traslado" onPress={() => apply('cancel', {}, key => casesApi.cancelComing(id, key))} />}
      {can('arrive') && <Button disabled={mutation.busy} label="Ya estoy en el lugar" onPress={() => confirm('Confirmar llegada', '¿Ya estás en el lugar del caso?', () => { void apply('arrived', {}, key => casesApi.markArrived(id, key)); })} />}
      {can('rescue') && <><Field label="Nota del rescate (opcional)" value={note} onChangeText={setNote} editable={!mutation.busy} multiline />
        <Button disabled={mutation.busy} label="Confirmar que está a salvo" onPress={() => confirm('Confirmar rescate', '¿Confirmas que el animal ya está a salvo? Completar un plan no confirma este hecho.', () => { void apply('rescue', { note }, key => casesApi.markRescued(id, key, note)); })} /></>}
      {(can('follow') || can('unfollow')) && <Button disabled={mutation.busy} variant="ghost" label={can('unfollow') ? 'Dejar de seguir' : 'Seguir el caso'} onPress={() => apply('follow', { follow: !can('unfollow') }, () => casesApi.follow(id, !can('unfollow')))} />}
      {!item?.capabilities?.length && <Notice text="No hay acciones disponibles para tu sesión en este momento." />}
    </View>
    <View style={ui.card}>
      <Text style={ui.subtitle}>Continuidad del cuidado</Text>
      <Notice text={item?.currentCaregiverId ? (String(item.currentCaregiverId) === session.userData?.id ? 'Tú eres responsable del cuidado.' : 'El caso tiene un responsable de cuidado confirmado.') : 'No hay un responsable de cuidado confirmado.'} />
      {can('accept_care') && <Button disabled={mutation.busy} label="Asumir el cuidado" onPress={() => confirm('Asumir el cuidado', 'Aceptarás la responsabilidad de los cuidados de este caso.', () => { void apply('care', {}, key => casesApi.acceptCare(id, key)); })} />}
      {(can('release_care') || can('assign_foster_home') || can('close_case') || can('resolve') || can('reopen')) && <Field label="Motivo o resumen" value={summary} onChangeText={setSummary} editable={!mutation.busy} multiline />}
      {can('release_care') && <Button disabled={mutation.busy || !summary.trim()} variant="ghost" label="Dejar de asumir el cuidado" onPress={() => confirm('Dejar el cuidado', 'El caso quedará sin un responsable confirmado. Se conservará el historial.', () => { void apply('release', { summary }, key => casesApi.releaseCare(id, summary, key)); })} />}
      {can('assign_foster_home') && <Button disabled={mutation.busy || !summary.trim()} label="Confirmar hogar temporal" onPress={() => confirm('Hogar temporal', '¿El animal ya está en un hogar temporal con un cuidador confirmado?', () => { void apply('foster', { summary }, key => casesApi.markFoster(id, summary, key)); })} />}
      <Notice text="La confirmación de adopción estará disponible cuando se defina la información de verificación y continuidad del cuidado." />
      {can('close_case') && <><Text style={ui.label}>Motivo del cierre</Text>
        <View style={ui.row}>{[['custodia_estable','Cuidado estable'],['reintegrado_con_tutor','Reunido con su tutor'],['traslado_organizacion','Recibido por una organización']].map(([value,label]) => <Button key={value} size="sm" disabled={mutation.busy} label={label} variant={closureReason === value ? 'primary' : 'ghost'} onPress={() => setClosureReason(value)} />)}</View>
        <Button disabled={mutation.busy || !summary.trim()} label="Cerrar la coordinación" onPress={() => confirm('Cerrar coordinación', 'El historial se conserva. Esta acción no publica un post.', () => { void apply('close', { summary, closureReason }, key => casesApi.close(id, { reason: closureReason, summary }, key)); })} /></>}
      {can('reopen') && <Button disabled={mutation.busy || !summary.trim()} label="Reabrir caso" onPress={() => apply('reopen', { summary }, key => casesApi.reopen(id, summary, key))} />}
      {can('resolve') && <>
        <Text style={ui.label}>Otro desenlace</Text><View style={ui.row}>{[['no_encontrado','No encontrado'],['fallecido','Falleció'],['falsa_alarma','Falsa alarma'],['duplicado','Duplicado']].map(([value,label]) => <Button key={value} disabled={mutation.busy} variant={resolution === value ? 'primary' : 'ghost'} label={label} onPress={() => setResolution(value)} />)}</View>
        {resolution === 'duplicado' && <Field label="Número del caso original" value={duplicate} onChangeText={setDuplicate} />}
        <Button disabled={mutation.busy || !summary.trim() || (resolution === 'duplicado' && (!/^\d+$/.test(duplicate) || Number(duplicate) <= 0 || duplicate === id))} label="Registrar desenlace" onPress={() => confirm('Registrar desenlace', 'Se registrará este desenlace y se cerrará la coordinación.', () => { void apply('resolve', { resolution, summary, duplicate }, key => casesApi.resolve(id, { resolution, note: summary, ...(resolution === 'duplicado' ? { duplicateCaseId: Number(duplicate) } : {}) }, key)); })} />
      </>}
    </View>
    <Button label="Ver avances" onPress={() => router.push(`/(main)/case/${id}/evolution`)} />
    <CaseEvents key={id} caseId={id} refresh={refresh} />
    <Notice text="El asistente IA y el plan están desactivados temporalmente." />
  </MvpScreen>;
}
