(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const engine=window.AviBengaluruMetro, importer=window.AviPlaceImport;
  const animatedList=get('metroAnimatedRoutes');
  const panel=get('metroPanel'), list=get('metroCorridors'), input=get('metroStops'), info=get('metroInfo');
  const storeKey='avi_india_motion_metro_v1';
  let data, allLines=[], routes=[], loading, active=false, request=0, selection=[], appliedText='', appliedType='operating';
  const operatingStations=new Map();
  const region=([lon,lat])=>lon>=77.27 && lon<=78.08 && lat>=12.62 && lat<=13.40;
  const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();

  const fields=['metroCamera','metroTilt','metroAnimation','metroLook','metroLabels','metroLanguage','metroTrain','metroTrainRoute','metroRouteType'];
  const past=[],future=[], trackCache=new WeakMap();
  let baseline, seek=()=>{}, animated=null;
  const currentLines=()=>routes.length?routes:allLines.filter(line=>selection.includes(line.name));
  const currentTrack=line=>{
    if(trackCache.has(line))return trackCache.get(line);
    const track=engine.track(line.path);
    const stops=line.stops.map(stop=>{
      let best=Infinity, nearest=0;
      track.path.forEach(([x,y],i)=>{
        const distance=(x-stop.point[0])**2+(y-stop.point[1])**2;
        if(distance<best){best=distance;nearest=i;}
      });
      return track.cumulative[nearest]/(track.length || 1);
    });
    const pause=.45/(stops.length || 1);
    const timeline=stops.map((distance,i)=>({distance,start:distance*.55+i*pause,end:distance*.55+(i+1)*pause}));
    const record={track,stops,timeline};trackCache.set(line,record);return record;
  };
  function timedProgress(record,progress){
    if(get('metroAnimation').value!=='stops')return progress;
    const {timeline}=record;
    let previous={end:0,distance:0};
    for(const stop of timeline){
      if(progress<stop.start)return previous.distance+(stop.distance-previous.distance)*(progress-previous.end)/Math.max(.001,stop.start-previous.end);
      if(progress<=stop.end)return stop.distance;
      previous=stop;
    }
    return 1;
  }
  function selectedLine(lines=currentLines()){
    return lines[Number(get('metroTrainRoute').value)] || lines[0];
  }
  function refreshStops(){
    const line=selectedLine();
    const stops=line?.stops || [];
    get('metroStopCount').textContent=stops.length ? '· '+stops.length : '';
    get('metroStationList').replaceChildren(...stops.map(function(stop,index){
      const li=document.createElement('li'),button=document.createElement('button');
      button.type='button';
      button.textContent=get('metroLanguage').value==='kn' && stop.kannada ? stop.kannada : stop.name;
      button.onclick=()=>{
        const record=currentTrack(line);
        seek(get('metroAnimation').value==='stops' ? record.timeline[index].start : record.stops[index]);
      };
      li.append(button);return li;
    }));
  }
  function refreshRoutes(index=0){
    const lines=currentLines(),field=get('metroTrainRoute');
    field.replaceChildren(...lines.map((line,i)=>new Option(line.name+(line.status && line.status!=='open'?' · Schematic':''),String(i))));
    field.value=String(Math.min(index,lines.length-1));
    animatedList.replaceChildren(...lines.map((line,i)=>{
      const label=document.createElement('label'),check=document.createElement('input');
      check.type='checkbox';check.value=String(i);check.checked=animated===null||animated.includes(i);
      label.append(check,line.name);return label;
    }));
    refreshStops();
  }
  function snapshot(){
    return {selection:[...selection],routes,appliedText,appliedType,animated:animated && [...animated],
      fields:fields.map(id=>{const el=get(id);return el.type==='checkbox'?el.checked:el.value;})};
  }
  function buttons(){
    get('metroUndo').disabled=!past.length;
    get('metroRedo').disabled=!future.length;
  }
  function record(){
    if(!baseline)return;
    const next=snapshot();
    if(JSON.stringify({...baseline,routes:null})===JSON.stringify({...next,routes:null}) && baseline.routes===next.routes)return;
    past.push(baseline);
    if(past.length>40)past.shift();
    future.length=0;baseline=next;
    buttons();
  }
  function step(from,to){
    if(!from.length)return;
    ++request;
    to.push(baseline);baseline=from.pop();
    const index=fields.indexOf('metroTrainRoute');
    selection=baseline.selection;routes=baseline.routes;appliedText=baseline.appliedText;appliedType=baseline.appliedType;animated=baseline.animated;input.value=appliedText;
    for(const check of list.querySelectorAll('input'))check.checked=selection.includes(check.value);
    fields.forEach((id,i)=>{
      const el=get(id),value=baseline.fields[i];
      if(el.type==='checkbox')el.checked=value;
      else if(i!==index)el.value=value;
    });
    refreshRoutes(Number(baseline.fields[index])||0);
    report('');remember();buttons();
  }

  function remember(){
    try {localStorage.setItem(storeKey,JSON.stringify({selection,routeText:appliedText,routeType:appliedType,animated,look:get('metroLook').value,language:get('metroLanguage').value,camera:get('metroCamera').value,tilt:get('metroTilt').value,animation:get('metroAnimation').value}));} catch {}
  }
  function restore(){
    try {return JSON.parse(localStorage.getItem(storeKey)) || {};} catch {return {};}
  }
  function report(message){if(info.textContent!==message)info.textContent=message;}

  async function load(){
    const root='../../';
    data=await engine.load(root);
    allLines=data.lines.slice();
    data.stations.forEach(stop=>operatingStations.set(stop.id,stop));
    try {
      const response=await fetch(root+'bengaluru-metro-future.json');
      if(!response.ok)throw Error();
      allLines.push(...(await response.json()).map(line=>{
        const stops=line.stops.map(([name,lon,lat],i)=>{
          const matches=engine.matchStop(name,data.stations);
          return matches.length===1 ? matches[0] : {id:line.name+i,name,point:[lon,lat],lines:[line.name]};
        });
        return {...line,color:line.name.startsWith('Phase 3A')?'Red':line.name.startsWith('Phase 3')?'Orange':line.name.split(' ')[0],stops,path:stops.map(stop=>stop.point)};
      }));
    } catch {report('Future corridor data could not load. The operating network is available.');}
    const saved=restore();
    const previous=Array.isArray(saved.selection)?saved.selection.filter(name=>allLines.some(line=>line.name===name)):[];
    selection=previous.length?previous:data.lines.map(line=>line.name);
    if(['paper','night','blueprint'].includes(saved.look))get('metroLook').value=saved.look;
    get('metroLanguage').value=saved.language==='kn'?'kn':'en';
    const from=get('metroFrom'),to=get('metroTo');
    const options=[...data.stations].sort((a,b)=>a.name.localeCompare(b.name));
    for(const field of [from,to]) field.replaceChildren(new Option('Select station',''),...options.map(stop=>new Option(stop.name,stop.id)));
    const kind={open:'Operating',construction:'Under construction',approved:'Approved',proposed:'Proposed'};
    list.replaceChildren(...allLines.map(line=>{
      const label=document.createElement('label'), check=document.createElement('input');
      check.type='checkbox';check.value=line.name;check.checked=selection.includes(line.name);
      label.append(check,line.name+' · '+kind[line.status]);return label;
    }));
    get('metroRouteType').value=['concept','operating'].includes(saved.routeType)?saved.routeType:'auto';
    if(typeof saved.routeText==='string') input.value=saved.routeText.slice(0,12000);
    else {
      try {
        const old=JSON.parse(parent.localStorage.getItem('app_mapGraphic'));
        if(typeof old?.mapMetroApplied==='string') input.value=old.mapMetroApplied.slice(0,12000);
      } catch {}
    }
    for(const [id,key,allowed] of [['metroCamera','camera',['route','follow']],['metroTilt','tilt',['0','30','50']],['metroAnimation','animation',['continuous','stops','reveal']]]){
      if(allowed.includes(saved[key]))get(id).value=saved[key];
    }
    if(input.value.trim()) await build();
    animated=Array.isArray(saved.animated)?saved.animated.filter(Number.isInteger):null;
    refreshRoutes();baseline=snapshot();buttons();
  }

  async function open(){
    active=true;
    panel.hidden=false;
    document.body.classList.add('metro-mode');
    get('metroMode').setAttribute('aria-pressed','true');
    if (!loading) loading=load().catch(error=>{report(error.message);loading=null;});
    await loading;
  }
  function close(){
    active=false;panel.hidden=true;
    document.body.classList.remove('metro-mode');
    get('metroMode').setAttribute('aria-pressed','false');
  }
  function pick(names){
    ++request;selection=names;routes=[];animated=null;appliedText='';
    for(const check of list.querySelectorAll('input'))check.checked=names.includes(check.value);
    refreshRoutes();report('');remember();record();
  }

  async function resolvePlace(value){
    const known=engine.matchStop(value,data.stations);
    if(known.length===1)return known[0];
    if(known.length>1)throw Error('Ambiguous place “'+value+'”. Use the full station name.');
    const future=[...new Map(allLines.flatMap(line=>line.stops).filter(stop=>normalize(stop.name)===normalize(value)).map(stop=>[normalize(stop.name),stop])).values()];
    if(future.length===1)return future[0];
    const coords=value.match(/^(.+?)\s+@\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if(coords){
      const point=[Number(coords[3]),Number(coords[2])];
      if(!region(point))throw Error('Coordinates for “'+coords[1]+'” are outside the Bengaluru map area.');
      return {id:value,name:coords[1].trim(),point,lines:[]};
    }
    const result=await importer.verify(value,{limit:1,context:'Bengaluru',bbox:'77.27,12.62,78.08,13.40',
      accept:({lat,lon})=>region([lon,lat])});
    if(!result.places.length)throw Error(result.issues[0]?.message || 'No exact match.');
    const {name,lat,lon}=result.places[0];
    return {id:'place:'+normalize(name),name,point:[lon,lat],lines:[]};
  }

  async function build(signal){
    if(!data)return;
    const ticket=++request, source=input.value.trim();
    if(!source){report('Enter at least two stops.');return;}
    const mode=get('metroRouteType').value;
    const rows=importer.rows(source);
    const groups=rows.every(row=>!row.includes('|')||row.split('|').length===3 && /^-?\d+(?:\.\d+)?$/.test(row.split('|')[1].trim()))?
      [rows.map(row=>row.replace(/^([^|]+)\|\s*(-?[\d.]+)\s*\|\s*(-?[\d.]+)\s*$/,'$1 @ $2, $3'))]:
      rows.map(row=>row.split('|').map(x=>x.trim()));
    if(groups.length>8){report('Use up to eight route rows.');return;}
    const next=[],issues=[];
    report('Verifying route stops…');
    for(const [index,group] of groups.entries()){
      if(ticket!==request||signal?.aborted)return;
      const first=group[0] || '';
      const named=data.lines.some(line=>normalize(first).replace(/ line$/,'')===normalize(line.name));
      const concept=normalize(first)==='concept'||mode==='concept';
      const parts=named||normalize(first)==='concept'?group.slice(1):group;
      const direct=concept?null:engine.verifyRoutes(group.join(' | '),data);
      if(direct?.routes.length){next.push(...direct.routes);continue;}
      if(named || (!concept && mode==='operating')){
        issues.push('Route '+(index+1)+': '+(direct?.errors[0] || 'Use at least two operating stations.'));continue;
      }
      if(parts.length<2 || parts.length>15 || parts.some(x=>!x)){issues.push('Route '+(index+1)+': Use 2–15 stops.');continue;}
      const matches=parts.map(value=>engine.matchStop(value,data.stations));
      if(!concept && matches.every(row=>row.length===1)){
        try{
          const segments=[];
          for(let i=1;i<matches.length;i++)segments.push(...engine.journey(matches[i-1][0].id,matches[i][0].id,data));
          const compact=[];
          for(const leg of segments){
            const last=compact.at(-1);
            if(last?.name===leg.name && last.to===leg.from)last.to=leg.to;
            else compact.push({...leg});
          }
          const result=engine.verifyRoutes(compact.map(leg=>[leg.name,leg.from,leg.to].join(' | ')).join('\n'),data);
          if(result.errors.length)throw Error(result.errors.join(' '));
          next.push(...result.routes);continue;
        }catch(error){issues.push('Route '+(index+1)+': '+error.message);continue;}
      }
      try{
        const stops=[];
        for(const name of parts){
          if(ticket!==request||signal?.aborted)return;
          try{stops.push(await resolvePlace(name));}
          catch(error){issues.push('Route '+(index+1)+' · '+name+': '+error.message);}
        }
        const distinct=[...new Map(stops.map(stop=>[stop.id,stop])).values()];
        if(distinct.length<2)throw Error('Two distinct verified places are needed.');
        next.push({name:'Concept '+(index+1),status:'concept',stops:distinct,path:distinct.map(stop=>stop.point),selected:distinct.map(stop=>stop.id)});
      }catch(error){issues.push('Route '+(index+1)+': '+error.message);}
    }
    if(ticket!==request||signal?.aborted)return;
    if(next.length){
      routes=next;animated=null;appliedText=source;appliedType=mode;
      get('metroCamera').value='route';get('zoom').value='1';
      refreshRoutes();remember();record();
    }
    report((next.length?next.length+' routes fitted.':'No routes added.')+
      (next.some(line=>line.status==='concept')?' Concept paths are schematic.':'')+
      (issues.length?'\n'+issues.join('\n'):''));
    const places=[...new Map(next.flatMap(line=>line.stops).map(stop=>[stop.id,stop])).values()]
      .map(({name,point:[lon,lat]})=>({name,lon,lat}));
    return {places,message:info.textContent};
  }

  function findJourney(){
    if(!data)return;
    try{
      ++request;
      const segments=engine.journey(get('metroFrom').value,get('metroTo').value,data,get('metroJourneyOrder').value==='transfers'?200:0);
      const checked=engine.verifyRoutes(segments.map(x=>x.name+' | '+x.from+' | '+x.to).join('\n'),data);
      if(checked.errors.length)throw Error(checked.errors.join('\n'));
      routes=checked.routes;
      get('metroRouteType').value='operating';
      animated=null;
      appliedType='operating';
      appliedText=segments.map(x=>x.name+' | '+x.from+' | '+x.to).join('\n');
      input.value=appliedText;
      refreshRoutes();remember();record();
      const transfers=segments.slice(0,-1).map(x=>data.stations.find(stop=>stop.id===x.to).name);
      report(segments.map(x=>x.name).join(' → ')+' · '+(transfers.length?'Transfer at '+transfers.join(', '):'Direct route'));
    } catch(error){report(error.message);}
  }

  function draw(ctx,W,H,progress,zoom=1){
    const look=get('metroLook').value,theme=engine.themes[look];
    const lines=currentLines();
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle=theme.bg;ctx.fillRect(0,0,W,H);
    const u=Math.min(W,H)/900;
    const label=(value,x,y,size,color=theme.ink,max=W-x-28*u)=>{
      ctx.font='700 '+size*u+'px "Anek Kannada", system-ui, sans-serif';
      ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText(value,x,y,max);
    };
    if(lines.length){
      const [west,east,south,north]=engine.bounds(lines);
      const aspect=Math.cos((south+north)*Math.PI/360);
      const pitch=Math.cos(Number(get('metroTilt').value)*Math.PI/180);
      const moving=new Set(lines.filter((line,i)=>animated===null||animated.includes(i)));
      const trains=[...moving].filter(line=>!line.status||line.status==='open');
      const following=get('metroCamera').value==='follow' && trains.length>0;
      const poses=new Map(lines.map(line=>{
        const record=currentTrack(line);
        return [line,engine.sampleTrack(record.track,timedProgress(record,progress))];
      }));
      const routeCenter=[(west+east)/2,(south+north)/2];
      const centers=trains.map(line=>poses.get(line).point);
      const xs=centers.map(([lon])=>lon),ys=centers.map(([,lat])=>lat);
      const spanX=Math.max(...xs)-Math.min(...xs),spanY=Math.max(...ys)-Math.min(...ys);
      const center=following ? [(Math.max(...xs)+Math.min(...xs))/2,(Math.max(...ys)+Math.min(...ys))/2] : routeCenter;
      const width=Math.max(1,W-80*u),height=Math.max(1,H-66*u);
      const fitted=Math.min(width/((east-west)*aspect),height/((north-south)*pitch));
      const scale=following ? Math.min(fitted*2.65*Math.max(1,zoom),width/((spanX+.025)*aspect),height/((spanY+.025)*pitch)) : fitted*Math.max(.85,zoom);
      const map={x:0,y:0,width:W,height:H,point:([lon,lat])=>[W/2+(lon-center[0])*scale*aspect,H/2-10*u+(center[1]-lat)*scale*pitch]};
      const stations=[...new Map(lines.flatMap(line=>line.stops).map(stop=>[stop.id,operatingStations.get(stop.id)||stop])).values()];
      const labels=engine.draw(ctx,map,theme,lines,stations,{look,train:get('metroTrain').checked,progress,
        language:get('metroLanguage').value,labels:get('metroLabels').value,custom:routes.length>0,
        fullCanvas:true, unit:u,poses,reveal:get('metroAnimation').value==='reveal',animated:moving});
      const placed=[];
      for(const item of labels){
        const size=19*u;
        ctx.font='700 '+size+'px "Anek Kannada", system-ui, sans-serif';
        const width=Math.min(240*u,ctx.measureText(item.label).width)+12*u;
        for(const offset of [[8,-14],[-width-8,-14],[8,14],[-width-8,14]]){
          const left=item.x+offset[0],top=item.y+15+offset[1]*u;
          if(left<10*u || left+width>W-10*u || top<8*u || top+24*u>H-36*u ||
            placed.some(box=>left<box.x+box.w+4*u&&left+width+4*u>box.x&&top<box.y+26*u&&top+26*u>box.y))continue;
          ctx.fillStyle=theme.bg;ctx.fillRect(left,top,width,24*u);
          label(item.label,left+6*u,top+12*u,19,theme.ink,width-12*u);
          placed.push({x:left,y:top,w:width});break;
        }
      }
      if(lines.some(line=>line.status && line.status!=='open'))label('Dashed lines are schematic',18*u,H-36*u,13,theme.soft);
    } else label(data?'Select a corridor or build a route.':'Loading Bengaluru Metro…',38*u,H*.46,24);
    label('© OpenStreetMap contributors · Vonter bmrcl-gtfs · Future corridor references in studio',18*u,H-15*u,12,theme.soft);
    ctx.restore();
  }

  function selectAnimated(values){
    animated=values;
    for(const check of animatedList.querySelectorAll('input'))check.checked=values===null||values.includes(Number(check.value));
    remember();record();
  }
  animatedList.addEventListener('change',()=>selectAnimated(Array.from(animatedList.querySelectorAll('input:checked'),check=>Number(check.value))));
  get('metroAnimateAll').onclick=()=>selectAnimated(null);
  get('metroAnimateNone').onclick=()=>selectAnimated([]);
  list.addEventListener('change',()=>pick(Array.from(list.querySelectorAll('input:checked'),x=>x.value)));
  get('metroOperating').addEventListener('click',()=>{if(data)pick(data.lines.map(x=>x.name));});
  get('metroAll').addEventListener('click',()=>{if(data)pick(allLines.map(x=>x.name));});
  get('metroFit').addEventListener('click',()=>build());
  get('metroJourney').addEventListener('click',findJourney);
  input.addEventListener('input',event=>{++request;if(event.inputType==='insertFromPaste')void build();});
  get('metroExample').addEventListener('click',()=>{
    get('metroRouteType').value='operating';
    input.value='Purple | Whitefield | Indiranagar | Majestic\nGreen | Majestic | Jayanagar | RV Road\nYellow | RV Road | Silk Board | Bommasandra';
    void build();
  });
  for(const id of fields)get(id).addEventListener('change',()=>{refreshStops();remember();record();});
  get('metroUndo').onclick=()=>step(past,future);
  get('metroRedo').onclick=()=>step(future,past);
  document.addEventListener('keydown',event=>{
    if(!active || !(event.ctrlKey||event.metaKey) || event.altKey ||
      event.target.closest?.('input,textarea,select,[contenteditable]'))return;
    const key=event.key.toLowerCase();
    if(key!=='z'&&key!=='y')return;
    const redo=key==='y'||event.shiftKey;
    if(!(redo?future:past).length)return;
    event.preventDefault();
    if(redo)step(future,past);else step(past,future);
  });
  window.AviIndiaMetro={open,close,draw,async importText(source,signal){
    await open();
    if(signal?.aborted)return;
    input.closest('details').open=true;
    get('metroRouteType').value='auto';
    input.value=source;
    return await build(signal) || {message:info.textContent};
  },async importPlaces(places){
    await open();
    input.closest('details').open=true;
    get('metroRouteType').value='auto';
    input.value=importer.format(places);
    await build();
  },setSeek(fn){seek=fn;},fit(){get('metroCamera').value='route';remember();record();},get active(){return active;}};
})();
