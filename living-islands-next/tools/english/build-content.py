"""Copies William's English course content (backend_resources/english/v1) into one JSON file the app can import.
Read-only: nothing in his repo changes. Drops provenance and source lists to keep the bundle small.
Run: python3 tools/english/build-content.py <path to backend_resources/english/v1> <out json>"""
import json, glob, os, sys
src, out = sys.argv[1], sys.argv[2]
def load(p): return json.load(open(p, encoding="utf-8"))
def slim(o):
    o = dict(o)
    for k in ("provenance", "source_refs", "content_sha256", "schema_version"):
        o.pop(k, None)
    return o
cat = load(os.path.join(src, "catalogue.json"))
data = {
    "source": "William's repo asean_academy_latest @ 865d47e, backend_resources/english/v1 (all draft, not reviewed)",
    "catalogue": {k: cat[k] for k in cat if k not in ("source_refs", "provenance")},
    "lessons": {o["stable_key"]: slim(o) for o in map(load, sorted(glob.glob(os.path.join(src, "lessons/*.json"))))},
    "questions": {o["stable_key"]: slim(o) for o in map(load, sorted(glob.glob(os.path.join(src, "questions/*.json"))))},
    "passages": {o["stable_key"]: slim(o) for o in map(load, sorted(glob.glob(os.path.join(src, "passages/*.json"))))},
    "forms": {o["form_key"]: slim(o) for o in map(load, sorted(glob.glob(os.path.join(src, "forms/*.json"))))},
}
json.dump(data, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("lessons", len(data["lessons"]), "questions", len(data["questions"]), "passages", len(data["passages"]), "forms", len(data["forms"]), "bytes", os.path.getsize(out))
