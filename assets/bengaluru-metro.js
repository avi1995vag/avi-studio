(() => {
  'use strict';

  const colors = {Blue:'#3996ff',Orange:'#fa9549',Red:'#e85e5f',Concept:'#4bbbbb',Purple:'#ba79f7',Green:'#40c890',Yellow:'#f2bc43',Pink:'#f678a6'};
  const printColors = {Blue:'#165aae',Orange:'#a34c0c',Red:'#b62540',Concept:'#127376',Purple:'#7629ac',Green:'#00744e',Yellow:'#966000',Pink:'#b51858'};
  const themes = {
    streets:{bg:'#eef1e9',card:'#f6f8f2',ink:'#182934',accent:'#234e52',secondary:'#687d83',soft:'#526571',line:'#c4d1cd'},
    night:{bg:'#10141d',card:'#1a2331',ink:'#f3f5ff',accent:'#a9c0ff',secondary:'#ff967d',soft:'#b5c2d7',line:'#415775'},
    paper:{bg:'#faf5e9',card:'#ede6d8',ink:'#191d25',accent:'#34416e',secondary:'#a93429',soft:'#444958',line:'#a29a8e'},
    blueprint:{bg:'#0a2645',card:'#102f53',ink:'#e9f5ff',accent:'#66d6f5',secondary:'#ffb17b',soft:'#b9d9ed',line:'#32628a'},
  };

  function routeColor(line,look) {
    const color = line.color || line.name.split(' ')[0];
    return (look==='paper' || look==='streets' ? printColors : colors)[color] || colors.Concept;
  }

  async function load(root='./assets/') {
    const response = await fetch(root+'bengaluru-metro.json');
    if (!response.ok) throw Error('Bengaluru Metro data is unavailable.');
    const lines = await response.json();
    for (const line of lines) line.status='open';
    for (const line of lines) for (const stop of line.stops) {
      if (stop.id==='SGRC') stop.name='Tavarekere (S.G. Palya)';
    }
    const stations = new Map();
    for (const line of lines) {
      line.stops.forEach((stop,index)=>{
        const station = stations.get(stop.id) || {...stop,lines:[],terminalFor:[]};
        station.lines.push(line.name);
        if (!index || index === line.stops.length-1) station.terminalFor.push(line.name);
        stations.set(stop.id,station);
      });
    }
    return {lines,stations:[...stations.values()],features:[],names:new Map()};
  }

  const aliases = {
    'majestic':'KGWA','mg road':'MAGR','rv road':'RVR','kr puram':'KRAM','k r puram':'KRAM',
    'vidhana soudha':'VDSA','central college':'VSWA','hosahalli':'HSLI','nayandahalli':'NYHM',
    'whitefield':'WHTM','bommasandra':'BMSD','hebbagodi':'HBGI','konappana agrahara':'ECTN',
    'tavarekere':'SGRC','suddagunte palya':'SGRC','ksr railway station':'BRCS','mysuru road':'MYRD','sg palya':'SGRC','s g palya':'SGRC',
    'silk board':'SBJT','sampige road':'SPGD','kuvempu road':'KVPR',
  };
  const key = value=>String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();

  function matchStop(name,stations) {
    const query = key(name);
    if (!query) return [];
    const exact = stations.filter(stop=>[stop.id,stop.name,stop.kannada].some(value=>key(value)===query));
    if (exact.length) return exact;
    if (Object.hasOwn(aliases,query)) return stations.filter(stop=>stop.id===aliases[query]);
    // Match complete words only. For example, "Peenya" must not mean "Peenya Industry".
    return query.length<4 ? [] : stations.filter(stop=>(' '+key(stop.name)+' ').includes(' '+query+' '));
  }

  function nearestIndex(path,point) {
    let nearest = 0, minimum = Infinity;
    path.forEach(([x,y],index)=>{
      const distance = (x-point[0])**2 + (y-point[1])**2;
      if (distance<minimum) {minimum=distance;nearest=index;}
    });
    return nearest;
  }

  function verifyRoutes(raw,data) {
    let rows = raw.split(/\r?\n/).map((text,i)=>({text:text.trim(),row:i+1})).filter(x=>x.text);
    if (rows.length>1 && rows.every(({text})=>!/[|→,\t]/.test(text))) {
      rows=[{text:rows.map(x=>x.text).join(' | '),row:rows[0].row}];
    }
    const routes = [], errors = [];
    if (rows.length>8) return {routes,errors:['Use at most eight route rows.']};
    for (const {text,row} of rows) {
      const separator = text.includes('|') ? '|' : text.includes('→') ? '→' : text.includes('\t') ? '\t' : ',';
      const parts = text.split(separator).map(part=>part.trim());
      const named = data.lines.find(line=>key(parts[0]).replace(/ line$/,'')===key(line.name));
      if (named) parts.shift();
      const fail = reason=>errors.push('Row '+row+' · '+reason);
      if (parts.length<2 || parts.length>45 || parts.some(part=>!part)) {fail('Enter 2–45 stops, separated by |.');continue;}
      const matches = parts.map(name=>matchStop(name,data.stations));
      const invalid = matches.findIndex(stops=>stops.length!==1);
      if (invalid!==-1) {
        const candidates = matches[invalid];
        fail(candidates.length ? '“'+parts[invalid]+'” is ambiguous. Use '+candidates.slice(0,4).map(stop=>stop.name).join(' or ')+'.'
          : 'Station “'+parts[invalid]+'” was not found. Check the name or use a station code.');
        continue;
      }
      const ids = matches.map(([stop])=>stop.id);
      const candidates = (named ? [named] : data.lines).map(line=>({
        line,indexes:ids.map(id=>line.stops.findIndex(stop=>stop.id===id)),
      })).filter(({indexes})=>indexes.every(index=>index>=0));
      if (!candidates.length) {fail('These stops do not share '+(named ? 'the '+named.name+' Line.' : 'one corridor. Split journeys at interchange stations.'));continue;}
      const ordered = candidates.filter(({indexes})=>indexes.every((n,i)=>!i||n>indexes[i-1])||indexes.every((n,i)=>!i||n<indexes[i-1]));
      if (ordered.length!==1) {fail(ordered.length ? 'Choose a corridor by putting its name first.' : 'Put distinct stops in travel order along the corridor.');continue;}
      const {line,indexes} = ordered[0], first=indexes[0], last=indexes.at(-1);
      const from = nearestIndex(line.path,line.stops[first].point), to = nearestIndex(line.path,line.stops[last].point);
      if (from===to) {fail('The route geometry could not be matched.');continue;}
      const path = line.path.slice(Math.min(from,to),Math.max(from,to)+1);
      const stops = line.stops.slice(Math.min(first,last),Math.max(first,last)+1);
      routes.push({name:line.name,path:from<to ? path : path.reverse(),stops:first<last ? stops : stops.reverse(),selected:ids});
    }
    return {routes,errors};
  }

  function track(path) {
    const cumulative=[0];
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i], [a,b]=path[i-1];
      cumulative.push(cumulative[i-1]+Math.hypot((x-a)*Math.cos(y*Math.PI/180),y-b));
    }
    return {path,cumulative,length:cumulative.at(-1)};
  }

  function sampleTrack({path,cumulative,length},progress){
    const distance=Math.min(1,Math.max(0,progress))*length;
    let i=1;
    while(i<cumulative.length-1 && cumulative[i]<distance)i++;
    const start=path[i-1], end=path[i] || start;
    const t=(distance-cumulative[i-1])/(cumulative[i]-cumulative[i-1] || 1);
    return {point:[start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t],start,end,index:i};
  }

  function locateOnTrack(track,point){
    const aspect=Math.cos(point[1]*Math.PI/180);
    let best={distance:Infinity,fraction:0,point};
    for(let i=1;i<track.path.length;i++){
      const [ax,ay]=track.path[i-1], [bx,by]=track.path[i];
      const dx=(bx-ax)*aspect,dy=by-ay;
      const px=(point[0]-ax)*aspect,py=point[1]-ay;
      const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));
      const distance=Math.hypot(px-dx*t,py-dy*t);
      if(distance<best.distance)best={distance,point:[ax+(bx-ax)*t,ay+dy*t],
        fraction:(track.cumulative[i-1]+(track.cumulative[i]-track.cumulative[i-1])*t)/(track.length||1)};
    }
    return best;
  }

  function playback(progress,count,sequential,seconds=12){
    const slots=sequential?Math.max(1,count):1, outro=2/(slots*seconds+2);
    const playEnd=1-outro;
    const raw=Math.max(0,Math.min(slots,progress/playEnd*slots));
    const index=Math.min(slots-1,Math.floor(raw));
    const transition=Math.max(0,Math.min(1,(progress-playEnd)/outro*2));
    return {index,local:raw-index,overview:transition*transition*(3-2*transition),complete:progress>=playEnd,playEnd,slots};
  }

  function smoothPose(path,progress){
    const pose=sampleTrack(path,progress);
    const radius=Math.min(.025,.00075/(path.length||1));
    const before=sampleTrack(path,progress-radius).point,after=sampleTrack(path,progress+radius).point;
    const weight=Math.min(.24,Math.min(progress,1-progress)/(radius||1)*.24);
    return {...pose,start:before,end:after,point:pose.point.map((n,i)=>n*(1-2*weight)+(before[i]+after[i])*weight)};
  }

  function drawTrain(ctx,map,pose,color,theme,size=1,style='real') {
    const [x,y]=map.point(pose.point), [ax,ay]=map.point(pose.start), [bx,by]=map.point(pose.end);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(by-ay,bx-ax));
    ctx.scale(size,size);
    if(style==='marker'){
      ctx.beginPath();
      ctx.roundRect(-27,-12,54,24,9);
      ctx.fillStyle=theme.bg;ctx.fill();
      ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
      ctx.fillStyle=color;
      for(const windowX of [-18,-6,6,17])ctx.fillRect(windowX,-5,7,10);
    }else{
      const round=(x,y,w,h,r,fill)=>{
        ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
      };
      round(-66,-11,134,28,11,'#0a162840');
      round(-63,-8,126,16,7,'#162736');
      for(const [i,car] of [-62,-20,22].entries()){
        const radius=i===0?[11,3,3,11]:i===2?[3,11,11,3]:3;
        round(car,-13,39,26,radius,'#344555');
        round(car+1,-12,37,24,radius,'#d4dfe5');
        round(car+2,-10,35,20,radius,'#f4f7f8');
        ctx.fillStyle='#bac7ce';ctx.fillRect(car+4,-5,30,10);
        ctx.fillStyle='#eef3f5';ctx.fillRect(car+7,-3,24,4);
        for(const y of [-11,8]){
          round(car+4,y,30,3,1,color);
          for(const offset of [6,13,21,28])round(car+offset,y+1,4,2,1,'#243a4c');
        }
        for(const offset of [11,24]){
          ctx.fillStyle='#8d9ca6';ctx.fillRect(car+offset,-6,4,12);
          ctx.fillStyle='#dce6eb';ctx.fillRect(car+offset+1,-5,2,10);
        }
      }
      round(50,-9,10,18,4,color);
      round(54,-6,6,12,3,'#193144');
      round(58,-7,3,3,1,'#fdf4bb');round(58,4,3,3,1,'#fdf4bb');
      round(-61,-7,3,3,1,'#ef6c66');round(-61,4,3,3,1,'#ef6c66');
    }
    ctx.restore();
  }

  function journey(from,to,data,transferCost=4) {
    const stops = [from,to].map(name=>matchStop(name,data.stations));
    if (stops.some(row=>row.length!==1)) throw Error('Select two unambiguous operating stations.');
    const [start,finish] = stops.map(([stop])=>stop.id);
    if (start===finish) throw Error('Choose different stations.');
    const queue=[{id:start,line:null,segments:[],cost:0}], visited=new Set();
    while (queue.length) {
      queue.sort((a,b)=>a.cost-b.cost);
      const node=queue.shift(), state=node.id+'|'+(node.line||'');
      if (visited.has(state)) continue;
      visited.add(state);
      if (node.id===finish) return node.segments;
      for (const line of data.lines) {
        const index=line.stops.findIndex(stop=>stop.id===node.id);
        if (index<0) continue;
        for (const next of [line.stops[index-1],line.stops[index+1]].filter(Boolean)) {
          const last=node.segments.at(-1);
          const same=last?.name===line.name;
          const segments=same ? [...node.segments.slice(0,-1),{...last,to:next.id}] :
            [...node.segments,{name:line.name,from:node.id,to:next.id}];
          queue.push({id:next.id,line:line.name,segments,cost:node.cost+1+(node.line&&!same?transferCost:0)});
        }
      }
    }
    throw Error('No connection in the operating network.');
  }

  function bounds(lines) {
    const points = lines.flatMap(line=>line.path.concat(line.stops.map(stop=>stop.point)));
    const xs = points.map(point=>point[0]), ys = points.map(point=>point[1]);
    const west=Math.min(...xs), east=Math.max(...xs), south=Math.min(...ys), north=Math.max(...ys);
    const pad = Math.max(.025,Math.max(east-west,north-south)*.12);
    return [west-pad,east+pad,south-pad,north+pad];
  }

  function draw(ctx,map,theme,lines,stations,options) {
    ctx.fillStyle = theme.card;
    if (!options.fullCanvas) ctx.fillRect(map.x,map.y,map.width,map.height);
    if (options.look==='blueprint') {
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x=map.x+30;x<map.x+map.width;x+=48) {ctx.moveTo(x,map.y);ctx.lineTo(x,map.y+map.height);}
    for (let y=map.y+30;y<map.y+map.height;y+=48) {ctx.moveTo(map.x,y);ctx.lineTo(map.x+map.width,y);}
    ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (const line of lines) {
      ctx.beginPath();
      const pose=options.poses?.get(line);
      const points=pose && options.reveal && (!options.animated || options.animated.has(line)) ? [...line.path.slice(0,pose.index),pose.point] : line.path;
      points.forEach((p,index)=>index ? ctx.lineTo(...map.point(p)) : ctx.moveTo(...map.point(p)));
      ctx.lineWidth = 16*(options.unit || 1);
      ctx.strokeStyle = theme.bg;
      ctx.stroke();
      ctx.lineWidth = 9*(options.unit || 1);
      ctx.strokeStyle = routeColor(line,options.look);
      if (line.status && line.status!=='open') ctx.setLineDash(line.status==='proposed'||line.status==='concept' ? [4,9] : [13,9]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const groups=lines.map(line=>options.stopGroups?.get(line)||line.stops);
    const visibleIds = new Set(groups.flatMap(stops=>stops.map(stop=>stop.id)));
    const markedIds = new Set(lines.flatMap((line,i)=>line.selected || [groups[i][0]?.id,groups[i].at(-1)?.id]));
    const visible = stations.filter(stop=>visibleIds.has(stop.id));
    const important = stop=>markedIds.has(stop.id) || (!options.custom && (stop.lines?.length || 0)>1);
    for (const stop of visible) {
      const [x,y] = map.point(stop.point);
      const highlighted=options.highlights?.get(stop.id);
      if(highlighted){
        const u=options.unit || 1;
        ctx.beginPath();ctx.arc(x,y,19*u,0,Math.PI*2);
        ctx.fillStyle=highlighted+'30';ctx.fill();
        ctx.beginPath();ctx.arc(x,y,12*u,0,Math.PI*2);
        ctx.strokeStyle=highlighted;ctx.lineWidth=3*u;ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x,y,(important(stop) ? 8 : 3.8)*(options.unit || 1),0,Math.PI*2);
      ctx.fillStyle = highlighted || theme.ink;
      ctx.fill();
      ctx.strokeStyle = theme.bg;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (options.train) lines.filter(line=>!line.status || line.status==='open' || line.status==='concept').forEach((line,i)=>{
      if(options.trains ? !options.trains.has(line):options.animated && !options.animated.has(line))return;
      const pose=options.poses?.get(line) || sampleTrack(track(line.path),options.progress==null ? .24+(i%4)*.17 : .04+.92*((options.progress+i*.13)%1));
      drawTrain(ctx,map,options.vehiclePoses?.get(line)||pose,routeColor(line,options.look),theme,(options.unit || 1)*(options.trainScale || 1),options.trainStyle);
    });
    return visible.filter(stop=>options.highlights?.has(stop.id) || options.labels==='all' || (options.labels!=='off' && important(stop)))
      .sort((a,b)=>Number(options.highlights?.has(b.id)||false)-Number(options.highlights?.has(a.id)||false) || Number(important(b))-Number(important(a)))
      .map(stop=>{
        const [x,y] = map.point(stop.point);
        const label = options.language==='kn' && stop.kannada ? stop.kannada : stop.name;
        return {id:stop.id,label,x,y:y-15,color:options.highlights?.get(stop.id)};
      });
  }

  self.AviBengaluruMetro = {load,bounds,draw,track,sampleTrack,smoothPose,locateOnTrack,playback,verifyRoutes,journey,matchStop,routeColor,themes,colors,printColors};
})();
