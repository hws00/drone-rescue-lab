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
5:'3강에서 배운 수치적분을 드론에 적용한다. 바람과 저항을 반영해 1/120초마다 속도와 위치를 갱신하고 해석해와 비교한다.\n5강에서 배운 난수 생성에 시드를 지정해 돌풍과 장애물의 움직임을 재현한다. 두 모드가 같은 환경에서 출발하도록 위험 일정을 먼저 만든다. Git으로 구현과 실험 결과를 함께 관리한다.',
7:'직접 조종해 보니 익숙해지면 보조를 끄고도 더 잘할 수 있을 것 같았다. 매번 조작이 달라지면 어느 쪽이 더 안전한지 판단하기 어렵다. 같은 자동 조종기에 보조만 켜고 끄면서 충돌 횟수와 소요 시간을 비교한다.',
9:'필수 F1   5개 미로에서 전력 복구, 연구원 구조, 귀환을 수행한다. WASD로 이동하고 목표에서 E를 누른다.\n필수 F2   바람, 이동 장애물, 투사체를 구현하고 F로 충돌 보조를 전환한다.\n필수 F3   같은 시드로 두 모드를 실행하고 결과를 CSV와 그래프로 저장한다.\n선택 S1   위험별 분리 실험, 시간 간격에 따른 민감도 분석, 반례 동시 재생을 지원한다.',
11:'구현 검증은 위험을 끈 5개 레벨에서 두 모드 모두 완주하고, 같은 시드의 재실행 결과가 일치해야 한다. 시간 간격을 절반으로 줄이면 위치 오차는 직전의 60% 미만이어야 한다.\n최종본에서는 레벨별 100쌍의 충돌 차이(ON - OFF)를 계산한다. 95% 신뢰구간 상한이 0보다 작으면 평균 충돌 감소로 판단한다. 완료 시간, 성공률, 보조가 불리한 사례도 함께 보고한다.',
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
