import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Field, MvpScreen, Notice, ui } from '@/components/ui/MvpScreen';
import { useCaseDetail } from '@/features/case/useCaseDetail';
import { useCursorList } from '@/hooks/useCursorList';
import { useMutation } from '@/hooks/useMutation';
import { PendingOperation } from '@/services/api/operation';
import { mediaApi, postsApi } from '@/services/api/resources';
import { preparePhoto } from '@/services/api/preparePhoto';
import { useAppSelector } from '@/store/hooks';
import type { Media, PostPurpose } from '@/types/mvp';

const purposes: [PostPurpose, string][] = [['pedir_ayuda', 'Pedir ayuda'], ['buscar_hogar_temporal', 'Buscar hogar temporal'], ['buscar_adopcion', 'Buscar adopción'], ['contar_avance', 'Contar un avance'], ['contar_resultado', 'Contar el resultado']];
export default function ComposePostScreen() {
  const { caseId } = useLocalSearchParams<{ caseId: string }>();
  return <ComposePost key={caseId} caseId={caseId} />;
}
function ComposePost({ caseId }: { caseId: string }) {
  const { caseItem: item, error, loading, refresh } = useCaseDetail(caseId);
  const isMock = useAppSelector(s => s.auth.isMockSession);
  const [caption, setCaption] = useState('');
  const [purpose, setPurpose] = useState<PostPurpose>('pedir_ayuda');
  const [photo, setPhoto] = useState<string | null>(null);
  const [cover, setCover] = useState<Media | null>(null);
  const [preview, setPreview] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const upload = useRef(new PendingOperation());
  const mutation = useMutation();
  const fetchMedia = useCallback((cursor?: string) => mediaApi.list(caseId, { cursor }), [caseId]);
  const mediaList = useCursorList(fetchMedia);
  const canPublish = !loading && !error && !isMock && !!item?.capabilities?.includes('publish_post');
  const availablePurposes = purposes.filter(([value]) => value !== 'contar_resultado' || !!item?.closedAt || !!item?.resolution || item?.status === 'adoptado');
  async function selectPhoto() {
    setPickerError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled) { setPhoto(await preparePhoto(result.assets[0].uri, result.assets[0].width)); setCover(null); }
    } catch { setPickerError('No se pudo abrir la galería. Intenta de nuevo.'); }
  }
  async function publish() {
    const payload = { caseId, caption: caption.trim(), purpose, photo, existingCover: photo ? null : cover?.id ?? item?.coverMediaId };
    const result = await mutation.run(payload, async key => {
      if (!canPublish || !payload.caption || payload.caption.length > 2000) throw new Error('Revisa el texto y los permisos antes de publicar.');
      let coverId = cover?.id ?? item?.coverMediaId;
      if (photo) {
        const media = cover ? (cover.status === 'ready' ? cover : await mediaApi.get(cover.id)) : await mediaApi.upload(caseId, photo, upload.current.key({ caseId, photo }));
        setCover(media); coverId = media.id;
        if (media.status && media.status !== 'ready') throw new Error('La foto todavía no está lista. Intenta de nuevo en un momento.');
      }
      if (!coverId) throw new Error('Selecciona una foto de portada.');
      return postsApi.create(caseId, { purpose, caption: payload.caption, coverMediaId: coverId }, key);
    });
    if (result) router.replace({ pathname: '/posts/[postId]', params: { postId: result.id } });
    else await refresh();
  }
  return <MvpScreen title={preview ? 'Revisar publicación' : 'Crear publicación'}>
    <Notice error text={error ?? mutation.error ?? pickerError} />
    <Notice text="La publicación será pública. Revisa que el texto y la foto no incluyan direcciones exactas, teléfonos ni datos privados de otras personas." />
    {!canPublish && <Notice text="No tienes permiso para publicar en este caso en este momento." />}
    <Text style={ui.subtitle}>{item?.name ?? 'Caso'}</Text>
    {!preview ? <>
      <Text style={ui.label}>Objetivo</Text><View style={ui.row}>{availablePurposes.map(([value, label]) => <Button key={value} size="sm" label={label} disabled={mutation.busy} variant={purpose === value ? 'primary' : 'ghost'} onPress={() => setPurpose(value)} />)}</View>
      <Field label="Texto público" value={caption} onChangeText={setCaption} multiline editable={!mutation.busy} />
      <Text style={ui.label}>Fotos públicas del caso</Text>
      <Notice error text={mediaList.error} />
      <View style={ui.row}>{mediaList.items.filter(media => media.visibility === 'public' && media.status === 'ready').map(media => <View style={{ width: 140, gap: 8 }} key={media.id}>
        <Image source={{ uri: media.thumbnailUrl ?? media.url }} style={{ height: 100, borderRadius: 12 }} />
        <Button label={cover?.id === media.id ? 'Seleccionada' : 'Usar portada'} size="sm" disabled={mutation.busy} onPress={() => { setCover(media); setPhoto(null); }} />
      </View>)}</View>
      {mediaList.hasMore && <Button label="Ver más fotos" disabled={mediaList.loading || mutation.busy} variant="ghost" onPress={mediaList.more} />}
      <Button label="Seleccionar otra foto" variant="ghost" disabled={mutation.busy} onPress={selectPhoto} />
    </> : <Text style={ui.text}>{caption.trim()}</Text>}
    {(photo || cover?.url || item?.photo) && <Image source={{ uri: photo ?? cover?.url ?? item?.photo }} style={ui.image} />}
    {preview ? <>
      <Button label={mutation.busy ? 'Publicando…' : 'Publicar en Lolo'} disabled={!canPublish || mutation.busy} onPress={publish} />
      <Button label="Seguir editando" variant="ghost" disabled={mutation.busy} onPress={() => setPreview(false)} />
    </> : <Button label="Revisar publicación" disabled={!canPublish || !caption.trim() || !(photo || cover?.id || item?.coverMediaId)} onPress={() => setPreview(true)} />}
  </MvpScreen>;
}
