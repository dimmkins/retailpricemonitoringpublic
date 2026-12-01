"""Deploy a PBIP semantic model folder (TMDL) to the Fabric workspace: create once, then updateDefinition.

Usage: python fabric_sm.py <path to X.SemanticModel> <Model display name>
Auth: Azure CLI (`az login`). No secrets stored.
"""
import base64, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fabric_nb as fx  # reuse call/token/resolve

fx.HDR_SKILL = {"x-ms-fabric-skill": "semantic-model-authoring"}


def parts(folder):
    out = []
    for root, _, files in os.walk(folder):
        for f in files:
            full = os.path.join(root, f)
            rel = os.path.relpath(full, folder).replace("\\", "/")
            if rel == ".platform" or rel.startswith(".pbi/") or rel.endswith(".abf"):
                continue
            out.append({"path": rel, "payload": base64.b64encode(open(full, "rb").read()).decode(), "payloadType": "InlineBase64"})
    return out


def main(folder, name):
    tok = fx.token()
    wsid, _, items = fx.resolve(tok)
    existing = [i for i in items if i["type"] == "SemanticModel" and i["displayName"] == name]
    if len(existing) > 1:
        raise SystemExit(f"{len(existing)} models named {name}; clean up duplicates first")
    definition = {"format": "TMDL", "parts": parts(folder)}
    if existing:
        mid = existing[0]["id"]
        s, h, b = fx.call("POST", f"/workspaces/{wsid}/semanticModels/{mid}/updateDefinition", {"definition": definition}, tok)
        if s == 202:
            fx.lro(h, tok)
        print("updated", name, mid)
    else:
        s, h, b = fx.call("POST", f"/workspaces/{wsid}/semanticModels", {"displayName": name, "definition": definition}, tok)
        if s == 202:
            fx.lro(h, tok)
        _, _, items = fx.call("GET", f"/workspaces/{wsid}/items?type=SemanticModel", tok=tok)
        mid = next(i["id"] for i in items["value"] if i["displayName"] == name)
        print("created", name, mid)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
