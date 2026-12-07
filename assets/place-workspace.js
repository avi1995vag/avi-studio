(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const dialog=get('placeImportDialog'),source=get('placeImportInput'),status=get('placeImportStatus');
  const output=get('placeImportOutput'),copy=get('placeImportCopy');
  let task, target;

  function append(field,value){
    field.value=[field.value.trim(),value].filter(Boolean).join('\n\n');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }

  function adapter(){
    const studio=window.AviStudioHost?.placeTarget();
    if(studio)return studio;
    if(currentMode==='poster')return {name:'Single Poster source',accept(places){
      openStudioComposer('posterCompose','posterInput');
      append(get('posterInput'),window.AviPlaceImport.format(places));
    }};
    if(currentMode==='carousel')return {name:'Carousel source',accept(places){
      openStudioComposer('carouselCompose','carouselSourceText');
      append(get('carouselSourceText'),window.AviPlaceImport.format(places));
    }};
    if(currentMode==='tools')return {name:'Map Studio pins',accept(places){
      openCreatorTool('mapGraphicsTab');
      return window.AviMapAcceptPlaces(places);
    }};
    return {name:'Verified coordinates'};
  }

  async function run(){
    task?.abort();
    const job=new AbortController();task=job;
    const raw=source.value.trim();
    if(!raw){status.textContent='Paste at least one place.';return;}
    status.textContent='Verifying places…';output.value='';copy.disabled=true;
    try {
      if(target.raw){
        const result=await target.raw(raw,job.signal);
        if(job.signal.aborted)return;
        status.textContent=result?.message || 'Route import processed. See the route panel.';
        if(result?.places?.length){output.value=window.AviPlaceImport.format(result.places);copy.disabled=false;}
        return;
      }
      const result=await window.AviPlaceImport.verify(raw,{signal:job.signal,local:window.AviMapLookupPlace});
      if(job.signal.aborted)return;
      output.value=window.AviPlaceImport.format(result.places);
      copy.disabled=!output.value;
      const applied=result.places.length&&target.accept?await target.accept(result.places,job.signal):false;
      if(job.signal.aborted)return;
      status.textContent=window.AviPlaceImport.summary(result)+(applied!==false && result.places.length && target.accept?'\nAdded to '+target.name+'.':'');
    }catch(error){if(!job.signal.aborted)status.textContent=error.message;}
  }
  get('openPlaceImport').onclick=()=>{
    target=adapter();
    get('placeImportTarget').textContent=target.name;
    dialog.showModal();
    source.focus();
  };
  get('placeImportVerify').onclick=run;
  source.addEventListener('input',event=>{
    task?.abort();
    if(event.inputType==='insertFromPaste')void run();
  });
  dialog.addEventListener('close',()=>task?.abort());
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(output.value);status.textContent='Verified coordinates copied.';}
    catch{output.focus();output.select();status.textContent='Select Copy from your browser to copy the coordinates.';}
  };
})();
