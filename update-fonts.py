#!/usr/bin/env python3
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import urlparse
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent
WEIGHTS = ('300', 'regular', '500', '700')
API = 'https://gwfh.mranftl.com/api/fonts/ubuntu?subsets=cyrillic,latin'
PATTERN = r'ubuntu-v[0-9]+-cyrillic_latin-(300|regular|500|700)\.woff2'


def fetch(url):
    with urlopen(url, timeout=30) as response:
        return response.read()


def main():
    metadata = json.loads(fetch(API))
    version = metadata['version']
    if not re.fullmatch(r'v[0-9]+', version):
        raise ValueError('Unexpected Ubuntu version')
    variants = {item['id']: item for item in metadata['variants']}
    css_path = ROOT / 'css/style.css'
    css = css_path.read_text(encoding='utf-8')
    if sorted(re.findall(PATTERN, css)) != sorted(WEIGHTS):
        raise ValueError('Expected one CSS reference per Ubuntu weight')

    downloads = {}
    for weight in WEIGHTS:
        url = variants[weight]['woff2']
        parsed = urlparse(url)
        if parsed.scheme != 'https' or parsed.hostname != 'fonts.gstatic.com':
            raise ValueError('Unexpected font download URL')
        data = fetch(url)
        if not data.startswith(b'wOF2'):
            raise ValueError(f'Invalid WOFF2 font: {weight}')
        path = ROOT / 'fonts' / f'ubuntu-{version}-cyrillic_latin-{weight}.woff2'
        if path.exists() and path.read_bytes() != data:
            raise ValueError(f'Existing font differs from upstream: {path.name}')
        downloads[path] = data

    updated = re.sub(PATTERN, lambda match: f'ubuntu-{version}-cyrillic_latin-{match[1]}.woff2', css)
    for path, data in downloads.items():
        if not path.exists():
            with path.open('xb') as font:
                font.write(data)
    if updated != css:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=css_path.parent, delete=False) as temp:
            try:
                temp.write(updated)
                temp.flush()
                shutil.copymode(css_path, temp.name)
                os.replace(temp.name, css_path)
            finally:
                if os.path.exists(temp.name):
                    os.unlink(temp.name)
    print(f'Ubuntu {version}: {len(downloads)} fonts verified')


if __name__ == '__main__':
    main()
