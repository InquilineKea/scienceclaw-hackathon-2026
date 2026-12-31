#!/usr/bin/env python3
import pathlib,hashlib,json,sys,zipfile
root=pathlib.Path(__file__).resolve().parent
dest=pathlib.Path(sys.argv[1]);dest.mkdir(parents=True,exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
for a in json.loads((root/'catalog.json').read_text())['archives']:
 mpath=root/a['manifest'];m=json.loads(mpath.read_text());out=dest/m['asset']
 if out.exists(): raise SystemExit('Refusing overwrite')
 with out.open('xb') as f:
  for p in m['parts']:
   b=(mpath.parent/p['file']).read_bytes()
   assert len(b)==p['bytes'] and sha(b)==p['sha256'],p['file'];f.write(b)
 assert out.stat().st_size==m['bytes'] and sha(out.read_bytes())==m['sha256']
 with zipfile.ZipFile(out) as z:
  mb=z.read('MEMBER-MANIFEST.json')
  assert sha(mb)==m['member_manifest_sha256']
  rows=json.loads(mb)['records'];assert len(rows)==m['records']
  assert set(z.namelist())=={'MEMBER-MANIFEST.json'}|{r['path'] for r in rows}
  for r in rows:
   b=z.read(r['path']);assert len(b)==r['bytes'] and sha(b)==r['sha256'],r['path']
 print('Verified',out.name,len(rows),'original files')
