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
1:'',
3:'AEGIS: 미로 드론 구조 게임과 충돌 방지 보조의 정량 비교',
5:'3강에서 배운 수치적분을 드론에 적용한다. 바람과 저항을 반영해 1/120초마다 속도와 위치를 갱신하고 해석해와 비교한다.\n5강에서 배운 난수 생성에 시드를 지정해 돌풍과 장애물의 움직임을 재현한다. 두 모드가 같은 환경에서 출발하도록 위험 일정을 먼저 만든다. Git으로 구현과 실험 결과를 함께 관리한다.',
7:'직접 조종해 보니 익숙해지면 보조를 끄고도 더 잘할 수 있을 것 같았다. 매번 조작이 달라지면 어느 쪽이 더 안전한지 판단하기 어렵다. 같은 자동 조종기에 보조만 켜고 끄면서 충돌 횟수와 소요 시간을 비교한다.',
9:'필수 F1   5개 미로에서 전력 복구, 연구원 구조, 귀환을 수행한다. WASD로 이동하고 목표에서 E를 누른다.\n필수 F2   바람, 이동 장애물, 투사체를 구현하고 F로 충돌 보조를 전환한다.\n필수 F3   같은 시드로 두 모드를 실행하고 결과를 CSV와 그래프로 저장한다.\n선택 S1   위험별 분리 실험, 시간 간격에 따른 민감도 분석, 반례 동시 재생을 지원한다.',
11:'구현 검증은 위험을 끈 5개 레벨에서 두 모드 모두 완주하고, 같은 시드의 재실행 결과가 일치해야 한다. 시간 간격을 절반으로 줄이면 위치 오차는 직전의 60% 미만이어야 한다.\n최종본에서는 레벨별 100쌍의 충돌 차이(ON - OFF)를 계산한다. 95% 신뢰구간 상한이 0보다 작으면 평균 충돌 감소로 판단한다. 완료 시간, 성공률, 보조가 불리한 사례도 함께 보고한다.',
13:'Windows 11, Node.js 24.24.0, JavaScript/Canvas. 런타임 외부 의존성 없음. 문서: Python, ReportLab, Pillow.\n개발 시드 2001–2010과 검증 시드 3001–3100을 사용한다. 각 시드로 돌풍, 이동 장애물, 투사체의 일정을 생성한다.',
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

from docx import Document
from docx.shared import Pt, Mm, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
doc=Document(dest)
ps=doc.paragraphs
ps[1]._element.getparent().remove(ps[1]._element)
for i in (3,5,7,13,15):
 ps[i].paragraph_format.space_after=Pt(10)
for i in (5,7,13,15):
 for r in ps[i].runs:r.font.size=Pt(10)
ps[10].paragraph_format.page_break_before=True
def grid(idx,rows,widths):
 t=doc.add_table(rows=len(rows),cols=3)
 t.autofit=False
 borders=OxmlElement('w:tblBorders')
 for side in ('top','bottom','insideH','insideV','left','right'):
  edge=OxmlElement('w:'+side)
  for k,v in [('val','single'),('sz','5'),('color','B7C8DA')]:edge.set(qn('w:'+k),v)
  borders.append(edge)
 t._tbl.tblPr.append(borders)
 for j,width in enumerate(widths):t.columns[j].width=Mm(width)
 for i,row in enumerate(rows):
  for j,txt in enumerate(row):
   cell=t.cell(i,j);cell.width=Mm(widths[j])
   para=cell.paragraphs[0];fmt=para.paragraph_format
   fmt.space_before=fmt.space_after=Pt(5);fmt.line_spacing=1.12
   run=para.add_run(txt);run.font.size=Pt(9.5);run.bold=i==0 or j==0
   run.font.name='맑은 고딕';run._element.rPr.rFonts.set(qn('w:eastAsia'),'맑은 고딕')
   if i==0 or j==0:
    shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'E5EDF6' if not i else 'F3F7FA');cell._tc.get_or_add_tcPr().append(shade)
    run.font.color.rgb=RGBColor.from_string('203B60')
 ps[idx]._element.addnext(t._tbl)
 ps[idx]._element.getparent().remove(ps[idx]._element)
grid(9,[
 ('구분','기능','설명'),
 ('필수 F1','구조 임무','5개 미로에서 전력 A와 B를 복구하고 연구원을 구조한 뒤 출발점으로 돌아온다.'),
 ('필수 F2','수동 조종','WASD로 이동하고 Shift로 감속한다. 목표에서 E를 0.8초 동안 눌러 작업한다.'),
 ('필수 F3','위험 표시','바람은 화살표, 이동 장애물은 주황색 원, 투사체 발사 경로는 붉은 점선으로 표시한다.'),
 ('필수 F4','충돌 방지 보조','F로 보조를 전환한다. 0.85초 이내의 접근을 예측해 회피하고 벽 근처에서 감속한다.'),
 ('필수 F5','자동 비교','동일한 목표 추종기와 위험 일정을 사용해 보조를 켜고 끈 결과를 CSV로 저장한다.'),
 ('선택 S1','반례 재생','같은 시드의 두 비행을 나란히 재생해 보조가 불리했던 구간을 살펴본다.'),
 ('선택 S2','민감도 분석','위험 종류와 적분 시간 간격을 바꿔 충돌 횟수의 변화를 비교한다.')],[24,40,107])
grid(11,[
 ('평가 대상','성공 기준','측정 방법'),
 ('임무 완주','위험을 끈 5개 레벨에서 두 모드 모두 완주한다.','각 레벨에서 전력 복구부터 귀환까지 10개 조건의 완료 여부를 검사한다.'),
 ('재현성','같은 조건에서 다시 실행하면 충돌 수와 완료 시간이 일치한다.','시드, 레벨, 보조 설정을 고정하고 반복 실행 결과를 대조한다.'),
 ('충돌 집계','벽을 따라 한 번 미끄러질 때 충돌은 1회로 기록한다.','벽의 칸 경계를 지나는 경우와 충분히 떨어졌다 다시 닿는 경우를 나눠 시험한다.'),
 ('적분 정확도','시간 간격을 절반으로 줄일 때 위치 오차가 직전의 60% 미만으로 줄어든다.','일정한 추력과 선형 저항 조건에서 2초 뒤 위치를 해석해와 비교한다. 시간 간격은 1/30초부터 1/240초까지 바꾼다.'),
 ('보조 효과','평균 충돌 차이(ON - OFF)의 95% 신뢰구간 상한이 0보다 작으면 감소 효과가 있다고 판단한다.','레벨별 100쌍을 5,000회 재표집한다. 성공률, 무충돌 완료율, 소요 시간과 보조가 불리한 사례도 함께 보고한다.')],[32,65,74])
doc.save(dest)
