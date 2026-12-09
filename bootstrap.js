/* global Zotero, Services, ChromeUtils, Components */
var shield;
function install() {}
function uninstall() {}
function startup(data) {
  const scope = {};
  Services.scriptloader.loadSubScriptWithOptions(data.rootURI+'core.js', {target:scope,ignoreCache:true});
  Services.scriptloader.loadSubScriptWithOptions(data.rootURI+'runtime.js', {target:scope,ignoreCache:true});
  const timers = ChromeUtils.importESModule('resource://gre/modules/Timer.sys.mjs');
  shield = new scope.PageShieldRuntime({Zotero, Services, timers, Components, core:scope.PageShieldCore, id:data.id});
  shield.start();
}
function shutdown() { if (shield) shield.stop(); shield = null; }
