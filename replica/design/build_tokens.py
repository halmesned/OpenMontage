#!/usr/bin/env python3
"""Generate tokens.css and tailwind.tokens.js from tokens.json. Standard library only."""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
t = json.load(open(os.path.join(here, "tokens.json"), encoding="utf-8"))
skip = lambda d: {k: v for k, v in d.items() if not k.startswith("_")}
css = ["/* generated from tokens.json by build_tokens.py - do not edit */", ":root {"]
for k, v in skip(t["color"]).items(): css.append(f"  --color-{k}: {v};")
for k, v in skip(t["pill-palette"]).items(): css.append(f"  --pill-{k}: {v};")
for k, v in skip(t["font"]).items(): css.append(f"  --font-{k}: {v};")
for k, v in skip(t["type"]).items():
    css += [f"  --text-{k}: {v['size']}px;", f"  --leading-{k}: {v['line']}px;", f"  --weight-{k}: {v['weight']};"]
for i, v in enumerate(t["space"]): css.append(f"  --space-{i}: {v}px;")
for k, v in t["radius"].items(): css.append(f"  --radius-{k}: {v}px;")
for k, v in t["shadow"].items(): css.append(f"  --shadow-{k}: {v};")
for k, v in t["motion"].items(): css.append(f"  --motion-{k}: {v};")
for k, v in skip(t["layout"]).items():
    if k != "direction": css.append(f"  --{k}: {v}px;")
css += ["}", "", f"html {{ direction: {t['layout']['direction']}; }}",
        "body { font-family: var(--font-sans); font-size: var(--text-base); line-height: var(--leading-base); color: var(--color-text); background: var(--color-bg); }",
        "@media (prefers-reduced-motion: reduce) { :root { --motion-fast: 0ms; --motion-base: 0ms; } }", ""]
open(os.path.join(here, "tokens.css"), "w", encoding="utf-8").write("\n".join(css))

colors = {k: f"var(--color-{k})" for k in skip(t["color"])}
colors["pill"] = {k: f"var(--pill-{k})" for k in skip(t["pill-palette"])}
theme = {
    "colors": colors,
    "fontFamily": {"sans": ["var(--font-sans)"], "mono": ["var(--font-mono)"]},
    "fontSize": {k: [f"{v['size']}px", {"lineHeight": f"{v['line']}px", "fontWeight": str(v["weight"])}] for k, v in skip(t["type"]).items()},
    "spacing": {str(i): f"{v}px" for i, v in enumerate(t["space"])},
    "borderRadius": {k: f"{v}px" for k, v in t["radius"].items()},
    "boxShadow": dict(t["shadow"]),
}
js = ("// generated from tokens.json by build_tokens.py - do not edit\n"
      "// Use as: theme: { extend: require('./tailwind.tokens.js') }  (Tailwind 3 / NativeWind 4)\n"
      "// For React Native, replace the var(--x) values with the hex values; NativeWind supports CSS vars via vars().\n"
      "module.exports = " + json.dumps(theme, indent=2, ensure_ascii=False) + ";\n")
open(os.path.join(here, "tailwind.tokens.js"), "w", encoding="utf-8").write(js)
print("wrote tokens.css and tailwind.tokens.js")

# React Native theme (hex values; RN has no CSS variables)
rn = {
    "color": skip(t["color"]),
    "pill": skip(t["pill-palette"]),
    "type": {k: {"size": v["size"], "line": v["line"], "weight": str(v["weight"])} for k, v in skip(t["type"]).items()},
    "space": t["space"],
    "radius": t["radius"],
    "layout": {k: v for k, v in skip(t["layout"]).items() if k != "direction"},
    "motion": {k: int(v[:-2]) for k, v in t["motion"].items() if v.endswith("ms")},
}
ts_path = os.path.join(here, "..", "app", "src", "theme", "tokens.ts")
os.makedirs(os.path.dirname(ts_path), exist_ok=True)
open(ts_path, "w", encoding="utf-8").write(
    "// generated from replica/design/tokens.json by build_tokens.py - do not edit\n"
    "export const tokens = " + json.dumps(rn, indent=2, ensure_ascii=False) + " as const;\n"
    "export type ColorRole = keyof typeof tokens.color;\nexport type PillColor = keyof typeof tokens.pill;\n")
print("wrote app/src/theme/tokens.ts")
