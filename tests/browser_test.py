"""Run a synthetic Zotero/PDF.js API harness in a real Chromium layout engine.
No external network, real Zotero library, or user's browser profile is required.
Set BROWSER to a Chromium-compatible executable if needed."""
from pathlib import Path
import os, shutil, subprocess, tempfile, threading, re, html, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
src=Path(__file__).resolve().parent.parent
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(src)))
threading.Thread(target=server.serve_forever,daemon=True).start()
browser=os.getenv('BROWSER') or shutil.which('chromium') or shutil.which('google-chrome') or r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
temp_parent=Path(tempfile.gettempdir()).resolve()
profile=Path(tempfile.mkdtemp(prefix='page-shield-test-',dir=temp_parent)).resolve()
try:
    result=subprocess.run([browser,'--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--disable-sync','--user-data-dir='+str(profile),'--window-size=1100,900','--virtual-time-budget=6500','--dump-dom',f'http://127.0.0.1:{server.server_port}/tests/reader.html'],capture_output=True,timeout=55,encoding='utf-8',errors='replace')
    m=re.search(r'<pre id="result">(.*?)</pre>',result.stdout,re.S)
    output=html.unescape(m.group(1)) if m else 'No result; '+result.stderr[-800:]
    print(output)
    sys.exit(0 if output.startswith('PASS ') else 1)
finally:
    server.shutdown()
    if profile.parent==temp_parent and profile.name.startswith('page-shield-test-'):
        shutil.rmtree(profile,ignore_errors=True)
