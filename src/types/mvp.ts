import { z } from 'zod';

export const userSchema = z.object({ id: z.number().int().positive(), name: z.string(), avatarUrl: z.string().nullable().optional() });
export const pointSchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
export const mediaSchema = z.object({
  id: z.string(), url: z.string(), thumbnailUrl: z.string().nullable().optional(),
  status: z.enum(['uploading', 'ready', 'failed']).optional(),
  visibility: z.enum(['public', 'team', 'private']).optional(),
});
export const storedMediaSchema = mediaSchema.extend({ status: z.enum(['uploading', 'ready', 'failed']), visibility: z.enum(['public', 'team', 'private']) });
export const eventSchema = z.object({
  id: z.string().uuid(), seq: z.number().int(), type: z.string(),
  actor: userSchema.nullable(), description: z.string(), occurredAt: z.string(),
});
export const participantSchema = z.object({
  user: userSchema,
  state: z.enum(['interesado', 'en_camino', 'en_sitio', 'cancelado', 'completado']),
  role: z.enum(['reportante', 'rescatista']), travelMode: z.string().nullable().optional(),
});
export const caseSchema = z.object({
  id: z.number().int().positive(), version: z.number().int().positive(), title: z.string(),
  status: z.enum(['avistado', 'en_camino', 'en_rescate', 'rescatado', 'hogar_temporal', 'adoptado']),
  urgency: z.enum(['critico', 'urgente', 'observacion']), species: z.enum(['perro', 'gato', 'otro']),
  mapLocation: pointSchema.extend({ areaLabel: z.string().nullable().optional(), precision: z.literal('aproximada').optional() }),
  location: pointSchema.extend({ address: z.string().nullable().optional() }).nullable().optional(),
  cover: mediaSchema.nullable(), reporter: userSchema,
  description: z.string().optional(), createdAt: z.string(), updatedAt: z.string(),
  distanceM: z.number().nullable().optional(), comingCount: z.number().int().nonnegative(),
  lastEventSeq: z.number().int(), participants: z.array(participantSchema).optional(),
  recentEvents: z.array(eventSchema).optional(), capabilities: z.array(z.string()).optional(),
  rescuedAt: z.string().nullable().optional(), careAnchorAt: z.string().nullable().optional(),
  currentCaregiverId: z.number().nullable().optional(), closedAt: z.string().nullable().optional(),
  resolution: z.string().nullable().optional(), myContext: z.object({ roles: z.array(z.string()) }).passthrough().nullable().optional(),
  presence: z.object({ otherViewersCount: z.number().int().nonnegative() }).optional(),
});
export type CaseDto = z.infer<typeof caseSchema>;
export const caseDetailSchema = caseSchema.extend({
  description: z.string(), participants: z.array(participantSchema), recentEvents: z.array(eventSchema),
  capabilities: z.array(z.string()), currentCaregiverId: z.number().nullable(),
  careAnchorAt: z.string().nullable(), rescuedAt: z.string().nullable(), closedAt: z.string().nullable(),
});
export type CaseEvent = z.infer<typeof eventSchema>;
export const eventPageSchema = z.object({ data: z.array(eventSchema), meta: z.object({ lastEventSeq: z.number().int().nonnegative(), hasMore: z.boolean(), requiresRefetch: z.boolean() }) });
export type Media = z.infer<typeof mediaSchema>;
export type UserSummary = z.infer<typeof userSchema>;
export interface DataResponse<T> { data: T }
export interface Page<T> { data: T[]; meta: { nextCursor: string | null; hasMore: boolean } }
export interface PageQuery { cursor?: string; limit?: number }
export interface Transition { case: CaseDto; event: CaseEvent | null; changed: boolean }
export type PostPurpose = 'pedir_ayuda' | 'buscar_hogar_temporal' | 'buscar_adopcion' | 'contar_avance' | 'contar_resultado';
export const postSchema = z.object({
  id: z.string().uuid(), caseId: z.number().int().positive(), version: z.number().int().positive(), author: userSchema,
  purpose: z.enum(['pedir_ayuda', 'buscar_hogar_temporal', 'buscar_adopcion', 'contar_avance', 'contar_resultado']),
  caption: z.string(), cover: mediaSchema.nullable(), status: z.enum(['draft', 'published']),
  publishedAt: z.string().nullable(), publicUrl: z.string().nullable(),
  likeCount: z.number().int().nonnegative(), commentCount: z.number().int().nonnegative(), myReaction: z.literal('like').nullable(),
  case: caseSchema,
});
export type Post = z.infer<typeof postSchema>;
export const withdrawnPostSchema = z.object({ id: z.string().uuid(), status: z.literal('withdrawn') });
export const postReadSchema = z.union([postSchema, withdrawnPostSchema]);
export type PostRead = z.infer<typeof postReadSchema>;
export const commentSchema = z.object({ id: z.string().uuid(), version: z.number().int().positive(), author: userSchema, text: z.string(), createdAt: z.string(), editedAt: z.string().nullable() });
export type Comment = z.infer<typeof commentSchema>;
export const updateSchema = z.object({
  id: z.string().uuid(), caseId: z.number().int().positive(), version: z.number().int().positive(), author: userSchema,
  kind: z.string(), text: z.string(), condition: z.string(), visibility: z.enum(['equipo', 'publica']),
  occurredAt: z.string(), createdAt: z.string(), weekNumber: z.number().int().positive(), media: z.array(mediaSchema),
});
export type CaseUpdate = z.infer<typeof updateSchema>;
export interface UpdateInput { kind: string; text: string; condition: string; visibility: 'equipo' | 'publica'; occurredAt: string }
export interface Progress { careAnchorAt: string | null; weeks: { weekNumber: number; startsAt: string; endsAt: string; updateCount: number }[]; meta: { hasMore: boolean; nextBeforeWeek: number | null } }

export function readContract<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error('La respuesta del servidor no coincide con el contrato del MVP. Intenta actualizar.');
  return result.data;
}
export function readPage<T>(schema: z.ZodType<T>, input: unknown): Page<T> {
  return readContract(z.object({ data: z.array(schema), meta: z.object({ nextCursor: z.string().nullable(), hasMore: z.boolean() }) }), input);
}
