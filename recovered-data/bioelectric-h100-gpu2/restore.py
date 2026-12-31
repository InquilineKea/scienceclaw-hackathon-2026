#!/usr/bin/env python3
"""Reconstruct and verify the original run ZIP from committed lossless chunks."""
import argparse, hashlib, json, pathlib, zipfile
p=argparse.ArgumentParser()
p.add_argument("output",type=pathlib.Path)
a=p.parse_args()
base=pathlib.Path(__file__).resolve().parent
m=json.loads((base/"manifest.json").read_text())
def sha(b): return hashlib.sha256(b).hexdigest()
if a.output.exists(): raise SystemExit("Refusing to overwrite existing output")
with a.output.open("xb") as out:
    for r in m["parts"]:
        b=(base/r["file"]).read_bytes()
        assert len(b)==r["bytes"] and sha(b)==r["sha256"],r["file"]
        out.write(b)
b=a.output.read_bytes()
assert len(b)==m["bytes"] and sha(b)==m["sha256"]
with zipfile.ZipFile(a.output) as z:
    assert set(z.namelist())=={r["name"] for r in m["members"]}
    for r in m["members"]:
        b=z.read(r["name"])
        assert len(b)==r["bytes"] and sha(b)==r["sha256"],r["name"]
print("Verified all",len(m["members"]),"original members and archive SHA-256",m["sha256"])
