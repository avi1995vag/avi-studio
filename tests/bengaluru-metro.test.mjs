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

test('finds an operating journey across interchanges and returns real track segments',()=>{
  const trip=metro.journey('Whitefield','Bommasandra',data,200);
  assert.equal(trip.map(leg=>leg.name).join(','),'Purple,Green,Yellow');
  assert.equal(trip[0].to,'KGWA');
  assert.equal(trip[1].to,'RVR');
  assert.equal(trip[2].to,'BMSD');
  assert.equal(metro.verifyRoutes(trip.map(leg=>[leg.name,leg.from,leg.to].join(' | ')).join('\n'),data).errors.length,0);
  assert.throws(()=>metro.journey('Airport','Bommasandra',data),/unambiguous/);
});

test('renders operating and future route geometry even without station line metadata',()=>{
  const ctx = new Proxy({}, {get:(target,key)=>target[key] || (()=>{})});
  const line={...data.lines[0],status:'open'};
  const future={name:'Blue Airport',status:'construction',path:[[77.6,13],[77.7,13.2]],stops:[
    {id:'a',name:'Hebbal',point:[77.6,13]},{id:'b',name:'Airport',point:[77.7,13.2]},
  ]};
  const labels=metro.draw(ctx,{x:0,y:0,width:500,height:500,point:point=>point},metro.themes.paper,
    [line,future],[...line.stops,...future.stops],{look:'paper',labels:'key',language:'en',train:true});
  assert.ok(labels.some(label=>label.label==='Airport'));
});

test('samples train position by travelled distance, including the exact route endpoints',()=>{
  const path=[[77.5,12.9],[77.5,12.91],[77.5,12.94]];
  const route=metro.track(path);
  assert.equal(metro.sampleTrack(route,0).point[1],12.9);
  assert.ok(Math.abs(metro.sampleTrack(route,.5).point[1]-12.92)<1e-9);
  assert.equal(metro.sampleTrack(route,1).point[1],12.94);
});

test('plays selected routes sequentially with a final full-network hold',()=>{
  const start=metro.playback(0,2,true,12), next=metro.playback(.5,2,true,12);
  assert.equal(start.index,0);
  assert.equal(start.local,0);
  assert.equal(next.index,1);
  assert.ok(next.local>0 && next.local<.1);
  const end=metro.playback(1,2,true,12);
  assert.equal(end.local,1);
  assert.equal(end.overview,1);
  assert.equal(end.complete,true);
  assert.equal(metro.playback(.5,2,false,12).index,0);
});

test('a station aligns continuously to the nearest point of the route',()=>{
  const shape=metro.track([[77.5,12.9],[77.6,12.9],[77.7,12.9]]);
  const candidate=metro.locateOnTrack(shape,[77.55,12.902]);
  assert.ok(Math.abs(candidate.fraction-.25)<.00001);
  assert.ok(Math.abs(candidate.point[1]-12.9)<.00001);
  assert.ok(Math.abs(candidate.distance-.002)<.00001);
});

test('smooth train poses keep endpoints and derive heading across a turn',()=>{
  const track=metro.track([[77.5,12.9],[77.501,12.9],[77.501,12.901]]);
  const bend=track.cumulative[1]/track.length;
  const pose=metro.smoothPose(track,bend);
  assert.ok(pose.start[0]<77.501);
  assert.ok(pose.end[1]>12.9);
  assert.deepEqual(Array.from(metro.smoothPose(track,0).point),[77.5,12.9]);
  assert.deepEqual(Array.from(metro.smoothPose(track,1).point),[77.501,12.901]);
});

test('manual station highlights remain visible with ordinary station labels hidden',()=>{
  const ctx=new Proxy({}, {get:(target,k)=>target[k]||(()=>{})});
  const line=data.lines[0], stop=line.stops[1];
  const labels=metro.draw(ctx,{x:0,y:0,width:500,height:500,point:point=>point},metro.themes.streets,
    [line],line.stops,{look:'streets',labels:'off',highlights:new Map([[stop.id,'#7629ac']])});
  assert.equal(labels.length,1);
  assert.equal(labels[0].id,stop.id);
  assert.equal(labels[0].color,'#7629ac');
});
