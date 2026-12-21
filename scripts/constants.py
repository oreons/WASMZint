"""Generate a matching ES module and TypeScript literals from the public Zint header."""
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
header = (root / "deps/zint/backend/zint.h").read_text(encoding="utf-8")
output = root / "dist"
output.mkdir(exist_ok=True)
define = re.compile(r"^#define\s+(\w+)\s+(0x[\da-fA-F]+|\d+)\b(?:\s*/\*\s*(.*?)\s*\*/)?$")
banner = "// Generated from Zint backend/zint.h. Do not edit.\n"
js = [banner]
types = [banner]
items = {}
symbologies = True
for line in header.splitlines():
    match = define.match(line.rstrip())
    if not match:
        continue
    name, value, description = match.groups()
    js.append(f"export const {name} = {value};")
    types.append(f"export declare const {name}: {value};")
    if name == "BARCODE_LAST":
        symbologies = False
    elif symbologies and name.startswith("BARCODE_") and description != "Legacy":
        items.setdefault(int(value), description or name)

if symbologies or not items:
    raise ValueError("Unrecognized Zint symbology definitions")
js.append("export const barcode_items = [")
for number, label in sorted(items.items(), key=lambda item: item[1]):
    js.append(f"  [{json.dumps(label)}, {number}],")
js.append("];")
types.append("export declare const barcode_items: [string, number][];")
for filename, lines in [("constants.js", js), ("constants.d.ts", types)]:
    (output / filename).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
