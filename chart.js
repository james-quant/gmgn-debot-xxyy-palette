/* MAIN world, top frame only. No message channel, storage, datafeed or trading calls.
   All keys are display properties from XXYY's published chart overrides (main-CFo16-FN.js).
   Read/write/restore a fixed palette on the pre-existing TradingView instance. */
(() => {
  if(top!==window||location.origin!=='https://gmgn.ai')return;
  const root=document.documentElement,selector='iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"]',sessions=new Map();
  // Original TradingView UI and canvas use this stack; XXYY's trade labels use Arial instead.
  const chartFamily="-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, sans-serif";
  const frameCSS=`:root{--tv-color-platform-background:#111114;--tv-color-pane-background:#111114;--tv-color-pane-background-secondary:#18181a;--tv-color-pane-background-hover:#27272b;--tv-color-toolbar-button-background-hover:#27272b;--tv-color-toolbar-button-text:#8d8f9e;--tv-color-toolbar-button-text-hover:#fdfbfc;--tv-color-toolbar-button-text-active:#568afa;--tv-color-item-active-text:#568afa;--tv-color-toolbar-divider-background:#27272b}
    body{font-family:${chartFamily}!important;}
    .layout__area--top,.layout__area--left,.layout__area--bottom{background:#111114!important;}`;
  const base={'paneProperties.background':'#111114','paneProperties.backgroundType':'solid','paneProperties.vertGridProperties.color':'#18181a','paneProperties.horzGridProperties.color':'#18181a','paneProperties.crossHairProperties.color':'#27272b','scalesProperties.fontSize':14,'scalesProperties.lineColor':'#27272b','scalesProperties.textColor':'#8d8f9e'};
  const match=(a,b)=>typeof a==='string'&&typeof b==='string'?a.toLowerCase()===b.toLowerCase():a===b;
  function roundTrip(target,read,values){
    const old={},wanted={},touched={};
    for(const [k,v] of Object.entries(values)){let value;try{value=read(k);}catch{continue;}
      if(typeof v===typeof value&&!match(v,value)){old[k]=value;wanted[k]=v;}}
    try{if(Object.keys(wanted).length)target.applyOverrides(wanted);}catch{/* a build may implement only part of the known API */}
    for(const k of Object.keys(wanted))try{if(match(read(k),wanted[k]))touched[k]=wanted[k];}catch{}
    return ()=>{const restore={};for(const k of Object.keys(touched))try{
      // Preserve an explicit user edit made after entering XXYY mode.
      if(match(read(k),touched[k]))restore[k]=old[k];
    }catch{}try{if(Object.keys(restore).length)target.applyOverrides(restore);}catch{}};
  }
  // The published GMGN library assigns customFontFamily at bootstrap, before DOM CSS.
  // Its own watched setter also updates canvas labels and the time axis; scope it to this iframe.
  const fontModules=new WeakMap(),fontChunk='xxyy-local-typeface-'+Math.random().toString(36).slice(2);
  function chartTypeface(f){
    let undo=()=>{};
    try{
      const w=f.contentWindow,q=w.webpackChunktradingview;
      if(!Array.isArray(q))return undo;
      if(!fontModules.has(q)){
        // Webpack runs the callback only for a not-yet-seen chunk ID; no modules or URLs are added.
        const entry=[[fontChunk],{},req=>{
          if(typeof req.m?.[706071]==='function')fontModules.set(q,req(706071));
        }];
        try{q.push(entry);}finally{const i=q.indexOf(entry);if(i!==-1)q.splice(i,1);}
      }
      const mod=fontModules.get(q),value=mod?.CHART_FONT_FAMILY_WV,set=mod?.setChartFontFamily;
      if(typeof value?.value!=='function'||typeof set!=='function')return undo;
      const old=value.value();if(typeof old!=='string'||old===chartFamily)return undo;
      const refresh=()=>{
        // These two native option caches key by size only. A 14px → 14px change
        // otherwise leaves Geist in the canvas even after the UI font changes.
        const c=w.chartWidget,m=c?.model?.()?.model?.(),t=c?._timeAxisWidget;
        const p=m?.priceAxisRendererOptions?.();
        if(p&&typeof p.fontSize==='number'&&p===m._rendererOptionsProvider?._rendererOptions){
          p.fontSize=-1;m.priceAxisRendererOptions();
        }
        if(t?._rendererOptions&&typeof t.rendererOptions==='function'){t._rendererOptions=null;t.rendererOptions();}
        m?.fullUpdate?.();
      };
      set(chartFamily);
      undo=()=>{if(value.value()===chartFamily){set(old);try{refresh();}catch{}}};
      refresh();
    }catch{/* Unrecognised chart runtime: never intercept the global canvas prototype. */}
    return undo;
  }
  // Translate *existing* bar marks at their native coordinates. No invented trades,
  // no saved drawings. Hit regions follow the visible labels, not the hidden native dots.
  const markId=/^(?<scope>[^|]+)\|(?<time>\d{9,14})\/(?:(?<special>MyTrading|DevTrading)|(?<addr>0x[\da-f]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})\/(?<kind>following|remarks|OtherTagTrading|renowned|kol))\/(?<side>buy|sell)$/i;
  const addressKey=a=>typeof a!=='string'?'':/^0x[0-9a-f]{40}$/i.test(a)?a.toLowerCase():/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)?a:'';
  const human=s=>typeof s==='string'&&!addressKey(s.trim())&&!/^(?:0x)?[\da-z]{2,12}(?:\.\.\.|…)[\da-z]{2,12}$/i.test(s.trim())?Array.from(s.replace(/[\s\u200b]+/g,' ').trim()).slice(0,64).join(''):'';
  const idbResult=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  // GMGN stores EVM and case-sensitive Solana wallet remarks in its own UI database.
  // Read only existing records; retain only matches for the current chart in memory.
  async function walletNotes(keys){
    const notes=new Map();if(!keys.size||!(await indexedDB.databases()).some(d=>d.name==='gmgn'))return notes;
    const request=indexedDB.open('gmgn');request.onupgradeneeded=()=>request.transaction.abort();
    const db=await idbResult(request);
    try{if(!db.objectStoreNames.contains('app_state'))return notes;
      for(const network of new Set([...keys].map(a=>/^0x/i.test(a)?'evm':'sol'))){
        const rec=await idbResult(db.transaction('app_state','readonly').objectStore('app_state').get('mark_wallet_v1_'+network));
        for(const [raw,v] of Object.entries(rec||{})){const a=addressKey(raw);if(keys.has(a)&&human(v?.mark))notes.set(a,human(v.mark));}
      }
    }finally{db.close();}return notes;
  }
  function nameSources(session,items,src){
    const keys=new Set();for(const m of items){const k=addressKey(markId.exec(m?.originalItem?.id)?.groups?.addr);if(k)keys.add(k);}
    const sig=JSON.stringify([...keys].sort()),now=Date.now();
    if(session.nameSig!==sig||!session.nextNotes||now>=session.nextNotes){
      const seq=session.noteSeq=(session.noteSeq||0)+1;session.nameSig=sig;session.nextNotes=now+30000;
      walletNotes(keys).then(notes=>{if(sessions.get(session.frame)!==session||session.noteSeq!==seq)return;
        session.notes=notes;src.updateAllViewsAndRepaint?.();}).catch(()=>{if(session.noteSeq===seq){session.notes=null;src.updateAllViewsAndRepaint?.();}});
    }
    const names=new Map(),put=(a,v)=>{a=addressKey(a);const n=human(v);if(keys.has(a)&&n)names.set(a,n);};
    let client=session.queryClientHost?.isConnected&&typeof session.queryClient?.getQueryCache==='function'?session.queryClient:null;
    if(!client){
      const el=document.querySelector('[data-testid=follow-tracking-row-maker] a,[data-sentry-component=TokenCenter]');
      let f=el?.[Object.keys(el||{}).find(k=>k.startsWith('__reactFiber$'))];
      for(let i=0;f&&i<80;i++,f=f.return){
        const cand=f.memoizedProps?.value;
        if(typeof cand?.getQueryCache==='function'){client=cand;session.queryClient=cand;session.queryClientHost=el;break;}
      }
    }
    if(client){
      try{
        const matches=client.getQueryCache().findAll({queryKey:['get-follow-wallet-activity']});
        for(const q of matches)if(Array.isArray(q.state?.data))for(const item of q.state.data){
          const a=addressKey(item?.maker),who=item?.maker_info;if(!a||!keys.has(a))continue;
          const same=!who?.address||addressKey(who.address)===a;
          put(a,human(item.nick_name)||human(item.twitter_name)||(same&&(human(who?.name)||human(who?.twitter_name)||human(who?.twitter_username))));
        }
      }catch{}
    }
    for(const row of document.querySelectorAll('[data-sentry-component=WalletTrack] [data-gdh-track-maker][data-gdh-track-nick]'))put(row.dataset.gdhTrackMaker,row.dataset.gdhTrackNick);
    for(const a of document.querySelectorAll('[data-testid=follow-tracking-row-maker] a[href*="/address/"]')){
      if(a.origin===location.origin)put(a.pathname.split('/').filter(Boolean).pop(),a.textContent);
    }
    const prev=session.names;session.names=names;
    if(session.marker&&(!prev||prev.size!==names.size||[...names].some(([k,v])=>prev.get(k)!==v)))src.updateAllViewsAndRepaint?.();
  }
  // Match the exact record underlying GMGN's native mark tooltip. In particular,
  // historical KOL marks need not occur in the wallet monitor's latest 100 rows.
  function chartNames(s){
    const mgr=window[s.frame.id]?.datafeed?.markManager,c=mgr?.chartMarkManagerMap?.get?.(s.api);
    if(!c||c.chart!==s.api||typeof mgr.scopeOfChart!=='function')return null;
    const scope=mgr.scopeOfChart(c),[chain,token]=s.api.symbol().split('/');
    const owners={following:c.followingMarkData,remarks:c.remarkMarkData,othertagtrading:c.otherTagMarkData,renowned:c.otherTagMarkData,kol:c.otherTagMarkData};
    return (g,key,stored)=>{
      const ds=owners[g.kind.toLowerCase()],sym=ds?.currentSymbol;
      if(g.scope!==scope||!sym||sym.chain!==chain||!addressKey(token)||addressKey(sym.address)!==addressKey(token))return '';
      const live=human(ds.getRemark?.(chain,g.addr)?.mark);
      if(live||stored)return live||stored;
      const bucket=ds.resultMap?.get?.(Number(g.time));
      const row=bucket?.get?.(g.addr)??bucket?.get?.(key);
      const cache=ds.makerCacheMap?.get?.(g.addr)??ds.makerCacheMap?.get?.(key);
      if(row&&addressKey(row.wallet_address)===key){
        const name=human(row.name)||human(row.twitter_name)||human(row.twitter_username);
        if(name)return human(ds.getMarkTitle?.(row,chain))||name;
      }
      return human(cache?.name)||human(cache?.maker_twitter_name)||human(cache?.maker_twitter_username);
    };
  }
  function tradeMark(m,names,zh,notes,lookup){
    const id=m?.originalItem?.id;
    if(typeof id!=='string'||!Number.isFinite(m.x)||!Number.isFinite(m.y))return null;
    const g=markId.exec(id)?.groups;if(!g)return null;
    const key=addressKey(g.addr),buy=g.side.toLowerCase()==='buy',count=m.clusterCount;
    let resolved='';if(key){const stored=notes?.get(key);
      try{resolved=lookup?.(g,key,stored)||'';}catch{/* Native tooltip schema changed. */}
      resolved=resolved||stored||names.get(key)||'';}
    const name=g.special?(/^dev/i.test(g.special)?'Dev':zh?'我的':'Me'):(resolved||key.slice(0,4)+'…'+key.slice(-4));
    return {x:m.x,y:m.y,named:!!resolved,buy,label:name+' '+(buy?'Buy':'Sell')+(Number.isInteger(count)&&count>1?' ×'+count:'')};
  }
  // Renderer dots have their own GMGN offsets. Resolve the exact native bar at its
  // original x and project both wick ends through this pane's current price scale.
  function wickReader(frame){
    const widget=frame.contentWindow.chartWidget?.model?.(),time=widget?.model?.()?.timeScale?.();
    const series=widget?.mainSeries?.(),bars=series?.bars?.(),scale=series?.priceScale?.(),base=series?.firstValue?.();
    if(!time?.coordinateToIndex||!time.indexToCoordinate||!bars?.search||!scale?.priceToCoordinate||!Number.isFinite(base))return null;
    const cache=new Map();
    return x=>{
      const i=time.coordinateToIndex(x);if(!Number.isInteger(i)||Math.abs(time.indexToCoordinate(i)-x)>.51)return null;
      if(cache.has(i))return cache.get(i);
      const row=bars.search(i),v=row?.index===i?row.value:null;let edges=null;
      if(Number.isFinite(v?.[2])&&Number.isFinite(v[3])){
        const h=scale.priceToCoordinate(v[2],base),l=scale.priceToCoordinate(v[3],base);
        if(Number.isFinite(h)&&Number.isFinite(l))edges={top:Math.min(h,l),bottom:Math.max(h,l)};
      }
      cache.set(i,edges);return edges;
    };
  }
  function markLayer(session){
    const f=session.frame,api=session.api;
    try{
      const src=api.getBarsMarksSources?.().find(src=>src.name?.()==='UserDefinedBarsMarks');
      const view=src?.paneViews?.()[0],r=view?.renderer?.();
      if(session.marker?.r!==r){session.marker?.stop();session.marker=null;}
      if(!r||typeof r.draw!=='function'||typeof r.hitTest!=='function'||typeof r._hitTestDot!=='function'||typeof view._showItem!=='function'||typeof view._hideItem!=='function'||typeof view._unpinAndHideTooltip!=='function'||!Array.isArray(r._data?.items))return;
      nameSources(session,r._data.items,src);if(session.marker)return;
      const orig=r.draw,own=Object.hasOwn(r,'draw'),origHit=r.hitTest,ownHit=Object.hasOwn(r,'hitTest');
      let layout=null,active=null,pressed=null;
      const doc=f.contentDocument;
      function closeTip(){
        if(!active)return;
        const id=active.id;active=null;
        if(view._pinnedTooltipItemId===id)view._unpinAndHideTooltip();
        if(view._hoveredBarsMarkData?.id===id||view._pendingLeave?.markId===id)view._hideItem();
      }
      function currentItem(h){
        if(!layout)return null;
        if(layout.data===r._data)return h.item;
        // Hover/mouseup rebuilds GMGN's objects before the next canvas paint.
        // Only accept the same scoped trade still at the same bar and price level.
        const old=h.item;
        return r._data?.items?.find(m=>m.originalItem?.id===old.originalItem.id&&m.x===old.x&&m.originalItem.y===old.originalItem.y);
      }
      function openLabel(h,pin){
        const canvas=layout?.canvas,item=currentItem(h);if(!canvas?.isConnected||!item)return;
        const id=item.originalItem.id;
        if(view._pinnedTooltipItemId===id||(!pin&&view._pinnedTooltipItemId!=null))return;
        if(!pin&&active?.id===id&&active.x===h.x&&active.y===h.y)return;
        if(active&&active.id!==id)closeTip();
        active={id,x:h.x,y:h.y};
        if(pin)view._pinnedTooltipItemId=id;
        // Native mark hover fetches/formats the real amount card in GMGN's outer document.
        // mark_click may navigate; it isn't the entry point for the amount card.
        return view._showItem({...item,x:h.x},h.y,canvas,pin,pin);
      }
      function labelAt(x,y){
        if(!layout)return null;
        for(let i=layout.hits.length-1;i>=0;i--){const h=layout.hits[i];
          if(x>=h.l&&x<=h.r&&Math.abs(y-h.y)<=7&&currentItem(h))return h;
        }
        return null;
      }
      function pointerHit(e){
        const c=layout?.canvas,t=e.target;
        if(!c?.isConnected||t?.tagName!=='CANVAS'||t.parentElement!==c.parentElement)return null;
        const box=c.getBoundingClientRect();return labelAt(e.clientX-box.left,e.clientY-box.top);
      }
      function pointerDown(e){const h=pointerHit(e);pressed=h?{id:h.item.originalItem.id,x:e.clientX,y:e.clientY}:null;if(!h)closeTip();}
      function clickLabel(e){
        const down=pressed;pressed=null;
        if(!down||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;
        const h=pointerHit(e);if(!h||h.item.originalItem.id!==down.id)return;
        e.stopPropagation();openLabel(h,true);
      }
      function moveLabel(e){if(e.buttons||e.pointerType==='touch')return;const h=pointerHit(e);
        if(h)openLabel(h,false);else if(active&&view._pinnedTooltipItemId!==active.id)closeTip();}
      function outside(e){if(!e.target.closest?.('[data-sentry-component="MyTradeCard"],[data-sentry-component="TradeSummaryInner"]'))closeTip();}
      function escape(e){if(e.key==='Escape')closeTip();}
      const listeners=[[doc,'pointerdown',pointerDown],[doc,'click',clickLabel],[doc,'pointermove',moveLabel],
        [document,'pointerdown',outside],[doc,'keydown',escape],[document,'keydown',escape]];
      function hitTest(point,space){
        if(!layout)return origHit.apply(this,arguments);
        const {canvas,kept,data}=layout;
        const h=labelAt(point.x,point.y);
        if(h){const id=h.item.originalItem.id,placed={...h.item,x:h.x};
          // Let the chart construct its own HitTestResult/cursor/activeItem. The
          // rectangle was already tested in CSS pixels, including the ends of the name.
          const handlers={_canvas:canvas,_enterHandler:()=>openLabel(h,false),_clickHandler:()=>openLabel(h,true),
            _leaveHandler:()=>{if(active?.id===id&&view._pinnedTooltipItemId!==id){view._hideItem();active=null;}}};
          return r._hitTestDot.call(handlers,{...placed,y:h.y,size:0,fixedSpaceYPosition:undefined},{x:h.x,y:h.y},space);
        }
        // Native hit testing remains available only for items actually drawn natively.
        if(data!==this._data||!kept.length)return null;
        try{this._data={...data,items:kept};return origHit.apply(this,arguments);}finally{this._data=data;}
      }
      function draw(ctx,space){
        const data=this._data,items=data?.items,px=space?.horizontalPixelRatio,py=space?.verticalPixelRatio;
        if(!Array.isArray(items)||!px||!py||!ctx?.canvas){if(this===r)layout=null;return orig.apply(this,arguments);}
        let lookup;try{lookup=chartNames(session);}catch{/* Unsupported chart integration; keep the existing name sources. */}
        let wick;try{wick=wickReader(f);}catch{/* An unready price scale keeps the native marker. */}
        const kept=[],converted=[];
        for(const m of items){const id=m?.originalItem?.id;
          if(typeof id==='string'&&/\|\d+\/(?:Community-[^/]+\/Community\/|PumpCallout-[^/]+\/PumpCallout\/|migrationMark\/migrationMark\/undefined)$/i.test(id))continue;
          const mark=tradeMark(m,session.names,session.zh,session.notes,lookup);if(mark){
            let edge;try{edge=wick?.(Number.isFinite(m.originalItem.x)?m.originalItem.x:m.x);}catch{}
            if(edge){Object.assign(mark,edge,{item:m});converted.push(mark);continue;}
          }
          kept.push(m);}
        const named=String(converted.filter(m=>m.named).length);if(f.dataset.xxNamedMarks!==named)f.dataset.xxNamedMarks=named;
        const hits=[],live=this===r&&ctx.canvas.isConnected;
        if(live)layout={data,kept,hits,canvas:ctx.canvas};
        if(!converted.length&&kept.length===items.length){if(live)closeTip();if(f.dataset.xxTextMarks!=='0')f.dataset.xxTextMarks='0';return orig.apply(this,arguments);}
        try{this._data={...data,items:kept};orig.apply(this,arguments);}finally{this._data=data;}
        ctx.save();try{
          ctx.setTransform(px,0,0,py,0,0);ctx.font='normal 14px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
          const W=space.mediaSize?.width||ctx.canvas.width/px,H=space.mediaSize?.height||ctx.canvas.height/py;
          const occupied=[],arrows=new Set();for(const m of converted){
            if(m.x<0||m.x>W||m.bottom<0||m.top>H)continue;
            const dir=m.buy?1:-1,y=(m.buy?m.bottom:m.top)+dir*9;
            if(y<7||y>H-7)continue;
            const key=m.x+':'+dir;
            if(!arrows.has(key)){ctx.fillStyle='#f23645';ctx.fillText(m.buy?'↑':'↓',m.x,y);arrows.add(key);hits.push({l:m.x-6,r:m.x+6,x:m.x,y,item:m.item});}
            const w=ctx.measureText(m.label).width/2,tx=Math.max(w+1,Math.min(W-w-1,m.x));
            let ty=y+dir*14;
            while(ty>=8&&ty<=H-8&&occupied.some(b=>Math.abs(ty-b.y)<16&&tx-w<=b.r+2&&tx+w>=b.l-2))ty+=dir*16;
            if(ty<8||ty>H-8)continue;
            occupied.push({l:tx-w,r:tx+w,y:ty});
            ctx.fillStyle=m.buy?'#38c606':'#fdff02';ctx.fillText(m.label,tx,ty);hits.push({l:tx-w-1,r:tx+w+1,x:tx,y:ty,item:m.item});
          }
        }finally{ctx.restore();}
        if(live&&active&&!hits.some(h=>h.item.originalItem.id===active.id&&Math.abs(h.x-active.x)<1&&Math.abs(h.y-active.y)<1))closeTip();
        if(f.dataset.xxTextMarks!==String(converted.length))f.dataset.xxTextMarks=String(converted.length);
      }
      for(const [el,type,fn] of listeners)el.addEventListener(type,fn,true);
      r.hitTest=hitTest;r.draw=draw;session.marker={r,stop(){for(const [el,type,fn] of listeners)el.removeEventListener(type,fn,true);closeTip();layout=null;if(r.hitTest===hitTest){if(ownHit)r.hitTest=origHit;else delete r.hitTest;}if(r.draw===draw){if(own)r.draw=orig;else delete r.draw;}f.removeAttribute('data-xx-text-marks');f.removeAttribute('data-xx-named-marks');src.updateAllViewsAndRepaint?.();}};
      src.updateAllViewsAndRepaint?.();
    }catch{/* Nonmatching TradingView build: keep the native renderer. */}
  }
  // The visible GMGN brand is a data line in a separate renderer even when
  // watermark().visibility() is false. Never intercept a global canvas method.
  function brandLayer(s){
    try{
      const f=s.frame,w=f.contentWindow,source=w.chartWidget.model().watermarkSource();
      const r=source.paneViews()?.[0]?.renderer();if(s.brand?.r!==r){s.brand?.stop();s.brand=null;}
      if(s.brand||!r||typeof r.draw!=='function'||!Array.isArray(r._data?.lines)||!r._data.lines.some(l=>/^GMGN\.AI$/i.test(l.text)))return;
      const orig=r.draw,own=Object.hasOwn(r,'draw');function draw(){
        const old=this._data;if(!Array.isArray(old?.lines)||!old.lines.some(l=>/^GMGN\.AI$/i.test(l.text)))return orig.apply(this,arguments);
        const other=old.lines.filter(l=>!/^GMGN\.AI$/i.test(l.text));
        if(f.dataset.xxBrand!=='hidden')f.dataset.xxBrand='hidden';
        if(!other.length)return;
        try{this._data={...old,lines:other};return orig.apply(this,arguments);}
        finally{this._data=old;}
      }
      r.draw=draw;s.brand={r,stop(){if(r.draw===draw){if(own)r.draw=orig;else delete r.draw;}f.removeAttribute('data-xx-brand');}};
      s.api.getBarsMarksSources?.()[0]?.updateAllViewsAndRepaint?.();
    }catch{/* Other brand or library version: retain native drawing. */}
  }
  // User-supplied 1973px screenshot: 395,421,448,...,633 candle centres,
  // 21px bodies; plot width ~1808 (about 68.4 slots), not the site's default 6px.
  const screenshotSpacing=t=>{const w=t.width?.();return Math.round((Number.isFinite(w)&&w>0?w/68.4:26.45)*100)/100;};
  const getZh=()=>root.dataset.xxyyLang?root.dataset.xxyyLang==='zh':/^zh/i.test(root.lang||navigator.language||'');
  const MIN_BAR_SPACING=0.02,BASE_ZOOM_BAR_SPACING=6;
  const computeTargetBarSpacing=vz=>Math.max(MIN_BAR_SPACING,Math.round((BASE_ZOOM_BAR_SPACING/vz)*1000)/1000);
  const computeAxisFontSize=vz=>{if(vz<=1)return 14;const uiZoom=1-0.40*(Math.log(vz)/Math.log(20));return Math.max(10,Math.round(14-(1-uiZoom)*10));};
  function restoreAxisFont(s){try{s?.axisFontUndo?.();}catch{}if(s){s.axisFontUndo=null;s.axisFontTarget=null;}}
  function clearViewZoomTimer(s){if(s?.viewZoomRefitTimer){clearTimeout(s.viewZoomRefitTimer);s.viewZoomRefitTimer=0;}}
  function restoreViewZoomSpacing(s){
    try{
      const st=s?.viewZoomState;if(!st)return;
      const t=s.api?.getTimeScale?.(),cur=t?.barSpacing?.();
      if(t&&typeof t.setBarSpacing==='function'&&Number.isFinite(st.origSpacing)&&Number.isFinite(cur)&&Math.abs(cur-st.applied)<0.08){
        t.setBarSpacing(st.origSpacing);
      }
    }catch{}
    if(s)s.viewZoomState=null;
  }
  function applyViewZoom(s){
    try{
      const wantZoom=wantChartZoom(),vz=getViewZoom();
      if(!wantZoom){
        clearViewZoomTimer(s);
        restoreAxisFont(s);
        restoreViewZoomSpacing(s);
        return;
      }
      const targetFont=computeAxisFontSize(vz);
      if((wantPalette()||wantZoom)&&s.axisFontTarget!==targetFont){
        restoreAxisFont(s);
        const readFont=k=>k.split('.').reduce((o,n)=>o?.[n],s.api?.properties?.())?.value?.();
        s.axisFontUndo=roundTrip(s.api,readFont,{'scalesProperties.fontSize':targetFont});
        s.axisFontTarget=targetFont;
      }
      const t=s.api?.getTimeScale?.();
      if(!t||typeof t.setBarSpacing!=='function')return;
      if(typeof t.width==='function'&&!(t.width()>0))return;
      const sym=s.api?.symbol?.()||'';
      if(s.viewZoomState&&sym!==s.viewZoomState.sym)clearViewZoomTimer(s);
      const barsObj=s.frame?.contentWindow?.chartWidget?.model?.()?.mainSeries?.()?.bars?.();
      if(typeof barsObj?.size==='function'&&!(barsObj.size()>0))return;
      const target=computeTargetBarSpacing(vz);
      const prev=s.viewZoomState;
      const zoomChanged=!prev||vz!==prev.zoom;
      const symChanged=!prev||sym!==prev.sym;
      if(zoomChanged||symChanged){
        clearViewZoomTimer(s);
        const origSpacing=Number.isFinite(prev?.origSpacing)?prev.origSpacing:t.barSpacing?.();
        t.setBarSpacing(target);
        const applied=t.barSpacing?.();
        s.viewZoomState={zoom:vz,sym,applied,origSpacing,refitPending:true};
      }
      if(!s.viewZoomRefitTimer&&s.viewZoomState?.refitPending){
        s.viewZoomRefitTimer=setTimeout(()=>{
          s.viewZoomRefitTimer=0;
          if(sessions.get(s.frame)!==s)return;
          if(!wantChartZoom()||getViewZoom()!==vz)return;
          const curSym=s.api?.symbol?.()||'';
          if(curSym!==sym)return;
          const curT=s.api?.getTimeScale?.(),cur=curT?.barSpacing?.();
          if(Number.isFinite(cur)&&Math.abs(cur-6)<0.25&&Math.abs(cur-target)>0.25){
            unlockMinBarSpacing(s);
            curT.setBarSpacing(target);
            if(s.viewZoomState){s.viewZoomState.applied=curT.barSpacing?.();s.viewZoomState.refitPending=false;}
          }else if(s.viewZoomState){
            s.viewZoomState.refitPending=false;
          }
        },320);
      }
    }catch{}
  }
  function attachPinchHandler(s){
    try{
      if(!s?.doc?.addEventListener)return;
      if(s.pinchDoc===s.doc&&s.pinchStop)return;
      s.pinchStop?.();
      const doc=s.doc;
      const onWheel=e=>{
        if(!e.ctrlKey||e.shiftKey||e.altKey||!Number.isFinite(e.deltaY)||e.deltaY===0)return;
        const cw=s.frame?.contentWindow,ts=getInternalTimeScale(s);
        const innerModel=cw?.chartWidget?.model?.()?.model?.()||cw?.chartWidget?._model||ts?._model||null;
        if(!innerModel||typeof innerModel.zoomTime!=='function')return;
        e.preventDefault();e.stopPropagation();
        unlockMinBarSpacing(s);
        const mainDiv=cw?.chartWidget?._mainDiv;
        const tsWidth=typeof ts?.width==='function'?ts.width():ts?._width;
        let localX=Number.isFinite(tsWidth)&&tsWidth>0?tsWidth/2:0;
        try{
          const rect=mainDiv?.getBoundingClientRect?.();
          if(rect&&Number.isFinite(rect.left)&&Number.isFinite(e.clientX)){
            const lhs=Number.isFinite(cw?.chartWidget?._lhsAxesWidth)?cw.chartWidget._lhsAxesWidth:0;
            const candidate=e.clientX-rect.left-lhs;
            if(Number.isFinite(candidate)){
              localX=Number.isFinite(tsWidth)&&tsWidth>0?Math.max(0,Math.min(tsWidth,candidate)):Math.max(0,candidate);
            }
          }
        }catch{}
        const zoomDelta=Math.max(-1.5,Math.min(1.5,-e.deltaY*0.14));
        try{innerModel.zoomTime(localX,zoomDelta,true);}catch{}
      };
      doc.addEventListener('wheel',onWheel,{passive:false,capture:true});
      s.pinchDoc=doc;
      s.pinchStop=()=>{try{doc.removeEventListener('wheel',onWheel,{capture:true});}catch{}if(s.pinchDoc===doc)s.pinchDoc=null;};
    }catch{}
  }
  function getInternalTimeScale(s){
    try{
      const cw=s?.frame?.contentWindow;
      return cw?.chartWidget?.model?.()?.model?.()?.timeScale?.()||cw?.chartWidget?._model?.timeScale?.()||s?.api?.getTimeScale?.()?._timeScale||null;
    }catch{return null;}
  }
  function unlockMinBarSpacing(s){
    try{
      const ts=getInternalTimeScale(s);
      if(!ts||!ts._options||typeof ts._options!=='object')return;
      if(s.origMinBarSpacing===undefined){
        s.origMinBarSpacing=Number.isFinite(ts._options.minBarSpacing)?ts._options.minBarSpacing:0.5;
      }
      if(!Number.isFinite(ts._options.minBarSpacing)||ts._options.minBarSpacing>MIN_BAR_SPACING){
        ts._options.minBarSpacing=MIN_BAR_SPACING;
      }
      if(typeof ts._minBarSpacing==='number'&&(!Number.isFinite(ts._minBarSpacing)||ts._minBarSpacing>MIN_BAR_SPACING)){
        ts._minBarSpacing=MIN_BAR_SPACING;
      }
    }catch{}
  }
  function restoreMinBarSpacing(s){
    try{
      if(typeof s?.origMinBarSpacing==='number'){
        const ts=getInternalTimeScale(s);
        if(ts&&ts._options&&typeof ts._options==='object')ts._options.minBarSpacing=s.origMinBarSpacing;
        if(ts&&typeof ts._minBarSpacing==='number')ts._minBarSpacing=s.origMinBarSpacing;
        delete s.origMinBarSpacing;
      }
    }catch{}
  }
  function defaultDensity(s){try{
    if(s.densityChecked||document.visibilityState==='hidden')return;
    const t=s.api.getTimeScale();if(!(t.width?.()>0)||!(s.frame.contentWindow.chartWidget.model().mainSeries().bars().size()>0))return;
    if(!s.densityReady){s.densityReady=true;return;} // Wait through the chart's own initial fit.
    const old=t.barSpacing();s.densityChecked=true;if(Math.abs(old-6)>.02)return;
    const val=screenshotSpacing(t);t.setBarSpacing(val);const applied=t.barSpacing();
    s.densityUndo=()=>{try{if(Math.abs(t.barSpacing()-applied)<.02)t.setBarSpacing(old);}catch{}};
  }catch{}}
  async function togglePreset(s){
    if(!s||s.presetBusy)return;
    s.presetBusy=true;
    try{
      if(s.preset){await restoreView(s);return;}
      const a=s.api,scale=a.getTimeScale(),symbol=a.symbol(),res=a.resolution(),spacing=scale.barSpacing();
      if(typeof spacing!=='number'||!Number.isFinite(spacing))return;
      s.preset={symbol,res,spacing};if(res!=='1')await a.setResolution('1');
      if(sessions.get(s.frame)!==s||a.symbol()!==symbol||a.resolution()!=='1'){s.preset=null;s.frame.removeAttribute('data-xx-preset-active');return;}
      scale.setBarSpacing(screenshotSpacing(scale));s.preset.applied=scale.barSpacing();
      s.frame.dataset.xxPresetActive='true';
    }catch{s.preset=null;s.frame.removeAttribute('data-xx-preset-active');}finally{s.presetBusy=false;}
  }
  async function restoreView(s){const v=s.preset;s.preset=null;s.frame.removeAttribute('data-xx-preset-active');if(!v)return;
    try{const a=s.api;if(a.symbol()!==v.symbol||a.resolution()!=='1')return;const t=a.getTimeScale(),unchanged=Math.abs(t.barSpacing()-v.applied)<.02;
      if(v.res!=='1')await a.setResolution(v.res);if(unchanged&&a.symbol()===v.symbol&&a.resolution()===v.res)t.setBarSpacing(v.spacing);
    }catch{}}
  function drop(frame){
    const s=sessions.get(frame);if(!s)return;
    clearViewZoomTimer(s);
    s.pinchStop?.();s.pinchStop=null;
    const reset=restoreView(s);
    restoreViewZoomSpacing(s);
    if(s.densityUndo){s.densityUndo();reset.then(s.densityUndo);}
    restoreMinBarSpacing(s);
    restoreAxisFont(s);
    s.brand?.stop();s.marker?.stop();s.volumeUndo?.();s.undoFont?.();s.undo?.();s.style?.remove();frame.removeAttribute('data-xx-chart');frame.removeAttribute('data-xx-preset-active');sessions.delete(frame);
  }
  const vp={'volume.color.0':v=>v.palettes.volumePalette.colors[0].color,'volume.color.1':v=>v.palettes.volumePalette.colors[1].color,'volume.transparency':v=>v.styles.vol.transparency};
  function volume(session){try{
    const a=session.api,id=a.getAllStudies().find(x=>/^volume$/i.test(x.name))?.id;
    if(id===session.volumeId)return;
    session.volumeUndo?.();session.volumeUndo=null;session.volumeId=id;
    if(id==null)return;
    const v=a.getStudyById(id);
    session.volumeUndo=roundTrip(v,k=>vp[k](v.getStyleValues()),{'volume.color.0':session.down,'volume.color.1':session.up,'volume.transparency':60});
  }catch{}}
  let timer=0,lastPresetToken=root.dataset.xxyyTriggerPreset||'',lastSpaToken=root.dataset.xxyySpaNav||'';
  let cachedAppRouter=null,cachedAppRouterHost=null,cachedAppRouterPath='';
  const isHidden=()=>typeof document!=='undefined'&&document.hidden===true;
  const isTapDisabled=()=>root?.getAttribute?.('data-xxyy-tap-disabled')==='true';
  function stopTimer(){if(timer){clearInterval(timer);timer=0;}}
  function findNextAppRouter(){
    const curPath=location.pathname||'';
    if(cachedAppRouter&&cachedAppRouterPath===curPath&&cachedAppRouterHost?.isConnected)return cachedAppRouter;
    const seeds=[document.querySelector('main a[href]'),document.querySelector('main'),document.querySelector('header'),document.querySelector('#__next > *'),document.body?.firstElementChild].filter(Boolean);
    for(const el of seeds){
      const key=Object.keys(el).find(k=>k.startsWith('__reactFiber$'));
      let f=key?el[key]:null;
      for(let i=0;f&&i<80;i++,f=f.return){
        for(const props of [f.memoizedProps,f.pendingProps]){
          const v=props?.value;
          if(v&&typeof v.push==='function'&&typeof v.replace==='function'&&(typeof v.prefetch==='function'||typeof v.back==='function'||typeof v.refresh==='function')){
            cachedAppRouter=v;cachedAppRouterHost=el;cachedAppRouterPath=curPath;return v;
          }
        }
      }
    }
    return null;
  }
  function handleSpaNav(){
    const raw=root.dataset.xxyySpaNav||'';
    if(!raw||raw===lastSpaToken)return;
    lastSpaToken=raw;
    try{
      const {href}=JSON.parse(raw);
      const u=new URL(href,location.origin);
      if(u.origin!==location.origin)return;
      const target=u.pathname+u.search+u.hash;
      if(target===location.pathname+location.search+location.hash)return;
      if(typeof window.next?.router?.push==='function'){window.next.router.push(target);return;}
      const appRouter=findNextAppRouter();
      if(appRouter){appRouter.push(target);return;}
      location.assign(target);
    }catch{}
  }
  function applyFeatures(s,palette=wantPalette()){
    unlockMinBarSpacing(s);
    attachPinchHandler(s);
    const wantZoom=wantChartZoom();
    if(wantZoom&&s.densityUndo){s.densityUndo();s.densityUndo=null;s.densityChecked=false;s.densityReady=false;}
    applyViewZoom(s);
    const wantMarks=root.dataset.xxyyChartMarks==='on';
    const wantDensity=!wantZoom&&root.dataset.xxyyChartDensity==='on';
    const wantWatermark=palette&&root.dataset.xxyyChartWatermark==='on';
    const nextZh=getZh();
    const langChanged=s.zh!==nextZh;
    s.zh=nextZh;
    if(wantDensity)defaultDensity(s);
    else{if(s.densityUndo){s.densityUndo();s.densityUndo=null;}s.densityChecked=false;s.densityReady=false;}
    if(palette)volume(s);
    else if(s.volumeUndo){s.volumeUndo();s.volumeUndo=null;s.volumeId=undefined;}
    if(wantMarks){markLayer(s);if(langChanged&&s.marker)s.api.getBarsMarksSources?.()[0]?.updateAllViewsAndRepaint?.();}
    else if(s.marker){s.marker.stop();s.marker=null;}
    if(wantWatermark)brandLayer(s);
    else if(s.brand){s.brand.stop();s.brand=null;s.api.getBarsMarksSources?.()[0]?.updateAllViewsAndRepaint?.();}
  }
  const METRICS_CACHE_KEY='xxsb_tok_metrics_v1',MAX_METRICS_CACHE=260;
  let lastMetricsAt=0,lastMetricsPath='',lastMetricsReq=root.dataset?.xxyySyncMetrics||'',memMetrics=null;
  let fiberHostCache={path:'',docClients:new WeakMap(),pageHosts:null,pageScanAt:0};
  let tvFrameCache={path:'',frames:[],at:0};
  let syncMetricsRaf=0,syncDeferredPending=false;
  function cancelScheduledSync(){
    if(syncMetricsRaf){
      try{if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(syncMetricsRaf);else clearTimeout(syncMetricsRaf);}catch{}
      syncMetricsRaf=0;
    }
    syncDeferredPending=false;
  }
  function resetHostCaches(){
    fiberHostCache={path:'',docClients:new WeakMap(),pageHosts:null,pageScanAt:0};
    tvFrameCache={path:'',frames:[],at:0};
    cachedAppRouter=null;cachedAppRouterHost=null;cachedAppRouterPath='';
  }
  function getMetricsMap(){
    if(memMetrics)return memMetrics;
    memMetrics=new Map();
    try{
      const raw=typeof sessionStorage!=='undefined'?sessionStorage.getItem(METRICS_CACHE_KEY):null;
      const parsed=raw?JSON.parse(raw):null;
      if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){
        for(const [k,v] of Object.entries(parsed))if(v&&typeof v==='object')memMetrics.set(k,v);
      }
    }catch{}
    return memMetrics;
  }
  function parseMetricNum(v){
    if(v===null||v===undefined||v===''||typeof v==='boolean')return NaN;
    if(typeof v==='number')return Number.isFinite(v)?v:NaN;
    if(typeof v==='string'){
      const s=v.replace(/,/g,'').trim();if(!s)return NaN;
      const n=Number(s.endsWith('%')?s.slice(0,-1).trim():s);
      return Number.isFinite(n)?n:NaN;
    }
    return NaN;
  }
  function extractMetricsFromObj(obj){
    if(!obj||typeof obj!=='object'||Array.isArray(obj))return null;
    const pctDelta=(cur,past)=>(Number.isFinite(cur)&&Number.isFinite(past)&&cur>0&&past>0)?((cur-past)/past)*100:NaN;
    const firstFinite=arr=>{for(const x of arr){const n=parseMetricNum(x);if(Number.isFinite(n))return Math.round(n*10000)/10000;}return NaN;};
    const pObj=(obj.price&&typeof obj.price==='object'&&!Array.isArray(obj.price))?obj.price:null;
    const price=parseMetricNum(pObj?(pObj.price??pObj.usd_price??pObj.price_usd):(obj.price??obj.usd_price));
    const mObj=obj.metrics&&typeof obj.metrics==='object'?obj.metrics:null;
    const p5m=firstFinite([pctDelta(price,parseMetricNum(obj.price_5m??pObj?.price_5m)),obj.price_change_percent5m,obj.price_change_5m_percent,obj.change_5m,obj.pct_5m,obj.price_5m_change,pObj?.price_change_percent5m,obj['5m'],mObj?.['5m']]);
    const p1h=firstFinite([pctDelta(price,parseMetricNum(obj.price_1h??pObj?.price_1h)),obj.price_change_percent1h,obj.price_change_1h_percent,obj.change_1h,obj.pct_1h,obj.price_1h_change,pObj?.price_change_percent1h,obj['1h'],mObj?.['1h']]);
    const p24h=firstFinite([pctDelta(price,parseMetricNum(obj.price_24h??pObj?.price_24h)),obj.price_change_percent24h,obj.price_change_24h_percent,obj.price_change_percent,obj.change_24h,obj.pct_24h,obj.price_24h_change,pObj?.price_change_percent24h,pObj?.price_change_percent,obj['24h'],mObj?.['24h']]);
    const mcpRaw=firstFinite([obj.mcp,obj.market_cap,obj.usd_market_cap,obj.mkt_cap]);
    const out={};
    if(Number.isFinite(p5m))out['5m']=p5m;
    if(Number.isFinite(p1h))out['1h']=p1h;
    if(Number.isFinite(p24h))out['24h']=p24h;
    if(Number.isFinite(mcpRaw)&&mcpRaw>0)out.mcp=mcpRaw;
    return Object.keys(out).length?out:null;
  }
  const CHAIN_ALIAS={solana:'sol',bnb:'bsc',ethereum:'eth',arbitrum:'arb',optimism:'op',matic:'polygon',avalanche:'avax',trx:'tron',berachain:'bera',hype:'hyperevm',okb:'xlayer'};
  const normCh=c=>{const s=String(c||'').trim().toLowerCase();return CHAIN_ALIAS[s]||s;};
  const stripLocale=p=>String(p||'').replace(/^(?:https?:\/\/[^/?#]+|\/\/[^/?#]+\.[^/?#]+)/i,'').split(/[?#]/)[0].replace(/^\/(?:zh(?:-(?:cn|tw|hk|hans|hant))?|en(?:-(?:us|gb))?|ja|ko|vi|ru|tr|es|fr|de|pt(?:-(?:br|pt))?|id|th)(?=\/)/i,'');
  function parseTokRoute(href,chainFallback=''){
    const clean=stripLocale(href);
    const m=clean.match(/\/([a-z0-9_-]{2,16})\/token\/(?:[^/?#]+_)?([A-Za-z0-9]{2,64})/i);
    if(!m||/^(?:follow|monitor|watchlists|login|settings|trend|discover|trade|api|auth)$/i.test(m[1]))return {chain:normCh(chainFallback||'sol')||'sol',addr:'',key:''};
    const chain=normCh(m[1]),addr=m[2],norm=/^0x/i.test(addr)?addr.toLowerCase():addr;
    return {chain,addr,key:chain+':'+norm,norm};
  }
  function syncGmgnFiberMetrics(force=false){
    if(isTapDisabled())return 0;
    const now=Date.now(),curPath=location.pathname||'',req=root.dataset?.xxyySyncMetrics||'';
    const pathChanged=curPath!==lastMetricsPath;
    if(pathChanged){
      lastMetricsPath=curPath;
      fiberHostCache={path:curPath,docClients:new WeakMap(),pageHosts:null,pageScanAt:0};
    }
    const reqChanged=Boolean(req&&req!==lastMetricsReq);
    if(reqChanged)lastMetricsReq=req;
    if(!force&&!reqChanged&&!pathChanged&&lastMetricsAt>0&&now-lastMetricsAt<400)return 0;
    lastMetricsAt=now;
    const map=getMetricsMap(),seenClients=new WeakSet();
    let dirty=false,stamped=0;
    const putMap=(key,m)=>{
      if(!key||!m)return;
      const prev=map.get(key);
      const next=prev?{...prev,...m}:{...m};
      if(!prev||Object.keys(next).some(k=>prev[k]!==next[k])){
        map.delete(key);map.set(key,next);dirty=true;
      }
    };
    const harvestArr=(arr,defChain)=>{
      if(!Array.isArray(arr))return;
      for(let i=0;i<arr.length&&i<160;i++){
        const raw=arr[i],tok=raw?.token||raw?.baseInfo||raw;
        if(!tok||typeof tok!=='object')continue;
        const addr=String(tok.address||tok.token_address||tok.addr||tok.mint||tok.base_address||'').trim();
        if(!addr)continue;
        const m=extractMetricsFromObj(tok);if(!m)continue;
        const ch=String(tok.chain||raw?.chain||defChain||'sol').toLowerCase();
        putMap(ch+':'+(/^0x/i.test(addr)?addr.toLowerCase():addr),m);
      }
    };
    const harvestClient=(client,defChain)=>{
      if(!client||seenClients.has(client)||typeof client.getQueryCache!=='function')return;
      seenClients.add(client);
      try{
        let qCount=0;
        for(const q of client.getQueryCache()?.getAll?.()||[]){
          if(++qCount>120)break;
          const d=q?.state?.data;if(!d||typeof d!=='object')continue;
          for(const a of [d,d.list,d.rank,d.data,d.tokens,d.items,d.history])if(Array.isArray(a))harvestArr(a,defChain);
          if(!Array.isArray(d)){
            const s=d.token||d.data?.token||d.data||d;
            const addr=String(s?.address||s?.token_address||s?.base_address||'').trim();
            if(addr){const m=extractMetricsFromObj(s);if(m)putMap(String(s.chain||defChain||'sol').toLowerCase()+':'+(/^0x/i.test(addr)?addr.toLowerCase():addr),m);}
          }
        }
      }catch{}
    };
    const findFiber=el=>{if(!el||typeof el!=='object')return null;const k=Object.keys(el).find(x=>x.startsWith('__reactFiber$'));return k?el[k]:null;};
    const findReactProps=el=>{if(!el||typeof el!=='object')return null;const k=Object.keys(el).find(x=>x.startsWith('__reactProps$'));return k?el[k]:null;};
    const scanDoc=(doc,defChain,isFrame)=>{
      if(!doc?.querySelectorAll)return;
      try{
        const cachedClientEntry=fiberHostCache.docClients.get(doc);
        if(cachedClientEntry?.el?.isConnected&&typeof cachedClientEntry.client?.getQueryCache==='function'){
          harvestClient(cachedClientEntry.client,defChain);
        }else{
          const seed=doc.querySelector?.('main a[href],main,#__next > *,body > *');
          for(let f=findFiber(seed),i=0;f&&i<80;i++,f=f.return){
            const v=f.memoizedProps?.value||f.pendingProps?.value;
            if(typeof v?.getQueryCache==='function'){
              fiberHostCache.docClients.set(doc,{el:seed,client:v});
              harvestClient(v,defChain);break;
            }
          }
        }
      }catch{}
      const nodes=new Set();
      for(const el of doc.querySelectorAll('[data-sentry-component="RecentViewList"] a[href*="/token/"]')||[])nodes.add(el);
      for(const el of doc.querySelectorAll('[data-sentry-component="MonitorTokenCard"],[data-sentry-component="ItemView"],[data-recycler-key],[data-row-key],tbody > tr')||[]){
        if(!isFrame&&el.closest?.('[data-xxsb-dock]'))continue;
        nodes.add(el);
      }
      if(isFrame&&!nodes.size){
        for(const el of doc.querySelectorAll('a[href*="/token/"]')||[])nodes.add(el);
      }
      let nodeCount=0;
      for(const node of nodes){
        if(++nodeCount>240)break;
        const link=node.matches?.('a[href*="/token/"]')?node:node.querySelector?.('a[href*="/token/"]');
        if(!link)continue;
        const {chain,key,norm}=parseTokRoute(link.getAttribute?.('href')||'',defChain);
        const found={};
        const inspectProps=(props,hop)=>{
          if(!props||typeof props!=='object')return;
          if(typeof props.value?.getQueryCache==='function')harvestClient(props.value,chain);
          for(const a of [props.data,props.list,props.items,props.tokens,props.rank])if(Array.isArray(a))harvestArr(a,chain);
          const cands=[props,props.data,props.item,props.token,props.row,props.record,props.tokenInfo,props.baseInfo,props.info,props.value,props.row?.original,props.cell?.row?.original,props.data?.token,props.item?.token];
          for(const c of cands){
            if(!c||typeof c!=='object'||Array.isArray(c))continue;
            const cAddr=String(c.address||c.token_address||c.addr||c.mint||c.base_address||c.token?.address||'').trim();
            const m=extractMetricsFromObj(c);if(!m)continue;
            if(cAddr){
              const cNorm=/^0x/i.test(cAddr)?cAddr.toLowerCase():cAddr;
              const cCh=String(c.chain||c.token?.chain||chain||defChain||'sol').toLowerCase();
              putMap(cCh+':'+cNorm,m);
              if(!norm||cNorm===norm){for(const [mk,mv] of Object.entries(m))if(!(mk in found))found[mk]=mv;}
            }else if(hop<6){
              for(const [mk,mv] of Object.entries(m))if(!(mk in found))found[mk]=mv;
            }
          }
        };
        const targets=[link,node.querySelector?.('[data-sentry-component="ColumnTokenInfoView"]'),node].filter((v,i,a)=>v&&a.indexOf(v)===i);
        for(const t of targets){
          inspectProps(findReactProps(t),0);
          for(let f=findFiber(t),hop=0;f&&hop<18;hop++,f=f.return){
            inspectProps(f.memoizedProps,hop);
            if(f.pendingProps&&f.pendingProps!==f.memoizedProps)inspectProps(f.pendingProps,hop);
            let ctxItem=f.dependencies?.firstContext,ctxSteps=0;
            while(ctxItem&&ctxSteps++<10){inspectProps(ctxItem.memoizedValue,hop);ctxItem=ctxItem.next;}
            let hook=f.memoizedState,hookSteps=0;
            while(hook&&typeof hook==='object'&&hookSteps++<14){if(hook.memoizedState&&typeof hook.memoizedState==='object')inspectProps(hook.memoizedState,hop);hook=hook.next;}
          }
        }
        const cached=key?map.get(key):null;
        if(cached)for(const [mk,mv] of Object.entries(cached))if(!(mk in found))found[mk]=mv;
        if(Object.keys(found).length){
          if(key)putMap(key,found);
          const json=JSON.stringify(found);
          if(node.getAttribute?.('data-xx-metrics')!==json)node.setAttribute?.('data-xx-metrics',json);
          if(link!==node&&link.getAttribute?.('data-xx-metrics')!==json)link.setAttribute?.('data-xx-metrics',json);
          stamped++;
        }
      }
      if(!isFrame){
        const pageRoute=parseTokRoute(curPath,defChain);
        if(pageRoute.key){
          const cacheValid=!force&&!reqChanged&&!pathChanged&&Array.isArray(fiberHostCache.pageHosts)&&fiberHostCache.pageHosts.length>0&&now-fiberHostCache.pageScanAt<1500&&fiberHostCache.pageHosts.every(h=>h.pn?.isConnected);
          const pageEntries=cacheValid
            ? fiberHostCache.pageHosts
            : [...(doc.querySelectorAll('[data-sentry-component="BaseInfoBar"],[data-sentry-component*="TokenInfo"],main h1')||[])].slice(0,12).map(pn=>({pn,fiber:null}));
          if(!cacheValid){fiberHostCache.pageHosts=pageEntries;fiberHostCache.pageScanAt=now;}
          for(const entry of pageEntries){
            const pn=entry.pn;
            if(!pn)continue;
            const found={};
            const inspectPageProps=(props,hop)=>{
              if(!props||typeof props!=='object')return false;
              if(typeof props.value?.getQueryCache==='function')harvestClient(props.value,pageRoute.chain);
              if(typeof props.getQueryCache==='function')harvestClient(props,pageRoute.chain);
              for(const a of [props.data,props.list,props.items,props.tokens,props.rank])if(Array.isArray(a))harvestArr(a,pageRoute.chain);
              const cands=[props,props.data,props.token,props.tokenInfo,props.baseInfo,props.info,props.value,props.data?.token,props.tokenStat,props.baseToken];
              let matched=false;
              for(const c of cands){
                if(!c||typeof c!=='object'||Array.isArray(c))continue;
                const cAddr=String(c.address||c.token_address||c.addr||c.mint||c.base_address||c.token?.address||'').trim();
                if(cAddr){
                  const cNorm=/^0x/i.test(cAddr)?cAddr.toLowerCase():cAddr;
                  if(cNorm!==pageRoute.norm)continue;
                }else if(hop>=10)continue;
                const m=extractMetricsFromObj(c);
                if(m){
                  matched=true;
                  for(const [mk,mv] of Object.entries(m))if(!(mk in found))found[mk]=mv;
                }
              }
              return matched;
            };
            const inspectFiberNode=(f,hop)=>{
              let matched=inspectPageProps(f.memoizedProps,hop);
              if(f.pendingProps&&f.pendingProps!==f.memoizedProps&&inspectPageProps(f.pendingProps,hop))matched=true;
              let ctxItem=f.dependencies?.firstContext,ctxSteps=0;
              while(ctxItem&&ctxSteps++<12){
                if(inspectPageProps(ctxItem.memoizedValue,hop))matched=true;
                ctxItem=ctxItem.next;
              }
              let hook=f.memoizedState,hookSteps=0;
              while(hook&&typeof hook==='object'&&hookSteps++<16){
                if(hook.memoizedState&&typeof hook.memoizedState==='object'&&inspectPageProps(hook.memoizedState,hop))matched=true;
                hook=hook.next;
              }
              return matched;
            };
            inspectPageProps(findReactProps(pn),0);
            let hitCached=false;
            if(entry.fiber){
              if(inspectFiberNode(entry.fiber,0)){hitCached=true;}
              else if(entry.fiber.alternate&&inspectFiberNode(entry.fiber.alternate,0)){entry.fiber=entry.fiber.alternate;hitCached=true;}
            }
            if(!hitCached){
              for(let f=findFiber(pn),hop=0;f&&hop<24;hop++,f=f.return){
                if(inspectFiberNode(f,hop)&&!entry.fiber)entry.fiber=f;
              }
            }
            if(Object.keys(found).length){
              putMap(pageRoute.key,found);
              const json=JSON.stringify(found);
              if(pn.getAttribute?.('data-xx-metrics')!==json)pn.setAttribute?.('data-xx-metrics',json);
              if(pn.getAttribute?.('data-xx-metrics-key')!==pageRoute.key)pn.setAttribute?.('data-xx-metrics-key',pageRoute.key);
              stamped++;
            }else{
              const prevKey=pn.getAttribute?.('data-xx-metrics-key');
              if(prevKey&&prevKey!==pageRoute.key){
                pn.removeAttribute?.('data-xx-metrics');
                pn.removeAttribute?.('data-xx-metrics-key');
              }
            }
          }
        }
      }
    };
    const rawPathCh=stripLocale(location.pathname||'').match(/^\/([a-z0-9_-]{2,16})\//i)?.[1]?.toLowerCase()||'sol';
    const pathChain=/^(?:follow|monitor|watchlists|login|settings|trend|discover|trade|api|auth)$/i.test(rawPathCh)?'sol':(normCh(rawPathCh)||'sol');
    scanDoc(document,pathChain,false);
    for(const f of document.querySelectorAll?.('iframe[data-xxsb-frame]')||[]){
      try{
        const rawSrc=f.getAttribute?.('src')||f.src||'';
        const u=rawSrc?new URL(rawSrc,location.origin):null;
        if(u&&u.origin!==location.origin)continue;
        const fDoc=f.contentDocument;if(!fDoc)continue;
        const fChain=(u?.searchParams?.get('chain')||pathChain||'sol').toLowerCase();
        scanDoc(fDoc,fChain,true);
      }catch{}
    }
    if(dirty){
      try{
        const trimmed=[...map.entries()].slice(-MAX_METRICS_CACHE);
        if(trimmed.length<map.size){map.clear();for(const [k,v] of trimmed)map.set(k,v);}
        sessionStorage.setItem(METRICS_CACHE_KEY,JSON.stringify(Object.fromEntries(trimmed)));
        if(typeof window!=='undefined'&&typeof window.dispatchEvent==='function'&&typeof CustomEvent==='function'){
          try{window.dispatchEvent(new CustomEvent('xxsb:tok-metrics-updated',{detail:{keys:trimmed.map(([k])=>k),ts:Date.now()}}));}catch{}
        }
      }catch{}
    }
    return stamped;
  }
  globalThis.xxChartHelpers={syncGmgnFiberMetrics,extractMetricsFromObj};
  function sidebarOn(){return root.dataset?.xxyySidebar==='xxyy';}
  const forced=typeof matchMedia==='function'?matchMedia('(forced-colors: active)'):{matches:false};
  const wantPalette=()=>root.dataset?.xxyyChart==='xxyy'&&!forced.matches;
  const getViewZoom=()=>{const n=Number(root.dataset?.xxyyViewZoom);return Number.isFinite(n)&&n>1?Math.min(20,Math.max(1,n)):1;};
  const wantChartZoom=()=>!forced.matches&&root.dataset?.xxyyViewZoomChart==='on'&&getViewZoom()>1;
  const isEnabled=()=>wantPalette()||wantChartZoom();
  function applyChartTheme(api,series,rev){
    const up=rev?'#F33546':'#0A9982',down=rev?'#0A9982':'#F33546';
    const overrides={...base},cp='mainSeriesProperties.candleStyle.';
    for(const [key,v] of Object.entries({upColor:up,downColor:down,borderUpColor:up,borderDownColor:down,wickUpColor:up,wickDownColor:down}))overrides[cp+key]=v;
    const read=k=>k.startsWith(cp)?series.chartStyleProperties(1)[k.slice(cp.length)]:k.split('.').reduce((o,n)=>o?.[n],api.properties())?.value?.();
    return {up,down,undo:roundTrip(api,read,overrides)};
  }
  let wasTapDisabled=false;
  function clearChartMarkersAndAttrs(){
    try{
      for(const el of document.querySelectorAll?.('[data-xx-metrics],[data-xx-metrics-key],[data-xx-chart],[data-xx-brand],[data-xx-text-marks],[data-xx-named-marks],[data-xx-preset-active]')||[]){
        el.removeAttribute?.('data-xx-metrics');
        el.removeAttribute?.('data-xx-metrics-key');
        el.removeAttribute?.('data-xx-chart');
        el.removeAttribute?.('data-xx-brand');
        el.removeAttribute?.('data-xx-text-marks');
        el.removeAttribute?.('data-xx-named-marks');
        el.removeAttribute?.('data-xx-preset-active');
      }
    }catch{}
  }
  function getTvFrames(now,curPath){
    const validCache=tvFrameCache.path===curPath&&tvFrameCache.frames.length>0&&tvFrameCache.frames.every(f=>f?.isConnected)&&(now-tvFrameCache.at<1500);
    if(validCache)return tvFrameCache.frames;
    const frames=[...(document.querySelectorAll?.(selector)||[])];
    tvFrameCache={path:curPath,frames,at:now};
    return frames;
  }
  function sync(arg){
    if(isTapDisabled()){
      stopTimer();
      cancelScheduledSync();
      for(const f of [...sessions.keys()])drop(f);
      if(!wasTapDisabled){
        wasTapDisabled=true;
        clearChartMarkersAndAttrs();
        resetHostCaches();
      }
      return;
    }
    wasTapDisabled=false;
    handleSpaNav();
    const hidden=isHidden(),firstBoot=lastMetricsAt===0,enabled=isEnabled(),palette=wantPalette();
    if(!hidden&&(sidebarOn()||enabled||firstBoot||(root.dataset?.xxyySyncMetrics&&root.dataset.xxyySyncMetrics!==lastMetricsReq))){
      try{syncGmgnFiberMetrics(firstBoot||arg===true);}catch{}
    }
    if(!enabled){
      for(const f of [...sessions.keys()])drop(f);
      if(sidebarOn()&&!hidden){if(!timer)timer=setInterval(()=>{if(!isHidden()&&!isTapDisabled())sync();},1600);}
      else{stopTimer();}
      return;
    }
    if(hidden){stopTimer();return;}
    for(const f of [...sessions.keys()])if(!f.isConnected)drop(f);
    if(!timer)timer=setInterval(()=>{if(!isHidden()&&!isTapDisabled())sync();},1600);
    const now=Date.now(),curPath=location.pathname||'';
    for(const f of getTvFrames(now,curPath))try{
      const rawSrc=f.getAttribute('src')||'';
      const sameOrigin=!rawSrc||rawSrc==='about:blank'||rawSrc.startsWith('blob:')||new URL(rawSrc,location.href).origin===location.origin;
      if(!sameOrigin)continue;
      const doc=f.contentDocument,api=f.contentWindow?.tradingViewApi?.activeChart?.()||f.contentWindow?.tvWidget?.activeChart?.(),series=api?.getSeries?.();
      if(!doc?.head||(!series?.chartStyleProperties&&palette)||!api?.applyOverrides||!api?.properties)continue;
      const rev=root.dataset.xxyyColors==='reverse',prev=sessions.get(f);
      if(prev?.doc===doc){
        const apiChanged=prev.api!==api;
        if(apiChanged){
          clearViewZoomTimer(prev);prev.viewZoomState=null;
          prev.axisFontUndo=null;prev.axisFontTarget=null;
          prev.api=api;prev.volumeId=undefined;prev.volumeUndo=null;
          prev.densityChecked=false;prev.densityReady=false;prev.densityUndo=null;
        }
        if(palette){
          if(apiChanged||!prev.paletteOn||prev.rev!==rev){
            if(!apiChanged)restoreAxisFont(prev);
            if(!apiChanged&&prev.paletteOn){prev.volumeUndo?.();prev.volumeUndo=null;prev.volumeId=undefined;prev.undo?.();prev.undo=null;}
            const applied=applyChartTheme(api,series,rev);
            prev.rev=rev;prev.up=applied.up;prev.down=applied.down;prev.undo=applied.undo;
            prev.paletteOn=true;
          }
          if(!prev.undoFont)prev.undoFont=chartTypeface(f);
          if(!prev.style?.isConnected){
            const style=doc.createElement('style');style.dataset.xxChartChrome='';style.textContent=frameCSS;doc.head.append(style);
            prev.style=style;
          }
          if(f.getAttribute('data-xx-chart')!=='xxyy')f.setAttribute('data-xx-chart','xxyy');
        }else if(prev.paletteOn){
          restoreAxisFont(prev);
          prev.brand?.stop();prev.brand=null;
          prev.volumeUndo?.();prev.volumeUndo=null;prev.volumeId=undefined;
          prev.undoFont?.();prev.undoFont=null;
          prev.undo?.();prev.undo=null;
          prev.style?.remove();prev.style=null;
          f.removeAttribute('data-xx-chart');
          prev.paletteOn=false;prev.rev=rev;
        }else{
          prev.rev=rev;
        }
        applyFeatures(prev,palette);continue;
      }
      drop(f);
      let undoFont=null,applied=null,style=null;
      if(palette){
        undoFont=chartTypeface(f);applied=applyChartTheme(api,series,rev);
        style=doc.createElement('style');style.dataset.xxChartChrome='';style.textContent=frameCSS;doc.head.append(style);
      }
      const s={api,doc,rev,up:applied?.up??null,down:applied?.down??null,style,undo:applied?.undo??null,undoFont,paletteOn:palette,frame:f,zh:getZh()};
      sessions.set(f,s);applyFeatures(s,palette);
      if(palette)f.setAttribute('data-xx-chart','xxyy');
    }catch{/* Removed frame or unsupported library build: leave the native chart alone. */}
    const token=root.dataset.xxyyTriggerPreset||'';
    if(token&&token!==lastPresetToken){
      lastPresetToken=token;
      const first=sessions.values().next().value;
      if(first)togglePreset(first);
    }
  }
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-xxyy-tap-disabled','data-xxyy-chart','data-xxyy-view-zoom','data-xxyy-view-zoom-chart','data-xxyy-sidebar','data-xxyy-sync-metrics','data-xxyy-chart-marks','data-xxyy-chart-density','data-xxyy-chart-watermark','data-xxyy-colors','data-xxyy-lang','data-xxyy-trigger-preset','data-xxyy-spa-nav','class']});
  document.addEventListener?.('visibilitychange',()=>{if(isHidden()||isTapDisabled())stopTimer();else sync();});
  window.addEventListener('pagehide',()=>{stopTimer();cancelScheduledSync();for(const f of [...sessions.keys()])drop(f);});
  window.addEventListener('pageshow',sync);sync();
})();
