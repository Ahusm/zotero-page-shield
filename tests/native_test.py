"""Run a native Zotero test in a disposable profile with synthetic PDF data."""
import json, pathlib, sys, tempfile, subprocess, time, zipfile, shutil
import fitz, psutil
base=pathlib.Path(__file__).resolve().parent
repo=base.parent
exe=pathlib.Path(r'D:\ProgramFiles\Zotero\zotero.exe')
# The -no-remote launch and separate -profile/-datadir isolate the fixture.
# Existing Zotero processes are never closed or counted as the test process.
def identities():
    return {(p.info['pid'],p.info['create_time']) for p in psutil.process_iter(['pid','name','create_time']) if (p.info['name'] or '').lower()=='zotero.exe'}
existing=identities()
def running():
    return bool(identities()-existing)
root=pathlib.Path(tempfile.mkdtemp(prefix='page-shield-native-')).resolve()
profile=root/'profile'; data=root/'data'; ext=profile/'extensions'; ext.mkdir(parents=True); data.mkdir()
pdf=root/'fixture.pdf'; doc=fitz.open()
for n in range(60):
    page=doc.new_page(width=612,height=792)
    for i in range(35): page.insert_text((50,50+i*20),f'{n+1}:{i+1} Synthetic content for Page Shield testing.',fontsize=10)
doc.save(pdf); doc.close()
files=('manifest.json','bootstrap.js','core.js','runtime.js','panel.js','margin-mark.svg')
if len(sys.argv)>1:
    xpi=pathlib.Path(sys.argv[1]).resolve()
    with zipfile.ZipFile(xpi) as z:
        assert z.testzip() is None and all(z.read(n)==(repo/n).read_bytes() for n in files), 'XPI does not match tested source'
    shutil.copyfile(xpi,ext/'page-shield@bos.local.xpi')
else:
    with zipfile.ZipFile(ext/'page-shield@bos.local.xpi','w',zipfile.ZIP_DEFLATED) as z:
        for name in files: z.write(repo/name,name)
manifest={'manifest_version':2,'name':'Page Shield isolated test','version':'1.0','applications':{'zotero':{'id':'page-shield-test@localhost','strict_min_version':'10.0','strict_max_version':'10.0.*','update_url':'https://test.invalid/updates.json'}}}
harness=(base/'native_harness.js').read_text(encoding='utf-8').replace('__ROOT__',json.dumps(str(root))).replace('__PDF__',json.dumps(str(pdf)))
with zipfile.ZipFile(ext/'page-shield-test@localhost.xpi','w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('manifest.json',json.dumps(manifest)); z.writestr('bootstrap.js',harness)
(profile/'user.js').write_text('\n'.join(['user_pref("extensions.autoDisableScopes",0);','user_pref("extensions.enabledScopes",15);','user_pref("extensions.update.enabled",false);','user_pref("app.update.enabled",false);','user_pref("extensions.zotero.sync.autoSync",false);','user_pref("extensions.zotero.firstRun2",false);','user_pref("intl.locale.requested","en-US");']),encoding='utf-8')
print('Isolated profile:',root,flush=True)
with (root/'stdout.log').open('wb') as stdout,(root/'stderr.log').open('wb') as stderr:
    subprocess.Popen([str(exe),'-no-remote','-profile',str(profile),'-datadir',str(data)],stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
    result=None
    for _ in range(240):
        time.sleep(.5)
        try:
            result=json.loads((root/'result.json').read_text(encoding='utf8'))
            break
        except (OSError,ValueError):pass
    if not result:raise SystemExit('No result; inspect '+str(root))
    print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)
    for _ in range(60):
        if not running():break
        time.sleep(.5)
    if running() or not result.get('completed'):raise SystemExit('Test failed or still running; diagnostics retained in '+str(root))
assert root.parent==pathlib.Path(tempfile.gettempdir()).resolve() and root.name.startswith('page-shield-native-')
shutil.rmtree(root)
