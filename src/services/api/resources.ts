import { httpClient } from '@/services/httpClient';
import { UPLOAD_TIMEOUT } from '@/services/constants';
import type { CaseUpdate, Comment, DataResponse, Media, Page, PageQuery, Post, PostRead, PostPurpose, Progress, UpdateInput } from '@/types/mvp';
import { postSchema, postReadSchema, updateSchema, commentSchema, storedMediaSchema, readContract, readPage } from '@/types/mvp';
import { operationHeaders } from './operation';
import { appendPhotoToForm, assertPhotoSize, buildPhotoFile } from './upload';

export const updatesApi = {
  list: async (caseId: string, params: PageQuery & { weekNumber?: number } = {}) => readPage(updateSchema, (await httpClient.get<Page<CaseUpdate>>(`/cases/${caseId}/updates`, { params })).data),
  create: async (caseId: string, input: UpdateInput, photos: string[], key: string) => {
    if (!input.text.trim() || input.text.trim().length > 2000) throw new Error('Escribe entre 1 y 2000 caracteres.');
    if (photos.length > 5) throw new Error('Puedes agregar hasta 5 fotos.');
    const form = new FormData(); form.append('metadata', JSON.stringify({ ...input, text: input.text.trim() }));
    for (const uri of photos) { await assertPhotoSize(uri); await appendPhotoToForm(form, buildPhotoFile(uri), 'photos[]'); }
    return (await httpClient.post<DataResponse<CaseUpdate>>(`/cases/${caseId}/updates`, form, { headers: operationHeaders(key), timeout: UPLOAD_TIMEOUT })).data.data;
  },
  edit: async (caseId: string, update: CaseUpdate, input: Partial<UpdateInput>) => (await httpClient.patch<DataResponse<CaseUpdate>>(`/cases/${caseId}/updates/${update.id}`, input, { headers: { 'If-Match': `"${update.version}"` } })).data.data,
  remove: async (caseId: string, id: string, reason: string, key: string) => (await httpClient.delete<DataResponse<CaseUpdate>>(`/cases/${caseId}/updates/${id}`, { data: { reason }, headers: operationHeaders(key) })).data.data,
  progress: async (caseId: string, beforeWeek?: number) => (await httpClient.get<DataResponse<Progress>>(`/cases/${caseId}/progress`, { params: { beforeWeek, limit: 12 } })).data.data,
};
export const mediaApi = {
  get: async (id: string) => readContract(storedMediaSchema, (await httpClient.get<DataResponse<Media>>(`/media/${id}`)).data.data),
  list: async (caseId: string, params: PageQuery = {}) => readPage(storedMediaSchema, (await httpClient.get<Page<Media>>(`/cases/${caseId}/media`, { params })).data),
  upload: async (caseId: string, uri: string, key: string) => {
    await assertPhotoSize(uri); const form = new FormData();
    form.append('metadata', JSON.stringify({ visibility: 'public' }));
    await appendPhotoToForm(form, buildPhotoFile(uri));
    return readContract(storedMediaSchema, (await httpClient.post<DataResponse<Media>>(`/cases/${caseId}/media`, form, { headers: operationHeaders(key), timeout: UPLOAD_TIMEOUT })).data.data);
  },
};
export const postsApi = {
  list: async (params: PageQuery = {}) => readPage(postSchema, (await httpClient.get<Page<Post>>('/posts', { params })).data),
  forCase: async (caseId: string, params: PageQuery = {}) => readPage(postSchema, (await httpClient.get<Page<Post>>(`/cases/${caseId}/posts`, { params })).data),
  get: async (id: string) => readContract(postReadSchema, (await httpClient.get<DataResponse<PostRead>>(`/posts/${id}`)).data.data),
  create: async (caseId: string, input: { purpose: PostPurpose; caption: string; coverMediaId: string; sourceUpdateId?: string }, key: string) => (await httpClient.post<DataResponse<Post>>(`/cases/${caseId}/posts`, input, { headers: operationHeaders(key) })).data.data,
  edit: async (post: Post, caption: string) => (await httpClient.patch<DataResponse<Post>>(`/posts/${post.id}`, { caption }, { headers: { 'If-Match': `"${post.version}"` } })).data.data,
  remove: async (id: string, key: string) => readContract(postReadSchema, (await httpClient.delete<DataResponse<PostRead>>(`/posts/${id}`, { headers: operationHeaders(key) })).data.data),
  comments: async (id: string, params: PageQuery = {}) => readPage(commentSchema, (await httpClient.get<Page<Comment>>(`/posts/${id}/comments`, { params })).data),
  comment: async (id: string, text: string, key: string) => (await httpClient.post<DataResponse<Comment>>(`/posts/${id}/comments`, { text }, { headers: operationHeaders(key) })).data.data,
  editComment: async (id: string, comment: Comment, text: string) => (await httpClient.patch<DataResponse<Comment>>(`/posts/${id}/comments/${comment.id}`, { text }, { headers: { 'If-Match': `"${comment.version}"` } })).data.data,
  removeComment: async (id: string, commentId: string, key: string) => (await httpClient.delete<DataResponse<Comment>>(`/posts/${id}/comments/${commentId}`, { headers: operationHeaders(key) })).data.data,
  like: async (id: string, liked: boolean) => (await httpClient.request<DataResponse<{ liked: boolean; likeCount: number }>>({ url: `/posts/${id}/like`, method: liked ? 'PUT' : 'DELETE' })).data.data,
};
