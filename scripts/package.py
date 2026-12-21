"""Build the public ESM entry point, editor help and binary distribution notices."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
DEPS = ROOT / "deps"

# Signatures and parameter names come from Embind, not a second API definition.
HELP = {
    "encodeAndPrint": (
        "Return file bytes in memory. The outfile extension selects the format (default: PNG).",
        "Возвращает файл в памяти. Расширение outfile задаёт формат (по умолчанию PNG)."),
    "encodeAndBuffer": (
        "Return RGB pixels and an optional alpha channel, or one byte per pixel in intermediate mode.",
        "Возвращает RGB и необязательный альфа-канал либо один байт на пиксель в промежуточном режиме."),
    "encodeAndVector": (
        "Return the symbol dimensions, shapes and text for custom rendering.",
        "Возвращает размеры, фигуры и текст для самостоятельной отрисовки штрихкода."),
    "barcodeName": (
        "Return the BARCODE_ name or an empty string for an unknown ID.",
        "Возвращает имя BARCODE_ или пустую строку для неизвестного идентификатора."),
    "cap": (
        "Return the requested capability flags supported by this symbology.",
        "Возвращает те из запрошенных флагов, которые поддерживает этот тип штрихкода."),
    "defaultXdim": (
        "Return the default module width in millimetres.",
        "Возвращает ширину модуля по умолчанию в миллиметрах."),
    "scaleFromXdimDp": (
        "Calculate scale from module width in mm, dots per mm and output format.",
        "Вычисляет масштаб по ширине модуля в мм, числу точек на мм и формату файла."),
    "xdimDpFromScale": (
        "Calculate module width or resolution from scale and the other known value.",
        "Вычисляет ширину модуля или разрешение по масштабу и второй известной величине."),
    "version": (
        "Return the numeric Zint version, e.g. 21600 for 2.16.0.",
        "Возвращает числовую версию Zint, например 21600 для 2.16.0."),
}


def entry_point():
    constants = "export * from './constants.js';\n"
    js = "export { default } from './wasmzint_sf_es6.js';\n" + constants
    types = (DIST / "wasmzint_sf_es6.d.ts").read_text(encoding="utf-8")
    for name, (english, russian) in HELP.items():
        signature = f"  {name}("
        if types.count(signature) != 1:
            raise ValueError(f"Check the generated declaration for {name}")
        doc = f"  /**\n   * {english}\n   *\n   * {russian}\n   */\n"
        types = types.replace(signature, doc + signature)
    (DIST / "index.js").write_text(js, encoding="utf-8", newline="\n")
    (DIST / "index.d.ts").write_text(types + "\n" + constants, encoding="utf-8", newline="\n")


def notices():
    backend = DEPS / "zint/backend"
    parts = ["Zint barcode library (backend only)"]
    # Collect distinct copyright lines and retain the common BSD terms once.
    copyrights = set()
    sources = [*backend.glob("*.c"), *backend.glob("*.h"), *backend.glob("fonts/*.h")]
    for path in sorted(sources):
        text = path.read_text(encoding="utf-8")
        for block in re.findall(r"/\*(.*?)\*/", text, re.S):
            if "copyright" not in block.lower():
                continue
            if "libzint - the open source barcode library" in block:
                copyrights.update(line.strip() for line in block.splitlines() if "Copyright" in line)
            elif block.strip() not in parts:
                parts.append(block.strip())
    header = (backend / "zint.h").read_text(encoding="utf-8")
    terms = header[header.index("Redistribution and use"):header.index("*/", header.index("Redistribution and use"))]
    parts[1:1] = ["\n".join(sorted(copyrights)), terms.strip()]
    for path in (
        "libpng/LICENSE", "zlib/LICENSE", "emsdk/upstream/emscripten/LICENSE",
        "emsdk/upstream/emscripten/system/lib/libc/musl/COPYRIGHT",
        "emsdk/upstream/emscripten/system/lib/libcxx/LICENSE.TXT",
    ):
        parts.extend([path, (DEPS / path).read_text(encoding="utf-8").strip()])
    (DIST / "THIRD_PARTY_NOTICES.txt").write_text("\n\n".join(parts) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    entry_point()
    notices()
