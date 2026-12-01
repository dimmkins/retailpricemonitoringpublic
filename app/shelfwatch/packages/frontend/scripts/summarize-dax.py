import json, sys, glob, os

for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.json"))):
    txt = open(f, encoding="utf-8").read()
    start = txt.find("{")
    try:
        d = json.loads(txt[start:])
    except Exception as e:
        print(f, "unparsable:", txt[:500])
        continue
    for q in d.get("queries", []):
        n = os.path.basename(q["dax"])
        print(n, q["status"], "rows=", q.get("rows"), "warn=", [w if isinstance(w, str) else w.get("message", w) for w in q.get("warnings", [])][:3])
        if q["status"] != "success":
            print("   ERR", str(q.get("error"))[:500])
        else:
            print("   cols", q.get("columns"))
            print("   ", str(q.get("sample"))[:400])
