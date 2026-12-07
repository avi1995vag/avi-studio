(() => {
  'use strict';

  const get = id=>document.getElementById(id);
  const canvas = get('posterCanvas');
  const layer = get('posterPlaceLayer');
  const hint = get('posterDropHint');
  const past=[],future=[];
  let editing=false, historyFrame, baseline, restoring=false, rendering=null;
  const templateAreas=new Map();

  function historyButtons(){
    get('posterUndo').disabled=!past.length;
    get('posterRedo').disabled=!future.length;
  }
  function snapshot(frame){
    return {
      frame:structuredClone(frame),
      image:posterImageCache[frame.cacheKey || frame.id],
      layerImages:frame.posterImages?.map(asset=>imageCache.get(asset)) || [],
    };
  }
  function capture(frame){
    if(restoring || drag || frame!==posterSlide)return;
    const next=snapshot(frame);
    if(historyFrame!==frame){
      historyFrame=frame;past.length=0;future.length=0;
    }else if(baseline && baseline.image===next.image && JSON.stringify(baseline.frame)===JSON.stringify(next.frame))return;
    else if(baseline){
      past.push(baseline);
      if(past.length>35)past.shift();
      future.length=0;
    }
    baseline=next;
    historyButtons();
  }
  function restore(from,to){
    if(!posterSlide || !from.length || drag)return;
    to.push(baseline);
    const next=from.pop(),frame=posterSlide;
    restoring=true;
    try{
      for(const key of Object.keys(frame))delete frame[key];
      Object.assign(frame,structuredClone(next.frame));
      frame.posterImages?.forEach((asset,i)=>{
        if(next.layerImages[i])imageCache.set(asset,next.layerImages[i]);
      });
      const key=frame.cacheKey || frame.id;
      if(next.image)posterImageCache[key]=next.image;
      else delete posterImageCache[key];
      const preview=get('posterImgPreview');
      preview.hidden=!next.image;
      if(next.image)preview.src=next.image.src;
      else preview.removeAttribute('src');
      ++pendingDrop;
      ++posterPhotoAttempt;
      openPosterEditor();
      syncLayerControls();
      redraw();
      baseline=snapshot(frame);
    }finally{restoring=false;historyButtons();}
  }

  function beginTemplate(frame,ctx){
    rendering=frame===posterSlide && frame.layout!=='freeform'?{frame,ctx}:null;
    templateAreas.clear();
  }

  function locateText(ctx,value,x,y,w,h){
    if(!rendering || rendering.ctx!==ctx || !value)return {x,y};
    const {frame}=rendering;
    const key=value===frame.title?'title':value===frame.body?'body':'';
    if(!key)return {x,y};
    const position=frame.templatePositions?.[frame.layout]?.[key];
    const px=position?.x ?? x,py=position?.y ?? y;
    if(!templateAreas.has(key))templateAreas.set(key,{key,x:px,y:py,w,h});
    return {x:px,y:py};
  }
  const initial = {title:{x:68,y:95},photo:{x:68,y:376},body:{x:68,y:1010},date:{x:710,y:720}};
  const imageCache = new WeakMap();
  const layerSize = get('posterLayerSize'), removeLayer = get('posterRemoveLayer'), dateInput = get('posterCalendarDate');
  const MAX_IMAGES = 6;
  const extraIndex = key=>key.startsWith('image:') ? Number(key.slice(6)) : -1;
  const extras = ()=>posterSlide?.posterImages || [];

  function layerPosition(frame,key) {
    if (extraIndex(key)>=0) return frame.posterImages[extraIndex(key)];
    if (frame.layout!=='freeform' && (key==='title'||key==='body'))return templateAreas.get(key);
    return frame.placement?.[key] || initial[key];
  }

  function syncLayerControls() {
    const selected = layer.value;
    const options = posterSlide?.layout==='freeform' ? [['title','Headline'],['body','Body text'],['photo','Main photo']] : [];
    if(editing && posterSlide?.layout!=='freeform')for(const key of templateAreas.keys())options.push([key,key==='title'?'Headline':'Body text']);
    extras().forEach((_,i)=>options.push(['image:'+i,'Image '+(i+1)]));
    if (posterSlide?.posterDate) options.push(['date','Calendar date']);
    layer.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
    layer.value = options.some(([key])=>key===selected) ? selected : options[0]?.[0] || '';
    const image = extras()[extraIndex(layer.value)];
    const calendar = layer.value==='date' && posterSlide?.posterDate;
    layerSize.disabled = removeLayer.disabled = !image && !calendar;
    layer.disabled = !options.length;
    document.querySelectorAll('[data-poster-move]').forEach(button=>{button.disabled=!options.length;});
    layerSize.value = image?.size || calendar?.size || 100;
    dateInput.value = posterSlide?.posterDate?.value || '';
  }

  function drawDate(ctx,frame,theme,titleFont,box) {
    const value = new Date(frame.posterDate.value+'T12:00:00Z');
    if (!Number.isFinite(value.getTime())) return;
    const locale = frame._lang==='Kannada' || frame._lang==='Bilingual' ? 'kn-IN' : 'en-IN';
    const month = new Intl.DateTimeFormat(locale,{month:'long',timeZone:'UTC'}).format(value);
    const weekday = new Intl.DateTimeFormat(locale,{weekday:'long',timeZone:'UTC'}).format(value);
    const {x,y,w,h} = box;
    const scale = w/294;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.fillStyle=theme.panel;
    ctx.beginPath();ctx.roundRect(0,0,294,h/scale,24);ctx.fill();
    ctx.fillStyle=frame.accentColor || theme.accent;
    ctx.beginPath();ctx.roundRect(0,0,294,63,[24,24,0,0]);ctx.fill();
    ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font='800 29px '+titleFont;ctx.fillStyle=theme.bg;ctx.fillText(month,147,34,260);
    ctx.fillStyle=theme.text;
    ctx.font='900 128px '+titleFont;ctx.fillText(String(value.getUTCDate()).padStart(2,'0'),147,146);
    ctx.font='700 24px '+titleFont;ctx.fillText(weekday+' · '+value.getUTCFullYear(),147,237,252);
    ctx.restore();
  }
  let areas = [];
  let drag = null;
  let pendingDrop = 0;
  let lastFrame = null, lastLayout = null, lastLayerKeys = '';

  function draw(ctx,frame,theme,image,titleFont) {
    const at = key=>layerPosition(frame,key);
    const boxes = frame.layout!=='freeform' && editing ? [...templateAreas.values()] : [];
    rendering=null;
    const freeform = frame.layout==='freeform';
    if (freeform && image) {
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      const {x,y} = at('photo');
      const scale = Math.min(944/width,586/height);
      const w = width*scale, h = height*scale;
      drawImgCover(ctx,image,x,y,w,h,frame);
      boxes.push({key:'photo',x,y,w,h});
    }
    for (const [index,asset] of (frame.posterImages || []).entries()) {
      const extra = imageCache.get(asset);
      if (!extra?.naturalWidth) continue;
      const {x,y}=asset;
      const max=360*asset.size/100;
      const scale=max/Math.max(extra.naturalWidth,extra.naturalHeight);
      const w=extra.naturalWidth*scale, h=extra.naturalHeight*scale;
      ctx.drawImage(extra,x,y,w,h);
      boxes.push({key:'image:'+index,x,y,w,h});
    }
    if (freeform) for (const [key,height,size,weight,color] of [
      ['title',267,84,800,frame.titleColor || theme.text],
      ['body',272,44,500,frame.bodyColor || theme.sub],
    ]) {
      const {x,y} = at(key);
      const width = 944;
      const used = creativeText(ctx,frame[key],{x,y,width,height,size:Math.round(size*(frame[key+'Size'] || 1))},titleFont,weight,color);
      if (used) boxes.push({key,x,y,w:width,h:used});
    }
    if (frame.posterDate) {
      const {x,y}=at('date');
      const size=frame.posterDate.size/100;
      const box={key:'date',x,y,w:294*size,h:271*size};
      drawDate(ctx,frame,theme,titleFont,box);
      boxes.push(box);
    }
    if (frame===posterSlide) {
      areas = boxes;
      const keys=boxes.map(box=>box.key).join(',');
      if(lastFrame!==frame || lastLayout!==frame.layout || lastLayerKeys!==keys){
        lastFrame=frame;lastLayout=frame.layout;lastLayerKeys=keys;syncLayerControls();
      }
      canvas.dataset.layers=String(boxes.length>0);
    }
  }

  function redraw() {
    drawSlideOnCanvas(canvas,posterSlide,0,get('posterLang').value);
  }

  function ensurePoster() {
    if (!posterSlide) commitPoster({title:'',body:''},getPosterSettings(),null);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*canvas.width/rect.width,y:(event.clientY-rect.top)*canvas.height/rect.height};
  }

  function place(key,x,y) {
    const clamp = (value,limit)=>Math.round(Math.min(limit-36,Math.max(0,value)));
    const position={x:clamp(x,canvas.width),y:clamp(y,canvas.height)};
    if (extraIndex(key)>=0) Object.assign(extras()[extraIndex(key)],position);
    else if(posterSlide.layout!=='freeform' && (key==='title'||key==='body')){
      posterSlide.templatePositions ??= {};
      posterSlide.templatePositions[posterSlide.layout] ??= {};
      posterSlide.templatePositions[posterSlide.layout][key]=position;
    }else {
      posterSlide.placement ??= {};
      posterSlide.placement[key] = position;
    }
  }

  get('posterFreeform').addEventListener('click',()=>{
    ensurePoster();
    editing=!editing;
    get('posterFreeform').setAttribute('aria-pressed',String(editing));
    redraw();
    syncLayerControls();
    hint.textContent=editing?'Drag text and images on this template.':'Freeform editing closed.';
  });
  document.querySelectorAll('[data-poster-move]').forEach(button=>button.addEventListener('click',()=>{
    if (!posterSlide || !layer.value) return;
    const key = layer.value;
    const position=layerPosition(posterSlide,key);
    if(!position)return;
    const {x,y}=position;
    const [dx,dy] = {left:[-16,0],up:[0,-16],down:[0,16],right:[16,0]}[button.dataset.posterMove];
    place(key,x+dx,y+dy);
    redraw();
  }));

  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0 || drag || !posterSlide) return;
    const start = point(event);
    const hit = [...areas].reverse().find(({x,y,w,h})=>start.x>=x && start.x<=x+w && start.y>=y && start.y<=y+h);
    if (!hit) return;
    layer.value = hit.key;
    syncLayerControls();
    drag = {frame:posterSlide,hit,start,pointer:event.pointerId};
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.placing = 'true';
  });
  canvas.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.pointer || posterSlide!==drag.frame) return;
    const next = point(event);
    place(drag.hit.key,drag.hit.x+next.x-drag.start.x,drag.hit.y+next.y-drag.start.y);
    redraw();
  });
  canvas.addEventListener('lostpointercapture',()=>{
    const moved=drag;
    drag = null;
    delete canvas.dataset.placing;
    if(moved && moved.frame===posterSlide)capture(posterSlide);
  });

  const accepts = event=>Array.from(event.dataTransfer?.types || []).some(type=>type==='Files' || type==='text/plain');
  canvas.addEventListener('dragover',event=>{
    if (!accepts(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    canvas.classList.add('poster-drop-active');
  });
  canvas.addEventListener('dragleave',()=>canvas.classList.remove('poster-drop-active'));
  canvas.addEventListener('drop',async event=>{
    canvas.classList.remove('poster-drop-active');
    if (!accepts(event)) return;
    event.preventDefault();
    ++pendingDrop;
    const files = Array.from(event.dataTransfer.files);
    if (files.length) {
      await addImages(files,point(event));
      return;
    }
    const text = event.dataTransfer.getData('text/plain').trim();
    if (!text) return;
    const drop=point(event);
    const key = layer.value==='body' ? 'body' : 'title';
    ensurePoster();
    posterSlide[key] = text.slice(0,4000);
    if (posterSlide.layout==='freeform' || (editing && templateAreas.has(key))) place(key,drop.x,drop.y);
    openPosterEditor();
    redraw();
    hint.textContent = key==='title' ? 'Headline placed.' : 'Body text placed.';
  });

  async function addImages(files,drop) {
    const attempt = ++pendingDrop, original=posterSlide;
    const available=MAX_IMAGES-extras().length;
    if (!available) {hint.textContent='Remove an image layer before adding another. The limit is six extra images.';return;}
    const items=files.slice(0,available);
    const decoded=await Promise.all(items.map(async file=>{
      if (file.size>15_000_000 || !/^(image\/(jpeg|png|webp))?$/.test(file.type)) return null;
      try {return await decodePosterUpload(file);} catch {return null;}
    }));
    if (attempt!==pendingDrop || original!==posterSlide) return;
    const ready=decoded.filter(Boolean);
    if (!ready.length) {hint.textContent='Choose JPEG, PNG, or WebP images under 15 MB.';return;}
    ensurePoster();
    posterSlide.posterImages ??= [];
    ready.forEach((image,i)=>{
      const index=extras().length;
      const asset={src:embedImage(image),size:100,x:0,y:0};
      imageCache.set(asset,image);
      extras().push(asset);
      place('image:'+index,drop ? drop.x+i*38 : 68+(index%2)*395,drop ? drop.y+i*38 : 385+Math.floor(index/2)*245);
    });
    layer.value='title';
    syncLayerControls();
    layer.value='image:'+(extras().length-1);
    syncLayerControls();
    redraw();
    hint.textContent=ready.length+' '+(ready.length===1?'image added.':'images added.')+
      (ready.length<files.length?' Some files exceeded the format, size, or layer limit.':' Drag images to arrange them.');
  }

  get('posterAddImages').addEventListener('change',event=>{
    const files=Array.from(event.target.files);
    event.target.value='';
    if (files.length) void addImages(files);
  });
  get('posterAddDate').addEventListener('click',()=>{
    const value=dateInput.value;
    if (!value || !dateInput.validity.valid || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      hint.textContent='Choose a calendar date first.';
      dateInput.focus();
      return;
    }
    ensurePoster();
    posterSlide.posterDate={value,size:posterSlide.posterDate?.size || 100};
    syncLayerControls();
    layer.value='date';
    syncLayerControls();
    redraw();
    hint.textContent='Calendar date added. Drag it anywhere on the poster.';
  });
  layer.addEventListener('change',syncLayerControls);
  layerSize.addEventListener('input',()=>{
    const item=layer.value==='date' ? posterSlide?.posterDate : extras()[extraIndex(layer.value)];
    if (!item) return;
    item.size=Number(layerSize.value);
    redraw();
  });
  removeLayer.addEventListener('click',()=>{
    if (layer.value==='date') delete posterSlide.posterDate;
    else if (extraIndex(layer.value)>=0) extras().splice(extraIndex(layer.value),1);
    syncLayerControls();
    redraw();
  });

  async function loadImages(frame) {
    await Promise.all((frame?.posterImages || []).map(async asset=>{
      const image=await loadImg(asset.src,null,4000).catch(()=>null);
      if (image) imageCache.set(asset,image);
    }));
  }

  get('posterUndo').onclick=()=>restore(past,future);
  get('posterRedo').onclick=()=>restore(future,past);
  document.addEventListener('keydown',event=>{
    if(currentMode!=='poster' || !(event.ctrlKey||event.metaKey) || event.altKey ||
      event.target.closest?.('input,textarea,select,[contenteditable],dialog'))return;
    const key=event.key.toLowerCase();
    if(key!=='z'&&key!=='y')return;
    const redo=key==='y'||event.shiftKey;
    if(!(redo?future:past).length)return;
    event.preventDefault();
    if(redo)restore(future,past);else restore(past,future);
  });
  window.AviPosterPlacement = {draw,loadImages,syncLayerControls,beginTemplate,locateText,capture};
  syncLayerControls();
})();
