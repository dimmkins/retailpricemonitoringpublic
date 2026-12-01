"""Deploy a local cell-split .py file as a Fabric notebook and optionally run it.

Usage:
  python fabric_nb.py deploy <local.py> <NotebookName>
  python fabric_nb.py run <NotebookName> [timeout_minutes]

Auth: Azure CLI (`az login`); no secrets are stored. Workspace/lakehouse are resolved by name.
"""
import base64, json, subprocess, sys, time, urllib.request, urllib.error

API = "https://api.fabric.microsoft.com/v1"
WORKSPACE_NAME = "Retail Price monitoring"
LAKEHOUSE_NAME = "RetailPriceLH"
HDR_SKILL = {"x-ms-fabric-skill": "spark-cli"}


def token():
    out = subprocess.run("az account get-access-token --resource https://api.fabric.microsoft.com --query accessToken -o tsv",
                         shell=True, capture_output=True, text=True, check=True)
    return out.stdout.strip()


def call(method, url, body=None, tok=None, raw=False):
    tok = tok or token()
    data = json.dumps(body).encode() if body is not None else (b"{}" if method == "POST" else None)
    req = urllib.request.Request(url if url.startswith("http") else API + url, data=data, method=method)
    req.add_header("Authorization", "Bearer " + tok)
    req.add_header("Content-Type", "application/json")
    for k, v in HDR_SKILL.items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req) as r:
            txt = r.read().decode() or "{}"
            return r.status, dict(r.headers), (txt if raw else json.loads(txt))
    except urllib.error.HTTPError as e:
        txt = e.read().decode()
        raise SystemExit(f"HTTP {e.code} {method} {url}\n{txt}")


def lro(headers, tok):
    loc = headers.get("Location") or headers.get("location")
    if not loc:
        return None
    while True:
        time.sleep(int(headers.get("Retry-After", 3)))
        s, h, b = call("GET", loc, tok=tok)
        st = b.get("status")
        if st in ("Succeeded", "Failed", "Cancelled"):
            if st != "Succeeded":
                raise SystemExit(json.dumps(b, indent=2))
            return b


def resolve(tok):
    _, _, ws = call("GET", "/workspaces", tok=tok)
    wsid = next(w["id"] for w in ws["value"] if w["displayName"] == WORKSPACE_NAME)
    _, _, items = call("GET", f"/workspaces/{wsid}/items", tok=tok)
    lh = [i for i in items["value"] if i["type"] == "Lakehouse" and i["displayName"] == LAKEHOUSE_NAME]
    if len(lh) != 1:
        raise SystemExit("Lakehouse not found or ambiguous")
    return wsid, lh[0]["id"], items["value"]


def build_ipynb(src_path, wsid, lhid):
    text = open(src_path, encoding="utf-8").read()
    chunks, cur = [], []
    for line in text.splitlines():
        if line.startswith("# %% CELL"):
            if cur:
                chunks.append(cur)
            cur = [line]
        else:
            cur.append(line)
    if cur:
        chunks.append(cur)
    cells = []
    for ch in chunks:
        while ch and not ch[-1].strip():
            ch.pop()
        if not ch:
            continue
        src = [l + "\n" for l in ch[:-1]] + [ch[-1]]
        cells.append({"cell_type": "code", "metadata": {}, "source": src, "outputs": [], "execution_count": None})
    nb = {
        "nbformat": 4, "nbformat_minor": 5,
        "metadata": {
            "kernelspec": {"name": "synapse_pyspark", "display_name": "Synapse PySpark"},
            "language_info": {"name": "python"},
            "microsoft": {"language": "python", "language_group": "synapse_pyspark"},
            "dependencies": {"lakehouse": {"default_lakehouse": lhid, "default_lakehouse_name": LAKEHOUSE_NAME,
                                            "default_lakehouse_workspace_id": wsid}},
        },
        "cells": cells,
    }
    return base64.b64encode(json.dumps(nb).encode()).decode()


def deploy(src, name):
    tok = token()
    wsid, lhid, items = resolve(tok)
    payload = build_ipynb(src, wsid, lhid)
    definition = {"format": "ipynb", "parts": [{"path": "notebook-content.ipynb", "payload": payload, "payloadType": "InlineBase64"}]}
    existing = [i for i in items if i["type"] == "Notebook" and i["displayName"] == name]
    if existing:
        nbid = existing[0]["id"]
        s, h, b = call("POST", f"/workspaces/{wsid}/notebooks/{nbid}/updateDefinition", {"definition": definition}, tok)
        if s == 202:
            lro(h, tok)
        print("updated", name, nbid)
    else:
        s, h, b = call("POST", f"/workspaces/{wsid}/items", {"displayName": name, "type": "Notebook", "definition": definition}, tok)
        if s == 202:
            lro(h, tok)
            _, _, items = call("GET", f"/workspaces/{wsid}/items?type=Notebook", tok=tok)
            nbid = next(i["id"] for i in items["value"] if i["displayName"] == name)
        else:
            nbid = b["id"]
        print("created", name, nbid)


def run(name, timeout_min=40):
    tok = token()
    wsid, lhid, items = resolve(tok)
    nbid = next(i["id"] for i in items if i["type"] == "Notebook" and i["displayName"] == name)
    # Rule: do not create a duplicate run if one is active
    _, _, inst = call("GET", f"/workspaces/{wsid}/items/{nbid}/jobs/instances", tok=tok)
    active = [j for j in inst.get("value", []) if j.get("status") in ("NotStarted", "InProgress")]
    if active:
        loc = f"{API}/workspaces/{wsid}/items/{nbid}/jobs/instances/{active[0]['id']}"
        print("monitoring existing job", active[0]["id"])
    else:
        s, h, b = call("POST", f"/workspaces/{wsid}/items/{nbid}/jobs/instances?jobType=RunNotebook", {}, tok)
        loc = h.get("Location") or h.get("location")
        print("started job", loc.rsplit("/", 1)[-1])
    t0 = time.time()
    while time.time() - t0 < timeout_min * 60:
        time.sleep(20)
        tok = token() if time.time() - t0 > 2400 else tok
        _, _, b = call("GET", loc, tok=tok)
        st = b.get("status")
        print(f"[{int(time.time()-t0)}s] {st}", flush=True)
        if st in ("Completed", "Failed", "Cancelled", "Deduped"):
            print(json.dumps(b, indent=2))
            return
    print("timeout while waiting; job continues in Fabric")


if __name__ == "__main__":
    if sys.argv[1] == "deploy":
        deploy(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "run":
        run(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 40)
