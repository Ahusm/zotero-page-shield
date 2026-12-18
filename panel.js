var PAGE_SHIELD_PANEL_CSS="#bos-pageshield-panel {\n  --ps-line:color-mix(in srgb, CanvasText 24%, Canvas);\n  --ps-subtle:color-mix(in srgb, CanvasText 5%, Canvas);\n  --ps-accent:AccentColor; position:fixed; z-index:2147483000;\n  box-sizing:border-box; width:min(350px,calc(100vw - 16px));\n  max-height:calc(100vh - 16px); overflow:auto; overscroll-behavior:contain;\n  background:Canvas; color:CanvasText; border:1px solid var(--ps-line);\n  border-radius:11px; padding:14px 16px; box-shadow:0 6px 22px #0003;\n  font:13px/1.45 system-ui,sans-serif; text-align:start;\n}\n#bos-pageshield-panel * {box-sizing:border-box}\n#bos-pageshield-panel h2 {margin:0 0 8px; font:600 16px/1.4 system-ui,sans-serif}\n#bos-pageshield-panel h3 {margin:0 0 6px; font:600 13px/1.4 system-ui,sans-serif}\n#bos-pageshield-panel section {padding:10px 0; border-top:1px solid var(--ps-line)}\n#bos-pageshield-panel label.ps-opt {display:flex; align-items:center; gap:8px; min-height:28px; cursor:pointer}\n#bos-pageshield-panel label.ps-opt input {appearance:auto; margin:0; width:15px;height:15px;accent-color:var(--ps-accent)}\n#bos-pageshield-panel .ps-row {display:grid; grid-template-columns:3.25em minmax(28px,1fr) minmax(51px,4.6em) 1.25em; gap:6px; align-items:center; margin:5px 0}\n#bos-pageshield-panel .ps-row input[type=range] {appearance:auto;width:100%;min-width:0;margin:0;accent-color:var(--ps-accent)}\n#bos-pageshield-panel .ps-row input[type=number] {width:100%;height:27px;margin:0;padding:2px 4px;border:1px solid var(--ps-line);border-radius:4px;background:Canvas;color:CanvasText;font:inherit;font-variant-numeric:tabular-nums}\n#bos-pageshield-panel footer {border-top:1px solid var(--ps-line);padding-top:12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}\n#bos-pageshield-panel footer button {appearance:none!important;display:inline-flex!important;align-items:center;justify-content:center;min-width:0;min-height:32px;height:auto;padding:5px 8px!important;background:var(--ps-subtle)!important;color:CanvasText!important;border:1px solid var(--ps-line)!important;border-radius:6px;font:500 13px/1.35 system-ui,sans-serif;cursor:pointer}\n#bos-pageshield-panel footer button:first-child {background:Highlight!important;color:HighlightText!important;border-color:Highlight!important}\n#bos-pageshield-panel footer button:hover {box-shadow:inset 0 0 0 2px color-mix(in srgb,currentColor 28%,transparent)}\n#bos-pageshield-panel footer button:active {transform:translateY(1px)}\n#bos-pageshield-panel :focus-visible {outline:2px solid Highlight!important;outline-offset:1px}\n#bos-pageshield-panel [role=status]:not(:empty) {margin-top:8px}\n";
/* Page Shield settings popover. */
var PageShieldPanel = function(runtime,s) {
  const doc=s.button?.ownerDocument||runtime.shell(s.reader);
  if(!doc?.body || !s.button)return;
  const win=doc.defaultView;
  const el=(tag,parent,text)=>{const x=doc.createElement(tag);if(text!==undefined)x.textContent=text;if(parent)parent.appendChild(x);return x;};
  const panel=el('div');s.panel=panel;panel.id='bos-pageshield-panel';panel.setAttribute('role','dialog');
  panel.setAttribute('aria-label','页眉页脚隐藏');s.button.setAttribute('aria-expanded','true');
  const sheet=el('style',panel);sheet.textContent=PAGE_SHIELD_PANEL_CSS;
  el('h2',panel,'页眉页脚隐藏');
  const group=(title)=>{const sec=el('section',panel);if(title)el('h3',sec,title);return sec;};
  const checkboxes={}, sliders={};let dirty=false, pending=null;
  const check=(parent,key,title)=>{
    const l=el('label',parent);l.className='ps-opt';const c=el('input',l);c.type='checkbox';
    el('span',l,title);checkboxes[key]=c;c.addEventListener('change',()=>runtime.update(s,{[key]:c.checked}));
  };
  const g1=group();check(g1,'enabled','对当前文献启用');check(g1,'skipFirst','保留首页完整显示');
  const g2=group('裁剪范围'),g3=group('页面布局');
  const setting=(parent,key,title,max,step,unit)=>{
    const row=el('div',parent);row.className='ps-row';el('span',row,title);
    const range=el('input',row), num=el('input',row);range.type='range';num.type='number';
    for(const input of [range,num]){input.min='0';input.max=String(max);input.step=String(step);input.setAttribute('aria-label',title+'（'+(unit==='%'?'百分比':'像素')+'）');}
    el('span',row,unit);sliders[key]={range,num};
    const delta=v=>key==='gap'?{gap:v}:{[key]:v,enabled:true};
    range.addEventListener('input',()=>{dirty=true;runtime.update(s,delta(Number(range.value)),false);num.value=String(s.cfg[key]);checkboxes.enabled.checked=s.cfg.enabled;});
    range.addEventListener('change',()=>{runtime.save(s);dirty=false;});
    const commit=()=>{pending=null;const v=num.valueAsNumber;if(Number.isFinite(v))runtime.update(s,delta(v));sync();};
    num.addEventListener('input',()=>{pending=commit;});num.addEventListener('change',commit);
  };
  for(const [k,t] of [['top','顶部'],['bottom','底部'],['left','左侧'],['right','右侧']])setting(g2,k,t,35,.1,'%');
  check(g3,'compact','收缩隐藏区域（连续单页）');check(g3,'fitWidth','按裁剪后的正文适应页宽');
  setting(g3,'gap','页间距',64,1,'px');
  const footer=el('footer',panel);
  const button=(title,fn)=>{const b=el('button',footer,title);b.type='button';b.addEventListener('click',()=>runtime.safe(fn));};
  button('适应内容宽度',()=>{runtime.update(s,{enabled:true,compact:true,fitWidth:true},true,true);sync();});
  button('恢复原样',()=>{runtime.update(s,{enabled:false,top:0,bottom:0,left:0,right:0});sync();});
  button('保存为预设',()=>{runtime.writePref(runtime.presetPref,s.cfg);status.textContent='预设已保存';});
  button('应用预设',()=>{const preset=runtime.core.parse(runtime.readPref(runtime.presetPref));if(!Object.keys(preset).length){status.textContent='尚未保存预设';return;} runtime.update(s,{...runtime.core.normalize(preset),enabled:true});sync();status.textContent='已应用预设';});
  const status=el('div',panel);status.setAttribute('role','status');
  function sync(){for(const [k,c] of Object.entries(checkboxes))c.checked=s.cfg[k];for(const [k,{num,range}] of Object.entries(sliders))num.value=range.value=String(s.cfg[k]);}
  const position=()=>{const r=s.button.getBoundingClientRect();const height=panel.offsetHeight,w=panel.offsetWidth;
    const top=r.bottom+6+height<=win.innerHeight-8?r.bottom+6:Math.max(8,Math.min(r.top-height-6,win.innerHeight-height-8));
    panel.style.top=top+'px';panel.style.left=Math.max(8,Math.min(r.right-w,win.innerWidth-w-8))+'px';};
  sync();doc.body.appendChild(panel);position();
  const targets=new Set(), parentFrames=new Set();
  const outside=e=>{
    const path=e.composedPath?.()||[],t=e.target;
    if(path.includes(panel)||path.includes(s.button)||panel.contains(t)||s.button?.contains(t)||parentFrames.has(t))return;
    runtime.closePanel(s);
  };
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();runtime.closePanel(s);s.button?.focus();}};
  const bind=d=>{if(!d||targets.has(d))return;d.addEventListener('pointerdown',outside,true);d.addEventListener('keydown',key,true);targets.add(d);};
  function bindFrames(){
    bind(doc);
    // Reader shell, nested PDF frame(s), and embedding Zotero chrome are
    // separate event trees. Only bind to relevant reader/app documents.
    for(const d of runtime.pdfDocs(s.reader))runtime.safe(()=>bind(d));
    let current=doc;
    for(let i=0;i<8&&current;i++){
      let parent=null;
      runtime.safe(()=>{const frame=current.defaultView.frameElement;if(frame){parentFrames.add(frame);parent=frame.ownerDocument;}else{const w=current.defaultView.parent;if(w && w!==current.defaultView)parent=w.document;}});
      if(!parent||parent===current)break;runtime.safe(()=>bind(parent));current=parent;
    }
    runtime.safe(()=>bind(s.reader._window?.document));
    runtime.safe(()=>bind(runtime.Zotero.getMainWindow?.()?.document));
  }
  const hide=()=>runtime.closePanel(s);
  const visibility=()=>{if(doc.hidden)hide();};
  s.close=(persist)=>{
    for(const d of targets)runtime.safe(()=>{d.removeEventListener('pointerdown',outside,true);d.removeEventListener('keydown',key,true);});
    targets.clear();s.bindPanelFrames=null;win.removeEventListener('resize',position);
    doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('pagehide',hide);
    if(persist&&pending)runtime.safe(pending);
    if(persist&&dirty)runtime.safe(()=>runtime.save(s));
    panel.remove();s.button?.setAttribute('aria-expanded','false');
  };
  s.bindPanelFrames=bindFrames;bindFrames();doc.addEventListener('visibilitychange',visibility);win.addEventListener('resize',position);win.addEventListener('pagehide',hide);
};
