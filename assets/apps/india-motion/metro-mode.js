(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const engine=window.AviBengaluruMetro;
  const panel=get('metroPanel'), list=get('metroCorridors'), input=get('metroStops'), info=get('metroInfo');
  const storeKey='avi_india_motion_metro_v1';
  let data, allLines=[], routes=[], loading, active=false, request=0, selection=[], appliedText='';
  const placeCache=new Map(), operatingStations=new Map();
  const region=([lon,lat])=>lon>=77.27 && lon<=78.08 && lat>=12.62 && lat<=13.40;
  const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();

  function remember(){
    try {localStorage.setItem(storeKey,JSON.stringify({selection,routeText:appliedText,routeType:get('metroRouteType').value,look:get('metroLook').value,language:get('metroLanguage').value}));} catch {}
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
    get('metroRouteType').value=saved.routeType==='concept'?'concept':'operating';
    if(typeof saved.routeText==='string') input.value=saved.routeText.slice(0,12000);
    else {
      try {
        const old=JSON.parse(parent.localStorage.getItem('app_mapGraphic'));
        if(typeof old?.mapMetroApplied==='string') input.value=old.mapMetroApplied.slice(0,12000);
      } catch {}
    }
    if(input.value.trim()) await build();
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
    ++request;selection=names;routes=[];appliedText='';
    for(const check of list.querySelectorAll('input'))check.checked=names.includes(check.value);
    report(''); remember();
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
    const key=normalize(value);
    if(placeCache.has(key))return placeCache.get(key);
    const query=new URLSearchParams({q:value+', Bengaluru',limit:'8',bbox:'77.27,12.62,78.08,13.40'});
    let response;
    try {response=await fetch('https://photon.komoot.io/api/?'+query,{signal:AbortSignal.timeout(7000)});}
    catch {throw Error('Place lookup is unavailable. Enter “'+value+' @ latitude, longitude”.');}
    if(!response.ok)throw Error('Place lookup is unavailable. Use coordinates for “'+value+'”.');
    const {features=[]}=await response.json();
    const matches=features.filter(x=>Array.isArray(x.geometry?.coordinates)&&region(x.geometry.coordinates)&&
      normalize(x.properties?.name || '')===key && !['house','street'].includes(x.properties?.type));
    if(!matches.length)throw Error('No exact Bengaluru match for “'+value+'”. Use the full name or coordinates.');
    const point=matches[0].geometry.coordinates;
    if(matches.some(x=>Math.hypot(x.geometry.coordinates[0]-point[0],x.geometry.coordinates[1]-point[1])>.008)){
      throw Error('Multiple Bengaluru matches for “'+value+'”. Add coordinates to select the right location.');
    }
    const stop={id:'place:'+key,name:matches[0].properties.name,point,lines:[]};
    placeCache.set(key,stop);
    return stop;
  }

  async function build(){
    if(!data)return;
    const ticket=++request, source=input.value.trim();
    if(!source){report('Enter at least two stops.');return;}
    const draftMode=get('metroRouteType').value==='concept';
    const rows=source.split(/\r?\n/).map(row=>row.trim()).filter(Boolean);
    const draftRows=draftMode && rows.every(row=>!row.includes('|')) ? [rows.join(' | ')] : rows;
    const regular=draftMode ? [] : rows.filter(row=>!/^concept\s*\|/i.test(row));
    const custom=draftMode ? draftRows.map(row=>/^concept\s*\|/i.test(row)?row:'Concept | '+row) : rows.filter(row=>/^concept\s*\|/i.test(row));
    if(custom.length+regular.filter(row=>row.includes('|')).length>8){report('Use up to eight route rows.');return;}
    const checked=engine.verifyRoutes(regular.join('\n'),data);
    const next=checked.routes;
    const errors=checked.errors;
    if(errors.length){report(errors.join('\n')+'\nFor new alignments, start the row with Concept |.');return;}
    try {
      if(custom.length)report('Resolving Bengaluru places…');
      for(const row of custom){
        const parts=row.split('|').slice(1).map(x=>x.trim());
        if(parts.length<2 || parts.length>15 || parts.some(x=>!x))throw Error('Each concept needs 2–15 place names.');
        const stops=[];
        for(const value of parts){if(ticket!==request)return;stops.push(await resolvePlace(value));}
        if(new Set(stops.map(stop=>stop.id)).size!==stops.length)throw Error('Use distinct places along each concept route.');
        next.push({name:'Concept '+(next.filter(line=>line.status==='concept').length+1),status:'concept',stops,path:stops.map(stop=>stop.point),selected:stops.map(stop=>stop.id)});
      }
      if(ticket!==request)return;
      routes=next;appliedText=source;
      remember();
      report(next.length+' route'+(next.length===1?'':'s')+' fitted.'+(custom.length?' Concept paths are schematic.':' Stops matched to operating tracks.'));
    } catch(error){if(ticket===request)report(error.message);}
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
      appliedText=segments.map(x=>x.name+' | '+x.from+' | '+x.to).join('\n');
      input.value=appliedText;
      remember();
      const transfers=segments.slice(0,-1).map(x=>data.stations.find(stop=>stop.id===x.to).name);
      report(segments.map(x=>x.name).join(' → ')+' · '+(transfers.length?'Transfer at '+transfers.join(', '):'Direct route'));
    } catch(error){report(error.message);}
  }

  function draw(ctx,W,H,progress){
    const look=get('metroLook').value,theme=engine.themes[look];
    const lines=routes.length?routes:allLines.filter(line=>selection.includes(line.name));
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle=theme.bg;ctx.fillRect(0,0,W,H);
    const u=Math.min(W,H)/900;
    const label=(value,x,y,size,color=theme.ink,max=W-x-28*u)=>{
      ctx.font='700 '+size*u+'px "Anek Kannada", system-ui, sans-serif';
      ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText(value,x,y,max);
    };
    label('BENGALURU TRANSIT',38*u,37*u,19,theme.accent);
    label(get('metroTitle').value || 'Namma Metro',38*u,89*u,52);
    if(lines.length){
      const [west,east,south,north]=engine.bounds(lines);
      const aspect=Math.cos((south+north)*Math.PI/360);
      const width=W-110*u,height=H-276*u;
      const scale=Math.min(width/((east-west)*aspect),height/(north-south));
      const w=(east-west)*scale*aspect,h=(north-south)*scale;
      const x=(W-w)/2,y=118*u+(height-h)/2;
      const map={x,y,width:w,height:h,point:([lon,lat])=>[x+(lon-west)*scale*aspect,y+(north-lat)*scale]};
      const stations=[...new Map(lines.flatMap(line=>line.stops).map(stop=>[stop.id,operatingStations.get(stop.id)||stop])).values()];
      const labels=engine.draw(ctx,map,theme,lines,stations,{look,train:get('metroTrain').checked,progress,
        language:get('metroLanguage').value,labels:get('metroLabels').value,custom:routes.length>0});
      const placed=[];
      for(const item of labels){
        const size=19*u;
        ctx.font='700 '+size+'px "Anek Kannada", system-ui, sans-serif';
        const width=Math.min(240*u,ctx.measureText(item.label).width)+12*u;
        for(const offset of [[8,-14],[-width-8,-14],[8,14],[-width-8,14]]){
          const left=item.x+offset[0],top=item.y+15+offset[1]*u;
          if(left<10*u || left+width>W-10*u || top<116*u || top+24*u>H-120*u ||
            placed.some(box=>left<box.x+box.w+4*u&&left+width+4*u>box.x&&top<box.y+26*u&&top+26*u>box.y))continue;
          ctx.fillStyle=theme.bg;ctx.fillRect(left,top,width,24*u);
          label(item.label,left+6*u,top+12*u,19,theme.ink,width-12*u);
          placed.push({x:left,y:top,w:width});break;
        }
      }
      const legend=[...new Map(lines.map(line=>[line.name,line])).values()];
      const columns=W/H>=1.25?5:3, cell=(W-76*u)/columns, rowCount=Math.ceil(legend.length/columns);
      const legendTop=H-55*u-rowCount*27*u;
      legend.forEach((line,i)=>{
        const lx=38*u+i%columns*cell,ly=legendTop+Math.floor(i/columns)*27*u;
        ctx.fillStyle=engine.routeColor(line,look);ctx.fillRect(lx,ly-4*u,17*u,8*u);
        label(line.name,lx+23*u,ly,15,theme.ink,cell-29*u);
      });
      if(lines.some(line=>line.status && line.status!=='open'))label('Dashed routes are schematic: future corridors or custom concepts',38*u,H-43*u,15,theme.soft);
    } else label(data?'Select a corridor or build a route.':'Loading Bengaluru Metro…',38*u,H*.46,24);
    label('© OpenStreetMap contributors · Vonter bmrcl-gtfs · Future corridor references in studio',38*u,H-20*u,14,theme.soft);
    ctx.restore();
  }

  list.addEventListener('change',()=>pick(Array.from(list.querySelectorAll('input:checked'),x=>x.value)));
  get('metroOperating').addEventListener('click',()=>{if(data)pick(data.lines.map(x=>x.name));});
  get('metroAll').addEventListener('click',()=>{if(data)pick(allLines.map(x=>x.name));});
  get('metroFit').addEventListener('click',build);
  get('metroJourney').addEventListener('click',findJourney);
  input.addEventListener('input',event=>{++request;if(event.inputType==='insertFromPaste')void build();});
  get('metroExample').addEventListener('click',()=>{
    get('metroRouteType').value='operating';
    input.value='Purple | Whitefield | Indiranagar | Majestic\nGreen | Majestic | Jayanagar | RV Road\nYellow | RV Road | Silk Board | Bommasandra';
    void build();
  });
  for(const id of ['metroLook','metroLanguage'])get(id).addEventListener('change',remember);
  window.AviIndiaMetro={open,close,draw,get active(){return active;}};
})();
