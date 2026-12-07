import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const source = await readFile(new URL('../assets/bengaluru-metro.js',import.meta.url),'utf8');
const network = JSON.parse(await readFile(new URL('../assets/bengaluru-metro.json',import.meta.url),'utf8'));
const self = {};
runInNewContext(source,{self,fetch:async()=>({ok:true,json:async()=>network})});
const metro = self.AviBengaluruMetro;
const data = await metro.load();

test('routes resolve aliases, include intermediate stations, and crop to the track segment',()=>{
  const {routes,errors} = metro.verifyRoutes(
    'Purple | Whitefield | Indiranagar | Majestic\nGreen | Majestic | Jayanagar | RV Road\nYellow | RV Road | Silk Board | Bommasandra',data);
  assert.equal(errors.length,0);
  assert.equal(routes.length,3);
  assert.equal(routes[0].stops[0].id,'WHTM');
  assert.equal(routes[0].stops.at(-1).id,'KGWA');
  assert.ok(routes[0].stops.length>3);
  assert.ok(routes[0].path.length<network[0].path.length);
  assert.ok(metro.bounds(routes).every(Number.isFinite));
});

test('one stop per line infers the corridor and handles reverse travel',()=>{
  const {routes,errors} = metro.verifyRoutes('Majestic\nIndiranagar\nWhitefield',data);
  assert.equal(errors.length,0);
  assert.equal(routes[0].name,'Purple');
  assert.equal(routes[0].stops[0].id,'KGWA');
  assert.equal(routes[0].stops.at(-1).id,'WHTM');
  assert.ok(routes[0].path[0][0]<routes[0].path.at(-1)[0]);
});

test('rejects unknown, off-corridor, ambiguous, and out-of-order stops',()=>{
  for (const [row,message] of [
    ['Purple | Majestic | Unknown stop', /was not found/],
    ['Purple | Majestic | Bommasandra', /do not share/],
    ['Green | Silk Institute | Road', /ambiguous/],
    ['Purple | Majestic | Whitefield | Indiranagar', /travel order/],
  ]) {
    const result=metro.verifyRoutes(row,data);
    assert.equal(result.routes.length,0);
    assert.match(result.errors[0],message);
  }
});
