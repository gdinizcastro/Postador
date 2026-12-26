#!/usr/bin/env python3
"""Gera o .zip do plugin. Datas fixas: o mesmo código gera sempre o mesmo arquivo."""
import pathlib
import re
import sys
import zipfile

here = pathlib.Path(__file__).resolve().parent
wporg = "--wporg" in sys.argv
out = pathlib.Path(sys.argv[-1]) if wporg else here.parent / "public/downloads/postador-wordpress.zip"
out.parent.mkdir(parents=True, exist_ok=True)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted((here / "postador").rglob("*")):
        if not f.is_file() or (wporg and f.name == "updater.php"):
            continue
        data = f.read_bytes()
        if wporg and f.name == "postador.php":
            data = re.sub(rb"\n \* Update URI:[^\n]*", b"", data)
        info = zipfile.ZipInfo(str(f.relative_to(here)), (2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, data)
print(out)
