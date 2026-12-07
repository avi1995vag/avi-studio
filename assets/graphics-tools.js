/* Editable graphics rendered to publication-size canvases. */
(() => {
  const get = id => document.getElementById(id);
  const palettes = {
    violet:{bg:'#201735',card:'#34264b',ink:'#fff2ff',soft:'#dcc8ed',accent:'#deaaff',secondary:'#ffc2a8',line:'#705683'},
    cream:{bg:'#fff2de',card:'#f3d8c5',ink:'#321a2a',soft:'#5f3e4b',accent:'#af3b3f',secondary:'#223f84',line:'#ba9390'},
    green:{bg:'#142f2a',card:'#234640',ink:'#eff8e5',soft:'#c7dbbd',accent:'#e2fa91',secondary:'#f0ba9e',line:'#597568'},
  };
  const designLooks = {
    signal:['#201735','#34264b','#fff2ff','#deaaff','#ffc2a8'], coral:['#24161b','#3f242c','#fff7f4','#ff7667','#ffd166'], mint:['#102b29','#1e4943','#effff7','#6ee7c7','#8cb7ff'], saffron:['#281908','#4a2b0d','#fff7e7','#ffb02e','#ef5d43'], ink:['#101418','#20272e','#eff4f8','#a5d8ff','#7bdcb5'], ultra:['#101b43','#21347b','#f5f7ff','#7fa8ff','#f7a8d8'], rose:['#321522','#55233b','#fff0f5','#ff8cb9','#ffd166'], lime:['#17210e','#29391b','#f5ffe9','#c8ff54','#7cd6ff'], sky:['#122738','#213d53','#effaff','#75c9ff','#ffe080'], plum:['#2a1731','#482653','#fff2ff','#e2a7ff','#8be6d1'], sand:['#3b2b1d','#5b432d','#fff8ed','#f2c078','#81c8ff'], teal:['#0d2c32','#17454d','#edfdff','#61d9d4','#ffbd8a'], ember:['#2e1710','#51281d','#fff5ed','#ff8b5d','#f8d166'], slate:['#19222d','#2b394a','#f3f7fc','#9ec1ff','#81e3c1'], orchid:['#2a183c','#47275f','#fbf1ff','#d4a4ff','#ffb0c6'], ocean:['#102e4b','#1c4a6e','#edf9ff','#61d4ff','#a1f0d3'], clay:['#3b221c','#604034','#fff4ee','#e69066','#97c9cf'], moss:['#1c2c1c','#314934','#f2faeb','#a6d979','#f0c287'], midnight:['#0e1118','#1a2030','#f2f5ff','#93a8ff','#f0b4ff'], sun:['#332307','#594013','#fff8e6','#ffd35b','#ff9278'], berry:['#321428','#572344','#fff2fb','#ff86c2','#aa9cff'], aqua:['#0e3138','#1c515b','#effdff','#71e2ee','#ffd27c'], wine:['#31121b','#571f30','#fff2f4','#ee7588','#e9b66b'], paper:['#f4eee2','#e7d9c5','#2c2520','#c65e4b','#315d8e'], cobalt:['#101d4b','#203779','#f5f7ff','#6f9cff','#ffcf70'], fern:['#15281e','#294335','#f0fbf4','#8ed782','#f3c477'], neon:['#15151d','#282834','#fbfbff','#b0ff4a','#ff6fbd'], peach:['#3b211f','#5d3934','#fff4f0','#ffae8d','#8fc6ff'], graphite:['#17191d','#292d35','#f7f7f7','#c8cdd7','#78d7c1'], lavender:['#292238','#453a59','#fbf8ff','#baa7ff','#ffb8d2'], ruby:['#351217','#5d2029','#fff4f4','#fa6f7c','#f5cb70'], ice:['#17313b','#285160','#effcff','#82e1ff','#aec4ff'], ochre:['#39260d','#60441c','#fff8e9','#efb64f','#df7a52'], jade:['#112d25','#1f4a3e','#effff8','#70dfb1','#ffe07a'], noir:['#111111','#222222','#ffffff','#fafafa','#b7ff5b'],
  };
  const fonts = '"Bricolage Grotesque","Noto Sans Kannada","Nirmala UI",sans-serif';
  designLooks.white = ['#ffffff','#f1f5f9','#14213d','#315fe7','#ea7b32'];
  let activeFont = fonts;
  const decimal = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
  const formatNumber = new Intl.NumberFormat(undefined,{maximumFractionDigits:8});
  const number = value => formatNumber.format(value);
  const validNumber = value => decimal.test(value) && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 1e15;
  const skippedRows = count => count + (count===1 ? ' row skipped.' : ' rows skipped.');

  function font(ctx,size,weight=700) {
    ctx.font = weight + ' ' + size + 'px ' + activeFont;
  }

  function text(ctx,value,x,y,maxWidth) {
    ctx.fillText(value,x,y,maxWidth);
  }

  function lines(ctx,value,x,y,width,lineHeight,maxLines) {
    const words = value.trim().split(/\s+/u).filter(Boolean);
    for (let row=0; words.length && row<maxLines; row++) {
      let line = words.shift();
      while (words.length && ctx.measureText(line + ' ' + words[0]).width < width) line += ' ' + words.shift();
      if (row === maxLines - 1 && words.length) line += '…';
      text(ctx,line,x,y,width);
      y += lineHeight;
    }
    return y;
  }

  function block(ctx,x,y,w,h,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.fill();
  }

  function begin(canvas,height,theme,title,subtitle,source,kind,options={}) {
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0,0,1080,height);
    if (!options.noFrame) {
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(28,28,1024,height-56,24);
      ctx.stroke();
    }
    ctx.fillStyle = theme.accent;
    const titleX = Number(options.titleX || 0), titleY = Number(options.titleY || 0);
    const deckX = Number(options.deckX ?? titleX), deckY = Number(options.deckY ?? titleY);
    ctx.fillRect(65+titleX,61+titleY,42,8);
    font(ctx,24,700);
    text(ctx,kind,123+titleX,75+titleY,820);
    ctx.fillStyle = theme.ink;
    const titleSize = Number(options.titleSize || 74);
    const bodySize = Number(options.bodySize || 32);
    font(ctx,titleSize,800);
    let y = lines(ctx,title,64+titleX,165+titleY,952,Math.round(titleSize*1.07),2);
    const titleBottom = y-titleY;
    let contentBottom = titleBottom;
    ctx.fillStyle = theme.soft;
    font(ctx,bodySize,550);
    if (subtitle.trim()) {
      y = lines(ctx,subtitle,67+deckX,titleBottom-10+deckY,940,Math.round(bodySize*1.18),2) + 8;
      contentBottom = y-deckY;
    }
    ctx.fillStyle = theme.line;
    ctx.fillRect(64,height-105,952,2);
    ctx.fillStyle = theme.soft;
    font(ctx,22,600);
    text(ctx,source,66,height-68,948);
    return {ctx,top:Math.max(contentBottom+15,240),bottom:height-136,
      titleArea:{key:'title',x:42+titleX,y:38+titleY,w:996,h:titleBottom-38},
      deckArea:{key:'deck',x:42+deckX,y:titleBottom-10-bodySize+deckY,w:996,h:Math.max(bodySize*1.2,contentBottom-titleBottom+bodySize)},
    };
  }

  function editable(ids,key,render) {
    const fields = ids.map(get).filter(Boolean);
    try {
      const stored = JSON.parse(lsGet(key));
      if (stored) for (const field of fields) {
        const value = stored[field.id];
        if (field.type === 'checkbox' && typeof value === 'boolean') field.checked = value;
        else if (typeof value === 'string' && (field.tagName !== 'SELECT' || [...field.options].some(option => option.value === value))) field.value = value;
      }
    } catch {}
    const save = () => {
      lsSet(key,JSON.stringify(Object.fromEntries(fields.map(field => [field.id,field.type === 'checkbox' ? field.checked : field.value]))));
      render();
    };
    for (const field of fields) field.addEventListener('input',save);
    return save;
  }

  function actions(prefix,canvas,filename,description) {
    const download = get(prefix+'Download');
    const apply = get(prefix+'Apply');
    const status = get(prefix+'Status');
    let valid = false;
    let busy = false;
    function enable(next) {
      valid = next;
      download.disabled = apply.disabled = !valid || busy;
    }
    async function run(toPoster) {
      if (!valid || busy) return;
      busy = true;
      enable(valid);
      try {
        const blob = await encodeArtwork(canvas,'image/png');
        if (toPoster) await applyCreatorImage(blob,description);
        else downloadBlob(blob,filename);
      } catch { status.textContent = 'Could not export this graphic. Try again.'; }
      finally {
        busy = false;
        enable(valid);
      }
    }
    download.addEventListener('click',() => run(false));
    apply.addEventListener('click',() => run(true));
    return enable;
  }

  const infoCanvas = get('infoCanvas');
  const infoStatus = get('infoStatus');
  const enableInfo = actions('info',infoCanvas,'avi-infographic.png','Infographic created in AvI Studio.');
  const templates = {
    bars:{name:'BAR CHART',hint:'Up to six lines in Label | Number format. Negative values are supported.',sample:'Research | 32\nWriting | 25\nDesign | 28\nReview | 15'},
    timeline:{name:'TIMELINE',hint:'Up to six events in Date or step | Description format.',sample:'08:00 | Select the lead story\n10:30 | Verify the source material\n13:00 | Design the visual\n17:00 | Publish the edition'},
    stats:{name:'KEY FIGURES',hint:'Up to six cards in Label | Value format. Values can include units.',sample:'Sources checked | 12\nPhoto options | 6\nDrafts reviewed | 3\nFinal edition | 1'},
    comparison:{name:'COMPARISON',hint:'Two columns in Heading | Detail format. Separate points with semicolons.',sample:'Single poster | One strong image;Short headline;Quick to scan\nCarousel | Multiple frames;Step-by-step detail;Room for context'},
    donut:{name:'DONUT BREAKDOWN',hint:'Up to six lines in Label | Number format. The total and shares are calculated for you.',sample:'BJP | 38\nINC | 27\nJD(S) | 11\nOthers | 6'},
    ranking:{name:'RANKING BOARD',hint:'Up to six lines in Label | Number format. The largest value is ranked first.',sample:'Bengaluru Urban | 84\nMysuru | 62\nBelagavi | 51\nKoppal | 43'},
    process:{name:'STORY PROCESS',hint:'Up to six steps in Step | Detail format. Use it for explainers, plans, and election timelines.',sample:'01. Collect | Gather verified data\n02. Compare | Find the story signal\n03. Explain | Add map context\n04. Publish | Share the result'},
    quote:{name:'QUOTE CARD',hint:'One to three lines in Speaker | Quote format. The first line is the featured quote.',sample:'Newsroom note | Data gives a story its direction.\nContext | Maps make the change visible.'},
  };

  function drawBars(ctx,entries,theme,top,bottom) {
    const values = entries.map(entry => Number(entry[1]));
    const lo = Math.min(0,...values), hi = Math.max(0,...values);
    const row = (bottom-top)/entries.length;
    const scale = 914/(hi-lo || 1);
    const zero = 83 - lo*scale;
    for (const [index,[label,value]] of entries.entries()) {
      const y = top + index*row;
      ctx.fillStyle = theme.ink;
      font(ctx,29);
      text(ctx,label,82,y+37,625);
      ctx.textAlign = 'right';
      text(ctx,number(Number(value)),998,y+37,270);
      ctx.textAlign = 'left';
      const barY = y + 52;
      const h = Math.min(36,Math.max(16,row-63));
      block(ctx,82,barY,916,h,9,theme.card);
      const length = Math.abs(Number(value)*scale);
      if (length) block(ctx,Number(value)<0 ? zero-length : zero,barY,length,h,Math.min(8,length/2),Number(value)<0 ? theme.secondary : theme.accent);
    }
    if (lo < 0 && hi > 0) {
      ctx.strokeStyle = theme.line;
      ctx.beginPath();
      ctx.moveTo(zero,top+49);
      ctx.lineTo(zero,bottom-10);
      ctx.stroke();
    }
  }

  function drawTimeline(ctx,entries,theme,top,bottom) {
    const row = (bottom-top)/entries.length;
    ctx.fillStyle = theme.line;
    ctx.fillRect(111,top+34,3,Math.max(1,(entries.length-1)*row));
    for (const [index,[label,value]] of entries.entries()) {
      const y = top + index*row;
      block(ctx,98,y+23,28,28,14,theme.accent);
      block(ctx,160,y+6,832,row-13,16,theme.card);
      ctx.fillStyle = theme.accent;
      font(ctx,26,750);
      text(ctx,label,185,y+36,775);
      ctx.fillStyle = theme.ink;
      font(ctx,29,650);
      lines(ctx,value,185,y+67,775,31,row>=111 ? 2 : 1);
    }
  }

  function drawStats(ctx,entries,theme,top,bottom) {
    const rows = Math.ceil(entries.length/2);
    const cellH = (bottom-top)/rows;
    for (const [index,[label,value]] of entries.entries()) {
      const x = 72 + (index%2)*475, y = top + Math.floor(index/2)*cellH;
      block(ctx,x,y,459,cellH-14,18,theme.card);
      ctx.fillStyle = theme.accent;
      font(ctx,Math.min(80,cellH*.36),800);
      text(ctx,value,x+23,y+cellH*.47,411);
      ctx.fillStyle = theme.ink;
      font(ctx,29,650);
      lines(ctx,label,x+23,y+cellH*.68,411,32,2);
    }
  }

  function drawComparison(ctx,entries,theme,top,bottom) {
    for (const [index,[label,value]] of entries.entries()) {
      const x = 70 + index*476;
      block(ctx,x,top,459,bottom-top,20,theme.card);
      ctx.fillStyle = index ? theme.secondary : theme.accent;
      font(ctx,43,800);
      const start = lines(ctx,label,x+22,top+63,412,48,2);
      const items = value.split(';').map(part => part.trim()).filter(Boolean).slice(0,5);
      const row = Math.min(110,(bottom-start-25)/Math.max(1,items.length));
      for (const [i,item] of items.entries()) {
        const y = start + 18 + i*row;
        ctx.fillStyle = theme.line;
        ctx.fillRect(x+24,y-19,410,2);
        ctx.fillStyle = theme.ink;
        font(ctx,28,650);
        lines(ctx,item,x+24,y+16,410,31,row>=68 ? 2 : 1);
      }
    }
  }

  function drawDonut(ctx,entries,theme,top,bottom) {
    const values = entries.map(([,value])=>Number(value));
    const total = values.reduce((sum,value)=>sum+Math.max(0,value),0) || 1;
    const cx = 365, cy = (top+bottom)/2+22, radius = Math.min(205,(bottom-top)*.31);
    const colors = [theme.accent,theme.secondary,'#71d9dc','#9b87ff','#ff8faa','#d8ef8b'];
    let start = -Math.PI/2;
    entries.forEach(([label,value],index)=>{
      const portion = Math.max(0,Number(value))/total*Math.PI*2;
      ctx.beginPath();
      ctx.arc(cx,cy,radius,start,start+portion);
      ctx.arc(cx,cy,radius*.58,start+portion,start,true);
      ctx.closePath();
      ctx.fillStyle = colors[index%colors.length];
      ctx.fill();
      start += portion;
    });
    block(ctx,cx-105,cy-48,210,96,48,theme.bg);
    ctx.fillStyle = theme.ink;
    ctx.textAlign = 'center';
    font(ctx,51,850);
    text(ctx,number(total),cx,cy+12,180);
    ctx.fillStyle = theme.soft;
    font(ctx,19,750);
    text(ctx,'TOTAL',cx,cy+40,160);
    ctx.textAlign = 'left';
    entries.forEach(([label,value],index)=>{
      const y = top+34+index*Math.min(82,(bottom-top-70)/entries.length);
      const x = 665;
      block(ctx,x,y,24,24,7,colors[index%colors.length]);
      ctx.fillStyle = theme.ink;
      font(ctx,28,750);
      text(ctx,label,x+42,y+23,250);
      ctx.fillStyle = theme.soft;
      font(ctx,23,700);
      ctx.textAlign = 'right';
      text(ctx,number(Number(value))+' · '+Math.round(Number(value)/total*100)+'%',985,y+22,180);
      ctx.textAlign = 'left';
    });
  }

  function drawRanking(ctx,entries,theme,top,bottom) {
    const sorted = [...entries].sort((a,b)=>Number(b[1])-Number(a[1]));
    const max = Math.max(...sorted.map(([,value])=>Number(value)),1);
    const row = (bottom-top)/sorted.length;
    sorted.forEach(([label,value],index)=>{
      const y = top+index*row;
      block(ctx,70,y+8,75,Math.min(94,row-12),18,index===0 ? theme.accent : theme.card);
      ctx.fillStyle = index===0 ? theme.bg : theme.accent;
      font(ctx,37,850);
      ctx.textAlign = 'center';
      text(ctx,String(index+1).padStart(2,'0'),107,y+66,58);
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.ink;
      font(ctx,31,800);
      text(ctx,label,176,y+48,480);
      block(ctx,176,y+66,560,20,10,theme.card);
      block(ctx,176,y+66,560*Number(value)/max,20,10,index===0 ? theme.secondary : theme.accent);
      ctx.fillStyle = theme.ink;
      ctx.textAlign = 'right';
      font(ctx,38,850);
      text(ctx,number(Number(value)),997,y+64,190);
      ctx.textAlign = 'left';
    });
  }

  function drawProcess(ctx,entries,theme,top,bottom) {
    const row = (bottom-top)/entries.length;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(138,top+45); ctx.lineTo(138,bottom-38); ctx.stroke();
    entries.forEach(([label,value],index)=>{
      const y = top+index*row;
      block(ctx,102,y+22,72,72,36,index===entries.length-1 ? theme.secondary : theme.accent);
      ctx.fillStyle = theme.bg;
      ctx.textAlign = 'center';
      font(ctx,25,850);
      text(ctx,String(index+1).padStart(2,'0'),138,y+68,58);
      ctx.textAlign = 'left';
      block(ctx,220,y+8,750,Math.min(112,row-16),18,theme.card);
      ctx.fillStyle = theme.accent;
      font(ctx,27,800);
      text(ctx,label,248,y+46,680);
      ctx.fillStyle = theme.ink;
      font(ctx,29,650);
      lines(ctx,value,248,y+79,680,32,2);
    });
  }

  function drawQuote(ctx,entries,theme,top,bottom) {
    const [speaker,quote] = entries[0];
    block(ctx,70,top+20,940,Math.min(430,bottom-top-35),26,theme.card);
    ctx.fillStyle = theme.accent;
    font(ctx,170,850);
    text(ctx,'“',109,top+184,160);
    ctx.fillStyle = theme.ink;
    font(ctx,55,800);
    const quoteEnd = lines(ctx,quote,194,top+125,745,64,4);
    ctx.fillStyle = theme.secondary;
    font(ctx,25,800);
    text(ctx,'— '+speaker,194,Math.min(top+410,quoteEnd+46),710);
    entries.slice(1).forEach(([label,value],index)=>{
      const y = top+485+index*112;
      if (y>bottom-40) return;
      ctx.fillStyle = theme.accent;
      font(ctx,23,800);
      text(ctx,label,94,y,220);
      ctx.fillStyle = theme.soft;
      font(ctx,26,650);
      lines(ctx,value,94,y+38,850,30,2);
    });
  }

  function renderInfo() {
    activeFont = fonts;
    const selected = get('infoTemplate').value;
    const config = templates[selected];
    const limit = selected === 'comparison' ? 2 : selected === 'quote' ? 3 : 6;
    const height = Number(get('infoShape').value);
    const theme = palettes[get('infoTheme').value];
    const entries = [];
    let skipped = 0;
    for (const line of get('infoData').value.split('\n').filter(value => value.trim())) {
      const divider = line.indexOf('|');
      const label = line.slice(0,divider).trim();
      const value = line.slice(divider+1).trim();
      if (divider<1 || !label || !value || entries.length===limit ||
        (['bars','donut','ranking'].includes(selected) && !validNumber(value))) {
        skipped++;
      } else entries.push([label,value]);
    }
    get('infoHint').textContent = config.hint;
    const {ctx,top,bottom} = begin(infoCanvas,height,theme,get('infoTitle').value || 'Untitled infographic',
      get('infoDeck').value,get('infoSource').value,config.name);
    if (entries.length) {
      const draw = {bars:drawBars,timeline:drawTimeline,stats:drawStats,comparison:drawComparison,donut:drawDonut,ranking:drawRanking,process:drawProcess,quote:drawQuote}[selected];
      draw(ctx,entries,theme,top,bottom);
    }
    const valid = entries.length >= (selected==='comparison' ? 2 : 1);
    infoStatus.textContent = !valid ? 'Enter ' + (selected==='comparison' ? 'two valid columns.' : 'at least one valid entry.')
      : skipped ? skippedRows(skipped) + ' Check the format and entry limit.' : '';
    infoCanvas.setAttribute('aria-label',get('infoTitle').value + '. ' + entries.map(([label,value]) => label + ': ' + value).join('. '));
    enableInfo(valid);
  }

  const saveInfo = editable(['infoTemplate','infoTheme','infoTitle','infoDeck','infoData','infoSource','infoShape'],'app_infographic',renderInfo);
  get('infoSample').addEventListener('click',() => {
    get('infoData').value = templates[get('infoTemplate').value].sample;
    saveInfo();
  });
  renderInfo();

  const mapCanvas = get('mapCanvas');
  const mapStatus = get('mapStatus');
  const enableMap = actions('map',mapCanvas,'avi-map-graphic.png','Map graphic created in AvI Studio.');
  const regions = {
    world:[-180,180,-58,84], southAsia:[59,101,4,42],
    europe:[-25,45,33,72], africa:[-26,58,-38,39], americas:[-169,-29,-58,76], eastAsia:[90,180,-48,55],
  };
  const territory = get('mapRegion');
  const mapScope = get('mapScope');
  const mapDesign = get('mapDesign');
  const statePick = get('mapStatePick');
  const stateFocus = get('mapStateFocus');
  const stateValues = get('mapStateValues');
  const featurePick = get('mapFeaturePick');
  const markColor = get('mapMarkColor');
  const placePins = {
    koppal:[15.3505,76.1548], raichur:[16.2076,77.3463], ballari:[15.1394,76.9214], gangavati:[15.4316,76.5290],
    vijayanagara:[15.267,76.391], hosapete:[15.2689,76.3909], bengaluru:[12.9716,77.5946], bangalore:[12.9716,77.5946],
    mysuru:[12.2958,76.6394], mysore:[12.2958,76.6394], hubballi:[15.3647,75.1240], dharwad:[15.4589,75.0078],
    kalaburagi:[17.3297,76.8343], gulbarga:[17.3297,76.8343], mangaluru:[12.9141,74.8560], belagavi:[15.8497,74.4977],
    shivamogga:[13.9299,75.5681], tumakuru:[13.3379,77.1173], newdelhi:[28.6139,77.2090], delhi:[28.6139,77.2090],
  };
  const markColors = {saffron:'#f47a21',orange:'#f47a21',blue:'#2675d8',green:'#20a56b',red:'#dd4451',violet:'#8467d7',purple:'#8467d7',grey:'#84909b',gray:'#84909b',yellow:'#f1c232',pink:'#e268a1',cyan:'#22b8cf',black:'#18202b',white:'#ffffff'};
  const partyColours = {bjp:'saffron',nda:'saffron',inc:'blue',cong:'blue',congress:'blue',aap:'violet',jds:'green','jd(s)':'green',independent:'grey',others:'grey'};
  const mapKey = value => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s*&\s*/g,' and ');
  const colorToken = value => {
    const key = mapKey(value).replace(/\./g,'');
    if (/^#[a-f0-9]{6}$/i.test(key)) return key;
    if (markColors[key] || partyColours[key]) return markColors[key] ? key : partyColours[key];
    // User-supplied party/item names receive a stable colour, consistently
    // across the two comparison maps. No result data is invented.
    if (/^[\p{L}][\p{L}\p{N}\s().&+/-]{0,59}$/u.test(key)) {
      const colours = ['#d97842','#3e8dd5','#33a479','#b96ac8','#d5ab38','#de6078','#56a7aa','#987a5c'];
      let hash = 0;
      for (const char of key) hash = (hash*31+char.codePointAt(0))>>>0;
      return colours[hash%colours.length];
    }
    return '';
  };
  const markColorValue = value => { const token = colorToken(value); return markColors[token] || token; };
  const explicitMapColor = value => {
    const key = mapKey(value);
    return markColors[key] || (/^#[a-f0-9]{6}$/i.test(key) ? key : /^#[a-f0-9]{3}$/i.test(key) ? '#'+key.slice(1).split('').map(char=>char+char).join('') : '');
  };
  const isMetro = () => territory.value==='bengaluru';
  const isIndia = () => territory.value.startsWith('india');
  const isStates = () => territory.value === 'indiaStates';
  const isDistricts = () => territory.value === 'indiaDistricts';
  const isPC = () => territory.value === 'indiaPC';
  const isAC = () => territory.value === 'indiaAC';
  const isBoundaryLayer = () => isDistricts() || isPC() || isAC();
  const mapDataKey = () => isMetro() ? 'metro' : isDistricts() ? 'districts' : isPC() ? 'pc' : isAC() ? 'ac' : isIndia() ? 'india' : 'world';
  const dataSets = {};
  let focusCode = '';
  let hitAreas = [];
  let outlineHitPath;
  // Map graphics is the default visible tool in a fresh studio session.
  // Start loading immediately in that case; otherwise the first map would
  // stay blank until the user changed a control.
  let open = !get('mapGraphicsLab').hidden;
  let dragAreas = [];
  let dragState = null;
  let suppressMapClick = false;
  let mapPositions = {title:{x:0,y:0},deck:{x:0,y:0},map:{x:0,y:0},pins:{x:0,y:0},rail:{x:0,y:0},image:{x:0,y:0}};
  let mapOverlayImage = null;
  let mapPlaceStyles = {};
  try { mapPlaceStyles = JSON.parse(lsGet('app_mapPlaceStyles_v1') || '{}') || {}; } catch {}
  const styleKey = id => mapDataKey()+'|'+id;
  const placeStyle = id => mapPlaceStyles[styleKey(id)] || {};
  const savePlaceStyles = () => lsSet('app_mapPlaceStyles_v1',JSON.stringify(mapPlaceStyles));
  const displayLabel = (id,fallback) => placeStyle(id).label || fallback;
  let currentMapFeatures = [];
  let labelDragAreas = [];
  let cardDragAreas = [];
  let restoredMapScope = '';
  try { restoredMapScope = JSON.parse(lsGet('app_mapGraphic') || '{}').mapScope || ''; } catch {}

  function safePositions(value) {
    const next = {title:{x:0,y:0},deck:{x:0,y:0},map:{x:0,y:0},pins:{x:0,y:0},rail:{x:0,y:0},image:{x:0,y:0}};
    for (const key of Object.keys(next)) if (value?.[key] && Number.isFinite(value[key].x) && Number.isFinite(value[key].y)) {
      next[key] = {x:Math.max(-300,Math.min(300,value[key].x)),y:Math.max(-300,Math.min(300,value[key].y))};
    }
    return next;
  }

  function mapTypeface() {
    const presets = {
      anek:'"Anek Kannada","Noto Sans Kannada","Nirmala UI",sans-serif',
      noto:'"Noto Sans Kannada","Nirmala UI",sans-serif',
      bricolage:fonts,
      system:'"Nirmala UI","Noto Sans Kannada",sans-serif',
    };
    return get('mapFont').value === 'custom' ? (get('mapCustomFont').value.trim() || presets.anek) : presets[get('mapFont').value] || presets.anek;
  }

  function featureBounds(features) {
    const values = [];
    const stack = features.map(feature=>feature.geometry?.coordinates).filter(Boolean);
    while (stack.length) {
      const value = stack.pop();
      if (!Array.isArray(value)) continue;
      if (Number.isFinite(value[0]) && Number.isFinite(value[1])) values.push(value);
      else for (const item of value) stack.push(item);
    }
    let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
    for (const point of values) if (Number.isFinite(point?.[0]) && Number.isFinite(point?.[1])) {
      west=Math.min(west,point[0]); east=Math.max(east,point[0]); south=Math.min(south,point[1]); north=Math.max(north,point[1]);
    }
    return Number.isFinite(west) ? [west,east,south,north] : [65,98,5,37];
  }

  function featureIdentity(properties={}) {
    // Assembly number repeats in every State/UT, while PC_ID is its parent
    // Lok Sabha seat and repeats across several Assembly segments. Combine
    // State + Assembly number so selecting one Assembly boundary marks one.
    if (properties.AC_NO !== undefined && properties.AC_NO !== null) {
      const state = properties.ST_CODE || properties.st_code || properties.ST_NAME || properties.st_name || '';
      return String(state) + '-AC-' + String(properties.AC_NO);
    }
    const value = properties.code || properties.dtcode || properties.pc_id || properties.PC_ID || properties.district || properties.pc_name || properties.PC_NAME || properties.AC_NAME || properties.ADM0_A3;
    return value === undefined || value === null ? '' : String(value);
  }

  function featureLabel(properties={}) {
    if (properties.AC_NO !== undefined && properties.AC_NO !== null) return properties.AC_NAME || ('Assembly ' + properties.AC_NO);
    if (properties.pc_id !== undefined && properties.pc_id !== null) return properties.pc_name || ('Lok Sabha ' + properties.pc_id);
    return properties.district || properties.pc_name || properties.PC_NAME || properties.AC_NAME || properties.ADMIN || properties.NAME || featureIdentity(properties) || 'Area';
  }

  function featureState(properties={}) {
    return properties.state || properties.state_name || properties.st_name || properties.ST_NAME || '';
  }

  function stateDisplayName(value) {
    const raw = String(value || '').trim().replace(/\s+/g,' ');
    if (!raw) return '';
    const overrides = {
      'andaman and nicobar islands':'Andaman & Nicobar Islands',
      'dadra and nagar haveli and daman and diu':'Dadra & Nagar Haveli and Daman & Diu',
      'jammu and kashmir':'Jammu & Kashmir',
      'nct of delhi':'Delhi',
    };
    const key = mapKey(raw);
    if (overrides[key]) return overrides[key];
    return raw.toLocaleLowerCase('en-IN').replace(/(^|[\s-])[a-z]/g,letter=>letter.toLocaleUpperCase('en-IN'));
  }

  function syncScopeCopy(boundaryLayer) {
    const type = isDistricts() ? 'district' : isPC() ? 'Lok Sabha constituency' : isAC() ? 'Assembly constituency' : 'map';
    get('mapScopeLabel').textContent = boundaryLayer ? 'State / UT focus' : 'State / UT focus';
    get('mapScopeHint').textContent = boundaryLayer
      ? 'Show ' + type + ' boundaries for one state at a time.'
      : 'Choose a boundary map first to focus on a state.';
  }

  function refreshMapScopes(data) {
    const current = mapKey(restoredMapScope || mapScope.value) || 'all';
    restoredMapScope = '';
    const states = new Map();
    for (const feature of data.features || []) {
      const raw = featureState(feature.properties);
      const key = mapKey(raw);
      if (key && !states.has(key)) states.set(key,stateDisplayName(raw));
    }
    const options = [...states.entries()].sort((a,b)=>a[1].localeCompare(b[1],'en-IN')).map(([key,name])=>new Option(name,key));
    mapScope.replaceChildren(new Option('All India','all'),...options);
    mapScope.value = [...mapScope.options].some(option=>option.value===current) ? current : 'all';
  }

  function featureAnchor(feature) {
    const [west,east,south,north] = featureBounds([feature]);
    return [(west+east)/2,(south+north)/2];
  }

  function refreshFeaturePicker(data,features,scopeName) {
    const tools = get('mapBoundaryTools');
    const boundaryLayer = isBoundaryLayer();
    tools.hidden = isIndia() && !isStates() && !boundaryLayer;
    tools.querySelector('.map-manual-tools').hidden = !boundaryLayer;
    get('mapBulkApply').disabled = get('mapBulkSample').disabled = tools.hidden;
    refreshPlaceEditor(data,features);
    if (!boundaryLayer) return;
    const signature = mapDataKey() + '|' + mapScope.value;
    if (featurePick.dataset.signature === signature) return;
    const current = featurePick.value;
    const options = [...features].sort((a,b)=>featureLabel(a.properties).localeCompare(featureLabel(b.properties),'en-IN'))
      .map(feature=>{
        const option = new Option(featureLabel(feature.properties),featureIdentity(feature.properties));
        option.dataset.label = featureLabel(feature.properties);
        return option;
      });
    featurePick.replaceChildren(new Option('Choose a ' + (isDistricts() ? 'district' : isPC() ? 'Lok Sabha seat' : 'Assembly seat') + '…',''),...options);
    featurePick.dataset.signature = signature;
    featurePick.value = options.some(option=>option.value===current) ? current : '';
    const enabled = options.length > 0;
    featurePick.disabled = get('mapFeatureMark').disabled = get('mapFeaturePin').disabled = get('mapFeatureClear').disabled = get('mapBulkApply').disabled = get('mapBulkSample').disabled = !enabled;
    get('mapFeatureHint').textContent = enabled
      ? scopeName + ' · ' + options.length.toLocaleString('en-IN') + ' available. Choose one or click a boundary to colour and label it.'
      : 'Choose a State / UT first to load available boundaries.';
  }

  function refreshPlaceEditor(data,features) {
    currentMapFeatures = features;
    const picker = get('mapEditPlace');
    get('mapPlaceEditor').hidden = !features.length;
    const signature = mapDataKey()+'|'+mapScope.value+'|'+features.length;
    if (picker.dataset.signature===signature) return;
    const current = picker.value;
    picker.replaceChildren(new Option('Select a place to edit…',''),...[...features].sort((a,b)=>featureLabel(a.properties).localeCompare(featureLabel(b.properties))).map(feature=>new Option(featureLabel(feature.properties),featureIdentity(feature.properties))));
    picker.dataset.signature = signature;
    picker.value = features.some(feature=>featureIdentity(feature.properties)===current) ? current : '';
    syncPlaceEditor();
  }

  function selectedPlace() { return currentMapFeatures.find(feature=>featureIdentity(feature.properties)===get('mapEditPlace').value); }
  function syncPlaceEditor() {
    const feature = selectedPlace();
    get('mapPlaceFields').hidden = !feature;
    if (!feature) return;
    const id = featureIdentity(feature.properties), style = placeStyle(id);
    const data = dataSets[mapDataKey()];
    const row = mapDataRows((isStates() ? stateValues : get('mapValues')).value).find(([name])=>featureIdentity(resolveBoundaryFeature(name,data,currentMapFeatures)?.properties)===id);
    get('mapEditLabel').value = displayLabel(id,featureLabel(feature.properties));
    get('mapEditValue').value = row?.[1] || '';
    get('mapEditNote').value = row?.[2] || '';
    get('mapEditColor').value = style.color || (row?.[1] ? markColorValue(row[1]) : '') || markColors[markColor.value] || '#f47a21';
    get('mapEditVisible').checked = style.visible !== false;
    for (const [id,key,axis] of [['mapEditLabelX','offset','x'],['mapEditLabelY','offset','y'],['mapEditCardX','cardOffset','x'],['mapEditCardY','cardOffset','y']]) get(id).value=style[key]?.[axis] || 0;
  }

  function drawBoundaryStoryRail(ctx,rows,theme,top,bottom,map,layout,scopeName,count,offset={x:0,y:0}) {
    const selected = rows.slice(0,4);
    const right = layout === 'briefing' || layout === 'election';
    const x = (right ? 678 : 54) + offset.x, w = 348;
    const y = top + 6 + offset.y;
    const header = isPC() ? 'LOK SABHA' : isAC() ? 'ASSEMBLY' : 'DISTRICTS';
    block(ctx,x,y,w,116,20,theme.card);
    ctx.fillStyle = theme.accent;
    font(ctx,18,800);
    text(ctx,header,x+22,y+31,w-44);
    ctx.fillStyle = theme.ink;
    font(ctx,46,850);
    text(ctx,String(count),x+21,y+80,155);
    ctx.fillStyle = theme.soft;
    font(ctx,21,650);
    lines(ctx,(scopeName==='All India' ? 'mapped boundaries' : scopeName + ' boundaries'),x+150,y+57,w-170,25,2);
    const cards = selected.length ? selected : [{label:'Choose a boundary',color:theme.accent,note:'Use Colour & label to build this story.'}];
    const cardH = Math.max(74,Math.min(108,(bottom-y-138-(cards.length-1)*12)/cards.length));
    cards.forEach((row,index)=>{
      const cy = y+132+index*(cardH+12);
      block(ctx,x,cy,w,cardH,16,theme.card);
      block(ctx,x+15,cy+15,10,cardH-30,5,row.color || theme.accent);
      ctx.fillStyle = theme.ink;
      font(ctx,24,800);
      text(ctx,row.label,x+42,cy+35,w-58);
      ctx.fillStyle = theme.soft;
      font(ctx,18,600);
      lines(ctx,row.note || 'Marked for this story',x+42,cy+60,w-58,22,2);
    });
  }

  function drawMapComposition(ctx,rows,theme,top,bottom,map,layout,scopeName,count,offset={x:0,y:0}) {
    const dx = offset.x, dy = offset.y;
    const numeric = rows.filter(row=>Number.isFinite(row.value));
    const sum = numeric.reduce((total,row)=>total+row.value,0);
    const groups = new Map();
    for (const row of rows) {
      const key = row.item || row.note || 'Marked places';
      const group = groups.get(key) || {label:key,color:row.color || theme.accent,count:0};
      group.count++; groups.set(key,group);
    }
    const list = [...groups.values()].sort((a,b)=>b.count-a.count);
    const left = layout==='briefing' || layout==='election' ? 680 : 55;
    const card = (x,y,w,h,label,value,color=theme.accent) => {
      block(ctx,x+dx,y+dy,w,h,16,theme.card);
      ctx.fillStyle = color; font(ctx,18,800); text(ctx,label,x+20+dx,y+30+dy,w-40);
      ctx.fillStyle = theme.ink; font(ctx,52,850); text(ctx,value,x+20+dx,y+88+dy,w-40);
    };
    const prompt = rows.length ? rows : [{label:'Add your data',note:'Paste places and values to tell your story.',color:theme.accent}];
    if (layout==='callouts' || layout==='briefing') {
      const h = Math.max(85,Math.min(layout==='briefing' ? 108 : 145,(bottom-top-40)/Math.min(4,prompt.length)-16));
      prompt.slice(0,4).forEach((row,index)=>{
        const cardOffset = row.id ? placeStyle(row.id).cardOffset || {x:0,y:0} : {x:0,y:0};
        const x = left+dx+cardOffset.x, y = top+index*(h+16)+dy+cardOffset.y, width = 345;
        const anchor = row.anchor || row.state?.anchor;
        if (anchor && layout==='callouts') {
          const [ax,ay] = map.point(anchor);
          ctx.strokeStyle = row.color || theme.accent; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(map.x-16,ay); ctx.lineTo(x+width,y+h/2); ctx.stroke();
          ctx.beginPath(); ctx.arc(ax,ay,10,0,Math.PI*2); ctx.fillStyle = row.color || theme.accent; ctx.fill();
        }
        block(ctx,x,y,width,h,16,theme.card);
        if (row.id) cardDragAreas.push({key:'card:'+row.id,x,y,w:width,h});
        block(ctx,x+15,y+17,5,h-34,3,row.color || theme.accent);
        ctx.fillStyle = theme.ink; font(ctx,25,800);
        text(ctx,(layout==='callouts' ? String(index+1).padStart(2,'0')+'  ' : '')+row.label,x+32,y+38,width-48);
        ctx.fillStyle = theme.soft; font(ctx,21,550); lines(ctx,row.note || (Number.isFinite(row.value) ? number(row.value) : 'Marked place'),x+32,y+72,width-50,25,2);
      });
    } else if (layout==='dashboard') {
      card(60,top,455,116,'PLACES IN THIS STORY',String(rows.length));
      card(535,top,485,116,numeric.length ? 'TOTAL VALUE' : 'CATEGORIES',numeric.length ? number(sum) : String(groups.size),theme.secondary);
      const values = numeric.length ? numeric.slice(0,5).map(row=>({label:row.label,value:row.value,color:row.color})) : list.slice(0,5).map(row=>({...row,value:row.count}));
      const max = Math.max(1,...values.map(row=>Math.abs(row.value)));
      values.forEach((row,index)=>{
        const x=70+index*193+dx,y=bottom-72+dy;
        ctx.fillStyle=theme.ink; font(ctx,18,700); text(ctx,row.label,x,y,178);
        block(ctx,x,y+14,175,12,5,theme.card); block(ctx,x,y+14,Math.max(2,175*Math.abs(row.value)/max),12,5,row.color || theme.accent);
        font(ctx,21,800); text(ctx,number(row.value),x,y+54,175);
      });
    } else if (layout==='election') {
      card(680,top,345,120,'SEATS / PLACES MARKED',String(rows.length));
      (list.length ? list : [{label:'Add winning parties',count:0,color:theme.accent}]).slice(0,7).forEach((group,index)=>{
        const x=680+dx,y=top+145+index*75+dy;
        block(ctx,x,y,345,62,10,theme.card); block(ctx,x+14,y+17,24,28,5,group.color);
        ctx.fillStyle=theme.ink; font(ctx,23,750); text(ctx,group.label,x+52,y+39,230);
        ctx.textAlign='right'; font(ctx,28,850); text(ctx,String(group.count),x+326,y+41,65); ctx.textAlign='left';
      });
    } else if (layout==='seats') {
      ctx.fillStyle=theme.accent; font(ctx,106,850); text(ctx,String(rows.length),65+dx,top+104+dy,300);
      ctx.fillStyle=theme.ink; font(ctx,29,800); text(ctx,'PLACES MARKED',320+dx,top+60+dy,620);
      ctx.fillStyle=theme.soft; font(ctx,22,600); text(ctx,count+' available in '+scopeName,320+dx,top+98+dy,620);
      let x=70+dx; const y=bottom-70+dy, total=Math.max(1,rows.length);
      list.forEach(group=>{ const width=940*group.count/total; block(ctx,x,y,width,28,0,group.color); x+=width; });
      ctx.fillStyle=theme.ink; font(ctx,22,750); text(ctx,'DISTRIBUTION OF MARKED PLACES',70+dx,y-20,940);
    } else if (layout==='spotlight') {
      const row = prompt[0];
      block(ctx,54+dx,top+45+dy,290,350,18,theme.card);
      ctx.fillStyle=row.color || theme.accent; font(ctx,18,800); text(ctx,'IN FOCUS',75+dx,top+82+dy,245);
      ctx.fillStyle=theme.ink; font(ctx,41,850); lines(ctx,row.label,75+dx,top+146+dy,245,47,2);
      font(ctx,23,600); lines(ctx,row.note || 'Your selected place in focus',75+dx,top+257+dy,245,29,3);
      if (row.anchor) { const [x,y]=map.point(row.anchor); ctx.strokeStyle=row.color || theme.accent; ctx.lineWidth=5; ctx.beginPath(); ctx.arc(x,y,25,0,Math.PI*2); ctx.stroke(); }
    } else if (layout==='pinboard') {
      rows.slice(0,12).forEach((row,index)=>{
        const anchor=row.anchor || row.state?.anchor; if (!anchor) return;
        const [x,y]=map.point(anchor); ctx.beginPath(); ctx.arc(x+dx,y+dy,23,0,Math.PI*2);
        ctx.fillStyle=row.color || theme.accent; ctx.fill(); ctx.lineWidth=3; ctx.strokeStyle=theme.bg; ctx.stroke();
        ctx.fillStyle=theme.bg; ctx.textAlign='center'; font(ctx,24,850); text(ctx,String(index+1),x+dx,y+8+dy,36); ctx.textAlign='left';
      });
      ctx.fillStyle=theme.ink; font(ctx,23,800); text(ctx,'LOCATION INDEX · '+rows.length+' PLACES',65+dx,top+24+dy,940);
    }
  }

  function resolvePin(label,latText,lonText,data,features) {
    const lat = Number(latText), lon = Number(lonText);
    if (latText && lonText && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat)<=90 && Math.abs(lon)<=180) return {lat,lon};
    const known = placePins[mapKey(label).replace(/\s+/g,'')];
    if (known) return {lat:known[0],lon:known[1]};
    const feature = resolveBoundaryFeature(label,data,features);
    if (feature) {
      const [featureLon,featureLat] = featureAnchor(feature);
      return {lat:featureLat,lon:featureLon};
    }
    return null;
  }

  function projector(bounds,top,bottom,frame) {
    const [west,east,south,north] = bounds;
    const aspect = Math.cos((south+north)*Math.PI/360);
    const area = frame || {x:90,y:top,width:900,height:bottom-top};
    const scale = Math.min(area.width/((east-west)*aspect),(area.height-38)/(north-south));
    const width = (east-west)*scale*aspect, height = (north-south)*scale;
    const x = area.x+(area.width-width)/2, y = area.y+(area.height-height)/2;
    return {x,y,width,height,point:([lon,lat]) => [x+(lon-west)*scale*aspect,y+(north-lat)*scale]};
  }

  function indiaBounds([west,south,east,north], zoom=false) {
    const pad = zoom ? Math.max(.08,(east-west)*.13,(north-south)*.13) : .7;
    return [west-pad,east+pad,south-pad,north+pad];
  }

  function mixColor(a,b,t) {
    const rgb = value => value.slice(1).match(/../g).map(pair => parseInt(pair,16));
    const from = rgb(a), to = rgb(b);
    return 'rgb(' + from.map((channel,i) => Math.round(channel + (to[i]-channel)*t)).join(',') + ')';
  }

  function polygonPath(geometry,project) {
    const path = new Path2D();
    const polygons = geometry.type==='Polygon' ? [geometry.coordinates] : geometry.coordinates;
    for (const polygon of polygons) for (const ring of polygon) {
      if (!ring.length) continue;
      path.moveTo(...project(ring[0]));
      for (let i=1; i<ring.length; i++) path.lineTo(...project(ring[i]));
      path.closePath();
    }
    return path;
  }

  function drawCalloutRail(ctx,rows,theme,top,bottom,map,layout,offset={x:0,y:0}) {
    const selected = rows.slice(0,4);
    if (!selected.length) return;
    const rightSide = layout === 'briefing';
    const x = (rightSide ? 682 : 64) + offset.x, w = 334;
    const available = bottom-top-20;
    const h = Math.max(98,Math.min(138,(available-(selected.length-1)*16)/selected.length));
    selected.forEach((row,index) => {
      const y = top+10+index*(h+16)+offset.y;
      const accent = ['#ef6b73','#f4bd50','#5ed1c5','#8674f7'][index];
      const [anchorX,anchorY] = map.point(row.state.anchor);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(anchorX,anchorY);
      const elbow = rightSide ? map.x+map.width+18 : map.x-18;
      ctx.lineTo(elbow,anchorY);
      ctx.lineTo(elbow,y+h/2);
      ctx.lineTo(rightSide ? x : x+w,y+h/2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(anchorX,anchorY,17,0,Math.PI*2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = theme.bg;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = theme.bg;
      ctx.textAlign = 'center';
      font(ctx,20,800);
      text(ctx,String(index+1),anchorX,anchorY+7,28);
      ctx.textAlign = 'left';
      block(ctx,x,y,w,h,18,theme.card);
      block(ctx,x+18,y+17,42,42,21,accent);
      ctx.fillStyle = theme.bg;
      ctx.textAlign = 'center';
      font(ctx,22,800);
      text(ctx,String(index+1),x+39,y+45,30);
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.ink;
      font(ctx,25,800);
      text(ctx,row.state.name,x+75,y+35,w-92);
      if (Number.isFinite(row.value)) {
        ctx.fillStyle = accent;
        font(ctx,24,800);
        text(ctx,number(row.value),x+75,y+62,w-92);
      }
      ctx.fillStyle = theme.soft;
      font(ctx,19,600);
      lines(ctx,row.note || 'Highlighted state',x+18,y+h-24,w-36,23,2);
    });
    if (layout==='dashboard') {
      const y = bottom-118+offset.y;
      block(ctx,x,y,w,108,18,theme.bg);
      ctx.fillStyle = theme.accent;
      font(ctx,18,800);
      text(ctx,'STORY SIGNAL',x+18,y+30,w-36);
      ctx.fillStyle = theme.ink;
      font(ctx,39,800);
      text(ctx,String(rows.length).padStart(2,'0'),x+18,y+78,110);
      ctx.fillStyle = theme.soft;
      font(ctx,19,600);
      lines(ctx,'state highlights ready for your story',x+100,y+57,w-118,23,2);
    }
  }

  function compactPlace(value) {
    return mapKey(value).replace(/[^a-z0-9\u0c80-\u0cff]+/gi,'').replace(/(district|constituency|assembly|loksabha|seat)$/,'');
  }

  function resolveBoundaryFeature(name,data,features) {
    const direct = data.names?.get(mapKey(name));
    const directFeature = features.find(feature=>featureIdentity(feature.properties)===String(direct));
    if (directFeature) return directFeature;
    const target = compactPlace(name);
    if (!target) return null;
    const matches = features.filter(feature=>compactPlace(featureLabel(feature.properties))===target);
    if (matches.length===1) return matches[0];
    const close = features.filter(feature=>{
      const candidate = compactPlace(featureLabel(feature.properties));
      return candidate.length>3 && (candidate.startsWith(target) || target.startsWith(candidate));
    });
    return close.length===1 ? close[0] : null;
  }

  function comparisonValues(raw,data,features) {
    const before = new Map(), beforeStyles = new Map();
    const after = new Map(), afterStyles = new Map();
    let matched = 0, skipped = 0;
    for (const [rawName,rawBefore='',rawAfter='',rawNote=''] of mapDataRows(raw)) {
      const feature = resolveBoundaryFeature(rawName,data,features);
      const beforeValue = rawBefore || '';
      const afterValue = rawAfter || '';
      if (!feature || (!beforeValue && !afterValue) ||
        (beforeValue && !validNumber(beforeValue) && !colorToken(beforeValue)) ||
        (afterValue && !validNumber(afterValue) && !colorToken(afterValue))) { skipped++; continue; }
      const id = featureIdentity(feature.properties);
      before.set(id,validNumber(beforeValue) ? Number(beforeValue) : null);
      after.set(id,validNumber(afterValue) ? Number(afterValue) : null);
      if (colorToken(beforeValue)) beforeStyles.set(id,markColorValue(beforeValue));
      if (colorToken(afterValue)) afterStyles.set(id,markColorValue(afterValue));
      if (rawNote) after.set(id,validNumber(afterValue) ? Number(afterValue) : null);
      matched++;
    }
    return {before,beforeStyles,after,afterStyles,matched,skipped};
  }

  let metroProgress = null, metroAnimation = 0;
  let metroRouteCache = {source:null};
  function renderMap() {
    activeFont = mapTypeface();
    mapCanvas.dataset.draggable = 'true';
    const metro = isMetro(), india = isIndia(), stateMode = isStates(), boundaryLayer = isBoundaryLayer();
    // India boundary views are intentionally state-first. This avoids stale
    // district/constituency names leaking between different map layers.
    if (get('mapMetroTools')) get('mapMetroTools').hidden = !metro;
    get('mapCountryOptions').hidden = india || metro;
    get('mapStateOptions').hidden = !stateMode;
    get('mapLayoutField').hidden = metro;
    get('mapScopeRow').hidden = metro;
    mapScope.disabled = !boundaryLayer;
    syncScopeCopy(boundaryLayer);
    get('mapIndiaCredits').hidden = !india;
    get('mapWorldCredits').hidden = india || metro;
    stateFocus.setAttribute('aria-pressed',String(Boolean(focusCode)));
    stateFocus.textContent = focusCode ? 'Show all India' : 'Focus state';
    hitAreas = [];
    outlineHitPath = null;
    const data = dataSets[mapDataKey()];
    if (!data) {
      if (metro) get('mapMetroApply').disabled = true;
      enableMap(false);
      void loadMap(mapDataKey());
      return;
    }
    if (boundaryLayer && mapScope.dataset.layer !== mapDataKey()) {
      refreshMapScopes(data);
      mapScope.dataset.layer = mapDataKey();
    }

    const metroEditor = self.AviBengaluruMetro;
    const metroLook = get('mapMetroLook')?.value;
    const applied = metro ? get('mapMetroApplied').value : '';
    if (applied && applied!==metroRouteCache.source) {
      metroRouteCache = {source:applied,...metroEditor.verifyRoutes(applied,data)};
    }
    const customRoutes = applied && metroRouteCache.routes.length ? metroRouteCache.routes : null;
    const metroLines = metro ? customRoutes || data.lines.filter(line=>get('mapMetroLine').value==='all' || line.name===get('mapMetroLine').value) : [];
    if (metro && metroProgress===null) {
      const count = customRoutes?.length || 0;
      get('mapMetroLine').disabled = Boolean(count);
      get('mapMetroFeedback').textContent = count ? count+' verified '+(count===1?'route':'routes')+' · '+customRoutes.reduce((sum,line)=>sum+line.stops.length,0)+' station stops across the routes.' : '';
      get('mapMetroApply').disabled = false;
    }
    const baseTheme = metro ? metroEditor.themes[metroLook] : (() => {
      const [bg,card,ink,accent,secondary] = designLooks[get('mapDesign').value] || designLooks.signal;
      return {bg,card,ink,accent,secondary,soft:ink+'bb',line:accent+'88'};
    })();
    const theme = get('mapUseCustomColors').checked ? {...baseTheme,bg:get('mapBackgroundColor').value,ink:get('mapTextColor').value,accent:get('mapAccentColor').value,card:get('mapPanelColor').value,soft:get('mapTextColor').value,line:get('mapAccentColor').value+'66'} : baseTheme;
    const layout = metro ? 'atlas' : get('mapLayout').value;
    get('mapComparisonTools').hidden = !(layout==='comparison' && (!india || stateMode || boundaryLayer));
    const height = Number(get('mapShape').value);
    const credit = [get('mapSource').value.trim(),metro ? '© OpenStreetMap contributors · Vonter bmrcl-gtfs (ODbL)' : 'Made with AvI Studio'].filter(Boolean).join('  ·  ');
    const titleSize = Number(get('mapTitleSize').value);
    const bodySize = Number(get('mapBodySize').value);
    const {ctx,top,bottom,titleArea,deckArea} = begin(mapCanvas,height,theme,get('mapTitle').value || (metro ? 'Namma Metro' : 'Untitled map'),get('mapDeck').value,credit,metro ? 'BENGALURU TRANSIT' : 'MAP GRAPHIC',{
      titleX:mapPositions.title.x,titleY:mapPositions.title.y,deckX:mapPositions.deck.x,deckY:mapPositions.deck.y,titleSize,bodySize,noFrame:true,
    });
    const focus = stateMode && focusCode ? data.states.find(state => state.code === focusCode) : null;
    const scopeKey = boundaryLayer ? mapKey(mapScope.value) : 'all';
    const scopedFeatures = boundaryLayer && scopeKey !== 'all'
      ? data.features.filter(feature=>mapKey(featureState(feature.properties))===scopeKey)
      : stateMode ? data.states.map(state=>({geometry:state.geometry,properties:{code:state.code,NAME:state.name}})) : (data.features || []);
    const scopeName = boundaryLayer && scopeKey !== 'all'
      ? (mapScope.options[mapScope.selectedIndex]?.textContent || 'the selected state')
      : 'All India';
    refreshFeaturePicker(data,scopedFeatures,scopeName);
    if (metro) {
      get('mapBoundaryTools').hidden = true;
      get('mapPlaceEditor').hidden = true;
    }
    const view = metro ? metroEditor.bounds(metroLines) : boundaryLayer ? featureBounds(scopedFeatures) : india ? indiaBounds(focus ? focus.bounds : data.bounds, Boolean(focus)) : regions[territory.value];
    const fills = new Map();
    const markStyles = new Map();
    const markNotes = new Map();
    const markItems = new Map();
    const categoryLegend = new Map();
    const stateRows = [];
    let skipped = 0;
    const savedValues = get('mapValues').value;
    const input = metro ? '' : stateMode ? stateValues.value : (india && !boundaryLayer) ? '' : savedValues;
    for (const line of input.split('\n').filter(value => value.trim())) {
      const [label,raw,note] = line.split('|');
      const id = boundaryLayer ? featureIdentity(resolveBoundaryFeature(label,data,scopedFeatures)?.properties) : data.names.get(mapKey(label));
      const value = raw?.trim();
      if (!id) {
        // Boundary marks are controlled by the picker. Old names saved from a
        // previous layer should not create a distracting error state.
        if (!boundaryLayer) skipped++;
      }
      else if (value && !validNumber(value) && !colorToken(value)) skipped++;
      else {
        const numeric = value && validNumber(value) ? Number(value) : null;
        fills.set(id,numeric);
        if (value && colorToken(value)) {
          const color = placeStyle(id).color || markColorValue(value);
          markStyles.set(id,color);
          categoryLegend.set(value,color);
          markItems.set(id,value);
        }
        if (placeStyle(id).color) markStyles.set(id,placeStyle(id).color);
        if (note?.trim()) markNotes.set(id,note.trim());
        if (stateMode) {
          const state = data.states.find(item => item.code===id);
          if (state) stateRows.push({id,label:displayLabel(id,state.name),state,value:numeric,color:markStyles.get(id) || theme.accent,note:note?.trim() || value || '',anchor:state.anchor});
        }
      }
    }
    const isComparison = (!india || stateMode || boundaryLayer) && layout==='comparison';
    const comparison = isComparison ? comparisonValues(get('mapComparisonData').value,data,scopedFeatures) : null;
    if (comparison) {
      fills.clear();
      markStyles.clear();
      for (const [id,value] of comparison.after) fills.set(id,value);
      for (const [id,color] of comparison.afterStyles) markStyles.set(id,color);
      skipped += comparison.skipped;
      categoryLegend.clear();
      for (const [,before,after] of mapDataRows(get('mapComparisonData').value)) for (const value of [before,after]) {
        if (value && colorToken(value)) categoryLegend.set(value,markColorValue(value));
      }
    }
    if (metro) for (const line of metroLines) {
      categoryLegend.set(line.name+' Line',(metroLook==='paper' ? metroEditor.printColors : metroEditor.colors)[line.name]);
    }
    const values = [...fills.values()].filter(Number.isFinite);
    const beforeValues = comparison ? [...comparison.before.values()].filter(Number.isFinite) : [];
    const sharedValues = [...values,...beforeValues];
    const low = sharedValues.length ? Math.min(...sharedValues) : 0;
    const high = sharedValues.length ? Math.max(...sharedValues) : 1;
    const beforeLow = low, beforeHigh = high;
    const categorical = ['#a43e50','#416a8b','#507850','#a75332','#6b4d8a','#277d79'];
    const railLayout = !focus && ['callouts','briefing','election'].includes(layout);
    const legendSpace = values.length ? (categoryLegend.size ? 170 : 77) : categoryLegend.size ? 95 : 8;
    const railWidth = railLayout ? 520 : 0;
    const rightRail = layout === 'briefing' || layout === 'election';
    const mapScale = Number(get('mapScale').value)/100;
    const storyHeight = bottom-top-legendSpace;
    const defaultFrame = railLayout ? {x:rightRail ? 54 : 450,y:top,width:rightRail ? 590 : 580,height:storyHeight}
      : isComparison ? {x:570,y:top+54,width:440,height:bottom-top-legendSpace-62}
      : layout==='dashboard' ? {x:140,y:top+135,width:800,height:storyHeight-225}
      : layout==='spotlight' ? {x:365,y:top+50,width:665,height:storyHeight-70}
      : layout==='seats' ? {x:155,y:top+165,width:770,height:storyHeight-270}
      : {x:90,y:top,width:900,height:bottom-top-legendSpace};
    const scaledFrame = {width:defaultFrame.width*mapScale,height:(defaultFrame.height)*mapScale};
    scaledFrame.x = defaultFrame.x+(defaultFrame.width-scaledFrame.width)/2+mapPositions.map.x;
    scaledFrame.y = defaultFrame.y+(defaultFrame.height-scaledFrame.height)/2+mapPositions.map.y;
    const map = projector(view,top,bottom-legendSpace,scaledFrame);
    const beforeFrame = isComparison ? {
      x:70+mapPositions.map.x,
      y:top+54+mapPositions.map.y,
      width:440*mapScale,
      height:(bottom-top-legendSpace-62)*mapScale,
    } : null;
    const beforeMap = beforeFrame ? projector(view,top,bottom-legendSpace,beforeFrame) : null;
    dragAreas = [
      titleArea,
      deckArea,
      {key:'map',x:map.x-22,y:map.y-22,w:map.width+44,h:map.height+44},
    ];
    if (beforeMap) dragAreas.push({key:'map',x:beforeMap.x-22,y:beforeMap.y-46,w:beforeMap.width+44,h:beforeMap.height+90});
    const labelBoxes = [];
    labelDragAreas = [];
    cardDragAreas = [];
    const pendingBoundaryLabels = [];
    const boundaryRows = [];
    block(ctx,map.x-13,map.y-13,map.width+26,map.height+26,18,theme.bg);
    ctx.lineJoin = 'round';

    function labelAt(label,x,y,color,id='') {
      if ((!metro && get('mapLabelMode').value==='off') || (id && placeStyle(id).visible===false)) return;
      const labelSize = Number(get('mapLabelSize').value);
      const offset = id ? placeStyle(id).offset || {x:0,y:0} : {x:0,y:0};
      x += offset.x; y += offset.y;
      font(ctx,labelSize,800);
      const width = Math.min(250,ctx.measureText(label).width) + 18;
      const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
      const candidates = [[0,0],[0,-36],[0,36],[30,-65],[-30,65]];
      for (const [dx,dy] of candidates) {
        const left = clamp(x+dx-width/2,40,1040-width);
        const top = clamp(y+dy-20,38,height-143);
        const box = [left,top,left+width,top+30];
        if (labelBoxes.some(([l,t,r,b]) => box[0]<r+4 && box[2]>l-4 && box[1]<b+4 && box[3]>t-4)) continue;
        labelBoxes.push(box);
        if (dx || dy) {
          ctx.beginPath();
          ctx.moveTo(x,y);
          ctx.lineTo(clamp(x,left,left+width),clamp(y,top,top+30));
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = theme.line;
          ctx.stroke();
        }
        block(ctx,left,top,width,30,6,theme.bg);
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        text(ctx,label,left+width/2,top+22,width-12);
        ctx.textAlign = 'left';
        if (id) labelDragAreas.push({key:'label:'+id,x:left,y:top,w:width,h:30});
        return;
      }
    }

    function featureColor(id,index,sourceFills=fills,sourceStyles=markStyles,sourceLow=low,sourceHigh=high) {
      const value = sourceFills.get(id);
      if (!sourceFills.has(id)) return mixColor(theme.card,theme.ink,.18);
      if (sourceStyles.has(id)) return sourceStyles.get(id);
      if (value===null) return stateMode ? categorical[index%categorical.length] : theme.accent;
      return mixColor(theme.card,theme.accent,sourceHigh===sourceLow ? .9 : .28 + .72*((value-sourceLow)/(sourceHigh-sourceLow)));
    }

    if (beforeMap && comparison) {
      block(ctx,beforeMap.x-13,beforeMap.y-13,beforeMap.width+26,beforeMap.height+26,18,theme.bg);
      ctx.fillStyle = theme.secondary;
      font(ctx,20,850);
      text(ctx,'BEFORE',beforeMap.x,beforeMap.y-26,beforeMap.width);
      ctx.save();
      ctx.beginPath();
      ctx.rect(beforeMap.x,beforeMap.y,beforeMap.width,beforeMap.height);
      ctx.clip();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 1.25;
      for (const [index,feature] of scopedFeatures.entries()) {
        const {geometry,properties} = feature;
        if (!geometry || !['Polygon','MultiPolygon'].includes(geometry.type)) continue;
        const path = polygonPath(geometry,beforeMap.point);
        const id = featureIdentity(properties);
        ctx.fillStyle = featureColor(id,index,comparison.before,comparison.beforeStyles,beforeLow,beforeHigh);
        ctx.strokeStyle = theme.bg;
        ctx.fill(path,'evenodd');
        ctx.stroke(path);
      }
      ctx.restore();
      ctx.fillStyle = theme.soft;
      font(ctx,18,650);
      text(ctx,comparison.matched ? comparison.matched+' places compared' : 'Paste matching comparison data',beforeMap.x,beforeMap.y+beforeMap.height+30,beforeMap.width);
    }
    if (isComparison) {
      ctx.fillStyle = theme.accent;
      font(ctx,20,850);
      text(ctx,'AFTER',map.x,map.y-26,map.width);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(map.x,map.y,map.width,map.height);
    ctx.clip();

    if (metro) {
      pendingBoundaryLabels.push(...metroEditor.draw(ctx,map,theme,metroLines,data.stations,{
        look:metroLook,labels:get('mapMetroLabels').value,language:get('mapMetroLanguage').value,
        custom:Boolean(customRoutes), train:get('mapMetroTrain').checked, progress:metroProgress,
      }));
    } else if (india && !boundaryLayer) {
      const outline = polygonPath(data.outline,map.point);
      ctx.fillStyle = stateMode ? mixColor(theme.card,theme.ink,.18) : theme.accent;
      outlineHitPath = outline;
      if (!focus) ctx.fill(outline,'evenodd');
      if (stateMode) {
        ctx.save();
        ctx.clip(outline,'evenodd');
        const states = focus ? [focus] : data.states;
        for (const state of states) {
          const path = polygonPath(state.geometry,map.point);
          ctx.fillStyle = focus && !fills.has(state.code) ? theme.accent : featureColor(state.code,[...fills.keys()].indexOf(state.code));
          ctx.fill(path,'evenodd');
          ctx.lineWidth = 1.55;
          ctx.strokeStyle = theme.bg;
          ctx.stroke(path);
          hitAreas.push({code:state.code,path});
        }
        ctx.restore();
        const labels = get('mapLabelMode').value;
        if (labels !== 'off') {
          const named = [...states].sort((a,b)=>Number(fills.has(b.code))-Number(fills.has(a.code)));
          for (const state of named) {
            if (!focus && !fills.has(state.code) && labels !== 'all') continue;
            const [x,y] = map.point(state.anchor);
            const value = fills.get(state.code);
            const name = displayLabel(state.code,state.name);
            pendingBoundaryLabels.push({id:state.code,label:name+(Number.isFinite(value) ? ' · '+number(value) : ''),x,y});
          }
        }
      }
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = theme.line;
      if (!focus) ctx.stroke(outline);
    } else {
      ctx.lineWidth = 1.25;
      for (const feature of scopedFeatures) {
        const {geometry,properties} = feature;
        if (!geometry || !['Polygon','MultiPolygon'].includes(geometry.type)) continue;
        const id = featureIdentity(properties);
        const path = polygonPath(geometry,map.point);
        hitAreas.push({code:id,path});
        ctx.fillStyle = featureColor(id,boundaryRows.length);
        ctx.strokeStyle = theme.bg;
        ctx.fill(path,'evenodd');
        ctx.stroke(path);
        if (fills.has(id)) {
          const [lon,lat] = featureAnchor(feature);
          const [x,y] = map.point([lon,lat]);
          const label = displayLabel(id,featureLabel(properties));
          boundaryRows.push({id,label,value:fills.get(id),item:markItems.get(id),color:markStyles.get(id) || theme.accent,note:markNotes.get(id) || (Number.isFinite(fills.get(id)) ? number(fills.get(id)) : markItems.get(id) || 'Marked on the map'),anchor:[lon,lat]});
          pendingBoundaryLabels.push({id,label,x,y});
        } else if (get('mapLabelMode').value==='all') {
          const [x,y] = map.point(featureAnchor(feature));
          pendingBoundaryLabels.push({id,label:displayLabel(id,featureLabel(properties)),x,y});
        }
      }
    }

    // Labels must be painted after every polygon; adjacent seats would
    // otherwise paint over labels that were drawn earlier in the loop.

    let pinCount = 0;
    for (const line of get('mapPins').value.split('\n').filter(value => value.trim())) {
      const [label,latText,lonText] = line.split('|').map(value => value.trim());
      const station = metro && !latText && data.stations.find(stop=>[stop.id,stop.name,stop.kannada].some(name=>mapKey(name)===mapKey(label)));
      const point = label && pinCount < 10 ? (station ? {lon:station.point[0],lat:station.point[1]} : resolvePin(label,latText,lonText,data,scopedFeatures)) : null;
      if (!point) {
        skipped++;
        continue;
      }
      const {lat,lon} = point;
      if (lon<view[0] || lon>view[1] || lat<view[2] || lat>view[3]) continue;
      const [baseX,baseY] = map.point([lon,lat]);
      const x = baseX+mapPositions.pins.x, y = baseY+mapPositions.pins.y;
      if (focus && !ctx.isPointInPath(hitAreas[0].path,baseX,baseY,'evenodd')) continue;
      pinCount++;
      ctx.beginPath();
      const marker = 10*Number(get('mapMarkerSize').value)/100;
      ctx.arc(x,y,marker,0,Math.PI*2);
      ctx.fillStyle = theme.secondary;
      ctx.fill();
      ctx.strokeStyle = theme.bg;
      ctx.lineWidth = 3;
      ctx.stroke();
      pendingBoundaryLabels.push({id:'',label,x:x+marker+20,y:y+marker+12});
      dragAreas.push({key:'pins',x:x-marker-14,y:y-marker-14,w:marker*2+28,h:marker*2+28});
    }
    ctx.restore();
    for (const {id,label,x,y} of pendingBoundaryLabels) labelAt(label,x,y,theme.ink,id);
    if (mapOverlayImage) {
      const ratio = mapOverlayImage.naturalWidth / mapOverlayImage.naturalHeight || 1;
      const imageScale=Number(get('mapOverlayScale').value || 100)/100;
      const maxWidth = Math.min(250,map.width*.36)*imageScale, maxHeight = Math.min(210,map.height*.30)*imageScale;
      let width = maxWidth, height = width/ratio;
      if (height>maxHeight) { height=maxHeight; width=height*ratio; }
      const x = map.x+map.width-width-18+mapPositions.image.x;
      const y = map.y+18+mapPositions.image.y;
      block(ctx,x-7,y-7,width+14,height+14,12,theme.bg);
      ctx.drawImage(mapOverlayImage,x,y,width,height);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x,y,width,height);
      dragAreas.push({key:'image',x:x-12,y:y-12,w:width+24,h:height+24});
    }

    const storyRows = stateMode ? stateRows : boundaryRows;
    if (!isComparison && layout!=='atlas') {
      drawMapComposition(ctx,storyRows,theme,top,bottom-legendSpace,map,layout,scopeName,scopedFeatures.length,mapPositions.rail);
    }
    if (railLayout) {
      dragAreas.push({key:'rail',x:(rightRail ? 660 : 44)+mapPositions.rail.x,y:top+mapPositions.rail.y,w:376,h:bottom-top-legendSpace});
    } else if (['dashboard','seats','spotlight'].includes(layout)) {
      dragAreas.push({key:'rail',x:50+mapPositions.rail.x,y:top+mapPositions.rail.y,w:layout==='spotlight' ? 310 : 980,h:layout==='spotlight' ? storyHeight*.65 : 145});
    }
    dragAreas.push(...cardDragAreas,...labelDragAreas);
    if (self.AviMapWidgets) dragAreas.push(...self.AviMapWidgets.render(ctx,{...theme,fontFamily:mapTypeface()},1080,height));

    if (values.length) {
      const x = 95, y = bottom-44, width = 320;
      const gradient = ctx.createLinearGradient(x,0,x+width,0);
      gradient.addColorStop(0,mixColor(theme.card,theme.accent,.28));
      gradient.addColorStop(1,theme.accent);
      ctx.fillStyle = gradient;
      ctx.fillRect(x,y,width,15);
      ctx.fillStyle = theme.ink;
      font(ctx,22);
      text(ctx,number(low),x,y+40,150);
      if (low!==high) {
        ctx.textAlign = 'right';
        text(ctx,number(high),x+width,y+40,150);
        ctx.textAlign = 'left';
      }
    }
    if (categoryLegend.size) {
      [...categoryLegend].slice(0,8).forEach(([label,color],index)=>{
        const x = 70+(index%4)*250, y = bottom-(values.length ? 132 : 57)+Math.floor(index/4)*37;
        block(ctx,x,y-17,18,18,5,color);
        ctx.fillStyle = theme.ink;
        font(ctx,21,700);
        text(ctx,label,x+29,y,210);
      });
    }
    const scopedMessage = metro ? metroLines.map(line=>line.name).join(', ')+' · Drag station labels or the map to arrange your graphic. ' : boundaryLayer ? 'Showing ' + scopedFeatures.length.toLocaleString('en-IN') + ' ' + (isDistricts() ? 'district' : isPC() ? 'Lok Sabha constituency' : 'Assembly constituency') + (scopeKey==='all' ? ' boundaries across India.' : ' boundaries in ' + scopeName + '.') + ' ' : '';
    const markMessage = boundaryLayer && boundaryRows.length ? boundaryRows.length + (boundaryRows.length===1 ? ' boundary marked. ' : ' boundaries marked. ') : boundaryLayer ? 'Choose a boundary above to colour and label it. ' : '';
    if (metroProgress===null) mapStatus.textContent = (skipped ? skippedRows(skipped) + ' Add a supported place name or Label | latitude | longitude. ' : '') + scopedMessage + markMessage + 'Drag headline, map, pins, story cards, or an uploaded photo to arrange this composition.';
    const subject = metro ? 'Bengaluru Namma Metro' : stateMode ? (focus ? focus.name : 'India, 36 states and union territories') : boundaryLayer ? scopeName + ' boundary map' : india ? 'India national outline' : 'Regional map';
    mapCanvas.setAttribute('aria-label',subject + '. ' + boundaryRows.length + ' marked boundaries and ' + pinCount + ' visible pins.');
    enableMap(true);
  }

  const inflight = new Set();
  async function loadMap(key) {
    if (inflight.has(key)) return;
    inflight.add(key);
    mapStatus.textContent = 'Loading map data…';
    try {
      if (key==='metro') {
        dataSets.metro = await self.AviBengaluruMetro.load();
      } else if (key==='india') {
        const localMap = self.AVI_INDIA_MAP;
        let data;
        if (localMap) data = JSON.parse(JSON.stringify(localMap));
        else {
          const response = await fetch('./assets/india-map.json.gz');
          if (!response.ok) throw new Error();
          const bytes = await response.arrayBuffer();
          const header = new Uint8Array(bytes,0,2);
          data = header[0]===31 && header[1]===139
            ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
            : JSON.parse(new TextDecoder().decode(bytes));
        }
        if (data.states?.length!==36 || !data.outline) throw new Error();
        data.names = new Map();
        const options = [];
        for (const state of data.states) {
          for (const value of [state.name,state.code,state.code.slice(3)]) data.names.set(mapKey(value),state.code);
          const option = document.createElement('option');
          option.value = state.code;
          option.textContent = state.name;
          options.push(option);
        }
        for (const [alias,code] of [['ಕರ್ನಾಟಕ','IN-KA'],['Orissa','IN-OD'],['Telengana','IN-TG'],['Pondicherry','IN-PY'],['Uttaranchal','IN-UT'],['New Delhi','IN-DL']]) data.names.set(mapKey(alias),code);
        statePick.replaceChildren(...options);
        statePick.value = 'IN-KA';
        statePick.disabled = get('mapStateHighlight').disabled = stateFocus.disabled = false;
        dataSets.india = data;
      } else if (key==='districts') {
        const response = await fetch('./assets/india-districts-display.geojson');
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.features) || data.features.length < 700) throw new Error();
        const karnatakaResponse = await fetch('./assets/karnataka-districts-display.geojson');
        if (!karnatakaResponse.ok) throw new Error('Karnataka district data could not load.');
        const karnataka = await karnatakaResponse.json();
        if (karnataka.features?.length!==31 || !karnataka.features.some(feature=>feature.properties.code==='738')) throw new Error('Karnataka district file is incomplete.');
        data.features = data.features.filter(feature=>mapKey(featureState(feature.properties))!=='karnataka').concat(karnataka.features);
        data.names = new Map();
        for (const feature of data.features) {
          const p = feature.properties || {};
          for (const value of [p.district,p.code]) if (value) data.names.set(mapKey(value),p.code || p.district);
        }
        for (const [alias,code] of [['Ramanagara','631'],['Bengaluru South','631'],['Bengaluru Urban','525'],['Bangalore Urban','525'],['Bengaluru Rural','526'],['Bangalore Rural','526'],['Kolar','542'],['Kalaburagi','538'],['Gulbarga','538'],['Davangere','535'],['Bellary','528'],['Bijapur','530'],['Shimoga','547'],['Vijayanagar','738']]) data.names.set(mapKey(alias),code);
        data.bounds = featureBounds(data.features);
        dataSets.districts = data;
        refreshMapScopes(data);
      } else if (key==='pc' || key==='ac') {
        const response = await fetch(key==='pc' ? './assets/india-pc-2019-display.geojson' : './assets/india-ac-display.geojson');
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.features) || !data.features.length) throw new Error();
        if (key==='ac') {
          // The supplied reference file contains a few placeholder polygons
          // with AC_NO 0 and no constituency name. They are not real seats.
          data.features = data.features.filter(feature=>{
            const p = feature.properties || {};
            return Number(p.AC_NO) > 0 && Boolean(String(p.AC_NAME || '').trim());
          });
        }
        data.names = new Map();
        for (const feature of data.features) {
          const p = feature.properties || {}, id = String(featureIdentity(p));
          for (const value of [featureLabel(p),id,p.pc_name,p.PC_NAME,p.AC_NAME]) if (value) data.names.set(mapKey(value),id);
        }
        data.bounds = featureBounds(data.features);
        dataSets[key] = data;
        refreshMapScopes(data);
      } else {
        const response = await fetch('./assets/vision/world.geojson');
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.features) || !data.features.length) throw new Error();
        data.names = new Map();
        for (const {properties:p} of data.features) for (const value of [p.ADMIN,p.NAME,p.NAME_LONG,p.ADM0_A3,p.ISO_A2,p.ISO_A3,p.ISO_A3_EH]) {
          if (value && value!=='-99') data.names.set(mapKey(value),p.ADM0_A3);
        }
        dataSets.world = data;
      }
      if (key===mapDataKey()) {
        renderMap();
        if (undoButton) currentMapEdit = mapSnapshot();
      }
    } catch (error) {
      console.error('Map layer error',key,error);
      if (key===mapDataKey()) mapStatus.textContent = 'Map data could not load: ' + (error?.message || 'unknown error');
    } finally { inflight.delete(key); }
  }

  const mapFields = ['mapRegion','mapScope','mapDesign','mapTheme','mapLayout','mapTitle','mapDeck','mapValues','mapBulkData','mapComparisonData','mapPins','mapSource','mapShape','mapStateValues','mapLabels','mapLabelMode','mapLabelSize','mapFont','mapCustomFont','mapTitleSize','mapBodySize','mapScale','mapMarkerSize','mapOverlayScale','mapUseCustomColors','mapBackgroundColor','mapTextColor','mapAccentColor','mapPanelColor','mapMarkColor','mapMetroLine','mapMetroLook','mapMetroLabels','mapMetroLanguage','mapMetroApplied','mapMetroTrain'];
  const saveMap = editable(mapFields,'app_mapGraphic',renderMap);
  const syncMapControls = () => {
    get('mapCustomColors').hidden = !get('mapUseCustomColors').checked;
    for (const [id,suffix] of [['mapTitleSize',''],['mapBodySize',''],['mapScale','%'],['mapMarkerSize','%']]) get(id+'Out').textContent = get(id).value+suffix;
  };
  // Fresh position store prevents an old drag offset from covering a new
  // composition after the canvas was redesigned.
  try { mapPositions = safePositions(JSON.parse(lsGet('app_mapPositions_v4') || 'null')); } catch {}
  for (const id of ['mapTitleSize','mapBodySize','mapScale','mapMarkerSize','mapUseCustomColors']) get(id).addEventListener('input',syncMapControls);
  get('mapUseCustomColors').addEventListener('change',syncMapControls);
  mapDesign.addEventListener('change',()=>{ get('mapUseCustomColors').checked=false; syncMapControls(); saveMap(); });
  const resetMapPositions = () => { mapPositions = safePositions(); for (const style of Object.values(mapPlaceStyles)) { delete style.offset; delete style.cardOffset; } savePlaceStyles(); lsSet('app_mapPositions_v4',JSON.stringify(mapPositions)); renderMap(); };
  get('mapResetPositions').addEventListener('click',resetMapPositions);
  get('mapResetVisual').addEventListener('click',resetMapPositions);
  get('mapLayout').addEventListener('change',resetMapPositions);
  function selectedBoundaryFeature() {
    const data = dataSets[mapDataKey()];
    if (!data || !isBoundaryLayer() || !featurePick.value) return null;
    return data.features.find(feature=>featureIdentity(feature.properties)===featurePick.value) || null;
  }
  function markBoundary(addPin=false) {
    const feature = selectedBoundaryFeature();
    if (!feature) return;
    const label = featureLabel(feature.properties);
    const data = dataSets[mapDataKey()];
    const id = featureIdentity(feature.properties);
    const features = scopedBoundaryFeatures(data);
    const lines = get('mapValues').value.split('\n').filter(Boolean)
      .filter(line=>featureIdentity(resolveBoundaryFeature(line.split('|')[0],data,features)?.properties)!==id);
    lines.push(id + ' | ' + markColor.value);
    get('mapValues').value = lines.join('\n');
    mapPlaceStyles[styleKey(id)]={...placeStyle(id),color:markColors[markColor.value] || '#f47a21'};
    savePlaceStyles();
    get('mapEditPlace').value=id;
    if (addPin) {
      const [lon,lat] = featureAnchor(feature);
      const pins = get('mapPins').value.split('\n').filter(Boolean);
      if (!pins.some(line=>mapKey(line.split('|')[0])===mapKey(label))) pins.push(label + ' | ' + lat.toFixed(4) + ' | ' + lon.toFixed(4));
      get('mapPins').value = pins.join('\n');
    }
    saveMap();
    syncPlaceEditor();
  }
  function scopedBoundaryFeatures(data) {
    if (isStates()) return data.states.map(state=>({geometry:state.geometry,properties:{code:state.code,NAME:state.name}}));
    const scope = mapKey(mapScope.value);
    return !isBoundaryLayer() || scope==='all' ? data.features : data.features.filter(feature=>mapKey(featureState(feature.properties))===scope);
  }
  // Accept spreadsheet rows as well as the simple Name | Value format.
  function mapDataRows(raw) {
    return raw.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
      if (!line.includes('|') && !line.includes('\t') && !line.includes(',') && /\s+[-–—]\s+/.test(line)) return line.split(/\s+[-–—]\s+/).map(value=>value.trim());
      const separator = line.includes('|') ? '|' : line.includes('\t') ? '\t' : ',';
      const fields = []; let value = '', quoted = false;
      for (let i=0;i<line.length;i++) {
        const char = line[i];
        if (char==='"') {
          if (quoted && line[i+1]==='"') { value += '"'; i++; }
          else quoted = !quoted;
        } else if (char===separator && !quoted) { fields.push(value.trim()); value = ''; }
        else value += char;
      }
      fields.push(value.trim());
      return fields.map((field,index)=>index>0 && /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(field) ? field.replace(/,/g,'') : field);
    }).filter(([name,value])=>!(/^(name|state|district|constituency|seat|country)$/i.test(name) && /^(value|number|party|winning party|before)$/i.test(value || '')));
  }
  function applyBulkData(raw,mode='bulk') {
    const data = dataSets[mapDataKey()];
    if (!data || (isIndia() && !isStates() && !isBoundaryLayer())) return;
    const features = scopedBoundaryFeatures(data);
    const output = [];
    const seen = new Set();
    let matched=0, skipped=0;
    for (const [rawName,rawValue='',third='',fourth='',customLabel=''] of mapDataRows(raw)) {
      const feature = resolveBoundaryFeature(rawName,data,features);
      const id = feature ? featureIdentity(feature.properties) : '';
      if (!rawName || !feature || seen.has(id)) { skipped++; continue; }
      const value = rawValue || markColor.value;
      if (value && !validNumber(value) && !colorToken(value)) { skipped++; continue; }
      seen.add(id);
      const explicitColor = explicitMapColor(third) || explicitMapColor(fourth);
      const note = explicitMapColor(third) ? fourth : third;
      const key = styleKey(id);
      const previous = mapPlaceStyles[key] || {};
      // Pasting new values recalculates automatic colours unless a colour is
      // supplied explicitly in this row. Never silently reuse a blue marker.
      mapPlaceStyles[key] = {...previous,color:explicitColor || '',...(customLabel ? {label:customLabel} : {})};
      output.push(id + ' | ' + value + (note ? ' | ' + note : ''));
      matched++;
    }
    (isStates() ? stateValues : get('mapValues')).value = output.join('\n');
    savePlaceStyles();
    const label = mode==='comparison' ? 'comparison after-values' : 'map marks';
    get(mode==='comparison' ? 'mapComparisonStatus' : 'mapBulkStatus').textContent = matched
      ? matched + ' ' + label + ' applied.' + (skipped ? ' ' + skippedRows(skipped) : '')
      : 'No rows matched the selected map. Check the place names or choose the matching State / UT.';
    saveMap();
    syncPlaceEditor();
  }
  get('mapEditPlace').addEventListener('change',syncPlaceEditor);
  get('mapSavePlace').addEventListener('click',()=>{
    const feature=selectedPlace(); if (!feature) return;
    const id=featureIdentity(feature.properties), data=dataSets[mapDataKey()];
    const target=isStates() ? stateValues : get('mapValues');
    const rows=target.value.split('\n').filter(line=>line.trim() && featureIdentity(resolveBoundaryFeature(line.split('|')[0],data,currentMapFeatures)?.properties)!==id);
    const value=get('mapEditValue').value.trim() || markColor.value;
    if (!validNumber(value) && !colorToken(value)) { get('mapPlaceStatus').textContent='Enter a number, party, or item name.'; return; }
    rows.push([id,value,get('mapEditNote').value.trim()].join(' | ')); target.value=rows.join('\n');
    const offset={x:Number(get('mapEditLabelX').value)||0,y:Number(get('mapEditLabelY').value)||0};
    const cardOffset={x:Number(get('mapEditCardX').value)||0,y:Number(get('mapEditCardY').value)||0};
    mapPlaceStyles[styleKey(id)]={...placeStyle(id),label:get('mapEditLabel').value.trim() || featureLabel(feature.properties),color:get('mapEditColor').value,visible:get('mapEditVisible').checked,offset,cardOffset};
    savePlaceStyles(); saveMap();
    get('mapPlaceStatus').textContent='Updated '+featureLabel(feature.properties)+'. Drag its label in the preview to position it.';
  });
  get('mapEditReset').addEventListener('click',()=>{ const feature=selectedPlace(); if (!feature) return; delete mapPlaceStyles[styleKey(featureIdentity(feature.properties))]; savePlaceStyles(); syncPlaceEditor(); renderMap(); });
  get('mapFeatureMark').addEventListener('click',()=>markBoundary(false));
  get('mapFeaturePin').addEventListener('click',()=>markBoundary(true));
  get('mapFeatureClear').addEventListener('click',()=>{ get('mapValues').value = ''; saveMap(); });
  get('mapBulkApply').addEventListener('click',()=>applyBulkData(get('mapBulkData').value));
  get('mapBulkSample').addEventListener('click',()=>{
    const data = dataSets[mapDataKey()];
    const features = data ? scopedBoundaryFeatures(data).slice(0,4) : [];
    get('mapBulkData').value = features.map((feature,index)=>featureLabel(feature.properties)+' | '+(isAC() || isPC() ? ['BJP','INC','JD(S)','BJP'][index] : [42,31,18,27][index])+' | Illustrative data').join('\n');
    applyBulkData(get('mapBulkData').value);
  });
  get('mapComparisonApply').addEventListener('click',()=>applyBulkData(mapDataRows(get('mapComparisonData').value).map(([name,before,after])=>{
    return [name,after,before ? 'Before: '+before : ''].join(' | ');
  }).join('\n'),'comparison'));
  get('mapComparisonSample').addEventListener('click',()=>{
    const data = dataSets[mapDataKey()];
    const features = data ? scopedBoundaryFeatures(data).slice(0,4) : [];
    get('mapComparisonData').value = features.map((feature,index)=>featureLabel(feature.properties)+' | '+(isAC() || isPC() ? ['BJP | INC','INC | BJP','JD(S) | BJP','INC | JD(S)'][index] : ['22 | 42','31 | 19','18 | 37','12 | 28'][index])).join('\n');
    get('mapComparisonStatus').textContent = 'Illustrative example loaded for the selected map.';
    saveMap();
  });
  for (const button of document.querySelectorAll('[data-map-nudge]')) button.addEventListener('click',()=>{
    const target = get('mapNudgeTarget').value;
    const delta = {left:[-12,0],right:[12,0],up:[0,-12],down:[0,12]}[button.dataset.mapNudge];
    if (!mapPositions[target] || !delta) return;
    mapPositions[target] = {x:mapPositions[target].x+delta[0],y:mapPositions[target].y+delta[1]};
    mapPositions = safePositions(mapPositions);
    lsSet('app_mapPositions_v4',JSON.stringify(mapPositions));
    renderMap();
  });
  let overlayAttempt = 0;
  get('mapOverlayFile').addEventListener('change',async event=>{
    const file = event.target.files?.[0];
    if (!file) return;
    const attempt = ++overlayAttempt;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (attempt!==overlayAttempt) return;
      mapOverlayImage = image;
      get('mapOverlayClear').disabled = false;
      renderMap();
      recordMapEdit();
    } catch {
      if (attempt===overlayAttempt) mapStatus.textContent = 'That overlay image could not be opened. Try a JPEG, PNG, or WebP.';
    } finally { URL.revokeObjectURL(url); }
  });
  get('mapOverlayClear').addEventListener('click',()=>{ ++overlayAttempt; mapOverlayImage = null; get('mapOverlayFile').value = ''; get('mapOverlayClear').disabled = true; renderMap(); });
  syncMapControls();

  function canvasPoint(event) {
    const rect = mapCanvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*mapCanvas.width/rect.width,y:(event.clientY-rect.top)*mapCanvas.height/rect.height};
  }
  mapCanvas.addEventListener('pointerdown',event=>{
    const point = canvasPoint(event);
    const area = [...dragAreas].reverse().find(item=>point.x>=item.x && point.x<=item.x+item.w && point.y>=item.y && point.y<=item.y+item.h);
    if (!area) return;
    if (area.key.startsWith('widget:')) self.AviMapWidgets?.select(area.key);
    if (area.key.startsWith('label:') || area.key.startsWith('card:')) {
      get('mapEditPlace').value=area.key.slice(area.key.indexOf(':')+1); syncPlaceEditor();
    }
    const position = area.key.startsWith('label:') ? placeStyle(area.key.slice(6)).offset || {x:0,y:0} : area.key.startsWith('card:') ? placeStyle(area.key.slice(5)).cardOffset || {x:0,y:0} : mapPositions[area.key] || {x:0,y:0};
    dragState = {key:area.key,start:point,last:point,position:{...position},moving:false};
    mapCanvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  mapCanvas.addEventListener('pointermove',event=>{
    if (!dragState) return;
    const point = canvasPoint(event);
    if (!dragState.moving && Math.hypot(point.x-dragState.start.x,point.y-dragState.start.y)<4) return;
    dragState.moving = true;
    mapCanvas.dataset.dragging = 'true';
    const position = {x:Math.round(dragState.position.x+point.x-dragState.start.x),y:Math.round(dragState.position.y+point.y-dragState.start.y)};
    if (dragState.key.startsWith('widget:')) self.AviMapWidgets?.move(dragState.key,point.x-dragState.last.x,point.y-dragState.last.y);
    else if (dragState.key.startsWith('label:')) {
      const id=dragState.key.slice(6); mapPlaceStyles[styleKey(id)]={...placeStyle(id),offset:position};
    } else if (dragState.key.startsWith('card:')) {
      const id=dragState.key.slice(5); mapPlaceStyles[styleKey(id)]={...placeStyle(id),cardOffset:position};
    } else mapPositions[dragState.key]=position;
    dragState.last=point;
    renderMap();
  });
  function endMapDrag(event) {
    if (!dragState) return;
    if (dragState.moving) {
      mapPositions = safePositions(mapPositions);
      lsSet('app_mapPositions_v4',JSON.stringify(mapPositions));
      savePlaceStyles();
      self.AviMapWidgets?.endDrag();
      suppressMapClick = true;
    }
    dragState = null;
    delete mapCanvas.dataset.dragging;
    if (mapCanvas.hasPointerCapture(event.pointerId)) mapCanvas.releasePointerCapture(event.pointerId);
    renderMap();
    syncPlaceEditor();
    recordMapEdit();
  }
  mapCanvas.addEventListener('pointerup',endMapDrag);
  mapCanvas.addEventListener('pointercancel',endMapDrag);

  function toggleState(code) {
    const data = dataSets.india;
    const state = data?.states.find(item=>item.code===code);
    if (!state) return;
    const lines = stateValues.value.split('\n').filter(line=>line.trim());
    const remaining = lines.filter(line=>data.names.get(mapKey(line.split('|')[0]))!==code);
    stateValues.value = (remaining.length === lines.length ? [...lines,state.name] : remaining).join('\n');
    saveMap();
  }

  get('mapStateHighlight').addEventListener('click',()=>toggleState(statePick.value));
  stateFocus.addEventListener('click',()=>{ focusCode = focusCode ? '' : statePick.value; renderMap(); });
  statePick.addEventListener('change',()=>{ if (focusCode) { focusCode = statePick.value; renderMap(); } });
  function useMetroCopy() {
    if (get('mapTitle').value==='India at a glance') get('mapTitle').value='Namma Metro';
    if (get('mapDeck').value==='State highlights and a location pin') get('mapDeck').value='Bengaluru rail network';
    if (get('mapPins').value.replace(/\r/g,'')==='Koppal\nRaichur\nBallari\nGangavati') get('mapPins').value='';
  }
  territory.addEventListener('change',()=>{
    focusCode = '';
    if (isBoundaryLayer()) get('mapValues').value = '';
    if (isMetro()) useMetroCopy();
    saveMap();
  });
  get('openBengaluruMetro').addEventListener('click',()=>{
    territory.value='bengaluru';
    focusCode='';
    useMetroCopy();
    saveMap();
  });
  const metroBulk = get('mapMetroBulk'), metroApplied = get('mapMetroApplied'), metroPlay = get('mapMetroPlay');
  metroBulk.value = metroApplied.value;
  get('mapMetroExample').addEventListener('click',()=>{
    metroBulk.value='Purple | Whitefield | Indiranagar | Majestic\nGreen | Majestic | Jayanagar | RV Road\nYellow | RV Road | Silk Board | Bommasandra';
    metroBulk.focus();
  });
  function verifyAndFitMetroRoutes() {
    const data = dataSets.metro;
    if (!data) return;
    const source = metroBulk.value.trim();
    const result = self.AviBengaluruMetro.verifyRoutes(source,data);
    if (result.errors.length || !result.routes.length) {
      get('mapMetroFeedback').textContent=result.errors.join('\n') || 'Paste at least two stops.';
      return;
    }
    metroApplied.value=source;
    metroRouteCache={source,...result};
    mapPositions.map={x:0,y:0};
    get('mapScale').value='100';
    lsSet('app_mapPositions_v4',JSON.stringify(mapPositions));
    syncMapControls();
    saveMap();
  }
  get('mapMetroApply').addEventListener('click',verifyAndFitMetroRoutes);
  metroBulk.addEventListener('input',event=>{
    if (event.inputType==='insertFromPaste') verifyAndFitMetroRoutes();
  });
  get('mapMetroClear').addEventListener('click',()=>{
    metroApplied.value='';
    get('mapMetroLine').value='all';
    saveMap();
  });
  function stopMetroPreview() {
    if (metroAnimation) cancelAnimationFrame(metroAnimation);
    metroAnimation=0;
    metroProgress=null;
    metroPlay.textContent='Play train preview';
    metroPlay.setAttribute('aria-pressed','false');
  }
  metroPlay.addEventListener('click',()=>{
    if (metroAnimation) {stopMetroPreview();renderMap();return;}
    if (!dataSets.metro) return;
    get('mapMetroTrain').checked=true;
    saveMap();
    metroPlay.textContent='Pause train preview';
    metroPlay.setAttribute('aria-pressed','true');
    const start=performance.now();
    let last=0;
    function tick(now) {
      if (!isMetro() || !mapCanvas.getClientRects().length || !get('mapMetroTrain').checked) {
        stopMetroPreview();
        if (isMetro()) renderMap();
        return;
      }
      if (now-last>=65) {
        metroProgress=((now-start)%18000)/18000;
        renderMap();
        last=now;
      }
      metroAnimation=requestAnimationFrame(tick);
    }
    metroAnimation=requestAnimationFrame(tick);
  });
  if (isMetro()) useMetroCopy();
  if (typeof location!=='undefined' && new URLSearchParams(location.search).get('map')==='bengaluru') {
    territory.value='bengaluru';
    useMetroCopy();
  }
  mapScope.addEventListener('change',renderMap);
  mapCanvas.addEventListener('click',event=>{
    if (suppressMapClick) { suppressMapClick = false; return; }
    const point=canvasPoint(event);
    const widgetArea=[...dragAreas].reverse().find(area=>area.key.startsWith('widget:') && point.x>=area.x && point.x<=area.x+area.w && point.y>=area.y && point.y<=area.y+area.h);
    if (widgetArea) { self.AviMapWidgets?.select(widgetArea.key); return; }
    if ((!isStates() && !isBoundaryLayer()) || !hitAreas.length) return;
    const rect = mapCanvas.getBoundingClientRect();
    const x = (event.clientX-rect.left)*mapCanvas.width/rect.width;
    const y = (event.clientY-rect.top)*mapCanvas.height/rect.height;
    const ctx = mapCanvas.getContext('2d');
    if (isStates() && (!outlineHitPath || !ctx.isPointInPath(outlineHitPath,x,y,'evenodd'))) return;
    const hit = hitAreas.find(({path})=>ctx.isPointInPath(path,x,y,'evenodd'));
    if (!hit) return;
    if (isBoundaryLayer()) {
      featurePick.value = hit.code;
    }
    if (isStates()) statePick.value = hit.code;
    get('mapEditPlace').value=hit.code; syncPlaceEditor();
    mapStatus.textContent='Selected '+featureLabel(selectedPlace()?.properties)+'. Edit its label, value, and colour in the place editor.';
  });
  const undoButton = get('mapUndo'), redoButton = get('mapRedo');
  const undoStack = [], redoStack = [];
  const mapHistoryFields = [...mapFields,'mapStatePick'].map(get).filter(Boolean);
  let restoringMap = false;
  let editField = null;
  function mapSnapshot() {
    const widgets = self.AviMapWidgets?.getState();
    return {
      settings:JSON.stringify({
        fields:mapHistoryFields.map(field=>field.type==='checkbox' ? field.checked : field.value),
        positions:mapPositions,places:mapPlaceStyles,focusCode,widgets:widgets?.widgets,
      }),
      overlay:mapOverlayImage, selectedWidget:widgets?.selected,
    };
  }
  let currentMapEdit = mapSnapshot();
  function syncHistoryButtons() {
    if (undoButton) undoButton.disabled = !undoStack.length;
    if (redoButton) redoButton.disabled = !redoStack.length;
  }
  function recordMapEdit(field=null) {
    if (!undoButton || restoringMap) return;
    const next = mapSnapshot();
    if (next.settings===currentMapEdit.settings && next.overlay===currentMapEdit.overlay) return;
    if (!field || editField!==field) {
      undoStack.push(currentMapEdit);
      if (undoStack.length>40) undoStack.shift();
    }
    editField = field;
    currentMapEdit = next;
    redoStack.length = 0;
    syncHistoryButtons();
  }
  function restoreMapEdit(from,to) {
    if (dragState || !from.length) return;
    const snapshot = from.pop();
    to.push(currentMapEdit);
    restoringMap = true;
    try {
      const next = JSON.parse(snapshot.settings);
      mapHistoryFields.forEach((field,index)=>{
        if (field.type==='checkbox') field.checked = next.fields[index];
        else field.value = next.fields[index];
      });
      restoredMapScope = next.fields[mapHistoryFields.indexOf(mapScope)];
      mapScope.dataset.layer = '';
      mapPositions = next.positions;
      mapPlaceStyles = next.places;
      focusCode = next.focusCode;
      ++overlayAttempt;
      mapOverlayImage = snapshot.overlay;
      get('mapOverlayFile').value = '';
      get('mapOverlayClear').disabled = !mapOverlayImage;
      self.AviMapWidgets?.restoreState({widgets:next.widgets,selected:snapshot.selectedWidget});
      savePlaceStyles();
      lsSet('app_mapPositions_v4',JSON.stringify(mapPositions));
      syncMapControls();
      saveMap();
      syncPlaceEditor();
      currentMapEdit = snapshot;
      editField = null;
    } finally {
      restoringMap = false;
      syncHistoryButtons();
    }
  }
  undoButton?.addEventListener('click',()=>restoreMapEdit(undoStack,redoStack));
  redoButton?.addEventListener('click',()=>restoreMapEdit(redoStack,undoStack));
  if (undoButton) {
    const lab = get('mapGraphicsLab');
    for (const eventType of ['click','change','input']) lab.addEventListener(eventType,event=>{
      if (event.target===undoButton || event.target===redoButton || event.target===mapCanvas) return;
      const field = eventType==='input' && event.target.matches('textarea,input:not([type=checkbox]):not([type=file])') ? event.target : null;
      Promise.resolve().then(()=>{
        recordMapEdit(field);
        if (eventType==='change') editField = null;
      });
    });
    document.addEventListener('keydown',event=>{
      if (!lab.getClientRects().length || !(event.ctrlKey || event.metaKey) || event.altKey ||
          event.target.closest?.('input,textarea,select,[contenteditable],dialog')) return;
      const key = event.key.toLowerCase();
      if (key!=='z' && key!=='y') return;
      const redo = key==='y' || event.shiftKey;
      if (!(redo ? redoStack : undoStack).length) return;
      event.preventDefault();
      if (redo) restoreMapEdit(redoStack,undoStack); else restoreMapEdit(undoStack,redoStack);
    });
  }
  document.addEventListener('avi-map-widgets-change',()=>{
    renderMap();
    if (!dragState && undoButton) Promise.resolve().then(()=>{
      const active = document.activeElement;
      recordMapEdit(active?.matches('textarea,input:not([type=checkbox])') ? active : null);
    });
  });
  get('mapGraphicsLab').addEventListener('creator-tool-open',()=>{ open = true; renderMap(); });
  // Map data is independent of the current visible tab and web-font loading.
  // Begin immediately so Map graphics is ready as soon as it is opened.
  renderMap();
  document.fonts.ready.then(() => { renderInfo(); if(open) renderMap(); });
})();
