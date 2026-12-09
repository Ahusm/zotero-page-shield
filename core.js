/* Page Shield — pure settings and CSS generation. */
var PageShieldCore = (() => {
  const defaults = Object.freeze({enabled:false, top:8, bottom:8, left:0, right:0, skipFirst:true, compact:true, gap:8, fitWidth:true});
  const edges = ['top','right','bottom','left'];
  function normalize(value) {
    const v = value && typeof value === 'object' ? value : {};
    const result = {enabled:v.enabled===true,skipFirst:v.skipFirst!==false,compact:v.compact!==false,fitWidth:v.fitWidth!==false};
    const gap=typeof v.gap==='number'&&Number.isFinite(v.gap)?v.gap:defaults.gap;
    result.gap=Math.round(Math.max(0,Math.min(64,gap)));
    for(const k of edges){const x=typeof v[k]==='number'&&Number.isFinite(v[k])?v[k]:defaults[k];result[k]=Math.round(Math.max(0,Math.min(35,x))*10)/10;}
    return result;
  }
  function css(value, compactAvailable=false, hideOverflow=false) {
    const v=normalize(value);if(!v.enabled)return '';
    const page='#viewer .page[data-page-number]';
    const selector=page+(v.skipFirst?':not([data-page-number="1"])':'');
    if(!v.compact||!compactAvailable){return edges.some(k=>v[k])?`${selector} { clip-path: inset(${edges.map(k=>v[k]+'%').join(' ')}) !important; }`:'';}
    // All page layers retain their full original width/height. Only the outer
    // margin box shrinks. Flex avoids collapsing adjacent negative margins.
    return `#viewer { display:flex !important; flex-direction:column !important; align-items:safe center !important; gap:${v.gap}px !important; padding:0 !important; width:100% !important; box-sizing:border-box !important; }
${page} { flex:none !important; border:0 !important; box-shadow:none !important; margin:0 !important; }
${selector} { clip-path: inset(${edges.map(k=>v[k]+'%').join(' ')}) !important; margin-top:calc(-1 * var(--ps-t,0px)) !important; margin-right:calc(-1 * var(--ps-r,0px)) !important; margin-bottom:calc(-1 * var(--ps-b,0px)) !important; margin-left:calc(-1 * var(--ps-l,0px)) !important; }
${hideOverflow?'#viewerContainer { overflow-x:hidden !important; }':''}`;
  }
  function box(v,w,h,pageNumber){v=normalize(v);const skip=v.skipFirst&&pageNumber===1;return {t:skip?0:h*v.top/100,r:skip?0:w*v.right/100,b:skip?0:h*v.bottom/100,l:skip?0:w*v.left/100};}
  function fitScale(v,width,currentScale,available,pageNumber){const b=box(v,width,0,pageNumber);const content=width-b.l-b.r;if(!(content>0&&currentScale>0&&available>0))return null;return Math.min(10,Math.max(.1,Math.floor(10000*currentScale*available/content)/10000));}
  function parse(raw){try{const o=JSON.parse(raw);return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(_){return {};}}
  return {defaults,edges,normalize,css,box,fitScale,parse};
})();
if(typeof module!=='undefined')module.exports=PageShieldCore;
