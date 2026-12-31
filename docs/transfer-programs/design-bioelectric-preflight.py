#!/usr/bin/env python3
"""Read-only archive preflight for the proposed ScienceClaw CPU restart.
No extraction, network download, GPU submission, or numerical experiments.
Run with Python 3.10+ and use original local archive copies.
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile, BadZipFile

def checksum(stream):
    h = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        h.update(block)
    return h.hexdigest()

ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument("--manifest", type=Path, default=Path(__file__).with_name("design-bioelectric-restart.json"))
ap.add_argument("--archive-dir", type=Path, required=True)
ap.add_argument("--group", choices=["core", "all"], default="core")
ap.add_argument("--workbook", type=Path, help="Optional original H100 candidate workbook; verify its exact bytes")
args = ap.parse_args()
m = json.loads(args.manifest.read_text())
core = {"programmable-materials-pipeline-and-results.zip", "bioelectric-h100-gpu2-recovered.zip"}
results = []
for a in m["archives"]:
    if args.group == "core" and a["asset"] not in core:
        continue
    p = args.archive_dir / a["asset"]
    out = {"asset": a["asset"], "expected_sha256": a["sha256"]}
    results.append(out)
    if not p.is_file():
        out["status"] = "missing"
        continue
    out["bytes"] = p.stat().st_size
    with p.open("rb") as f:
        out["actual_sha256"] = checksum(f)
    if out["bytes"] != a["bytes"] or out["actual_sha256"] != a["sha256"]:
        out["status"] = "checksum_or_size_mismatch"
        continue
    try:
        with ZipFile(p) as z:
            infos = [item for item in z.infolist() if not item.is_dir()]
            out["non_directory_members"] = len(infos)
            if a["asset"] == "bioelectric-h100-gpu2-recovered.zip":
                member_results = {}
                for name, digest in m["bioelectric"]["member_sha256"].items():
                    matched = [i for i in infos if PurePosixPath(i.filename).name == name]
                    if len(matched) != 1:
                        member_results[name] = "missing_or_ambiguous"
                        continue
                    with z.open(matched[0]) as file:
                        actual = checksum(file)
                    member_results[name] = "verified" if actual == digest else "member_hash_mismatch"
                out["members"] = member_results
                if any(v != "verified" for v in member_results.values()):
                    out["status"] = "member_check_failed"
                    continue
            out["status"] = "verified"
    except (BadZipFile, OSError, RuntimeError, KeyError, ValueError) as e:
        out["status"] = "unreadable_zip"
        out["error_type"] = type(e).__name__
if args.workbook:
    w = m["design"]["original_workbook"]
    info = {"asset": "original_candidate_workbook", "expected_sha256": w["sha256"]}
    results.append(info)
    if args.workbook.is_file():
        with args.workbook.open("rb") as f:
            info["actual_sha256"] = checksum(f)
        info["status"] = "verified" if info["actual_sha256"] == w["sha256"] and args.workbook.stat().st_size == w["bytes"] else "checksum_or_size_mismatch"
    else:
        info["status"] = "missing"
passed = all(a["status"] == "verified" for a in results)
print(json.dumps({"preflight_passed": passed, "results": results, "note": "Archive provenance pass alone does not qualify any model; inspect array keys, units, joins and independent target registry before running."}, indent=2))
raise SystemExit(0 if passed else 2)
