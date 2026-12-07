(() => {
  'use strict';
  const cell=.025, key=(x,y)=>x+','+y;
  let current, pending, layer, lastView='';

  function cells(bounds,visit){
    const [left,bottom,right,top]=bounds.map(n=>Math.floor(n/cell));
    for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++)visit(key(x,y));
  }

  async function load(){
    if(current)return current;
    if(!pending)pending=(async()=>{
      const response=await fetch('../../bengaluru-streets.json.gz?v=1');
      if(!response.ok)throw Error('The Bengaluru street map could not load.');
      const bytes=new Uint8Array(await response.arrayBuffer());
      const data=bytes[0]===31&&bytes[1]===139
        ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
        : JSON.parse(new TextDecoder().decode(bytes));
      if(!Array.isArray(data.geometry) || !data.geometry.length)throw Error('The Bengaluru street map is empty.');
      const index=new Map();
      for(const [kind,coords] of data.geometry){
        const points=[];
        let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity;
        for(let i=0;i<coords.length;i+=2){
          const x=coords[i]/100000,y=coords[i+1]/100000;
          left=Math.min(left,x);right=Math.max(right,x);
          bottom=Math.min(bottom,y);top=Math.max(top,y);
          points.push([x,y]);
        }
        const feature={kind,points,bounds:[left,bottom,right,top]};
        cells(feature.bounds,id=>{
          if(!index.has(id))index.set(id,[]);
          index.get(id).push(feature);
        });
      }
      current={bounds:data.bounds,index,
        places:data.places.sort((a,b)=>a[0]-b[0])};
      return current;
    })().finally(()=>{pending=null;});
    return pending;
  }

  function paint(ctx,map,bounds,scale,u,language){
    const [left,bottom,right,top]=bounds;
    const span=right-left;
    const groups=Array.from({length:7},()=>[]);
    const found=new Set();
    cells([Math.max(left,current.bounds[0]),Math.max(bottom,current.bounds[1]),
      Math.min(right,current.bounds[2]),Math.min(top,current.bounds[3])],id=>{
      for(const feature of current.index.get(id) || [])found.add(feature);
    });
    for(const feature of found){
      const [x,y,X,Y]=feature.bounds;
      if(right<x || top<y || left>X || bottom>Y || (span>.31 && feature.kind===4))continue;
      groups[feature.kind].push(feature.points);
    }
    ctx.save();
    ctx.fillStyle='#eef1e9';
    ctx.fillRect(0,0,map.width,map.height);
    ctx.lineJoin=ctx.lineCap='round';
    const drawGroup=(group,fill,stroke,width)=>{
      if(!group.length)return;
      ctx.beginPath();
      for(const points of group){
        points.forEach((point,i)=>{
          const [x,y]=map.point(point);
          if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        });
        if(fill)ctx.closePath();
      }
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      else{ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    };
    drawGroup(groups[6],'#dcead5');
    drawGroup(groups[5],'#b9dce8');
    const roadWidth=Math.min(2.2,Math.max(.6,scale/8500))*u;
    for(const kind of [4,3,2,1,0]){
      const w=(3.8-kind*.53)*roadWidth;
      drawGroup(groups[kind],null,kind<2?'#cbbba0':'#d6d9ce',w+1.15*u);
      drawGroup(groups[kind],null,kind<2?'#fff3d7':'#fcfcf8',w);
    }
    const boxes=[];
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3*u;
    for(const [kind,lng,lat,en,kn] of current.places){
      if(kind>(span>.35?1:span>.11?2:4))continue;
      const lon=lng/100000,lati=lat/100000;
      if(lon<left||lon>right||lati<bottom||lati>top)continue;
      const [x,y]=map.point([lon,lati]);
      const size=(kind===0?18:kind<3?13:11)*u;
      const name=language==='kn'&&kn?kn:en;
      ctx.font=(kind===0?'750 ':'550 ')+size+'px "Anek Kannada", system-ui, sans-serif';
      const w=ctx.measureText(name).width+20*u;
      if(x-w/2<12*u||x+w/2>map.width-12*u||y<12*u||y>map.height-45*u||
        boxes.some(b=>Math.abs(b.x-x)<(b.w+w)/2 && Math.abs(b.y-y)<size*2.3))continue;
      boxes.push({x,y,w});
      ctx.strokeStyle='#f6f8f2';ctx.strokeText(name,x,y);
      ctx.fillStyle=kind===0?'#4a5a58':'#627473';ctx.fillText(name,x,y);
      if(boxes.length>=48)break;
    }
    ctx.restore();
  }

  function draw(ctx,map,bounds,scale,u,language){
    if(!current)return false;
    layer ??= document.createElement('canvas');
    const width=Math.ceil(map.width),height=Math.ceil(map.height);
    const view=[width,height,language,...bounds.map(value=>value.toFixed(8))].join('|');
    if(lastView!==view){
      if(layer.width!==width || layer.height!==height){layer.width=width;layer.height=height;}
      paint(layer.getContext('2d'),map,bounds,scale,u,language);
      lastView=view;
    }
    ctx.drawImage(layer,0,0);
    return true;
  }

  window.AviMetroStreets={load,draw,get ready(){return Boolean(current);}};
})();
