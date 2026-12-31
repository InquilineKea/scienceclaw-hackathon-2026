#!/usr/bin/env python3
import pathlib,hashlib,json,sys,zipfile
root=pathlib.Path(__file__).resolve().parent
dest=pathlib.Path(sys.argv[1]);dest.mkdir(parents=True,exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
summary=json.loads((root/'catalog.json').read_text())
for a in summary['archives']:
 mpath=root/a['manifest'];m=json.loads(mpath.read_text());out=dest/m['asset']
 if out.exists(): raise SystemExit('Refusing overwrite: '+str(out))
 with out.open('xb') as f:
  for p in m['parts']:
   b=(mpath.parent/p['file']).read_bytes()
   assert len(b)==p['bytes'] and sha(b)==p['sha256'],p['file']
   f.write(b)
 assert out.stat().st_size==m['bytes'] and sha(out.read_bytes())==m['sha256'],out.name
 with zipfile.ZipFile(out) as z:
  assert {n for n in z.namelist() if not n.endswith('/')}=={x['path'] for x in m['members']}
  for x in m['members']:
   b=z.read(x['path']);assert len(b)==x['bytes'] and sha(b)==x['sha256'],x['path']
 print('Verified',out.name,len(m['members']),'members')
