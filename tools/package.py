from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json, re
root = Path(__file__).resolve().parents[1]
name = 'TP_2023104138_허원석'
out = root.parent / (name + '.zip')
temp = root / 'tmp' / 'submission.zip'
temp.parent.mkdir(exist_ok=True)
files = {}
for pattern in ('TP계획서_2023104138_허원석.pdf','src/*.js','src/*.css','data/v2-scenarios.json','slides/발표자료.pdf','video/발표영상.mp4','video/script.txt','results/v2/*'):
    for path in root.glob(pattern):
        if path.is_file():
            files[path.relative_to(root).as_posix()] = path.read_bytes()
def read(path):
    return (root/path).read_text(encoding='utf8')
html = read('index.html').replace('href="src/', 'href="').replace('src="src/', 'src="').replace('="results/', '="../results/')
files['src/index.html'] = html.encode()
files['src/game.js'] = read('src/game.js').replace('"results/v2/', '"../results/v2/').encode()
for tool in ['serve','test','verify-maze','verify-extra','maze-experiment','maze-ablation','validate-v2']:
    code = read('tools/'+tool+'.cjs').replace('../src/', '../').replace('tools/validate-v2.cjs','src/tools/validate-v2.cjs')
    files['src/tools/'+tool+'.cjs'] = code.encode()
record = json.loads(files['results/v2/provenance.json'])
for item in record['files']:
    if item['file']=='tools/validate-v2.cjs':
        item['file']='src/tools/validate-v2.cjs'
        item['sha256']=hashlib.sha256(files[item['file']]).hexdigest()
files['results/v2/provenance.json']=json.dumps(record,indent=2).encode()
md=read('README.md').replace('node tools/', 'node src/tools/').replace('index.html을','src/index.html을')
md=md.replace('http://127.0.0.1:8765/ 를', 'http://127.0.0.1:8765/src/index.html 을')
md=md.replace('프로젝트 폴더에서 실행합니다.', '압축을 모두 풀고 src/index.html을 브라우저로 열면 됩니다. 아래 명령은 README.md가 있는 폴더에서 실행합니다.')
md=md[:md.index('- tools/build_v2_documents.py')]+'''- src/tools/ 폴더에 실행 서버와 검증 프로그램이 있습니다. 발표자료의 tools/validate-v2.cjs는 GitHub 경로이며 ZIP에서는 src/tools/validate-v2.cjs입니다.

'''+md[md.index('## AI 활용'):]
files['README.md']=md.encode()
assert all(k in files for k in ['TP계획서_2023104138_허원석.pdf','video/script.txt','video/발표영상.mp4','slides/발표자료.pdf','data/v2-scenarios.json'])
with ZipFile(temp,'w',ZIP_DEFLATED,compresslevel=9) as z:
    for key,data in sorted(files.items()):
        z.writestr(name+'/'+key,data)
with ZipFile(temp) as z:
    assert z.testzip() is None and temp.stat().st_size < 100_000_000
temp.replace(out)
print(len(files),out.stat().st_size)
