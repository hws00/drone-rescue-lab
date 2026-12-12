"""Fill the professor's DOCX slots without changing its other package parts."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from lxml import etree
import hashlib,json
root=Path(__file__).resolve().parents[1]
source=root.parent/'04_TermProject_계획서양식.docx'
if not source.exists():source=root/'etc/templates/04_TermProject_계획서양식.docx'
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
fields={
3:'AEGIS: 미로 드론 구조 게임과 충돌 방지 보조의 정량 비교',
5:'3강 수치적분: 바람·저항을 포함한 속도와 위치를 1/120초마다 갱신하고 해석해로 검증한다.\n5강 랜덤: 시드로 외란을 재현한다. Git: 개발 이력 관리. 강의 계산을 5개 미로, 구조 미션과 자동 비교 실험으로 확장한다.',
7:'같은 목표 추종 규칙에 보조를 추가하면 충돌과 시간이 어떻게 달라지는지 확인한다.\n플레이 가능한 구조 게임을 완성하고, 사람이 반복 조종하지 않아도 효과와 한계를 비교한다.',
9:'필수: 5개 맵, WASD/SHIFT 조종, E 작업, 네 목표, 벽·바람·이동 장애물·투사체, 보조 ON/OFF.\n필수: 고정 시드 자동 실험, CSV·그래프, 적분 오차 및 충돌 회귀 검증.\n선택: 위험 분리·dt 민감도·반례 재생(구현), 온라인 배포(보류).',
11:'최종 수정본 평가 기준: 무위험 5레벨 OFF/ON 전부 완주, 동일 시드 재실행 결과 일치.\n적분 dt 절반에서 오차가 이전의 60% 미만. 검증 100쌍/레벨에서 충돌 차이·성공률·시간·불리한 시드를 모두 보고한다. 보조 이점이 없거나 실패해도 그대로 분석한다.',
13:'Windows 11, Node.js 24.24.0, JavaScript/Canvas. 런타임 외부 의존성 없음. 문서: Python, ReportLab, Pillow.\n자체 시드 데이터(개발2001–2010, 검증3001–3100). Codex 구현·Claude 검토 후 테스트·실험으로 확인한다.',
15:'교수 제공 Term Project 안내·계획서 양식, 소프트웨어랩 3강 Integration/Differentiation,\n5강 Random processing, Git 강의자료. 외부 게임 에셋·데이터 사용 없음.'
}
with ZipFile(source) as z:
 parts={name:z.read(name) for name in z.namelist()}
tree=etree.fromstring(parts['word/document.xml']);paras=tree.findall('w:body/w:p',ns)
def fill(p,value):
 texts=p.findall('.//w:t',ns)
 if texts:
  texts[0].text=value
  for t in texts[1:]:t.text=''
 else:
  r=etree.SubElement(p,'{'+ns['w']+'}r');etree.SubElement(r,'{'+ns['w']+'}t').text=value
 # Fillable prompt text becomes ordinary black text; keep font/size/spacing.
 for rpr in p.findall('w:r/w:rPr',ns):
  for ital in rpr.findall('w:i',ns):rpr.remove(ital)
  color=rpr.find('w:color',ns)
  if color is not None:color.set('{'+ns['w']+'}val','202020')
 # Convert explicit line separators to native Word line breaks.
 for t in list(p.findall('.//w:t',ns)):
  if t.text and '\n' in t.text:
   chunks=t.text.split('\n');t.text=chunks[0];parent=t.getparent();pos=parent.index(t)+1
   for chunk in chunks[1:]:
    br=etree.Element('{'+ns['w']+'}br');parent.insert(pos,br);pos+=1
    nt=etree.Element('{'+ns['w']+'}t');nt.text=chunk;parent.insert(pos,nt);pos+=1
for i,value in fields.items():fill(paras[i],value)
rows=tree.findall('w:body/w:tbl/w:tr',ns)
cells=rows[0].findall('w:tc',ns)
fill(cells[1].find('w:p',ns),'2023104138');fill(cells[3].find('w:p',ns),'허원석')
fill(rows[1].findall('w:tc',ns)[1].find('w:p',ns),'https://github.com/hws00/drone-rescue-lab')
dest=root/'TP계획서_2023104138_허원석.docx'
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
 for name,data in parts.items():z.writestr(name,etree.tostring(tree,xml_declaration=True,encoding='UTF-8',standalone=True) if name=='word/document.xml' else data)
with ZipFile(dest) as z:assert all(z.read(n)==d for n,d in parts.items() if n!='word/document.xml')
(root/'tmp/artifact.md').write_text('Reference: '+str(source)+'\nSHA256: '+hashlib.sha256(source.read_bytes()).hexdigest()+'\nOne A4 section, 18mm top/bottom margins. Native title 15pt Malgun Gothic; headings10.5pt; fill text9pt. Original seven heading/prompt paragraphs and identity table retained. Prompt slots3,5,7,9,11,13,15 replaced with V2 content, run font/size and paragraph spacing retained; filled prompt italic/gray removed. All package parts except document.xml byte-identical. Original PDF equivalent is page6 of combined course handout.\n',encoding='utf-8')
(root/'tmp/plan-fields.json').write_text(json.dumps(fields,ensure_ascii=False),encoding='utf-8')
print('Filled professor template; all other package parts preserved.')
