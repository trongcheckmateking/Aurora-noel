"""Build a portable HTML file using only the Python standard library."""
from base64 import b64encode
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent


def text(path):
    return (ROOT / path).read_text(encoding="utf-8")


def base64_file(path):
    return b64encode((ROOT / path).read_bytes()).decode("ascii")


def data_url(path):
    media = {".woff": "font/woff", ".webp": "image/webp"}[Path(path).suffix]
    return "data:" + media + ";base64," + base64_file(path)


def build():
    page = text("index.html")

    def replace(source, result):
        nonlocal page
        if page.count(source) != 1:
            raise ValueError("Expected one instance of " + source)
        page = page.replace(source, result)

    css = re.sub(r"url\(\.\./(assets/[^)]+)\)",
                 lambda m: "url(" + data_url(m[1]) + ")", text("src/style.css"))
    replace('<link rel="stylesheet" href="src/style.css">', "<style>" + css + "</style>")
    # Only the multi-file page needs to fetch resources when exporting an album.
    app = re.sub(r"'(assets/[\w-]+\.webp)'", lambda m: "'" + data_url(m[1]) + "'",
                 text("src/app.js"))
    app = app.replace("async function exportAlbum()", "function exportAlbum()")
    app = app.replace("    if($('auroraApp').src)await inlineAssets(parts);\n", "")
    replace('<script id="auroraApp" src="src/app.js"></script>',
            '<script id="auroraApp">\n' + app + "</script>")
    replace('id="licenses" data-src="vendor/NOTICES.txt">', 'id="licenses">' + text("vendor/NOTICES.txt"))
    for kind in ("wasm", "model"):
        path = "vendor/" + kind + ".gz"
        replace(f'id="bin-{kind}" data-src="{path}">', f'id="bin-{kind}">' + base64_file(path))
    replace('<script id="handRuntime" src="vendor/runtime.js"></script>',
            '<script id="handRuntime">\n' + text("vendor/runtime.js") + "</script>")
    replace('<script src="src/portable.js"></script>\n', '')
    return page


if __name__ == "__main__":
    output = ROOT / "dist" / "Aurora-Noel-Globe.html"
    output.parent.mkdir(exist_ok=True)
    output.write_bytes(build().encode("utf-8"))
    print(output)
