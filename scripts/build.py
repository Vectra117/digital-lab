from pathlib import Path
import re,base64,zipfile
root=Path(__file__).resolve().parents[1]
dist=root/'dist';out=root/'release';out.mkdir(exist_ok=True)
html=(dist/'index.html').read_text(encoding='utf-8-sig')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+ (dist/m.group(1)).read_text(encoding='utf-8-sig')+'</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+ (dist/m.group(1)).read_text(encoding='utf-8-sig')+'</script>',html)
html=html.replace('src="board.jpg"','src="data:image/jpeg;base64,'+base64.b64encode((dist/'board.jpg').read_bytes()).decode()+'"')
(out/'数电实验平台.html').write_text(html,encoding='utf-8')
excluded={'source.zip','offline.html','deploy.zip'}
with zipfile.ZipFile(out/'source.zip','w',zipfile.ZIP_DEFLATED) as z:
 for folder in ['dist','tests','scripts']:
  for p in sorted((root/folder).rglob('*')):
   if p.is_file() and p.name not in excluded:z.write(p,p.relative_to(root).as_posix())
 for name in ['README.md','LICENSE.txt','.gitignore']:
  if (root/name).exists():z.write(root/name,name)
(dist/'source.zip').write_bytes((out/'source.zip').read_bytes())
(dist/'offline.html').write_bytes((out/'数电实验平台.html').read_bytes())
(dist/'LICENSE.txt').write_bytes((root/'LICENSE.txt').read_bytes())
with zipfile.ZipFile(out/'deploy.zip','w',zipfile.ZIP_DEFLATED) as z:
 for p in sorted(dist.rglob('*')):
  if p.is_file():z.write(p,p.relative_to(dist).as_posix())
print('Built offline HTML, source ZIP and static deployment ZIP')
