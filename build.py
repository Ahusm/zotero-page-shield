from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, hashlib
root=Path(__file__).resolve().parent
files=('manifest.json','bootstrap.js','core.js','runtime.js','panel.js','margin-mark.svg')
version=json.loads((root/'manifest.json').read_text(encoding='utf-8'))['version']
if not all((root/n).is_file() for n in files): raise SystemExit('Incomplete source')
out=root.parent/f'page-shield-{version}.xpi'
with ZipFile(out,'w',ZIP_DEFLATED) as z:
    for n in files:z.write(root/n,n)
with ZipFile(out) as z:
    assert set(z.namelist())==set(files) and z.testzip() is None
    assert all(z.read(n)==(root/n).read_bytes() for n in files)
print(out.name,hashlib.sha256(out.read_bytes()).hexdigest())
