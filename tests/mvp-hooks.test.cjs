const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { loader } = require('./load-typescript.cjs');
global.IS_REACT_ACT_ENVIRONMENT = true;
const deferred = () => { let resolve; const promise = new Promise(r => { resolve=r; }); return { promise,resolve }; };

test('doble toque ejecuta una sola mutación y el timeout conserva la clave', async () => {
  const { useMutation } = loader()('src/hooks/useMutation.ts');
  let hook, renderer;
  function Probe() { hook=useMutation();return null; }
  await act(async () => { renderer=create(React.createElement(Probe)); });
  const pending=deferred(); const keys=[];
  await act(async () => {
    void hook.run({text:'Avance'},async key => { keys.push(key);await pending.promise;throw new Error('Timeout'); });
    await hook.run({text:'Avance'},async key => { keys.push(key);return true; });
  });
  assert.equal(keys.length,1);assert.equal(hook.busy,true);
  await act(async () => { pending.resolve(); });
  assert.equal(hook.error,'Timeout');
  await act(async () => { await hook.run({text:'Avance'},async key => { keys.push(key);return true; }); });
  assert.equal(keys[1],keys[0]);assert.equal(hook.busy,false);assert.equal(hook.error,null);
  await act(async () => renderer.unmount());
});
test('una respuesta de otra lista no reemplaza el caso o filtro actual', async () => {
  const { useCursorList }=loader()('src/hooks/useCursorList.ts');
  const old=deferred();let hook,renderer;
  const first=() => old.promise;
  const second=async () => ({data:[{id:'new'}],meta:{nextCursor:null,hasMore:false}});
  function Probe({fetchPage}) { hook=useCursorList(fetchPage);return null; }
  await act(async () => { renderer=create(React.createElement(Probe,{fetchPage:first})); });
  await act(async () => { renderer.update(React.createElement(Probe,{fetchPage:second})); });
  await act(async () => { old.resolve({data:[{id:'old'}],meta:{nextCursor:'x',hasMore:true}}); });
  assert.deepEqual(hook.items,[{id:'new'}]);assert.equal(hook.hasMore,false);
  await act(async () => renderer.unmount());
});
test('paginación deduplica y una falla se distingue de una lista vacía', async () => {
  const { useCursorList }=loader()('src/hooks/useCursorList.ts');
  let hook,renderer,fail=false;
  const fetchPage=async cursor => {
    if(fail) throw new Error('Sin conexión');
    return cursor ? {data:[{id:1,value:'actualizado'},{id:2}],meta:{nextCursor:null,hasMore:false}} : {data:[{id:1}],meta:{nextCursor:'next',hasMore:true}};
  };
  function Probe() { hook=useCursorList(fetchPage);return null; }
  await act(async () => { renderer=create(React.createElement(Probe)); });
  await act(async () => { await hook.more(); });
  assert.equal(hook.items.length,2);assert.equal(hook.items[0].value,'actualizado');
  fail=true;await act(async () => { await hook.reload(); });
  assert.equal(hook.error,'Sin conexión');assert.equal(hook.items.length,2);
  await act(async () => renderer.unmount());
});
