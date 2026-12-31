import pathlib,json,hashlib,sys,zipfile
r=pathlib.Path(__file__).resolve().parent;m=json.loads((r/'manifest.json').read_text());p=pathlib.Path(sys.argv[1])
def sha(b):return hashlib.sha256(b).hexdigest()
with p.open('xb') as f:
 for a in m['parts']:
  b=(r/a['file']).read_bytes();assert len(b)==a['bytes'] and sha(b)==a['sha256'];f.write(b)
assert p.stat().st_size==m['bytes'] and sha(p.read_bytes())==m['sha256']
with zipfile.ZipFile(p) as z:assert z.testzip() is None
print('Verified',p.name,m['sha256'])
