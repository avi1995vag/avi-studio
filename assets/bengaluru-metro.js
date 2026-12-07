(() => {
  'use strict';

  const colors = {Purple:'#ba79f7',Green:'#40c890',Yellow:'#f2bc43',Pink:'#f678a6'};
  const printColors = {Purple:'#7629ac',Green:'#00744e',Yellow:'#966000',Pink:'#b51858'};
  const themes = {
    night:{bg:'#10141d',card:'#1a2331',ink:'#f3f5ff',accent:'#a9c0ff',secondary:'#ff967d',soft:'#b5c2d7',line:'#415775'},
    paper:{bg:'#faf5e9',card:'#ede6d8',ink:'#191d25',accent:'#34416e',secondary:'#a93429',soft:'#444958',line:'#a29a8e'},
    blueprint:{bg:'#0a2645',card:'#102f53',ink:'#e9f5ff',accent:'#66d6f5',secondary:'#ffb17b',soft:'#b9d9ed',line:'#32628a'},
  };

  async function load() {
    const response = await fetch('./assets/bengaluru-metro.json');
    if (!response.ok) throw Error('Bengaluru Metro data is unavailable.');
    const lines = await response.json();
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

  function bounds(lines) {
    const points = lines.flatMap(line=>line.path.concat(line.stops.map(stop=>stop.point)));
    const xs = points.map(point=>point[0]), ys = points.map(point=>point[1]);
    const west=Math.min(...xs), east=Math.max(...xs), south=Math.min(...ys), north=Math.max(...ys);
    const pad = Math.max(.025,Math.max(east-west,north-south)*.12);
    return [west-pad,east+pad,south-pad,north+pad];
  }

  function draw(ctx,map,theme,lines,stations,options) {
    const lookup = options.look==='paper' ? printColors : colors;
    ctx.fillStyle = theme.card;
    ctx.fillRect(map.x,map.y,map.width,map.height);
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x=map.x+30;x<map.x+map.width;x+=48) {ctx.moveTo(x,map.y);ctx.lineTo(x,map.y+map.height);}
    for (let y=map.y+30;y<map.y+map.height;y+=48) {ctx.moveTo(map.x,y);ctx.lineTo(map.x+map.width,y);}
    ctx.stroke();
    ctx.lineCap = 'round';
    for (const line of lines) {
      ctx.beginPath();
      line.path.forEach((p,index)=>index ? ctx.lineTo(...map.point(p)) : ctx.moveTo(...map.point(p)));
      ctx.lineWidth = 16;
      ctx.strokeStyle = theme.bg;
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.strokeStyle = lookup[line.name];
      ctx.stroke();
    }
    const lineNames = new Set(lines.map(line=>line.name));
    const visible = stations.filter(stop=>stop.lines.some(line=>lineNames.has(line)));
    const important = stop=>stop.lines.length>1 || stop.terminalFor.some(line=>lineNames.has(line));
    for (const stop of visible) {
      const [x,y] = map.point(stop.point);
      ctx.beginPath();
      ctx.arc(x,y,important(stop) ? 8 : 3.8,0,Math.PI*2);
      ctx.fillStyle = theme.ink;
      ctx.fill();
      ctx.strokeStyle = theme.bg;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (options.labels==='off') return [];
    return visible.filter(stop=>options.labels==='all' || important(stop))
      .sort((a,b)=>Number(important(b))-Number(important(a)))
      .map(stop=>{
        const [x,y] = map.point(stop.point);
        const label = options.language==='kn' && stop.kannada ? stop.kannada : stop.name;
        return {id:stop.id,label,x,y:y-15};
      });
  }

  self.AviBengaluruMetro = {load,bounds,draw,themes,colors,printColors};
})();
