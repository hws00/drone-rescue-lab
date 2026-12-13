"""Create a submission ZIP excluding Git, build caches, and development temporaries."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
root=Path(__file__).resolve().parents[1]
name='TP_2023104138_허원석'
out=root.parent/(name+'.zip')
with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=9) as z:
 for p in sorted(root.rglob('*')):
  rel=p.relative_to(root)
  if not p.is_file() or any(part in {'.git','tmp','node_modules','__pycache__'} for part in rel.parts):continue
  if p.suffix=='.zip' or p.name.startswith('~$'):continue
  if rel.parts[0]=='video' and p.name not in {'script.txt','발표영상.mp4'}:continue
  if rel.parts[0]=='results' and (len(rel.parts)<2 or rel.parts[1]!='v2'):continue
  if rel.parts[0]=='data' and p.name!='v2-scenarios.json':continue
  if rel.parts[0]=='tools' and p.name in {'experiment.cjs','analyze.cjs','build_documents.py'}:continue
  if p.name in {'LOCAL_V2.md','SUBMISSION_CHECKLIST.md'}:continue
  z.write(p,str(Path(name)/rel))
size=out.stat().st_size
assert size<100_000_000, f'ZIP exceeds 100 MB: {size}'
print(out)
print(f'{size:,} bytes ({size/1_000_000:.2f} MB)')
print('Presentation recording included:',(root/'video/발표영상.mp4').exists())
