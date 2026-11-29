"""Create the installable extension ZIP without a temporary staging directory."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
runtime = [
    'manifest.json', 'index.js', 'extension.css', 'dist/index.html', 'README.md', 'LICENSE',
    'src/index.html', 'src/core.js', 'src/demo.js', 'src/app.js', 'src/styles.css',
    'build.cjs', 'package.json', 'package.py', 'tests/core.test.cjs', 'tests/host.html',
]
for name in runtime:
    if not (root / name).is_file():
        raise SystemExit(f'Missing runtime file: {name}')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path)
args = parser.parse_args()
output = args.output or root / 'release' / f"preset-diff-v{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True, parents=True)
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
    for name in runtime:
        archive.write(root / name, 'preset-diff/' + name)
with ZipFile(output) as archive:
    if archive.testzip() is not None:
        raise SystemExit('ZIP integrity check failed')
    print(f'Created {output.name}: {len(archive.namelist())} files, {output.stat().st_size} bytes')
