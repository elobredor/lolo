import { useCallback } from 'react';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Notice, ui } from '@/components/ui/MvpScreen';
import { useCursorList } from '@/hooks/useCursorList';
import { postsApi } from '@/services/api/resources';

export function CasePosts({ caseId }: { caseId: string }) {
  const fetchPage = useCallback((cursor?: string) => postsApi.forCase(caseId, { cursor }), [caseId]);
  const list = useCursorList(fetchPage);
  return <View style={ui.gap}>
    <Text style={ui.subtitle}>Publicaciones</Text>
    <Notice error text={list.error} />
    {!list.loading && !list.items.length && !list.error && <Notice text="Este caso todavía no tiene publicaciones." />}
    {list.items.map(post => <View style={ui.card} key={post.id}>
      {post.cover?.url && <Image source={{ uri: post.cover.url }} style={ui.image} />}
      <Text style={ui.text}>{post.caption}</Text>
      <Button label="Abrir publicación" onPress={() => router.push({ pathname: '/posts/[postId]', params: { postId: post.id } })} />
    </View>)}
    {list.hasMore && <Button label="Cargar más publicaciones" disabled={list.loading} onPress={list.more} />}
    <Button variant="ghost" label={list.loading ? 'Cargando…' : 'Actualizar publicaciones'} disabled={list.loading} onPress={list.reload} />
  </View>;
}
