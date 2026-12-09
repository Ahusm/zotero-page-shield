from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
root = Path(__file__).resolve().parent
version = json.loads((root/'manifest.json').read_text())['version']
output = root.parent / f'page-shield-{version}.xpi'
with ZipFile(output, 'w', ZIP_DEFLATED) as z:
    for name in ['manifest.json','bootstrap.js','core.js','runtime.js','icon.svg']:
        z.write(root/name, name)
with ZipFile(output) as z:
    assert z.testzip() is None
print(output)
