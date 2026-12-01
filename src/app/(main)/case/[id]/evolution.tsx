import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Field, MvpScreen, Notice, ui } from '@/components/ui/MvpScreen';
import { useCaseDetail } from '@/features/case/useCaseDetail';
import { CasePosts } from '@/features/posts/CasePosts';
import { useCursorList } from '@/hooks/useCursorList';
import { useMutation } from '@/hooks/useMutation';
import { updatesApi } from '@/services/api/resources';
import { preparePhoto } from '@/services/api/preparePhoto';
import { useAppSelector } from '@/store/hooks';
import { localDateInput, updateDateToIso } from '@/utils/updateDate';
import type { Progress, UpdateInput } from '@/types/mvp';

export default function EvolutionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EvolutionContent key={id} id={id} />;
}
function EvolutionContent({ id }: { id: string }) {
  const { caseItem: item, error, refresh } = useCaseDetail(id);
  const isMock = useAppSelector(s => s.auth.isMockSession);
  const fetchPage = useCallback((cursor?: string) => updatesApi.list(id, { cursor }), [id]);
  const list = useCursorList(fetchPage);
  const mutation = useMutation();
  const [text, setText] = useState('');
  const [condition, setCondition] = useState('estable');
  const [photos, setPhotos] = useState<string[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [progressError, setProgressError] = useState<string | null>(null);
  const canUpdate = !isMock && !!item?.capabilities?.includes('add_update');
  const canPost = !isMock && !!item?.capabilities?.includes('publish_post');
  const [sourceOccurredAt, setSourceOccurredAt] = useState(() => new Date().toISOString());
  const [occurredAt, setOccurredAt] = useState(() => localDateInput(sourceOccurredAt));
  const [editing, setEditing] = useState<import('@/types/mvp').CaseUpdate | null>(null);
  const userId = useAppSelector(s => s.auth.userData?.id);
  const loadProgress = useCallback(async (before?: number) => {
    if (!canUpdate) return;
    setProgressError(null);
    try {
      const page = await updatesApi.progress(id, before);
      setProgress(old => before && old ? { ...page, weeks: [...old.weeks, ...page.weeks] } : page);
    } catch (err) { setProgressError(err instanceof Error ? err.message : 'No se pudo cargar el seguimiento semanal.'); }
  }, [id, canUpdate]);
  useEffect(() => { void loadProgress(); }, [loadProgress]);
  async function pickPhotos() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.8 });
      if (!result.canceled) setPhotos(await Promise.all(result.assets.slice(0, 5).map(asset => preparePhoto(asset.uri, asset.width))));
    } catch { setProgressError('No se pudo abrir la galería. Intenta de nuevo.'); }
  }
  async function save() {
    const input: UpdateInput = { kind: editing?.kind ?? 'estado_general', text: text.trim(), condition, visibility: editing?.visibility ?? 'equipo', occurredAt };
    const result = await mutation.run({ id, editing: editing?.id, input, photos }, async key => {
      const iso = occurredAt === localDateInput(sourceOccurredAt) ? sourceOccurredAt : updateDateToIso(occurredAt);
      const parsedDate = Date.parse(iso);
      if (!Number.isFinite(parsedDate) || parsedDate > Date.now() || (item?.careAnchorAt && parsedDate < Date.parse(item.careAnchorAt))) throw new Error('La fecha debe estar entre el rescate confirmado y el momento actual.');
      return editing ? updatesApi.edit(id, list.items.find(u => u.id === editing.id) ?? editing, { ...input, occurredAt: iso }) : updatesApi.create(id, { ...input, occurredAt: iso }, photos, key);
    });
    if (result) { const now = new Date().toISOString(); setText(''); setPhotos([]); setEditing(null); setSourceOccurredAt(now); setOccurredAt(localDateInput(now)); await list.reload(); await loadProgress(); }
    else { await refresh(); await list.reload(); }
  }
  return <MvpScreen title={`Avances de ${item?.name ?? 'este caso'}`}>
    <Notice error text={error ?? mutation.error} />
    <Notice text={!item?.careAnchorAt ? 'El seguimiento semanal comienza con el rescate confirmado.' : `Rescate confirmado: ${new Date(item.careAnchorAt).toLocaleString('es-CO')}`} />
    {canUpdate && item?.careAnchorAt && <View style={ui.card}>
      <Text style={ui.subtitle}>{editing ? 'Corregir avance' : 'Registrar avance'}</Text>
      <Notice text="El avance queda en el equipo. Publicar para la comunidad es una acción independiente." />
      <Field label="¿Cómo sigue el animal?" value={text} onChangeText={setText} multiline editable={!mutation.busy} />
      <Text style={ui.label}>Condición reportada</Text>
      <View style={ui.row}>{[['mejorando','Mejorando'],['estable','Estable'],['empeorando','Empeorando']].map(([value,label]) => <Button key={value} size="sm" disabled={mutation.busy} label={label} variant={condition === value ? 'primary' : 'ghost'} onPress={() => setCondition(value)} />)}</View>
      <Field label="Fecha y hora (AAAA-MM-DD HH:mm)" value={occurredAt} onChangeText={setOccurredAt} editable={!mutation.busy} />
      {!editing && <><Button variant="ghost" label={`Seleccionar fotos (opcional, ${photos.length}/5)`} disabled={mutation.busy} onPress={pickPhotos} />
        {photos.map(uri => <Image key={uri} source={{ uri }} style={ui.image} />)}
        {!!photos.length && <Button variant="ghost" label="Quitar fotos" disabled={mutation.busy} onPress={() => setPhotos([])} />}</>}
      <Button label={mutation.busy ? 'Guardando…' : 'Guardar avance'} disabled={mutation.busy || !text.trim()} onPress={save} />
      {editing && <Button label="Cancelar edición" variant="ghost" disabled={mutation.busy} onPress={() => { setEditing(null); setText(''); }} />}
    </View>}
    <Notice error text={progressError} />
    {progress && <View style={ui.card}><Text style={ui.subtitle}>Seguimiento semanal</Text>{progress.weeks.map(week => <Text key={week.weekNumber} style={ui.text}>Semana {week.weekNumber}: {week.updateCount ? `${week.updateCount} avances` : 'Sin avances registrados'}</Text>)}
      {progress.meta.hasMore && progress.meta.nextBeforeWeek != null && <Button label="Ver semanas anteriores" onPress={() => loadProgress(progress.meta.nextBeforeWeek!)} />}
    </View>}
    <Notice error text={list.error} />
    {!list.loading && !list.items.length && !list.error && <Notice text="Todavía no hay avances disponibles para tu sesión." />}
    {list.items.map(update => <View key={update.id} style={ui.card}>
      <Text style={ui.label}>Semana {update.weekNumber} · {update.author.name}</Text>
      <Text style={ui.text}>{new Date(update.occurredAt).toLocaleString('es-CO')} · {update.visibility === 'equipo' ? 'Equipo' : 'Público'}</Text>
      <Text style={ui.text}>{update.text}</Text>
      {update.media.map(media => <Image key={media.id} source={{ uri: media.url }} style={ui.image} />)}
      {canUpdate && String(update.author.id) === String(userId) && <>
        <Button variant="ghost" label="Corregir texto" disabled={mutation.busy} onPress={() => { setEditing(update); setText(update.text); setCondition(update.condition); setSourceOccurredAt(update.occurredAt); setOccurredAt(localDateInput(update.occurredAt)); }} />
        <Button variant="ghost" label="Retirar avance" disabled={mutation.busy} onPress={() => { void mutation.run({ action: 'remove', id: update.id }, key => updatesApi.remove(id, update.id, 'Retirado por su autor', key)).then(result => { if (result) void list.reload(); }); }} />
      </>}
    </View>)}
    {list.hasMore && <Button disabled={list.loading} label="Cargar más avances" onPress={list.more} />}
    <Button variant="ghost" disabled={list.loading} label={list.loading ? 'Cargando…' : 'Actualizar avances'} onPress={() => { void list.reload(); void loadProgress(); }} />
    {canPost && <Button label="Crear publicación pública" onPress={() => router.push({ pathname: '/(main)/post-compose', params: { caseId: id } })} />}
    <CasePosts caseId={id} />
    <Button variant="ghost" label="Rescate y cuidado" onPress={() => router.push(`/(main)/case/${id}/rescue`)} />
  </MvpScreen>;
}
