/* Page Shield — Zotero desktop reader integration, no PDF file writes. */
var PageShieldRuntime = class {
  constructor({Zotero, Services, timers, Components, ChromeUtils, core, id}) {
    Object.assign(this,{Zotero, Services, timers, Components, ChromeUtils, core, id});
    this.pref='extensions.zotero.pageshield.documents';
    this.presetPref='extensions.zotero.pageshield.preset';
    this.styleID='bos-pageshield-style';
    this.states=new Map(); this.layouts=new Map(); this.running=false;
    this.onToolbar=e=>this.safe(()=>this.toolbar(e));
    this.onMenu=e=>this.safe(()=>this.menu(e));
  }
  safe(fn) { try { return fn(); } catch(e) { this.log(e); } }
  log(e) { try { this.Zotero.debug('[Page Shield] '+String(e)); } catch(_){} }
  readPref(key) { try {return this.Services.prefs.getStringPref(key,'{}');} catch(_) {return '{}';} }
  writePref(key,data) { this.Services.prefs.setStringPref(key,JSON.stringify(data)); }
  start() {
    this.running=true;
    this.Zotero.Reader.registerEventListener('renderToolbar',this.onToolbar,this.id);
    this.Zotero.Reader.registerEventListener('createViewContextMenu',this.onMenu,this.id);
    this.tick();
    this.timer=this.timers.setInterval(()=>this.safe(()=>this.tick()),800);
  }
  stop() {
    this.running=false;
    if (this.timer!=null) this.timers.clearInterval(this.timer);
    // Zotero automatically removes registered reader handlers on plugin shutdown.
    for(const state of this.states.values()) this.dispose(state);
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
  update(s,delta,persist=true) {
    s.cfg=this.core.normalize({...s.cfg,...delta}); this.apply(s); this.refresh(s);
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
  apply(s,forceFit=false) {
    const docs=this.pdfDocs(s.reader);
    for(const old of s.docs)if(!docs.has(old))this.removeStyle(old);
    s.docs=docs;
    for(const doc of docs)this.safe(()=>{
      const cfg=s.cfg,viewer=this.viewer(doc);
      if(cfg.enabled&&cfg.compact&&viewer){this.compact(doc,viewer,cfg,forceFit);return;}
      if(this.layouts.has(doc))this.removeStyle(doc);
      this.setStyle(doc,this.core.css(cfg));
    });
  }
  tick() {
    if(!this.running) return;
    const readers=new Set(this.readers());
    for(const [reader,s] of this.states) if(!readers.has(reader)) {this.dispose(s);this.states.delete(reader);}
    for(const reader of readers) if(reader?.type==='pdf') this.safe(()=>{
      const s=this.state(reader); this.ensureButton(s); this.apply(s);
    });
  }
  dispose(s) {
    this.closePanel(s);
    for(const d of s.docs) this.removeStyle(d);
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
    s.button=b;this.refresh(s);return b;
  }
  refresh(s) {
    this.safe(()=>{if(!s.button)return;s.button.classList.toggle('active',s.cfg.enabled);s.button.setAttribute('aria-pressed',String(s.cfg.enabled));s.button.title='Page Shield · 页眉页脚隐藏'+(s.cfg.enabled?'（已启用）':'（已关闭）');s.button.setAttribute('aria-label',s.button.title);});
  }
  menu({reader,append}) {
    if(!this.running || reader?.type!=='pdf')return;
    const s=this.state(reader);
    append({label:'Page Shield · 隐藏页眉页脚',checked:s.cfg.enabled,onCommand:()=>this.safe(()=>this.update(s,{enabled:!s.cfg.enabled}))});
    append({label:'Page Shield · 调整隐藏范围…',onCommand:()=>this.safe(()=>{this.ensureButton(s);this.openPanel(s,true);})});
  }
  closePanel(s, persist=true) { const close=s.close;s.close=null;s.panel=null;if(close)this.safe(()=>close(persist)); }
  openPanel(s,force=false) {
    if(s.panel?.isConnected && !force){this.closePanel(s);return;}
    this.closePanel(s);
    const doc=this.shell(s.reader)||s.button?.ownerDocument;if(!doc?.body)return;
    const panel=doc.createElement('div');s.panel=panel;panel.id='bos-pageshield-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','页眉页脚隐藏');
    const style=(el,css)=>{el.style.cssText=css;return el;};
    const elem=(tag,parent,txt)=>{const el=doc.createElement(tag);if(txt!==undefined)el.textContent=txt;parent.appendChild(el);return el;};
    style(panel,'position:fixed;z-index:2147483000;width:min(310px,calc(100vw - 24px));max-height:calc(100vh - 58px);overflow:auto;box-sizing:border-box;padding:14px;border:1px solid GrayText;border-radius:9px;background:Canvas;color:CanvasText;box-shadow:0 5px 20px #0004;font:13px system-ui,sans-serif;');
    const header=style(elem('div',panel),'display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;');
    style(elem('strong',header,'页眉页脚隐藏'),'font-size:15px;');
    const x=elem('button',header,'×');x.type='button';x.setAttribute('aria-label','关闭');x.addEventListener('click',()=>this.closePanel(s));
    const controls={}; let dirty=false;
    const checkbox=(key,text)=>{const l=style(elem('label',panel),'display:flex;gap:8px;align-items:center;margin:8px 0;');const c=elem('input',l);c.type='checkbox';elem('span',l,text);controls[key]=c;c.addEventListener('change',()=>this.update(s,{[key]:c.checked}));};
    checkbox('enabled','启用隐藏（仅当前文献）');checkbox('skipFirst','保留首页完整显示');checkbox('compact','收缩隐藏区域（连续单页）');checkbox('fitWidth','适应页宽时按裁剪后宽度计算');
    const labels={top:'顶部',bottom:'底部',left:'左侧',right:'右侧'};
    for(const k of ['top','bottom','left','right']) {
      const row=style(elem('div',panel),'display:grid;grid-template-columns:34px 1fr 62px;gap:8px;align-items:center;margin:9px 0;');
      elem('span',row,labels[k]);
      const slider=style(elem('input',row),'width:100%;min-width:0;');slider.type='range';slider.min='0';slider.max='35';slider.step='0.1';slider.setAttribute('aria-label',labels[k]+'隐藏百分比');
      const number=style(elem('input',row),'width:100%;box-sizing:border-box;');number.type='number';number.min='0';number.max='35';number.step='0.1';number.setAttribute('aria-label',labels[k]+'隐藏百分比');
      controls[k]={slider,number};
      slider.addEventListener('input',()=>{dirty=true;this.update(s,{[k]:Number(slider.value),enabled:true},false);number.value=String(s.cfg[k]);controls.enabled.checked=true;});
      slider.addEventListener('change',()=>{this.save(s);dirty=false;});
      number.addEventListener('change',()=>{if(number.value!=='' && Number.isFinite(Number(number.value)))this.update(s,{[k]:Number(number.value),enabled:true});sync();});
    }
    const gapRow=style(elem('div',panel),'display:grid;grid-template-columns:48px 1fr 62px;gap:8px;align-items:center;margin:9px 0;');
    elem('span',gapRow,'页间距');const gapSlider=style(elem('input',gapRow),'width:100%;min-width:0;');gapSlider.type='range';gapSlider.min='0';gapSlider.max='64';gapSlider.step='1';gapSlider.setAttribute('aria-label','页间距（像素）');
    const gapNumber=style(elem('input',gapRow),'width:100%;box-sizing:border-box;');gapNumber.type='number';gapNumber.min='0';gapNumber.max='64';gapNumber.step='1';gapNumber.setAttribute('aria-label','页间距（像素）');
    gapSlider.addEventListener('input',()=>{dirty=true;this.update(s,{gap:Number(gapSlider.value)},false);gapNumber.value=String(s.cfg.gap);});gapSlider.addEventListener('change',()=>{this.save(s);dirty=false;});
    gapNumber.addEventListener('change',()=>{if(gapNumber.value!=='')this.update(s,{gap:Number(gapNumber.value)});sync();});
    style(elem('div',panel,'裁剪范围为百分比，页间距为像素。紧凑布局适用于连续单页滚动；双页或其他滚动模式仅隐藏内容。原 PDF 不变。'),'font-size:12px;opacity:.85;margin:9px 0 12px;line-height:1.45;');
    const actions=style(elem('div',panel),'display:flex;gap:6px;flex-wrap:wrap;');
    const button=(label,fn)=>{const b=elem('button',actions,label);b.type='button';style(b,'padding:5px 8px;');b.addEventListener('click',()=>this.safe(fn));return b;};
    button('适应内容宽度',()=>{this.update(s,{enabled:true,compact:true,fitWidth:true});this.apply(s,true);sync();});
    button('恢复原样',()=>{this.update(s,{enabled:false,top:0,bottom:0,left:0,right:0});sync();});
    button('保存为预设',()=>{this.writePref(this.presetPref,s.cfg);status.textContent='已保存本机预设';});
    button('应用预设',()=>{const preset=this.core.parse(this.readPref(this.presetPref));if(!Object.keys(preset).length){status.textContent='尚未保存预设';return;}this.update(s,{...this.core.normalize(preset),enabled:true});sync();status.textContent='已应用预设';});
    const status=style(elem('div',panel,''),'min-height:16px;margin-top:8px;font-size:12px;');status.setAttribute('role','status');
    const sync=()=>{controls.enabled.checked=s.cfg.enabled;controls.skipFirst.checked=s.cfg.skipFirst;controls.compact.checked=s.cfg.compact;controls.fitWidth.checked=s.cfg.fitWidth;gapSlider.value=gapNumber.value=String(s.cfg.gap);for(const k of Object.keys(labels)){controls[k].slider.value=String(s.cfg[k]);controls[k].number.value=String(s.cfg[k]);}};
    sync();doc.body.appendChild(panel);
    const position=()=>{const win=doc.defaultView,r=s.button?.getBoundingClientRect();panel.style.top=Math.max(4,Math.min((r?.bottom||38)+7,win.innerHeight-50))+'px';panel.style.left=Math.max(8,Math.min((r?.right||win.innerWidth)-panel.offsetWidth,win.innerWidth-panel.offsetWidth-8))+'px';};position();
    const outside=e=>{if(!panel.contains(e.target) && !s.button?.contains(e.target))this.closePanel(s);};
    const key=e=>{if(e.key==='Escape'){e.stopPropagation();this.closePanel(s);s.button?.focus();}};
    doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',key,true);doc.defaultView.addEventListener('resize',position);
    s.close=(persist)=>{if(persist && dirty)this.save(s);doc.removeEventListener('pointerdown',outside,true);doc.removeEventListener('keydown',key,true);doc.defaultView.removeEventListener('resize',position);panel.remove();};
  }
};
if(typeof module!=='undefined')module.exports=PageShieldRuntime;
