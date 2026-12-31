# Living Collagen Matter Notebook migration
This reproducible one-time snapshot reads 124 publicly published posts, 13 publicly published pages and 191 public attachment URLs. It preserves full rendered article content, research tables, code listings, downloadable files, and visible approved comments. No drafts, private records, user account data or comment contact metadata are copied. Exact media bytes and SHA-256 are validated. WordPress stays available; internal links are rewritten to archived equivalents when present. External embeds are links, and active source scripts/forms are not executed.
Run from the repository root with Python 3 and lxml:
```sh
python wordpress-migration/migrate.py --out docs/notebook
```
The generator refuses to overwrite an existing manifest. To update, generate to a fresh directory, review the diff and replace intentionally.
