const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { loader } = require('./load-typescript.cjs');
global.IS_REACT_ACT_ENVIRONMENT = true;

function harness(extra = {}) {
  const dispatched = [], navigated = [], confirmations = [];
  const state = { auth:{userData:{id:'7'},isMockSession:false,isAuthenticated:true,sessionRevision:1} };
  const item = {id:'42',name:'Caso de prueba',version:1,capabilities:['coming','arrive','rescue','add_update','publish_post'],coverMediaId:'cover-42',photo:'https://example.test/cover.jpg',careAnchorAt:new Date(Date.now()-3600000).toISOString()};
  const mocks = {
    'expo-router':{useLocalSearchParams:() => ({id:'42',caseId:'42'}),router:{replace:value => navigated.push(value),push:value => navigated.push(value)}},
    'react-native':{View:'View',Text:'Text',Alert:{alert:(...args) => confirmations.push(args)}},
    'expo-image':{Image:'Image'},'expo-image-picker':{},
    '@/services/api/preparePhoto':{preparePhoto:async uri => uri},
    '@/hooks/useCursorList':{useCursorList:() => ({items:[],loading:false,error:null,hasMore:false,reload:async () => {}})},
    '@/components/ui/Button':{Button:props => React.createElement('Button',props)},
    '@/components/ui/MvpScreen':{MvpScreen:props => React.createElement('Screen',props),Field:props => React.createElement('Field',props),Notice:props => React.createElement('Notice',props),ui:{}},
    '@/store/hooks':{useAppSelector:select => select(state),useAppDispatch:() => action => dispatched.push(action)},
    '@/store/slices/casesSlice':{upsertCase:payload => ({type:'case',payload})},
    '@/features/case/useCaseDetail':{useCaseDetail:() => ({caseItem:item,error:null,loading:false,refresh:async () => {}})},
    './useCaseDetail':{useCaseDetail:() => ({caseItem:item,error:null,loading:false,refresh:async () => {}})},
    '@/features/posts/CasePosts':{CasePosts:() => null},
    ...extra,
  };
  return { load:loader(mocks),dispatched,navigated,confirmations,item };
}
const button = (renderer,label) => renderer.root.findAllByType('Button').find(node => node.props.label === label);

test('abrir rescate no cambia estado y la llegada requiere confirmación propia', async () => {
  const calls=[];
  const h=harness({'@/services/api/cases':{casesApi:{markArrived:async (...args) => {calls.push(args);return {id:'42',version:2};}}}});
  const {RescueActions}=h.load('src/features/case/RescueActions.tsx');
  let renderer;await act(async () => {renderer=create(React.createElement(RescueActions,{id:'42'}));});
  assert.equal(calls.length,0);
  await act(async () => button(renderer,'Ya estoy en el lugar').props.onPress());
  assert.equal(calls.length,0);assert.equal(h.confirmations.length,1);
  await act(async () => h.confirmations[0][2].find(option => option.text === 'Confirmar').onPress());
  assert.equal(calls.length,1);assert.equal(calls[0][0],'42');assert.match(calls[0][1],/^[0-9a-f-]{36}$/);
  assert.equal(h.dispatched[0].payload.version,2);
  await act(async () => renderer.unmount());
});
test('publicar con timeout conserva texto y clave; solo navega tras confirmación', async () => {
  const calls=[];let fail=true;
  const h=harness({'@/services/api/resources':{mediaApi:{},postsApi:{create:async (...args) => {calls.push(args);if(fail) throw new Error('La solicitud tardó demasiado.');return {id:'post-confirmado'};}}}});
  const {default:Compose}=h.load('src/app/(main)/post-compose.tsx');
  let renderer;await act(async () => {renderer=create(React.createElement(Compose));});
  await act(async () => renderer.root.findByType('Field').props.onChangeText('Necesitamos ayuda para este caso.'));
  await act(async () => button(renderer,'Revisar publicación').props.onPress());
  await act(async () => button(renderer,'Publicar en Lolo').props.onPress());
  assert.equal(h.navigated.length,0);assert.equal(calls[0][1].caption,'Necesitamos ayuda para este caso.');
  assert.ok(JSON.stringify(renderer.toJSON()).includes('Necesitamos ayuda para este caso.'));
  fail=false;await act(async () => button(renderer,'Publicar en Lolo').props.onPress());
  assert.equal(calls[0][2],calls[1][2]);assert.equal(h.navigated.length,1);
  assert.equal(h.navigated[0].params.postId,'post-confirmado');
  await act(async () => renderer.unmount());
});
test('avance sin foto conserva el borrador si falla la escritura', async () => {
  const calls=[];
  const list={items:[],loading:false,error:null,hasMore:false,reload:async () => {}};
  const h=harness({
    '@/hooks/useCursorList':{useCursorList:() => list},
    '@/services/api/resources':{updatesApi:{list:async () => {},progress:async () => ({weeks:[],meta:{hasMore:false}}),create:async (...args) => {calls.push(args);throw new Error('Sin conexión');}}},
  });
  const {default:Evolution}=h.load('src/app/(main)/case/[id]/evolution.tsx');
  let renderer;await act(async () => {renderer=create(React.createElement(Evolution));});
  const field=() => renderer.root.findAllByType('Field').find(node => node.props.label === '¿Cómo sigue el animal?');
  await act(async () => field().props.onChangeText('Hoy comió y descansó.'));
  await act(async () => button(renderer,'Guardar avance').props.onPress());
  assert.equal(calls.length,1);assert.deepEqual(calls[0][2],[]);
  assert.equal(field().props.value,'Hoy comió y descansó.');assert.equal(h.navigated.length,0);
  await act(async () => renderer.unmount());
});
