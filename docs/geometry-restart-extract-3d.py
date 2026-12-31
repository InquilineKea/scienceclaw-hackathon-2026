#!/usr/bin/env python3
"""Read-only verification & optional extraction of exact 3D initial conditions.
Download 13-protein-network-3d.zip from the release linked in data/geometry-initialization-preflight.json.
Usage:
  python geometry-restart-extract-3d.py 13-protein-network-3d.zip --out recovered-geometry
Omit --out to verify and print inventory without writing.
No simulation or GPU call; graph JSON is necessary but not sufficient for a complete mechanical resume.
"""
import argparse, hashlib, json, pathlib, re, zipfile
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('zip',type=pathlib.Path)
parser.add_argument('--out',type=pathlib.Path)
args=parser.parse_args()
base=pathlib.Path(__file__).resolve().parent
manifest=json.loads((base/'data'/'geometry-initialization-preflight.json').read_text())
expect=manifest['threeDimensional']['sha256']
audit=json.loads((base/'data'/'geometry-fabric-audit.json').read_text())['threeDimensional']['graphs']
expected={x['id']:x['graphHash'] for x in audit}
h=hashlib.sha256()
with args.zip.open('rb') as f:
    for chunk in iter(lambda:f.read(1024*1024), b''): h.update(chunk)
assert h.hexdigest()==expect, 'Archive byte hash mismatch'
seen={}; summaries=[]
with zipfile.ZipFile(args.zip) as z:
    for member in z.namelist():
        if not re.search(r'/n\d+_s\d+_cluster[01]_align[01]\.json$',member): continue
        raw=z.read(member); x=json.loads(raw)
        key=x['id']
        assert key in expected and x['collagen_hash']==expected[key], (member,'graph hash mismatch')
        assert re.fullmatch(r'n\d+_s\d+_cluster[01]_align[01]',key)
        assert key not in seen
        assert len(x['x0'])==x['n'] # actual full precision coordinates, not display data
        seen[key]={'member':member,'graphHash':x['collagen_hash'],'sha256':hashlib.sha256(raw).hexdigest(),'keys':list(x.keys()),'n':x['n'],'edgeCount':len(x['edges'])}
        if args.out:
            args.out.mkdir(parents=True,exist_ok=True)
            dest=args.out/(key+'.json')
            if dest.exists() and dest.read_bytes()!=raw: raise RuntimeError(str(dest)+' exists with different content')
            if not dest.exists(): dest.write_bytes(raw)
    for member in z.namelist():
        if not member.endswith('/summary.json'): continue
        x=json.loads(z.read(member))
        if 'version' in x and 'aligned' in x:
            # Keep archive member names and graph identity for linking the full per-run source configurations.
            summaries.append({'member':member,'graphHash':x.get('collagen_hash'),'accepted':x.get('accepted'),'seed':x.get('seed'),'n':x.get('n'),'aligned':x['aligned'],'clustered':x.get('clustered')})
assert set(seen)==set(expected), 'Incomplete graph inventory'
out={'archiveSha256':expect,'graphs':seen,'originalRunSummaryCount':len(summaries),'accepted':sum(bool(x['accepted']) for x in summaries),'originalRunSummaries':summaries}
if args.out:
    dest=args.out/'inventory.json'
    content=json.dumps(out,indent=2)+'\n'
    if dest.exists() and dest.read_text()!=content: raise RuntimeError('inventory.json exists with different content')
    if not dest.exists():dest.write_text(content)
print(json.dumps(out,indent=2))
