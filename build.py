from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
root = Path(__file__).resolve().parent
manifest = json.loads((root/'manifest.json').read_text())
version = manifest['version']
app = manifest['applications']['zotero']
assert all(app.get(k) for k in ('id','strict_min_version','strict_max_version','update_url'))
assert app['strict_max_version'] == '10.0.*' and app['strict_min_version'] == '10.0'
assert app['update_url'].startswith('https://')
output = root.parent / f'page-shield-{version}.xpi'
with ZipFile(output, 'w', ZIP_DEFLATED) as z:
    for name in ['manifest.json','bootstrap.js','core.js','runtime.js','icon.svg']:
        z.write(root/name, name)
with ZipFile(output) as z:
    assert z.testzip() is None
print(output)
