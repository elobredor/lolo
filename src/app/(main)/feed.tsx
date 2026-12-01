import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { MvpScreen, Notice, ui } from '@/components/ui/MvpScreen';
import { useCursorList } from '@/hooks/useCursorList';
import { postsApi } from '@/services/api/resources';
export default function FeedScreen() {
  const fetchPage = useCallback((cursor?: string) => postsApi.list({ cursor }), []);
  const list = useCursorList(fetchPage);
  return <MvpScreen title="Comunidad">
    <Notice error text={list.error} />
    {!list.loading && !list.error && !list.items.length && <Notice text="Todavía no hay publicaciones." />}
    {list.items.map(post => <View key={post.id} style={ui.card}>
      {post.cover && <Image source={{ uri: post.cover.url }} style={ui.image} />}
      <Text style={ui.label}>{post.author.name}</Text><Text style={ui.text}>{post.caption}</Text>
      <Notice text={`${post.likeCount} Me gusta · ${post.commentCount} comentarios`} />
      <Button label="Abrir publicación" onPress={() => router.push({ pathname: '/posts/[postId]', params: { postId: post.id } })} />
    </View>)}
    {list.hasMore && <Button label="Cargar más publicaciones" disabled={list.loading} onPress={list.more} />}
    <Button variant="ghost" disabled={list.loading} label={list.loading ? 'Cargando…' : 'Actualizar publicaciones'} onPress={list.reload} />
  </MvpScreen>;
}
