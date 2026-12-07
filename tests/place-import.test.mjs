import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const source=await readFile(new URL('../assets/place-import.js',import.meta.url),'utf8');
function importer(records=[]) {
  const window={};
  runInNewContext(source,{window,AbortSignal,URLSearchParams,fetch:async()=>({
    ok:true,json:async()=>({features:records.map(([name,lon,lat,state])=>({properties:{name,state},geometry:{coordinates:[lon,lat]}}))}),
  })});
  return window.AviPlaceImport;
}
test('normalizes numbered stops, arrow routes and supplied coordinates while preserving order',async()=>{
  const api=importer();
  const result=await api.verify('Places\n1. ಬೆಂಗಳೂರು | 12.97 | 77.59 → Mysuru @ 12.3, 76.6\nMysuru | 12.3 | 76.6\nInvalid | 220 | 0');
  assert.equal(api.format(result.places),'ಬೆಂಗಳೂರು | 12.97 | 77.59\nMysuru | 12.3 | 76.6');
  assert.match(api.summary(result),/Invalid.*range/);
});
test('rejects ambiguous names and uses a qualifier to select a verified place',async()=>{
  const api=importer([['Rampur',78,29,'Uttar Pradesh'],['Rampur',76,30,'Haryana'],['Rampur Colony',77,31,'Haryana']]);
  const result=await api.verify('Rampur\nRampur, Haryana\nUnknown');
  assert.equal(result.places.length,1);
  assert.equal(result.places[0].lon,76);
  assert.match(result.issues[0].message,/Ambiguous/);
  assert.match(result.issues[1].message,/No exact match/);
});
test('uses a native place index and enforces the selected bounds',async()=>{
  const api=importer();
  const result=await api.verify('Bengaluru\nMumbai | 19.08 | 72.88',{
    local:name=>name==='Bengaluru'?{lat:12.97,lon:77.59}:null,
    accept:({lat})=>lat<14,
  });
  assert.equal(result.places.length,1);
  assert.match(result.issues[0].message,/Outside/);
});
