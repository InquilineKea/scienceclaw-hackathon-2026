#!/usr/bin/env python3
"""Snapshot a public WordPress notebook as static HTML. No authentication or private records.
Run from repo root, or pass --cache with validated predownload files. Does not execute source HTML.
"""
import argparse, concurrent.futures, hashlib, html as H, json, os, pathlib, posixpath, re, shutil, time
from urllib.parse import urlsplit,urljoin,parse_qs,unquote
from urllib.request import Request,urlopen
from lxml import html, etree
HERE=pathlib.Path(__file__).resolve().parent
I=json.loads((HERE/'inventory.json').read_text())
HOST=urlsplit(I['source']).netloc
API=f"https://public-api.wordpress.com/wp/v2/sites/{I['blog_id']}/"
def digest(b):return hashlib.sha256(b).hexdigest()
def get(url):
 for i in range(4):
  try:
   with urlopen(Request(url,headers={'User-Agent':'LivingCollagenMatterNotebookArchive/1.0 (public research preservation)'}),timeout=60) as r:
    return r.read()
  except Exception:
   if i==3:raise
   time.sleep(2**i)
def collection(kind,cache=None):
    if cache:
      out=[]
      for f in sorted(cache.glob(kind+'[0-9].json')):out+=json.loads(f.read_text())
      return out
    out=[]
    for p in range(1,20):
      try:page=json.loads(get(API+kind+'?per_page=100&page='+str(p)+('&status=publish' if kind in ('posts','pages') else '')))
      except Exception:
       if p==1:raise
       # WP returns 400 beyond final page only when previous page was full. For this inventory, none are exact multiples of 100.
       raise
      assert isinstance(page,list)
      out+=page
      if len(page)<100:return out
    raise ValueError('pagination bound exceeded')
def clean_text(s):return H.unescape(html.fragment_fromstring(s or '',create_parent='div').text_content()).strip()
def safe_path(link):
    u=urlsplit(link);assert u.netloc==HOST
    parts=[unquote(p) for p in u.path.split('/') if p]
    if not parts:return 'wordpress-home/index.html'
    assert all(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*',p) and p not in ('..','.') for p in parts),parts
    return '/'.join(parts)+'/index.html'
def relative(current,target):return posixpath.relpath(target,posixpath.dirname(current) or '.')
def id_path(p):return safe_path(p['link'])
def shell(title,body,current,source=None):
    e=H.escape; back=relative(current,'index.html'); css=relative(current,'notebook.css')
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>'+e(title)+' · Living Collagen Matter Notebook</title>'+('<link rel="canonical" href="'+e(source,quote=True)+'">' if source else '')+'<link rel="stylesheet" href="'+css+'"></head><body><header><a href="'+back+'">Living Collagen Matter Notebook</a> <span> / ScienceClaw archive</span></header><main>'+body+'</main><footer><a href="'+back+'">Notebook index</a> · <a href="'+relative(current,'../index.html')+'">Fracture Atlas</a> · <a href="'+e(I['source'])+'">Original WordPress</a></footer></body></html>\n'
CSS="""*{box-sizing:border-box}body{margin:0;background:#f6f4ec;color:#243a36;font:16px/1.65 system-ui,sans-serif}header,footer{padding:1rem max(1.2rem,calc((100vw - 1100px)/2));background:#193733;color:#e7f2e9}header a,footer a{color:#c1f3d7}header span{opacity:.75}main{max-width:1100px;margin:auto;padding:clamp(18px,4vw,48px)}h1{font-size:clamp(2rem,4vw,3.1rem);line-height:1.12;letter-spacing:-.035em}h2{line-height:1.25;margin-top:2rem}a{color:#136354;overflow-wrap:anywhere}article{background:white;border:1px solid #dae1d9;border-radius:12px;padding:clamp(12px,3vw,35px);overflow:auto}article p{overflow-wrap:anywhere}img{display:block;max-width:100%;height:auto;margin:auto}figure{margin:1.5rem 0}figcaption{color:#526b60;font-size:.88rem}table{border-collapse:collapse;display:block;max-width:100%;overflow:auto;font-size:.9rem}td,th{padding:.5rem;border:1px solid #d8dfd2}pre{background:#eef1e9;padding:1rem;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;overflow:auto}code{overflow-wrap:anywhere}blockquote{border-left:3px solid #558b77;margin:1em 0;padding-left:1em;color:#445d52}.meta{color:#51685e;font-size:.9rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}.card{border:1px solid #d1dbd0;background:#fff;padding:13px;border-radius:9px}.archive-list{padding:0;list-style:none}.archive-list li{padding:.65em 0;border-bottom:1px solid #d7ddd2}.archive-list time{display:inline-block;min-width:91px;color:#607568;font-size:.85rem}input,select{padding:.6rem;border:1px solid #93aa9b;border-radius:6px;font:inherit;max-width:100%}.search{display:flex;gap:10px;flex-wrap:wrap;margin:1em 0}.pill{font-size:.8rem;background:#e0ece2;border-radius:4px;padding:3px 7px}.notice{border-left:4px solid #a57a35;padding:10px;background:#fff5dc}iframe,object,embed{display:none}.wp-block-image img{max-width:100%}details{margin:1em 0}article .wp-block-table{overflow:auto}article *{max-width:100%}article svg{height:auto}footer{margin-top:2rem}"""
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--cache',type=pathlib.Path);ap.add_argument('--out',type=pathlib.Path,default=pathlib.Path('docs/notebook'));args=ap.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True);(out/'media').mkdir(exist_ok=True)
 assert not (out/'MANIFEST.json').exists(),'refusing to overwrite existing archive; use fresh directory'
 posts,pages=collection('posts',args.cache),collection('pages',args.cache)
 for kind,items in [('posts',posts),('pages',pages)]:
   assert set(x['id'] for x in items)==set(x['id'] for x in I[kind]),(kind,len(items))
   assert all(x['status']=='publish' and not x['content'].get('protected') for x in items)
 items=posts+pages; paths={p['id']:id_path(p) for p in items};assert len(set(paths.values()))==len(items)
 by_url={urlsplit(p['link']).path.rstrip('/'):paths[p['id']] for p in items}
 by_media={urlsplit(m['url']).path:'media/'+m['name'] for m in I['media']}
 media_by_id={m['id']:'media/'+m['name'] for m in I['media']}
 def media(m):
   target=out/'media'/m['name'];assert target.parent==out/'media'
   b=(args.cache/'media'/m['name']).read_bytes() if args.cache else get(m['url'])
   assert len(b)==m['bytes'] and digest(b)==m['sha256'],m['name']
   target.write_bytes(b)
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
   for n,_ in enumerate(pool.map(media,I['media']),1):
    if n%30==0:print('verified media',n,flush=True)
 # Taxonomies and public comments only. No emails, IPs/profile metadata, drafts or protected posts.
 cats={x['id']:clean_text(x['name']) for x in collection('categories',args.cache)}
 tags={x['id']:clean_text(x['name']) for x in collection('tags',args.cache)}
 comments=collection('comments',args.cache)
 comments=[c for c in comments if c['post'] in paths and c.get('status')=='approved' and c.get('type')=='comment']
 notes=[]; rows=[];unmapped=set(); mapped=0
 def rewrite(fragment,current,source):
   nonlocal mapped
   doc=html.fragment_fromstring(fragment,create_parent='div',parser=html.HTMLParser(huge_tree=True))
   # Replace active embeds with source links and prevent source code from executing. Preserve ordinary text and data.
   for el in list(doc.xpath('.//script|.//style|.//form|.//object|.//embed|.//iframe|.//base|.//meta|.//link')):
    u=el.get('src') or el.get('data') or el.get('href')
    if el.tag in ('iframe','embed','object') and u and urlsplit(urljoin(source,u)).scheme in ('http','https'):
      a=html.Element('a',href=urljoin(source,u));a.text='Open original embedded visualization';a.tail=el.tail;el.getparent().replace(el,a)
    else:el.drop_tree()
   for el in doc.iter():
    for k in list(el.attrib):
     if k.lower().startswith('on') or k.lower() in ('srcdoc','action','formaction','integrity','nonce'):del el.attrib[k]
    for attr in ('href','src','poster'):
     v=el.get(attr)
     if not v or v.startswith('#'):continue
     absolute=urljoin(source,v);u=urlsplit(absolute)
     if u.scheme not in ('http','https','mailto','data'):
      del el.attrib[attr];continue
     dest=None
     if u.netloc==HOST:
      if u.path in by_media:dest=by_media[u.path]
      elif u.path in ('','/') and u.query:
       q=parse_qs(u.query)
       ids=q.get('p',q.get('page_id',[]))
       if ids and ids[0].isdigit():dest=paths.get(int(ids[0]))
      elif u.path.rstrip('/') in by_url:dest=by_url[u.path.rstrip('/')]
      elif '/wp-content/uploads/' in u.path:unmapped.add(absolute)
     if dest:
      el.set('data-original-'+attr,absolute);el.set(attr,relative(current,dest)+('#'+u.fragment if u.fragment else ''));mapped+=1
      if attr=='src':
       for k in ('srcset','sizes','data-src','data-srcset','loading'):
        if k in el.attrib:del el.attrib[k]
     else:el.set(attr,absolute)
    if el.tag=='img' and el.get('src','').startswith(('http:','https:')):
     # All observed WordPress images are local; remote images stay linked rather than generating network requests.
     if urlsplit(el.get('src')).netloc!=HOST:
      u=el.get('src');a=html.Element('a',href=u);a.text=el.get('alt') or 'Original external image';a.tail=el.tail;el.getparent().replace(el,a)
   return ''.join([H.escape(doc.text or '')]+[html.tostring(el,encoding='unicode',method='html') for el in doc])
 for p in sorted(items,key=lambda x:x['date'],reverse=True):
   current=paths[p['id']]; title=clean_text(p['title']['rendered']);source=p['link'];e=H.escape
   article=rewrite(p['content']['rendered'],current,source)
   # Preserve visible approved comments with public author name and date, never private account metadata.
   replies=[c for c in comments if c['post']==p['id']]
   comm=''.join('<section id="comment-'+str(c['id'])+'"><b>'+e(c['author_name'])+'</b> · '+e(c['date'])+'<div>'+rewrite(c['content']['rendered'],current,source)+'</div></section>' for c in replies)
   parent=paths.get(p.get('parent'))
   metadata=[cats[k] for k in p.get('categories',[]) if k in cats]+[tags[k] for k in p.get('tags',[]) if k in tags]
   body='<p class="meta">'+e(p['type'].title())+' · '+e(p['date'][:10])+' · <a href="'+e(source,quote=True)+'">Original version</a> · WordPress ID '+str(p['id'])+'</p><h1>'+e(title)+'</h1>'+('<p class="meta">Parent page: <a href="'+relative(current,parent)+'">open</a></p>' if parent else '')+'<p class="meta">'+e(' · '.join(metadata))+'</p><article>'+article+'</article>'+('<h2>Original public comments</h2>'+comm if comm else '')
   dest=out/current;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(shell(title,body,current,source),encoding='utf-8')
   excerpt=clean_text(p['excerpt']['rendered'])[:350]
   rows.append({'id':p['id'],'type':p['type'],'title':title,'date':p['date'],'source':source,'path':current,'categories':[cats[k] for k in p.get('categories',[]) if k in cats],'tags':[tags[k] for k in p.get('tags',[]) if k in tags],'excerpt':excerpt,'source_rendered_sha256':digest(p['content']['rendered'].encode()),'public_comment_count':len(replies)})
   print('page',p['id'],len(article),flush=True) if len(article)>500000 else None
 # full source fragments are preserved in the independent HTML pages, including code and data listings.
 (out/'notebook.css').write_text(CSS,encoding='utf-8')
 (out/'search.js').write_text("""(()=>{const q=document.querySelector('#q'),type=document.querySelector('#type'),cat=document.querySelector('#cat'),count=document.querySelector('#count'),rows=[...document.querySelectorAll('[data-row]')];function update(){let n=0;for(const r of rows){let yes=r.dataset.search.toLowerCase().includes(q.value.trim().toLowerCase())&&(!type.value||r.dataset.type===type.value)&&(!cat.value||r.dataset.cat.split('|').includes(cat.value));r.hidden=!yes;n+=yes}count.textContent=n+' results'}[q,type,cat].forEach(e=>e.addEventListener('input',update));update()})();""",encoding='utf-8')
 esc=H.escape
 listing=''.join('<li data-row data-type="'+r['type']+'" data-cat="'+esc('|'.join(r['categories']),quote=True)+'" data-search="'+esc(' '.join([r['title'],r['excerpt'],*r['categories'],*r['tags']]),quote=True)+'"><time>'+r['date'][:10]+'</time> <a href="'+esc(r['path'],quote=True)+'">'+esc(r['title'])+'</a> <span class="pill">'+r['type']+'</span><div class="meta">'+esc(r['excerpt'])+'</div></li>' for r in rows)
 categories=''.join('<option>'+esc(x)+'</option>' for x in sorted(set(c for r in rows for c in r['categories'])))
 body='<p class="meta">Original public research archive · full text and source-linked assets</p><h1>Living Collagen Matter Notebook</h1><p>124 posts, 13 pages and 191 original media files. The original writing and results are preserved rather than summarized. Includes the ScienceClaw collagen work and the other research threads published in the same notebook.</p><div class="grid"><div class="card"><b>137</b> complete articles and pages</div><div class="card"><b>191</b> local media files · '+str(round(sum(m['bytes'] for m in I['media'])/1e6,1))+' MB</div><div class="card"><a href="media-index.html"><b>Browse media, datasets &amp; PDFs</b></a></div><div class="card"><a href="MANIFEST.json"><b>Provenance and checksums</b></a></div></div><div class="search"><label>Search title, excerpt or tags <input id="q" type="search"></label><label>Type <select id="type"><option value="">All</option><option value="post">Post</option><option value="page">Page</option></select></label><label>Category <select id="cat"><option value="">All</option>'+categories+'</select></label></div><p id="count">137 results</p><ul class="archive-list">'+listing+'</ul><script src="search.js"></script>'
 (out/'index.html').write_text(shell('Research archive',body,'index.html'),encoding='utf-8')
 media_list=''.join('<li><a href="media/'+esc(m['name'],quote=True)+'">'+esc(clean_text(m['title']))+'</a> · '+esc(m['mime_type'])+' · '+str(round(m['bytes']/1024))+' KB · <a href="'+esc(m['url'],quote=True)+'">original</a></li>' for m in I['media'])
 (out/'media-index.html').write_text(shell('Media and datasets','<h1>Original media and datasets</h1><p>Each file here was downloaded anonymously from the public WordPress URL and checked against its recorded SHA-256 and byte count.</p><ul class="archive-list">'+media_list+'</ul>','media-index.html'),encoding='utf-8')
 (out/'article-index.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 # Verify every local link exists (including article fragments; original fragment validity not asserted).
 missing=[]
 for f in out.rglob('*.html'):
   d=html.parse(str(f))
   for el in d.xpath('//*[@href or @src]'):
    for v in [el.get('href'),el.get('src')]:
     if not v or v.startswith('#'):continue
     u=urlsplit(v)
     if u.scheme or u.netloc or u.path.startswith('../index.html'):continue
     t=(f.parent/unquote(u.path)).resolve()
     if t in (out.parent.resolve()/'index.html',out.resolve()/'MANIFEST.json'):continue
     if not t.exists():missing.append((str(f.relative_to(out)),v))
 assert not missing,missing[:20]
 files=[{'path':f.relative_to(out).as_posix(),'bytes':f.stat().st_size,'sha256':digest(f.read_bytes())} for f in sorted(out.rglob('*')) if f.is_file()]
 manifest={'source':I['source'],'scope':'Public posts/pages/media, local rewrite of internal links and public approved comments. Active embeds replaced by source links; no site/account settings, drafts or private records.','counts':{'posts':len(posts),'pages':len(pages),'media':len(I['media']),'public_comments':len(comments),'rewritten_links':mapped},'articles':rows,'media':I['media'],'unmapped_wordpress_media':sorted(unmapped),'files':files}
 (out/'MANIFEST.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 assert not unmapped,unmapped
 print('COMPLETE',manifest['counts'],len(files),sum(f['bytes'] for f in files),flush=True)
if __name__=='__main__':main()
