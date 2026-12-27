/* Page Shield — Zotero desktop reader integration, no PDF file writes. */
var PageShieldRuntime = class {
  constructor({Zotero, Services, timers, Components, ChromeUtils, core, panelFactory, id}) {
    Object.assign(this,{Zotero, Services, timers, Components, ChromeUtils, core, panelFactory, id});
    this.pref='extensions.zotero.pageshield.documents';
    this.presetPref='extensions.zotero.pageshield.preset';
    this.styleID='bos-pageshield-style';
    this.states=new Map(); this.layouts=new Map(); this.applied=new WeakMap(); this.running=false;
    this.onToolbar=e=>this.safe(()=>this.toolbar(e));
  }
  safe(fn) { try { return fn(); } catch(e) { this.log(e); } }
  log(e) { try { this.Zotero.debug('[Page Shield] '+String(e)); } catch(_){} }
  readPref(key) { try {return this.Services.prefs.getStringPref(key,'{}');} catch(_) {return '{}';} }
  writePref(key,data) { this.Services.prefs.setStringPref(key,JSON.stringify(data)); }
  start() {
    this.running=true;
    this.Zotero.Reader.registerEventListener('renderToolbar',this.onToolbar,this.id);
    this.tick();
    this.timer=this.timers.setInterval(()=>this.safe(()=>this.tick()),800);
  }
  stop() {
    this.running=false;
    if (this.timer!=null) this.timers.clearInterval(this.timer);
    // Zotero automatically removes registered reader handlers on plugin shutdown.
    // Flush open panels before removing any reader layout: saving one panel
    // can refresh other readers of the same PDF.
    for(const state of this.states.values()) this.closePanel(state);
    for(const state of this.states.values()) this.dispose(state, true);
    this.states.clear();
  }
  waive(obj) { try {if (!obj) return obj; if (typeof this.ChromeUtils?.waiveXrays === "function") return this.ChromeUtils.waiveXrays(obj); if (typeof this.Components?.utils?.waiveXrays === "function") return this.Components.utils.waiveXrays(obj); return obj.wrappedJSObject || obj;} catch(_) {return obj;} }
  readers() { return Array.from(this.Zotero.Reader._readers || []); }
  key(reader) {
    try {
      const item=this.Zotero.Items.get(reader.itemID);
      if(item && item.key) return `${item.libraryID}:${item.key}`;
    } catch(_) {}
    return reader.itemID != null ? 'id:'+reader.itemID : null;
  }
  state(reader) {
    let s=this.states.get(reader);
    if(!s) {
      const key=this.key(reader), saved=this.core.parse(this.readPref(this.pref));
      s={reader,key,cfg:this.core.normalize(key ? saved[key] : undefined),docs:new Set(),button:null,panel:null,close:null,lastCSS:null};
      this.states.set(reader,s);
    }
    return s;
  }
  save(s) {
    if(!s.key) return;
    const all=this.core.parse(this.readPref(this.pref));
    all[s.key]=this.core.normalize(s.cfg);
    this.safe(()=>this.writePref(this.pref,all));
    for(const other of this.states.values()) if(other!==s && other.key===s.key) {
      other.cfg={...s.cfg}; this.apply(other); this.refresh(other);
      if(other.panel) this.closePanel(other, false);
    }
  }
  update(s,delta,persist=true,forceFit=false) {
    s.cfg=this.core.normalize({...s.cfg,...delta}); this.apply(s,forceFit); this.refresh(s);
    if(persist) this.save(s);
  }
  shell(reader) { try {return reader._iframeWindow?.document;} catch(_) {return null;} }
  pdfDocs(reader) {
    const docs=new Set();
    const add=d=>{try {if(d?.getElementById('viewer') && d.getElementById('viewerContainer')) docs.add(d);}catch(_){}};
    try {
      const internal=this.waive(reader._internalReader);
      for(const view of [internal?._primaryView,internal?._secondaryView]) {
        try {add(this.waive(view)?._iframeWindow?.document);} catch(_) {}
        try {add(this.waive(view)?._iframeDocument);} catch(_) {}
      }
    }catch(_){}
    // DOM fallback: only accept actual PDF.js viewer documents, not the reader shell.
    try {
      const shell=this.shell(reader);
      for(const frame of shell?.querySelectorAll('iframe') || []) {
        try {add(frame.contentDocument || frame.contentWindow?.document);}catch(_){}
      }
    }catch(_){}
    return docs;
  }
  viewer(doc) { try {return this.waive(this.waive(doc.defaultView)?.PDFViewerApplication)?.pdfViewer;}catch(_){return null;} }
  removeStyle(doc) {
    const entry=this.layouts.get(doc);this.layouts.delete(doc);
    this.safe(()=>doc.getElementById(this.styleID)?.remove());
    if(!entry)return;
    for(const page of entry.pages) this.safe(()=>{for(const key of ['t','r','b','l'])page.style.removeProperty('--ps-'+key);});
    this.safe(()=>{const viewer=this.viewer(doc);if(viewer&&entry.scale!=null&&Math.abs(viewer.currentScale-entry.scale)<.001)viewer.currentScaleValue='page-width';});
  }
  setStyle(doc,css) {
    let el=doc.getElementById(this.styleID);
    if(!css){el?.remove();return;}
    if(!el){el=doc.createElement('style');el.id=this.styleID;(doc.head||doc.documentElement).appendChild(el);}
    if(el.textContent!==css)el.textContent=css;
  }
  compact(doc,viewer,cfg,forceFit) {
    let entry=this.layouts.get(doc);
    if(!entry){entry={pages:new Set(),scale:null,width:null,signature:null};this.layouts.set(doc,entry);}
    const container=doc.getElementById('viewerContainer');
    const count=viewer.pagesCount;
    // Only vertical single-page scrolling: avoid altering spread/page-mode layout.
    if(!(count>0)||viewer.scrollMode!==0||viewer.spreadMode!==0||!container){this.removeStyle(doc);this.setStyle(doc,this.core.css(cfg));return;}
    const current=viewer.getPageView(Math.max(0,viewer.currentPageNumber-1));
    if(!current?.viewport||!(viewer.currentScale>0)){this.setStyle(doc,this.core.css(cfg));return;}
    const available=container.clientWidth-16;
    const value=String(viewer.currentScaleValue);
    const nativeFit=value==='page-width';
    const owned=entry.scale!=null&&Math.abs(viewer.currentScale-entry.scale)<.001&&Number.isFinite(Number(value));
    if(!owned&&!nativeFit)entry.scale=null;
    const signature=[cfg.left,cfg.right,cfg.skipFirst,current.viewport.width/viewer.currentScale,current.id===1&&cfg.skipFirst&&(cfg.left>0||cfg.right>0)].map(x=>typeof x==='number'?x.toFixed(3):x).join(':');
    // Native fit-width is a request; numeric zoom chosen manually is respected.
    if(cfg.fitWidth&&(forceFit||nativeFit||(owned&&(Math.abs(available-entry.width)>1||signature!==entry.signature)))&&available>32){
      const target=this.core.fitScale(cfg,current.viewport.width,viewer.currentScale,available,current.id);
      if(target!==null){entry.scale=target;entry.signature=signature;entry.width=available;viewer.currentScaleValue=String(target);}
    }else if(!cfg.fitWidth&&owned){entry.scale=null;viewer.currentScaleValue='page-width';}
    // raw PDF dimensions multiplied by PDF.js's own CSS scale stay valid while
    // zooming; no canvas or annotation layer is resized independently.
    let maxVisibleWidth=0;
    for(let i=0;i<count;i++){
      const view=viewer.getPageView(i);const page=view?.div;const vp=view?.viewport;if(!page||!vp)continue;
      const raw=vp.rawDims;const rotation=((vp.rotation||0)%360+360)%360;const swap=rotation%180!==0;
      const w=raw?(swap?raw.pageHeight:raw.pageWidth):null,h=raw?(swap?raw.pageWidth:raw.pageHeight):null;
      const scaled=Number.isFinite(w)&&w>0&&Number.isFinite(h)&&h>0;
      const b=this.core.box(cfg,scaled?w:vp.width,scaled?h:vp.height,i+1);
      for(const key of ['t','r','b','l']){const val=scaled?`calc(${b[key]}px * var(--total-scale-factor, 1))`:`${b[key]}px`;const prop='--ps-'+key;if(page.style.getPropertyValue(prop)!==val)page.style.setProperty(prop,val);}
      entry.pages.add(page);
      const actual=this.core.box(cfg,vp.width,vp.height,i+1);maxVisibleWidth=Math.max(maxVisibleWidth,vp.width-actual.l-actual.r);
    }
    // A fully retained cover or wide figure may need horizontal scrolling.
    // Hide the phantom scrollbar only when every visible page fits.
    const managed=entry.scale!=null&&Math.abs(viewer.currentScale-entry.scale)<.001;
    this.setStyle(doc,this.core.css(cfg,true,managed&&maxVisibleWidth<=container.clientWidth-1));
    if(managed)entry.width=container.clientWidth-16;
  }
  // Record the reader's REAL current page and a point of that page in viewport
  // coordinates before changing any page margins or PDF.js zoom.
  capture(doc, viewer) {
    const c=doc.getElementById('viewerContainer'), n=viewer?.currentPageNumber;
    if(!c || viewer?.scrollMode!==0 || viewer.spreadMode!==0 || !(n>0)) return null;
    const p=viewer.getPageView(n-1)?.div, cr=c.getBoundingClientRect(), pr=p?.getBoundingClientRect();
    if(!pr || !(pr.height>0 && pr.width>0 && c.clientHeight>0 && c.clientWidth>0))return null;
    const top=cr.top+c.clientTop, left=cr.left+c.clientLeft, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
    const y=clamp(top+c.clientHeight/2,pr.top,pr.bottom), x=clamp(left+c.clientWidth/2,pr.left,pr.right);
    return {n, ry:(y-pr.top)/pr.height, rx:(x-pr.left)/pr.width, y:y-top, x:x-left};
  }
  restore(doc, viewer, a, cfg) {
    if(!a)return;
    const c=doc.getElementById('viewerContainer'), p=viewer.getPageView(a.n-1)?.div;
    if(!c || !p)return;
    const cr=c.getBoundingClientRect(), pr=p.getBoundingClientRect();
    if(!(pr.height>0 && pr.width>0))return;
    const compact=cfg.enabled&&cfg.compact&&viewer.scrollMode===0&&viewer.spreadMode===0;
    const b=compact?this.core.box(cfg,pr.width,pr.height,a.n):{t:0,r:0,b:0,l:0};
    const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
    const y=clamp(a.ry*pr.height,b.t,pr.height-b.b), x=clamp(a.rx*pr.width,b.l,pr.width-b.r);
    const deltaY=pr.top+y-(cr.top+c.clientTop+a.y), deltaX=pr.left+x-(cr.left+c.clientLeft+a.x);
    if(Math.abs(deltaY)>.5)c.scrollTop+=deltaY;
    if(Math.abs(deltaX)>.5)c.scrollLeft+=deltaX;
    viewer.update?.();
    // At a page boundary the old point can become cropped, or a neighbouring
    // page can become more visible. Center surviving text on the desired page
    // rather than rewriting the toolbar label or locking ordinary scrolling.
    if(viewer.currentPageNumber!==a.n){
      const r=p.getBoundingClientRect();
      c.scrollTop+=r.top+(b.t+r.height-b.b)/2-(cr.top+c.clientTop+c.clientHeight/2);
      viewer.update?.();
      if(viewer.currentPageNumber!==a.n && typeof viewer._setCurrentPageNumber==='function' &&
         r.height<=c.clientHeight){
        // PDF.js retains a fully visible current page in vertical single mode.
        const now=p.getBoundingClientRect(), vtop=cr.top+c.clientTop;
        if(now.top>=vtop-1 && now.bottom<=vtop+c.clientHeight+1){
          viewer._setCurrentPageNumber(a.n,false);viewer.update?.();
        }
      }
    }
  }
  apply(s,forceFit=false) {
    const docs=this.pdfDocs(s.reader);
    for(const old of s.docs)if(!docs.has(old))this.removeStyle(old);
    s.docs=docs;
    for(const doc of docs)this.safe(()=>{
      const cfg=s.cfg,viewer=this.viewer(doc), c=doc.getElementById('viewerContainer');
      const compact=!!(cfg.enabled&&cfg.compact&&viewer&&viewer.scrollMode===0&&viewer.spreadMode===0);
      const entry=this.layouts.get(doc);
      // Only preserve on a configuration/layout transition, never in the
      // ordinary scrolling/polling path. Split views each keep their own point.
      const key=JSON.stringify(cfg), old=this.applied.get(doc);
      const transition=compact || !!entry;
      const a=transition && (!old || old.key!==key || old.compact!==compact || forceFit ||
        (entry?.scale!=null && c && Math.abs(c.clientWidth-16-entry.width)>1)) ? this.capture(doc,viewer) : null;
      if(compact){this.compact(doc,viewer,cfg,forceFit);}
      else{if(entry)this.removeStyle(doc);this.setStyle(doc,this.core.css(cfg));}
      this.applied.set(doc,{key,compact});
      if(a)this.restore(doc,viewer,a,cfg);
    });
  }
  tick() {
    if(!this.running) return;
    const readers=new Set(this.readers());
    for(const [reader,s] of this.states) if(!readers.has(reader)) {this.dispose(s);this.states.delete(reader);}
    for(const reader of readers) if(reader?.type==='pdf') this.safe(()=>{
      const s=this.state(reader); this.ensureButton(s); this.apply(s); s.bindPanelFrames?.();
    });
  }
  dispose(s, preservePosition=false) {
    this.closePanel(s);
    for(const d of s.docs) {
      // Disabling the add-on is also a layout transition. Restoring native
      // page sizes changes scroll offsets just like toggling compact mode.
      const viewer=preservePosition&&this.layouts.has(d)?this.viewer(d):null;
      const anchor=viewer?this.safe(()=>this.capture(d,viewer)):null;
      this.removeStyle(d);
      this.applied.delete(d);
      if(anchor)this.safe(()=>this.restore(d,viewer,anchor,{...s.cfg,enabled:false}));
    }
    s.docs.clear();
    this.safe(()=>{if(s.button) (s.button.closest('[data-ps-section]') || s.button).remove();});
    s.button=null;
  }
  toolbar({reader,doc,append}) {
    if(!this.running || reader?.type!=='pdf')return;
    const s=this.state(reader);
    this.closePanel(s);
    this.safe(()=>{for(const old of doc.querySelectorAll('[data-ps-button]')) (old.closest('[data-ps-section]') || old).remove();});
    append(this.makeButton(doc,s));this.apply(s);
  }
  ensureButton(s) {
    const doc=this.shell(s.reader);if(!doc)return;
    if(s.button?.isConnected && s.button.ownerDocument===doc)return;
    const host=doc.querySelector('.toolbar .end .custom-sections') || doc.querySelector('.toolbar .custom-sections');
    if(!host)return;
    for(const old of doc.querySelectorAll('[data-ps-button]')) (old.closest('[data-ps-section]')||old).remove();
    const section=doc.createElement('div');section.className='section';section.setAttribute('data-ps-section','1');
    section.appendChild(this.makeButton(doc,s));host.appendChild(section);
  }
  makeButton(doc,s) {
    const b=doc.createElement('button');b.type='button';b.className='toolbar-button';b.setAttribute('data-ps-button','1');b.setAttribute('aria-haspopup','dialog');
    const ns='http://www.w3.org/2000/svg', svg=doc.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('fill','none');
    const p=doc.createElementNS(ns,'path');p.setAttribute('d','M4 2h12v16H4z M5 5h10 M5 15h10 M7 8h6 M7 11h6');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.5');svg.appendChild(p);b.appendChild(svg);
    b.addEventListener('click',e=>{e.stopPropagation();this.safe(()=>this.openPanel(s));});
    s.button=b;b.setAttribute('aria-expanded','false');this.refresh(s);return b;
  }
  refresh(s) {
    this.safe(()=>{if(!s.button)return;s.button.classList.toggle('active',s.cfg.enabled);s.button.setAttribute('aria-pressed',String(s.cfg.enabled));s.button.title='Page Shield · 页眉页脚隐藏'+(s.cfg.enabled?'（已启用）':'（已关闭）');s.button.setAttribute('aria-label',s.button.title);});
  }
  closePanel(s, persist=true) { const close=s.close;s.close=null;s.panel=null;if(close)this.safe(()=>close(persist)); }
  openPanel(s) {
    if(s.panel?.isConnected){this.closePanel(s);return;}
    this.closePanel(s);this.panelFactory(this,s);
  }
};
if(typeof module!=='undefined')module.exports=PageShieldRuntime;
