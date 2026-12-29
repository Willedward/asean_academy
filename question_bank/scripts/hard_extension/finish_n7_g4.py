import json
from lib import ROOT, BANK, META
import n7, g4
meta_root = ROOT / "backend_resources/question_bank_extension_metadata"
meta_root.mkdir(exist_ok=True)
for level, topic in (("secondary_1", "n7"), ("secondary_2", "g4")):
    for path in sorted((BANK / level / topic / "v1/batches").glob("*-*-b001.json")):
        m = json.loads(path.read_text())
        if not ("-mock-" in m["batch_id"] or "-challenge-" in m["batch_id"]): continue
        m["status"] = "ready_for_review"
        m["generator"] = {"provider": "anthropic", "model": "claude-opus-5-5",
                          "generator_version": "hard-extension-2026-12",
                          "prompt_version": m["generator"]["prompt_version"]}
        path.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n")
        (meta_root / f"{m['batch_id']}.json").write_text(json.dumps(
            {"batch_id": m["batch_id"], "questions": {k: META[k] for k in m["question_keys"]}},
            indent=2, ensure_ascii=False) + "\n")
        print(m["batch_id"], len(m["question_keys"]))
