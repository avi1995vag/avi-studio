(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const engine=window.AviBengaluruMetro, importer=window.AviPlaceImport, streets=window.AviMetroStreets;
  const animatedList=get('metroAnimatedRoutes');
  const panel=get('metroPanel'), list=get('metroCorridors'), input=get('metroStops'), info=get('metroInfo');
  const storeKey='avi_india_motion_metro_v1';
  let data, allLines=[], routes=[], loading, active=false, request=0, selection=[], appliedText='', appliedType='operating';
  const operatingStations=new Map();
  const region=([lon,lat])=>lon>=77.27 && lon<=78.08 && lat>=12.62 && lat<=13.40;
  const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();

  const fields=['metroCamera','metroTilt','metroAnimation','metroLook','metroLabels','metroLanguage','metroTrain','metroTrainRoute','metroRouteType','metroSequence','metroVideoStops','metroSeconds','metroFollowZoom','metroTrainStyle','metroHighlightArrival'];
  const past=[],future=[], trackCache=new WeakMap();
  let baseline, seek=()=>{}, animated=null, edits={};
  const routeKey=line=>JSON.stringify([line.name,line.path[0],line.path.at(-1),line.path.length]);
  const editsFor=line=>edits[routeKey(line)] || {names:{},removed:[],added:[]};
  const stopName=stop=>get('metroLanguage').value==='kn' && stop.kannada ? stop.kannada : stop.name;
  const selectedRoutes=(lines=currentLines())=>animated===null?lines:animated.map(i=>lines[i]).filter(Boolean);
  const sequential=()=>get('metroSequence').value==='sequential';
  const seconds=()=>Math.min(90,Math.max(6,Number(get('metroSeconds').value)||12));
  const total=()=>seconds()*(sequential()?Math.max(1,selectedRoutes().length):1)+2;
  const stageBackground=()=>document.body.style.setProperty('--metro-stage-bg',engine.themes[get('metroLook').value].bg);
  function prepareStreets(){
    if(get('metroLook').value!=='streets')return Promise.resolve();
    const status=get('metroStreetStatus');
    if(!streets.ready)status.textContent='Loading Bengaluru streets…';
    return streets.load().then(()=>{status.textContent='';}).catch(error=>{
      status.textContent='The street map could not load. The route preview remains available.';
      throw error;
    });
  }
  const currentLines=()=>routes.length?routes:allLines.filter(line=>selection.includes(line.name));
  const currentTrack=line=>{
    const layer=editsFor(line), key=routeKey(line);
    const cached=trackCache.get(line);
    if(cached && cached.edit===edits[key])return cached;
    const track=engine.track(line.path);
    const stations=[...line.stops,...layer.added].filter(stop=>!layer.removed.includes(stop.id)).map(stop=>{
      const name=layer.names[stop.id], found=engine.locateOnTrack(track,stop.point);
      return {stop:name?{...stop,name,kannada:name}:stop,fraction:found.fraction};
    }).sort((a,b)=>a.fraction-b.fraction);
    const stops=stations.map(item=>item.fraction), pause=.45/(stops.length || 1);
    const timeline=stops.map((distance,i)=>({distance,start:distance*.55+i*pause,end:distance*.55+(i+1)*pause}));
    const record={track,stops,timeline,stations:stations.map(item=>item.stop),edit:edits[key]};
    trackCache.set(line,record);return record;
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
    return previous.distance+(1-previous.distance)*Math.max(0,progress-previous.end)/Math.max(.001,1-previous.end);
  }
  function selectedLine(lines=currentLines()){
    return lines[Number(get('metroTrainRoute').value)] || lines[0];
  }
  function updateStops(line,changes){
    edits={...edits,[routeKey(line)]:{...editsFor(line),...changes}};
    refreshStops();remember();record();
  }
  function refreshStops(){
    const line=selectedLine(), stops=line?currentTrack(line).stations:[];
    get('metroStopCount').textContent=stops.length ? '· '+stops.length : '';
    get('metroAddStop').disabled=get('metroResetStops').disabled=!line;
    get('metroStationList').replaceChildren(...stops.map((stop,index)=>{
      const li=document.createElement('li'),button=document.createElement('button');
      button.type='button';button.textContent=stopName(stop);
      button.onclick=()=>{
        const record=currentTrack(line), selected=selectedRoutes(), i=selected.indexOf(line);
        if(i<0){report('Select '+line.name+' in Animate routes first.');return;}
        const plan=engine.playback(0,selected.length,sequential(),seconds());
        const phase=get('metroAnimation').value==='stops'?record.timeline[index].start:record.stops[index];
        seek(plan.playEnd*((sequential()?i:0)+phase)/plan.slots);
      };
      const rename=document.createElement('button'),remove=document.createElement('button');
      rename.type=remove.type='button';rename.textContent='Edit';remove.textContent='Remove';
      rename.setAttribute('aria-label','Edit '+stopName(stop));
      remove.setAttribute('aria-label','Remove '+stopName(stop));
      rename.onclick=()=>{
        const field=document.createElement('input');
        field.value=stopName(stop);field.maxLength=100;field.setAttribute('aria-label','Station name');
        const save=document.createElement('button');save.type='button';save.textContent='Save';
        const apply=()=>{
          const value=field.value.trim();
          if(value)updateStops(line,{names:{...editsFor(line).names,[stop.id]:value}});
          else refreshStops();
        };
        save.onclick=apply;
        field.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();apply();}if(event.key==='Escape')refreshStops();};
        li.replaceChildren(field,save);field.focus();field.select();
      };
      remove.onclick=()=>updateStops(line,{removed:[...editsFor(line).removed,stop.id]});
      const star=document.createElement('button');star.type='button';star.textContent='★';
      const highlights=editsFor(line).highlights || [];
      const marked=highlights.includes(stop.id);
      star.setAttribute('aria-label','Highlight '+stopName(stop));star.setAttribute('aria-pressed',String(marked));
      star.onclick=()=>updateStops(line,{highlights:marked?highlights.filter(id=>id!==stop.id):[...highlights,stop.id]});
      li.append(button,star,rename,remove);return li;
    }));
  }
  get('metroAddStop').onclick=async()=>{
    const line=selectedLine(),field=get('metroAddStopName'),raw=field.value.trim();
    if(!line||!raw){report('Enter a station or name with coordinates.');return;}
    const ticket=++request;
    report('Verifying station…');
    try{
      const stop=await resolvePlace(raw);
      if(ticket!==request||selectedLine()!==line)return;
      const found=engine.locateOnTrack(currentTrack(line).track,stop.point);
      if(found.distance>.006)throw Error('This location is too far from '+line.name+'. Choose a stop along the route.');
      const layer=editsFor(line);
      if(currentTrack(line).stations.some(item=>item.id===stop.id))throw Error('This stop is already on the route.');
      const existing=line.stops.some(item=>item.id===stop.id)||layer.added.some(item=>item.id===stop.id);
      updateStops(line,{added:existing?layer.added:[...layer.added,{...stop,point:found.point}],
        removed:layer.removed.filter(id=>id!==stop.id)});
      field.value='';report('Stop added to '+line.name+'.');
    }catch(error){if(ticket===request)report(error.message);}
  };
  get('metroResetStops').onclick=()=>{
    const line=selectedLine();
    if(!line)return;
    const {[routeKey(line)]:discarded,...remaining}=edits;
    edits=remaining;refreshStops();remember();record();
  };
  function refreshRoutes(index=0){
    const lines=currentLines(),field=get('metroTrainRoute');
    field.replaceChildren(...lines.map((line,i)=>new Option(line.name+(line.status && line.status!=='open'?' · Schematic':''),String(i))));
    field.value=String(Math.min(index,lines.length-1));
    animatedList.replaceChildren(...lines.map((line,i)=>{
      const label=document.createElement('label'),check=document.createElement('input');
      check.type='checkbox';check.value=String(i);check.checked=animated===null||animated.includes(i);
      const name=document.createElement('span');name.textContent=line.name;
      const position=document.createElement('span');position.className='metro-order';
      label.append(check,name,position);return label;
    }));
    showSequenceOrder();
    refreshStops();
  }
  function snapshot(){
    return {selection:[...selection],routes,appliedText,appliedType,edits,animated:animated && [...animated],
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
    selection=baseline.selection;routes=baseline.routes;appliedText=baseline.appliedText;appliedType=baseline.appliedType;animated=baseline.animated;edits=baseline.edits;input.value=appliedText;
    for(const check of list.querySelectorAll('input'))check.checked=selection.includes(check.value);
    fields.forEach((id,i)=>{
      const el=get(id),value=baseline.fields[i];
      if(el.type==='checkbox')el.checked=value;
      else if(i!==index)el.value=value;
    });
    refreshRoutes(Number(baseline.fields[index])||0);
    stageBackground();void prepareStreets().catch(()=>{});report('');remember();buttons();
  }

  function remember(){
    try {localStorage.setItem(storeKey,JSON.stringify({selection,edits,sequence:get('metroSequence').value,videoStops:get('metroVideoStops').checked,seconds:seconds(),routeText:appliedText,routeType:appliedType,animated,look:get('metroLook').value,language:get('metroLanguage').value,camera:get('metroCamera').value,tilt:get('metroTilt').value,animation:get('metroAnimation').value,followZoom:get('metroFollowZoom').value,trainStyle:get('metroTrainStyle').value,highlightArrival:get('metroHighlightArrival').checked}));} catch {}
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
    edits=saved.edits && typeof saved.edits==='object' ? saved.edits : {};
    get('metroSequence').value=saved.sequence==='together'?'together':'sequential';
    get('metroVideoStops').checked=saved.videoStops!==false;
    get('metroSeconds').value=String(Number(saved.seconds)||12);
    const previous=Array.isArray(saved.selection)?saved.selection.filter(name=>allLines.some(line=>line.name===name)):[];
    selection=previous.length?previous:data.lines.map(line=>line.name);
    if(['paper','night','blueprint','streets'].includes(saved.look))get('metroLook').value=saved.look;
    if(['4.8','7','10'].includes(saved.followZoom))get('metroFollowZoom').value=saved.followZoom;
    get('metroTrainStyle').value=saved.trainStyle==='marker'?'marker':'real';
    get('metroHighlightArrival').checked=saved.highlightArrival!==false;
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
    refreshRoutes();stageBackground();void prepareStreets().catch(()=>{});baseline=snapshot();buttons();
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
      const selected=selectedRoutes(lines);
      const plan=engine.playback(progress,selected.length,sequential(),seconds());
      const focus=selected[plan.index];
      const visibleTrains=sequential()?(focus?[focus]:[]):selected;
      const trains=new Set(plan.overview>=1?[]:visibleTrains);
      const vehiclePoses=new Map(), phases=new Map();
      const poses=new Map(lines.map(line=>{
        const i=selected.indexOf(line);
        const phase=sequential()?(i<0||i<plan.index?1:i===plan.index?plan.local:0):plan.local;
        const record=currentTrack(line);
        const fraction=timedProgress(record,phase);
        phases.set(line,fraction);
        vehiclePoses.set(line,engine.smoothPose(record.track,fraction));
        return [line,engine.sampleTrack(record.track,fraction)];
      }));
      const routeCenter=[(west+east)/2,(south+north)/2];
      const centers=visibleTrains.map(line=>{
        const track=currentTrack(line).track, fraction=phases.get(line);
        const span=Math.min(.045,.0018/(track.length||1));
        const before=engine.sampleTrack(track,fraction-span).point,after=engine.sampleTrack(track,fraction+span).point;
        const edge=Math.min(1,fraction/span,(1-fraction)/span);
        return vehiclePoses.get(line).point.map((value,i)=>value*(1-.56*edge)+(before[i]+after[i])*.28*edge);
      });
      const xs=centers.map(([lon])=>lon),ys=centers.map(([,lat])=>lat);
      const spanX=Math.max(...xs)-Math.min(...xs),spanY=Math.max(...ys)-Math.min(...ys);
      const follow=get('metroCamera').value==='follow' && visibleTrains.length>0;
      const start=sequential()?Math.min(1,plan.local*10):1;
      const end=sequential() && plan.index<selected.length-1?Math.min(1,(1-plan.local)*10):1;
      const approach=Math.min(start,end);
      const blend=follow?(1-plan.overview)*approach*approach*(3-2*approach):0;
      const trainCenter=follow?[(Math.max(...xs)+Math.min(...xs))/2,(Math.max(...ys)+Math.min(...ys))/2]:routeCenter;
      const center=routeCenter.map((value,i)=>value+(trainCenter[i]-value)*blend);
      const showList=get('metroVideoStops').checked && selected.some(line=>currentTrack(line).stations.length);
      const rail=showList?Math.min(W*.36,350*u):0, mapWidth=W-rail;
      const width=Math.max(1,mapWidth-66*u),height=Math.max(1,H-58*u);
      const fitted=Math.min(width/((east-west)*aspect),height/((north-south)*pitch));
      const close=follow?Math.min(fitted*Number(get('metroFollowZoom').value)*Math.max(1,zoom),width/((spanX+.007)*aspect),height/((spanY+.007)*pitch)):fitted;
      const scale=follow?fitted+(Math.max(fitted,close)-fitted)*blend:fitted*(1+(Math.max(.85,zoom)-1)*(1-plan.overview));
      const map={x:0,y:0,width:mapWidth,height:H,point:([lon,lat])=>[mapWidth/2+(lon-center[0])*scale*aspect,H/2-10*u+(center[1]-lat)*scale*pitch]};
      const stopGroups=new Map(lines.map(line=>[line,currentTrack(line).stations]));
      const order=[...lines.filter(line=>line!==focus),...(focus?[focus]:[])];
      const stations=[...new Map(order.flatMap(line=>stopGroups.get(line)).map(stop=>[stop.id,stop])).values()];
      const renderingReveal=get('metroAnimation').value==='reveal'&&!plan.complete;
      ctx.save();ctx.beginPath();ctx.rect(0,0,mapWidth,H);ctx.clip();
      if(look==='streets'){
        const x=mapWidth/2/(scale*aspect),halfH=H/2/(scale*pitch),offset=10*u/(scale*pitch);
        streets.draw(ctx,map,[center[0]-x,center[1]-halfH-offset,center[0]+x,center[1]+halfH-offset],scale,u,get('metroLanguage').value);
      }
      const highlights=new Map(), arrivals=new Set();
      for(const line of order){
        const color=engine.routeColor(line,look);
        for(const id of editsFor(line).highlights || [])highlights.set(id,color);
        if(!trains.has(line) || !get('metroHighlightArrival').checked)continue;
        const record=currentTrack(line),position=phases.get(line);
        const nearest=record.stops.reduce((best,at,i)=>Math.abs(at-position)<best.distance?{index:i,distance:Math.abs(at-position)}:best,{index:-1,distance:Infinity});
        if(nearest.distance<=Math.min(.028,.0015/(record.track.length||1))){
          const id=record.stations[nearest.index]?.id;
          if(id){highlights.set(id,color);arrivals.add(id);}
        }
      }
      const labels=engine.draw(ctx,map,theme,lines,stations,{look,train:get('metroTrain').checked,progress,
        language:get('metroLanguage').value,labels:get('metroLabels').value,custom:routes.length>0,
        fullCanvas:true,unit:u,poses,vehiclePoses,highlights,trainStyle:get('metroTrainStyle').value,trainScale:.67+blend*.48,reveal:renderingReveal,animated:new Set(selected),trains,stopGroups});
      const placed=[];
      for(const item of labels){
        const size=19*u;
        ctx.font='700 '+size+'px "Anek Kannada", system-ui, sans-serif';
        const width=Math.min(240*u,ctx.measureText(item.label).width)+12*u;
        const offsets=item.color?[[12,-41],[-width-12,-41],[12,30],[-width-12,30]]:
          [[8,-14],[-width-8,-14],[8,14],[-width-8,14]];
        for(const offset of offsets){
          const left=item.x+offset[0],top=item.y+15+offset[1]*u;
          if(left<10*u || left+width>mapWidth-10*u || top<8*u || top+24*u>H-36*u ||
            placed.some(box=>left<box.x+box.w+4*u&&left+width+4*u>box.x&&top<box.y+26*u&&top+26*u>box.y))continue;
          ctx.fillStyle=item.color || theme.bg;ctx.fillRect(left,top,width,24*u);
          label(item.label,left+6*u,top+12*u,19,item.color?'#ffffff':theme.ink,width-12*u);
          placed.push({x:left,y:top,w:width});break;
        }
      }
      ctx.restore();
      if(showList){
        ctx.fillStyle=theme.card;
        ctx.fillRect(mapWidth,0,rail,H);
        ctx.fillStyle=theme.line;
        ctx.fillRect(mapWidth,0,1.5*u,H);
        const rowHeight=40*u, pageSize=Math.max(4,Math.floor((H-160*u)/rowHeight));
        const pages=[];
        for(const line of (sequential()&&focus?[focus]:selected)){
          const names=currentTrack(line).stations;
          for(let i=0;i<names.length;i+=pageSize)pages.push({line,offset:i,names:names.slice(i,i+pageSize),total:names.length});
        }
        const page=pages[Math.min(pages.length-1,Math.floor(plan.local*pages.length))];
        if(page){
          const x=mapWidth+20*u, available=rail-40*u;
          ctx.fillStyle=engine.routeColor(page.line,look);
          ctx.fillRect(x,32*u,available,4*u);
          label(page.line.name,x,60*u,25,theme.ink,available);
          label((get('metroLanguage').value==='kn'?'ನಿಲ್ದಾಣಗಳು':'Stations')+' · '+(page.offset+1)+'–'+(page.offset+page.names.length)+' / '+page.total,x,94*u,16,theme.soft,available);
          page.names.forEach((stop,i)=>{
            const y=(133+i*40)*u;
            const color=highlights.get(stop.id);
            if(color){
              ctx.fillStyle=color+'20';ctx.fillRect(x-6*u,y-15*u,available+12*u,30*u);
              ctx.fillStyle=color;ctx.fillRect(x-6*u,y-15*u,3*u,30*u);
            }
            label(arrivals.has(stop.id)?'●':String(page.offset+i+1).padStart(2,'0'),x,y,15,color||theme.soft,28*u);
            label(stopName(stop),x+35*u,y,19,theme.ink,available-35*u);
          });
        }
      }
      if(lines.some(line=>line.status && line.status!=='open'))label('Dashed lines are schematic',18*u,H-36*u,13,theme.soft);
    } else label(data?'Select a corridor or build a route.':'Loading Bengaluru Metro…',38*u,H*.46,24);
    label('© OpenStreetMap contributors · Vonter bmrcl-gtfs · Future corridor references in studio',18*u,H-15*u,12,theme.soft);
    ctx.restore();
  }

  function showSequenceOrder(){
    const lines=currentLines(), order=animated===null?lines.map((_,i)=>i):animated;
    for(const check of animatedList.querySelectorAll('input')){
      const index=order.indexOf(Number(check.value));
      check.closest('label').querySelector('.metro-order').textContent=sequential()&&index>=0 ? String(index+1) : '';
    }
  }

  function selectAnimated(values){
    animated=values;
    for(const check of animatedList.querySelectorAll('input'))check.checked=values===null||values.includes(Number(check.value));
    showSequenceOrder();remember();record();
  }
  animatedList.addEventListener('change',event=>{
    const index=Number(event.target.value);
    if(!Number.isInteger(index))return;
    const previous=animated===null?currentLines().map((_,i)=>i):animated;
    selectAnimated(event.target.checked?[...previous.filter(i=>i!==index),index]:previous.filter(i=>i!==index));
  });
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
  for(const id of fields)get(id).addEventListener('change',()=>{
    if(id==='metroTrainRoute'||id==='metroLanguage')refreshStops();
    showSequenceOrder();stageBackground();
    if(id==='metroLook')void prepareStreets().catch(()=>{});
    remember();record();
  });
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
  window.AviIndiaMetro={open,close,draw,duration:total,prepareExport:prepareStreets,async importText(source,signal){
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
