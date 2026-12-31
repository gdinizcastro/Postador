#!/usr/bin/env python3
"""Atualiza as traduções e gera o .zip do plugin (precisa do gettext instalado).

Datas fixas: o mesmo código gera sempre o mesmo arquivo.
"""
import pathlib
import re
import subprocess
import sys
import zipfile

here = pathlib.Path(__file__).resolve().parent
plugin = here / "postador"
SLUG = "postador-site-social-publisher"  # Pasta, arquivo principal e domínio de texto no WordPress.org.
wporg = "--wporg" in sys.argv
out = pathlib.Path(sys.argv[-1]).resolve() if wporg else here.parent / "public/downloads/postador-wordpress.zip"


def run(*cmd):
    subprocess.run([str(c) for c in cmd], cwd=plugin, check=True)


# Textos do código (inglês) -> languages/postador-pt_BR.po (português) -> .mo, que o WordPress lê.
pot, po, mo = (plugin / "languages" / f for f in ("postador.pot", "postador-pt_BR.po", "postador-pt_BR.mo"))
run("xgettext", "-L", "PHP", "--from-code=UTF-8", "--no-wrap", "--add-comments=translators", "--package-name=Postador.site Social Publisher",
    "-k__", "-kesc_html__", "-kesc_attr__", "-k_n:1,2", "-o", pot, "postador.php", *sorted(p.relative_to(plugin) for p in plugin.glob("includes/*.php")))
pot.write_text(re.sub(r'"POT-Creation-Date:.*\n', "", pot.read_text()).replace("charset=CHARSET", "charset=UTF-8"))
run("msgmerge", "--quiet", "--update", "--backup=none", "--no-wrap", "--no-fuzzy-matching", po, pot)
missing = subprocess.run(["msgattrib", "--untranslated", "--no-obsolete", str(po)], capture_output=True, text=True, check=True).stdout
if missing:
    sys.exit(f"Falta traduzir em {po}:\n{missing}")
run("msgfmt", "--check", "-o", mo, po)

out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(plugin.rglob("*")):
        if not f.is_file() or (wporg and (f.name == "updater.php" or f.parent.name == "languages")):
            continue
        data = f.read_bytes()
        if wporg and f.name == "postador.php":
            # O diretório do WordPress.org cuida das atualizações e não aceita outro meio.
            # As traduções vêm do translate.wordpress.org.
            data = re.sub(rb"\n \* Domain Path:[^\n]*", b"", data)
            data = re.sub(rb"\n// O texto do c[^\n]*\nadd_action\(\n\t'init'.*?\n\);\n", b"", data, flags=re.S)
            data = re.sub(rb"\n \* Update URI:[^\n]*", b"", data)
            data = re.sub(rb"\n// Atualiza[^\n]*\nif \( is_readable\([^\n]*\n[^\n]*\n}\n", b"", data)
            assert b"updater" not in data and b"Update URI" not in data and b"load_textdomain" not in data and b"Domain Path" not in data
        name = str(f.relative_to(here))
        if wporg:
            name = f"{SLUG}/{SLUG}.php" if f.name == "postador.php" else f"{SLUG}/{f.relative_to(plugin)}"
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, data)
print(out)
