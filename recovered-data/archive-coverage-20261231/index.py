#!/usr/bin/env python3
"""Hash-only fingerprint index of immutable release contents (do not extract or execute members)."""
import hashlib, json, pathlib, sys, zipfile, gzip
p=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2])
def digest(f):
 h=hashlib.sha256()
 while (b:=f.read(1024*1024)):h.update(b)
 return h.hexdigest()
hashes=set(); assets=[]
for a in sorted(p.glob('*.zip')):
 with a.open('rb') as f: ah=digest(f)
 with zipfile.ZipFile(a) as z:
  n=0
  for x in z.infolist():
   if x.is_dir():continue
   with z.open(x) as f: hashes.add(digest(f));n+=1
 assets.append({'asset':a.name,'sha256':ah,'bytes':a.stat().st_size,'members':n})
print('Complete',len(assets),'assets;',len(hashes),'unique member hashes')
out.write_bytes(gzip.compress(json.dumps({'scope':'Exact byte content of release ZIP members, excluding directory entries; no original source paths','assets':assets,'member_sha256':sorted(hashes)},separators=(',',':')).encode(),mtime=0))
