(() => {
  'use strict';

  const get = id=>document.getElementById(id);
  const canvas = get('posterCanvas');
  const layer = get('posterPlaceLayer');
  const hint = get('posterDropHint');
  const initial = {title:{x:68,y:95},photo:{x:68,y:376},body:{x:68,y:1010}};
  let areas = [];
  let drag = null;
  let pendingDrop = 0;

  function draw(ctx,frame,theme,image,titleFont) {
    const at = key=>frame.placement?.[key] || initial[key];
    const boxes = [];
    if (image) {
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      const {x,y} = at('photo');
      const scale = Math.min(944/width,586/height);
      const w = width*scale, h = height*scale;
      drawImgCover(ctx,image,x,y,w,h,frame);
      boxes.push({key:'photo',x,y,w,h});
    }
    for (const [key,height,size,weight,color] of [
      ['title',267,84,800,frame.titleColor || theme.text],
      ['body',272,44,500,frame.bodyColor || theme.sub],
    ]) {
      const {x,y} = at(key);
      const width = 944;
      const used = creativeText(ctx,frame[key],{x,y,width,height,size:Math.round(size*(frame[key+'Size'] || 1))},titleFont,weight,color);
      if (used) boxes.push({key,x,y,w:width,h:used});
    }
    if (frame===posterSlide) areas = boxes;
  }

  function redraw() {
    drawSlideOnCanvas(canvas,posterSlide,0,get('posterLang').value);
  }

  function useFreeform() {
    if (!posterSlide) commitPoster({title:'',body:''},{...getPosterSettings(),layout:'freeform'},null);
    else if (posterSlide.layout!=='freeform') switchPosterLayout('freeform');
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*canvas.width/rect.width,y:(event.clientY-rect.top)*canvas.height/rect.height};
  }

  function place(key,x,y) {
    const clamp = (value,limit)=>Math.round(Math.min(limit-36,Math.max(0,value)));
    posterSlide.placement ??= {};
    posterSlide.placement[key] = {x:clamp(x,canvas.width),y:clamp(y,canvas.height)};
  }

  get('posterFreeform').addEventListener('click',()=>{
    useFreeform();
    hint.textContent = 'Freeform layout active. Drag a visible layer, or select it and use the arrow buttons.';
  });
  document.querySelectorAll('[data-poster-move]').forEach(button=>button.addEventListener('click',()=>{
    useFreeform();
    const key = layer.value;
    const {x,y} = posterSlide.placement?.[key] || initial[key];
    const [dx,dy] = {left:[-16,0],up:[0,-16],down:[0,16],right:[16,0]}[button.dataset.posterMove];
    place(key,x+dx,y+dy);
    redraw();
  }));

  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0 || drag || posterSlide?.layout!=='freeform') return;
    const start = point(event);
    const hit = [...areas].reverse().find(({x,y,w,h})=>start.x>=x && start.x<=x+w && start.y>=y && start.y<=y+h);
    if (!hit) return;
    layer.value = hit.key;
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
    drag = null;
    delete canvas.dataset.placing;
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
    const attempt = ++pendingDrop;
    const drop = point(event);
    const file = event.dataTransfer.files[0];
    if (file) {
      if (file.size>15_000_000 || (file.type && !file.type.startsWith('image/'))) {
        hint.textContent = 'Choose an image file under 15 MB.';
        return;
      }
      const original = posterSlide;
      try {
        const image = await decodePosterUpload(file);
        if (attempt!==pendingDrop || original!==posterSlide) return;
        if (!image) throw Error('Image could not be decoded.');
        useFreeform();
        place('photo',drop.x,drop.y);
        layer.value = 'photo';
        applyPosterPhoto(image,'Dropped photo ready to export.',++posterPhotoAttempt);
        hint.textContent = 'Photo placed. Drag it on the canvas to adjust its position.';
      } catch {
        if (attempt===pendingDrop) hint.textContent = 'That photo could not be opened. Try JPEG, PNG, or WebP.';
      }
      return;
    }
    const text = event.dataTransfer.getData('text/plain').trim();
    if (!text) return;
    useFreeform();
    const key = layer.value==='body' ? 'body' : 'title';
    posterSlide[key] = text.slice(0,4000);
    place(key,drop.x,drop.y);
    openPosterEditor();
    redraw();
    hint.textContent = key==='title' ? 'Headline placed.' : 'Body text placed.';
  });

  window.AviPosterPlacement = {draw};
})();
