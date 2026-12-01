import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Field, MvpScreen, Notice, ui } from '@/components/ui/MvpScreen';
import { useCursorList } from '@/hooks/useCursorList';
import { useMutation } from '@/hooks/useMutation';
import { postsApi } from '@/services/api/resources';
import { useAppSelector } from '@/store/hooks';
import type { Comment, PostRead } from '@/types/mvp';
import { ApiError } from '@/services/ApiError';

export default function PublicPostScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  return <PostDetail key={postId} id={postId} />;
}
function PostDetail({ id }: { id: string }) {
  const [post, setPost] = useState<PostRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [caption, setCaption] = useState<string | null>(null);
  const [editing, setEditing] = useState<Comment | null>(null);
  const generation = useRef(0);
  const session = useAppSelector(s => s.auth);
  const realSession = session.isAuthenticated && !session.isMockSession;
  const mutation = useMutation();
  const activeRevision = useRef(session.sessionRevision);
  activeRevision.current = session.sessionRevision;
  const load = useCallback(async () => {
    const request = ++generation.current;
    const expectedRevision = session.sessionRevision;
    setLoading(true); setError(null);
    try { const result = await postsApi.get(id); if (request === generation.current && expectedRevision === activeRevision.current) setPost(result); }
    catch (err) {
      if (request === generation.current && expectedRevision === activeRevision.current) {
        if (err instanceof ApiError && err.status === 404) setPost({ id, status: 'withdrawn' });
        else setError(err instanceof Error ? err.message : 'No se pudo cargar la publicación.');
      }
    }
    finally { if (request === generation.current && expectedRevision === activeRevision.current) setLoading(false); }
  }, [id, session.sessionRevision]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  const fetchComments = useCallback((cursor?: string) => postsApi.comments(id, { cursor }), [id]);
  const comments = useCursorList(fetchComments, post?.status === 'published');
  async function send() {
    const result = await mutation.run({ id, text: text.trim(), commentId: editing?.id, version: editing?.version }, key => editing ? postsApi.editComment(id, comments.items.find(c => c.id === editing.id) ?? editing, text.trim()) : postsApi.comment(id, text.trim(), key));
    if (result) { setText(''); setEditing(null); }
    await comments.reload(); await load();
  }
  async function like() {
    if (!post || post.status !== 'published') return;
    const result = await mutation.run({ id, liked: !post.myReaction }, () => postsApi.like(id, !post.myReaction));
    if (result) setPost(current => current?.status === 'published' ? { ...current, myReaction: result.liked ? 'like' : null, likeCount: result.likeCount } : current);
    else await load();
  }
  async function share() {
    if (post?.status !== 'published' || !post.publicUrl || !/^https:\/\//i.test(post.publicUrl)) { setError('El enlace público todavía no está disponible.'); return; }
    try { await Share.share({ message: `${post.caption}\n${post.publicUrl}`, url: post.publicUrl }); }
    catch { setError('No se pudo abrir el selector para compartir. Intenta de nuevo.'); }
  }
  const ownPost = realSession && post && post.status !== 'withdrawn' && String(post.author.id) === String(session.userData?.id);
  return <MvpScreen title="Publicación">
    <Notice text={loading ? 'Actualizando publicación…' : null} /><Notice error text={error ?? mutation.error} />
    <Button label="Actualizar publicación" variant="ghost" disabled={loading || mutation.busy} onPress={load} />
    {post && post.status !== 'published' && <Notice text="Esta publicación no está disponible públicamente." />}
    {post?.status === 'published' && <>
      <Text style={ui.subtitle}>{post.case.title}</Text>
      <Notice text={`Estado actual: ${post.case.status.replaceAll('_', ' ')}${post.case.closedAt ? ' · Coordinación cerrada' : ''}`} />
      {post.cover && <Image source={{ uri: post.cover.url }} style={ui.image} />}
      <Text style={ui.label}>{post.author.name}</Text><Text style={ui.text}>{post.caption}</Text>
      <Notice text={`${post.likeCount} Me gusta · ${post.commentCount} comentarios`} />
      <Button label="Compartir enlace" onPress={share} />
      {realSession ? <>
        <Button label={post.myReaction ? 'Quitar Me gusta' : 'Me gusta'} disabled={mutation.busy} variant="ghost" onPress={like} />
        <Button label="Ver caso y acciones actuales" onPress={() => router.push(`/(main)/case/${post.caseId}`)} />
      </> : <Button label="Iniciar sesión para participar" onPress={() => router.push({ pathname: '/(auth)/login', params: { returnTo: `/posts/${id}` } })} />}
      {ownPost && <View style={ui.card}>
        <Button label="Editar publicación" variant="ghost" disabled={mutation.busy} onPress={() => setCaption(post.caption)} />
        {caption !== null && <><Field label="Texto público" value={caption} onChangeText={setCaption} multiline editable={!mutation.busy} />
          <Button label="Guardar cambios" disabled={mutation.busy || !caption.trim()} onPress={async () => { const result = await mutation.run({ id, caption, version: post.version }, () => postsApi.edit(post, caption.trim())); if (result) { setPost(result); setCaption(null); } else await load(); }} />
          <Button label="Cancelar edición" variant="ghost" disabled={mutation.busy} onPress={() => setCaption(null)} /></>}
        <Button label="Retirar publicación" variant="danger" disabled={mutation.busy} onPress={() => Alert.alert('Retirar publicación', 'El enlace mostrará un aviso de contenido no disponible. El caso conservará su historial.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Retirar', style: 'destructive', onPress: () => { void mutation.run({ id, action: 'remove' }, key => postsApi.remove(id, key)).then(result => { if (result) setPost(result); else void load(); }); } }])} />
      </View>}
      <Text style={ui.subtitle}>Comentarios</Text><Notice error text={comments.error} />
      {!comments.loading && !comments.error && !comments.items.length && <Notice text="Todavía no hay comentarios." />}
      {comments.items.map(comment => <View style={ui.card} key={comment.id}>
        <Text style={ui.label}>{comment.author.name}</Text><Text style={ui.text}>{comment.text}</Text>
        <Notice text={`${new Date(comment.createdAt).toLocaleString('es-CO')}${comment.editedAt ? ' · Editado' : ''}`} />
        {realSession && String(comment.author.id) === String(session.userData?.id) && <>
          <Button label="Editar comentario" variant="ghost" disabled={mutation.busy} onPress={() => { setEditing(comment); setText(comment.text); }} />
          <Button label="Retirar comentario" variant="ghost" disabled={mutation.busy} onPress={() => Alert.alert('Retirar comentario', '¿Quieres retirar tu comentario?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Retirar', onPress: () => { void mutation.run({ id, commentId: comment.id, action: 'remove' }, key => postsApi.removeComment(id, comment.id, key)).then(async () => { await comments.reload(); await load(); }); } }])} />
        </>}
      </View>)}
      {comments.hasMore && <Button label="Cargar más comentarios" disabled={comments.loading} onPress={comments.more} />}
      <Button label="Actualizar comentarios" variant="ghost" disabled={comments.loading} onPress={comments.reload} />
      {realSession && <View style={ui.card}><Field label={editing ? 'Editar comentario' : 'Tu comentario'} maxLength={500} value={text} onChangeText={setText} multiline editable={!mutation.busy} />
        <Button label={mutation.busy ? 'Guardando…' : editing ? 'Guardar comentario' : 'Comentar'} disabled={mutation.busy || !text.trim()} onPress={send} />
        {editing && <Button label="Cancelar edición" disabled={mutation.busy} variant="ghost" onPress={() => { setEditing(null); setText(''); }} />}
      </View>}
    </>}
  </MvpScreen>;
}
