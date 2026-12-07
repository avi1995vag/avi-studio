(() => {
  'use strict';
  const cache=new Map();
  const normalize=value=>String(value??'').normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200d]/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
  const valid=({lat,lon}={})=>Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lon)&&Math.abs(lon)<=180;
  const format=places=>places.map(({name,lat,lon})=>name.replace(/[|\r\n]/g,' ')+' | '+lat+' | '+lon).join('\n');

  function rows(source){
    return String(source).split(/\r?\n|\s*(?:→|➔|->)\s*/)
      .map(row=>row.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/,''))
      .filter(row=>row&&!/^(places?|locations?|stops?|stations?)(?:\s*[|\t,]\s*(?:lat(?:itude)?)[|\t, ]+lon(?:gitude)?)?$/i.test(row));
  }

  function parse(row){
    const cells=row.split(/[|\t]/).map(x=>x.trim());
    const coordinates=row.match(/^(.+?)\s+@\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    const parts=coordinates ? coordinates.slice(1) : cells;
    if(parts.length===1)return {name:parts[0]};
    if(parts.length!==3 || !parts[0] || !parts.slice(1).every(x=>/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(x)))throw Error('Use a place name or Place | latitude | longitude.');
    const point={name:parts[0],lat:Number(parts[1]),lon:Number(parts[2])};
    if(!valid(point))throw Error('Coordinates are outside the valid range.');
    return point;
  }

  async function resolve(name,options={}){
    const {local,accept=()=>true,context='',bbox='',signal}=options;
    const place=await local?.(name);
    if(place && valid(place) && accept(place))return {name,lat:place.lat,lon:place.lon};
    const [query,...qualifiers]=name.split(',').map(normalize);
    const key=[query,...qualifiers,context,bbox].join('|');
    if(cache.has(key) && accept(cache.get(key)))return {...cache.get(key),name};
    const params=new URLSearchParams({q:context?name+', '+context:name,limit:'10'});
    if(bbox)params.set('bbox',bbox);
    const timeout=AbortSignal.timeout(7000);
    const response=await fetch('https://photon.komoot.io/api/?'+params,{signal:signal?AbortSignal.any([signal,timeout]):timeout});
    if(!response.ok)throw Error('Place lookup is unavailable.');
    const {features=[]}=await response.json();
    const found=[];
    for(const feature of features){
      const props=feature.properties || {}, point=feature.geometry?.coordinates;
      if(!Array.isArray(point) || ['house','street'].includes(props.type))continue;
      const {name:label,city,district,county,state,country}=props;
      if(normalize(label)!==query)continue;
      const areas=[city,district,county,state,country].map(normalize);
      if(!qualifiers.every(part=>areas.includes(part)))continue;
      const candidate={name,lon:point[0],lat:point[1]};
      if(valid(candidate) && accept(candidate) && !found.some(p=>Math.hypot(p.lat-candidate.lat,p.lon-candidate.lon)<.008))found.push(candidate);
    }
    if(found.length!==1)throw Error(found.length?'Ambiguous place. Add city/state or coordinates.':'No exact match. Add city/state or coordinates.');
    if(cache.size>=200)cache.delete(cache.keys().next().value);
    cache.set(key,found[0]);
    return found[0];
  }

  async function verify(source,options={}){
    const list=rows(source),limit=options.limit || 30;
    if(list.length>limit)return {places:[],issues:[{row:'List',message:'Use up to '+limit+' rows at a time.'}]};
    const result=new Array(list.length);
    let next=0;
    async function worker(){
      while(next<list.length && !options.signal?.aborted){
        const i=next++,row=list[i];
        try{
          const parsed=parse(row);
          const point=valid(parsed)?parsed:await resolve(parsed.name,options);
          if(options.accept&&!options.accept(point))throw Error('Outside the selected map area.');
          result[i]={point};
        }catch(error){result[i]={row,message:error.name==='TimeoutError'?'Place lookup timed out.':error.message};}
      }
    }
    await Promise.all(Array.from({length:Math.min(4,list.length)},worker));
    const places=[],issues=[],seen=new Set();
    for(const item of result.filter(Boolean)){
      if(!item.point){issues.push(item);continue;}
      const p=item.point,key=normalize(p.name)+'|'+p.lat.toFixed(5)+'|'+p.lon.toFixed(5);
      if(!seen.has(key)){seen.add(key);places.push(p);}
    }
    return {places,issues};
  }

  function summary({places,issues}){
    return (places.length?places.length+' verified.':'No verified places.')+
      (issues.length?'\n'+issues.map(issue=>issue.row+': '+issue.message).join('\n'):'');
  }

  window.AviPlaceImport={rows,parse,verify,format,summary,normalize};
})();
