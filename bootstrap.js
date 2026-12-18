/* global Zotero, Services, ChromeUtils, Components */
var shield;
function install() {}
function uninstall() {}
function startup(data) {
  try {
    const scope = {};
    for(const file of ['core.js','panel.js','runtime.js']) {
      if(typeof Services.scriptloader.loadSubScriptWithOptions==='function') Services.scriptloader.loadSubScriptWithOptions(data.rootURI+file,{target:scope,ignoreCache:true});
      else Services.scriptloader.loadSubScript(data.rootURI+file,scope);
    }
    const timers = ChromeUtils.importESModule('resource://gre/modules/Timer.sys.mjs');
    shield = new scope.PageShieldRuntime({Zotero, Services, timers, ChromeUtils, Components:typeof Components === 'undefined' ? undefined : Components, core:scope.PageShieldCore, panelFactory:scope.PageShieldPanel, id:data.id});
    shield.start();
    Zotero.debug('[Page Shield] startup OK: '+data.version);
  } catch (error) {
    try { shield?.stop(); } catch (_) {}
    shield = null;
    try { Zotero.logError(error); Zotero.debug('[Page Shield] startup failed: '+error); } catch (_) {}
    throw error;
  }
}
function shutdown() { if (shield) shield.stop(); shield = null; }
