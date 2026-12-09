/* Page Shield — pure settings and CSS generation. */
var PageShieldCore = (() => {
  const defaults = Object.freeze({enabled:false, top:8, bottom:8, left:0, right:0, skipFirst:true});
  const edges = ['top','right','bottom','left'];
  function normalize(value) {
    const v = value && typeof value === 'object' ? value : {};
    const result = {enabled: v.enabled === true, skipFirst: v.skipFirst !== false};
    for (const k of edges) {
      const x = typeof v[k] === 'number' && Number.isFinite(v[k]) ? v[k] : defaults[k];
      result[k] = Math.round(Math.max(0, Math.min(35, x))*10)/10;
    }
    return result;
  }
  function css(value) {
    const v = normalize(value);
    if (!v.enabled || !edges.some(k => v[k])) return '';
    const selector = '#viewer .page[data-page-number]' + (v.skipFirst ? ':not([data-page-number="1"])' : '');
    return `${selector} { clip-path: inset(${edges.map(k => v[k]+'%').join(' ')}) !important; }`;
  }
  function parse(raw) {
    try { const o = JSON.parse(raw); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
    catch (_) { return {}; }
  }
  return {defaults,edges,normalize,css,parse};
})();
if (typeof module !== 'undefined') module.exports = PageShieldCore;
