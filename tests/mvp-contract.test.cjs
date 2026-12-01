const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loader } = require('./load-typescript.cjs');
const { randomUUID } = require('node:crypto');

const fixture = () => ({
  id: 42, version: 3, title: 'Animal en El Prado', status: 'en_camino', urgency: 'urgente', species: 'perro',
  mapLocation: { lat: 10.99, lng: -74.79, areaLabel: 'El Prado', precision: 'aproximada' },
  location: { lat: 10.991, lng: -74.791, address: 'Referencia autorizada' },
  cover: { id: randomUUID(), url: 'https://example.test/photo.jpg', status: 'ready', visibility: 'public' },
  reporter: { id: 7, name: 'Lucía' }, comingCount: 7, createdAt: '2026-11-30T12:00:00Z', updatedAt: '2026-11-30T12:10:00Z',
  lastEventSeq: 4, description: 'Necesita ayuda', participants: [{ user: { id: 9, name: 'Daniel' }, role: 'rescatista', state: 'en_camino' }],
  recentEvents: [], capabilities: ['arrive'], currentCaregiverId: null, careAnchorAt: null, rescuedAt: null, closedAt: null,
});
test('reintentar la misma carga conserva UUID; cambiarla inicia otra operación', () => {
  const { PendingOperation } = loader()('src/services/api/operation.ts');
  const op = new PendingOperation();
  const key = op.key({ caption: 'Ayuda' });
  assert.match(key, /^[0-9a-f-]{36}$/);
  assert.equal(op.key({ caption: 'Ayuda' }), key);
  assert.notEqual(op.key({ caption: 'Avance' }), key);
  op.clear(); assert.notEqual(op.key({ caption: 'Ayuda' }), key);
});
test('el adaptador conserva identidad, permisos y contador canónico', () => {
  const { adaptBackendCase } = loader()('src/services/api/adapters/caseAdapter.ts');
  const item = adaptBackendCase(fixture());
  assert.equal(item.coming[0].userId, 9);
  assert.equal(item.comingCount, 7);
  assert.deepEqual(item.capabilities, ['arrive']);
  assert.equal(item.mapLocation.lat, 10.99);
  assert.equal(item.latitude, 10.991);
});
test('estado o urgencia desconocidos no se convierten en un caso rescatable', () => {
  const { adaptBackendCase } = loader()('src/services/api/adapters/caseAdapter.ts');
  assert.throws(() => adaptBackendCase({ ...fixture(), status: 'desconocido' }), /incompatible/);
  assert.throws(() => adaptBackendCase({ ...fixture(), urgency: 'desconocida' }), /incompatible/);
});
test('un snapshot anterior no retrocede estado y un array vacío sí cancela participantes', () => {
  const load = loader();
  const { adaptBackendCase } = load('src/services/api/adapters/caseAdapter.ts');
  const { mergeRescueCase } = load('src/utils/mergeRescueCase.ts');
  const previous = adaptBackendCase(fixture());
  assert.equal(mergeRescueCase({ ...previous, version: 2 }, previous), previous);
  const current = adaptBackendCase({ ...fixture(), version: 4, comingCount: 0, participants: [] });
  const merged = mergeRescueCase(current, previous);
  assert.deepEqual(merged.coming, []); assert.equal(merged.comingCount, 0);
});
test('consultar el mapa conserva un detalle y sus coordenadas autorizadas', () => {
  const load = loader();
  const { adaptBackendCase } = load('src/services/api/adapters/caseAdapter.ts');
  const { mergeRescueCase } = load('src/utils/mergeRescueCase.ts');
  const detail = adaptBackendCase(fixture());
  const raw = fixture(); delete raw.capabilities; delete raw.location; delete raw.participants; delete raw.recentEvents;
  const merged = mergeRescueCase(adaptBackendCase(raw), detail);
  assert.equal(merged.latitude, detail.latitude);
  assert.deepEqual(merged.coming, detail.coming);
});
test('una búsqueda cercana no elimina un caso abierto que salió del radio', () => {
  const { default: reducer, fetchSuccess, upsertCase } = loader()('src/store/slices/casesSlice.ts');
  const item = { id: '42', version: 1 };
  const state = reducer(reducer(undefined, upsertCase(item)), fetchSuccess([]));
  assert.equal(state.items[0].id, '42'); assert.deepEqual(state.nearbyIds, []);
});
test('multipart de reporte usa metadata y photo, nunca URI como campo JSON', async () => {
  const entries = [];
  const original = global.FormData;
  global.FormData = class { append(...args) { entries.push(args); } };
  try {
    const load = loader({ './upload': { assertPhotoSize: async () => {}, buildPhotoFile: uri => ({ uri }), appendPhotoToForm: async (form, file, field) => form.append(field, file) } });
    const { buildCaseFormData } = load('src/services/api/buildCaseForm.ts');
    await buildCaseFormData({ title:'Ayuda',description:'Descripción',species:'gato',urgency:'urgente',lat:10,lng:-74,address:'Zona',locationSource:'manual_pin' }, 'file:///photo.jpg');
    assert.deepEqual(entries.map(([key]) => key), ['metadata','photo']);
    const metadata = JSON.parse(entries[0][1]);
    assert.equal(metadata.location.source, 'manual_pin'); assert.equal(metadata.location.addressSource, 'user');
    assert.equal(JSON.stringify(metadata).includes('file://'), false);
    await assert.rejects(() => buildCaseFormData({ lat:NaN,lng:0 }, 'file:///photo.jpg'), /ubicación/);
    await assert.rejects(() => buildCaseFormData({}, ''), /foto/);
  } finally { global.FormData = original; }
});
test('nearby usa metros y transiciones incluyen la clave; rescate no inventa llegada', async () => {
  const calls = [];
  const transport = {
    get: async (url, config) => { calls.push({ url,...config }); return { data:{data:[],meta:{nextCursor:null,hasMore:false}} }; },
    request: async config => { calls.push(config); return { data:{data:{case:fixture(),event:null,changed:true}} }; },
  };
  const load = loader({ '@/services/httpClient':{httpClient:transport}, '@/services/constants':{UPLOAD_TIMEOUT:60000}, './buildCaseForm':{} });
  const { casesApi } = load('src/services/api/cases.ts');
  await casesApi.getNearby(10,-74);
  assert.equal(calls[0].params.radiusM,5000); assert.equal(calls[0].params.radius,undefined);
  const key = randomUUID(); await casesApi.markRescued('42', key);
  assert.equal(calls.length,2); assert.equal(calls[1].url,'/cases/42/rescue');
  assert.equal(calls[1].headers['Idempotency-Key'],key);
});
test('errores de publicación y avances se propagan para conservar el borrador', async () => {
  const error = new Error('Timeout');
  const load = loader({ '@/services/httpClient':{httpClient:{ post:async () => { throw error; } }}, '@/services/constants':{UPLOAD_TIMEOUT:60000}, './upload':{} });
  const { postsApi, updatesApi } = load('src/services/api/resources.ts');
  await assert.rejects(() => postsApi.create('42',{caption:'Ayuda',purpose:'pedir_ayuda',coverMediaId:randomUUID()},randomUUID()),error);
  await assert.rejects(() => updatesApi.create('42',{text:'Avance',kind:'estado_general',condition:'estable',visibility:'equipo',occurredAt:new Date().toISOString()},[],randomUUID()),error);
});
test('edición conserva If-Match y like no suma contadores localmente', async () => {
  const calls = [];
  const httpClient = { patch:async (...args) => { calls.push(args);return {data:{data:{}}}; },request:async config => { calls.push(config);return {data:{data:{liked:true,likeCount:17}}}; } };
  const load=loader({'@/services/httpClient':{httpClient},'@/services/constants':{},'./upload':{}});
  const { postsApi }=load('src/services/api/resources.ts');
  await postsApi.edit({id:'p',version:5},'Nuevo texto');
  assert.equal(calls[0][2].headers['If-Match'],'"5"');
  assert.deepEqual(await postsApi.like('p',true),{liked:true,likeCount:17});
  assert.equal(calls[1].method,'PUT');
});
test('un post retirado solo expone un aviso neutral, sin autor ni contenido', () => {
  const {postReadSchema,readContract}=loader()('src/types/mvp.ts');
  const id=randomUUID();
  assert.deepEqual(readContract(postReadSchema,{id,status:'withdrawn',caption:'Contenido anterior',author:{id:7,name:'Privado'}}),{id,status:'withdrawn'});
});
test('fecha del avance rechaza días inexistentes y conserva el instante local', () => {
  const {localDateInput,updateDateToIso}=loader()('src/utils/updateDate.ts');
  const value='2026-11-30 14:30';
  assert.equal(localDateInput(updateDateToIso(value)),value);
  assert.throws(() => updateDateToIso('2026-02-31 14:30'),/fecha/);
});
module.exports = { fixture };
