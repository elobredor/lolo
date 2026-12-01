const assert = require('node:assert/strict');
const { test } = require('node:test');
const axios = require('axios');
const { loader } = require('./load-typescript.cjs');

function clientHarness() {
  const state = { auth:{ sessionRevision:1,token:'real-token',isAuthenticated:true,isMockSession:false },reportFlow:{} };
  const tokens = new Map([['token','real-token']]);
  const load = loader({
    '@/store':{store:{getState:() => state,dispatch:() => {}}},
    '@/store/purgeSession':{purgeSession:async () => { state.auth.sessionRevision++;state.auth.token=null; }},
    '@/utils/storageUtils':{getData:async key => tokens.get(key),setData:async (key,value) => tokens.set(key,value),STORAGE_KEYS:{userToken:'token',userRefreshToken:'refresh'}},
    '@/mocks/auth':{isMockToken:token => token === 'mock'},
    '@/diagnostics/flowLogger':{recordFlowEvent:() => {},sanitizeDiagnosticValue:value => value},
    '@/services/constants':{BASE_URL_API:'https://example.test/api/v2',REQUEST_TIMEOUT:500},
    './identityProvider':{identityProvider:null},
  });
  const { httpClient }=load('src/services/httpClient.ts');
  return { httpClient,state,tokens };
}
test('una sesión de exploración nunca envía escrituras a la red', async () => {
  const { httpClient,state,tokens }=clientHarness();
  tokens.set('token','mock');state.auth.isMockSession=true;
  let calls=0;
  httpClient.defaults.adapter=async config => {calls++;return {data:{},status:200,statusText:'OK',headers:{},config};};
  await assert.rejects(() => httpClient.post('/cases',{}),error => error.code === 'ACCOUNT_REQUIRED');
  assert.equal(calls,0);
  await httpClient.get('/posts');assert.equal(calls,1);
});
test('409 conserva código, detalles y requestId para resolver el conflicto', async () => {
  const { httpClient }=clientHarness();
  httpClient.defaults.adapter=async config => { throw new axios.AxiosError('Conflict','ERR_BAD_REQUEST',config,null,{data:{error:'CASE_VERSION_CONFLICT',message:'El caso cambió',details:{version:8},requestId:'request-1'},status:409,headers:{},config}); };
  await assert.rejects(() => httpClient.patch('/cases/42',{}),error => error.status === 409 && error.code === 'CASE_VERSION_CONFLICT' && error.details.version === 8 && error.requestId === 'request-1');
});
test('la respuesta de una cuenta anterior no puede poblar la sesión nueva', async () => {
  const { httpClient,state }=clientHarness();
  let release;
  httpClient.defaults.adapter=config => new Promise(resolve => {release=() => resolve({data:{data:{private:'anterior'}},status:200,statusText:'OK',headers:{},config});});
  const request=httpClient.get('/cases/42');
  await new Promise(resolve => setImmediate(resolve));
  state.auth.sessionRevision++;
  release();
  await assert.rejects(() => request,error => error.code === 'SESSION_CHANGED');
});
