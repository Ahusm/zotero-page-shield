/* Test-only Zotero add-on: exercises the actual AddonManager disable/enable lifecycle. */
const timers=ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
const {AddonManager}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
const ROOT=__ROOT__, PDF=__PDF__, ID="page-shield@bos.local", STYLE="bos-pageshield-style";
const result={checks:[]};
const pause=ms=>Zotero.Promise.delay(ms);
function check(ok,label,details={}){result.checks.push({ok:!!ok,label,...details});if(!ok)throw Error(label);}
async function waitFor(fn,label){for(let i=0;i<150;i++){try{const v=fn();if(v)return v;}catch(_){}await pause(100);}throw Error("timeout: "+label);}
function unwrap(x){try{return ChromeUtils.waiveXrays(x);}catch(_){return x;}}
function pdfDoc(reader){
 const internal=unwrap(reader._internalReader),view=unwrap(internal?._primaryView);
 const docs=[view?._iframeWindow?.document,view?._iframeDocument];
 for(const f of reader._iframeWindow?.document?.querySelectorAll("iframe")||[]){try{docs.push(f.contentDocument);}catch(_){}}
 return docs.find(d=>d?.getElementById("viewerContainer")&&d.getElementById("viewer"));
}
function install(){}function uninstall(){}function shutdown(){}
function startup(){timers.setTimeout(run,500);}
async function run(){
 try{
  await Zotero.initializationPromise;
  if(String(Zotero.DataDirectory.dir).replace(/\\/g,"/").toLowerCase()!==(ROOT+"\\data").replace(/\\/g,"/").toLowerCase())throw Error("not isolated");
  await waitFor(()=>Zotero.getMainWindow()?.ZoteroPane,"main window");await pause(4000);
  const a=await AddonManager.getAddonByID(ID);check(a?.isActive,"test plugin active");
  const att=await Zotero.Attachments.importFromFile({file:PDF,contentType:"application/pdf"});
  const cfg={enabled:true,top:25,bottom:15,left:10,right:10,skipFirst:false,compact:true,gap:4,fitWidth:true};
  const pref="extensions.zotero.pageshield.documents",key=att.libraryID+":"+att.key;
  Services.prefs.setStringPref(pref,JSON.stringify({[key]:cfg}));
  await Zotero.Reader.open(att.id);
  const reader=await waitFor(()=>Zotero.Reader._readers.find(r=>r.itemID===att.id),"reader");
  const d=await waitFor(()=>pdfDoc(reader),"PDF viewer");
  const viewer=await waitFor(()=>unwrap(unwrap(d.defaultView)?.PDFViewerApplication)?.pdfViewer,"viewer");
  const c=d.getElementById("viewerContainer");
  await waitFor(()=>viewer.pagesCount===60&&viewer.getPageView(59)?.div?.getBoundingClientRect().height>0,"all page dimensions");
  await waitFor(()=>d.getElementById(STYLE),"compact style");await pause(1200);
  function point(n){const p=viewer.getPageView(n-1).div.getBoundingClientRect(),r=c.getBoundingClientRect();return (r.top+c.clientTop+c.clientHeight/2-p.top)/p.height;}
  async function go(n){
   viewer.scrollPageIntoView({pageNumber:n});
   await pause(500);
   const p=viewer.getPageView(n-1).div.getBoundingClientRect(),r=c.getBoundingClientRect();
   c.scrollTop+=p.top+p.height*.48-(r.top+c.clientTop+c.clientHeight/2);
   viewer.update();await pause(500);
   check(viewer.currentPageNumber===n,"navigate page "+n,{actual:viewer.currentPageNumber});
  }
  async function cycle(n,label){
   await go(n);const before=point(n),top=c.scrollTop,scale=viewer.currentScale;
   await a.disable();await waitFor(()=>!a.isActive&&!d.getElementById(STYLE),"global disable");
   await pause(1000);viewer.update();
   check(viewer.currentPageNumber===n,"disable preserves page "+label,{expected:n,actual:viewer.currentPageNumber,anchorBefore:before,anchorAfter:point(n),scrollBefore:top,scrollAfter:c.scrollTop,scaleBefore:scale,scaleAfter:viewer.currentScale});
   check(!viewer.getPageView(n-1).div.style.getPropertyValue("--ps-t"),"crop properties removed "+label);
   check(Math.abs(point(n)-before)<.035,"disable preserves visible content "+label,{before,after:point(n)});
   const rawPoint=point(n);
   await a.enable();await waitFor(()=>a.isActive&&d.getElementById(STYLE),"global enable");await pause(1200);viewer.update();
   check(viewer.currentPageNumber===n&&Math.abs(point(n)-rawPoint)<.035,"re-enable preserves page and visible content "+label,{expected:n,actual:viewer.currentPageNumber,before:rawPoint,after:point(n)});
  }
  viewer.currentScaleValue="1.25";await pause(1200);
  await cycle(28,"manual zoom");
  await cycle(52,"manual zoom later page");
  await cycle(1,"first page");
  await cycle(60,"last page");
  viewer.currentScaleValue="page-width";
  await waitFor(()=>String(viewer.currentScaleValue)!=="page-width","managed fit width");await pause(700);
  await cycle(35,"managed fit-width");
  check(JSON.parse(Services.prefs.getStringPref(pref))[key].enabled,"per-document setting retained");
  result.completed=true;
 }catch(e){result.error=String(e)+"\n"+e.stack;}
 await IOUtils.writeUTF8(ROOT+"\\result.json",JSON.stringify(result,null,2));
 timers.setTimeout(()=>Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit),300);
}
