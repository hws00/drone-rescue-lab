"""Generate V2 figures, presentation PDF and narration from measured validation data."""
from pathlib import Path
import json, shutil, io, hashlib
from copy import deepcopy
from zipfile import ZipFile,ZIP_DEFLATED
from lxml import etree
from PIL import Image,ImageDraw,ImageFont
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

ROOT=Path(__file__).resolve().parents[1]; R=ROOT/'results/v2'
summary=json.loads((R/'validation-summary.json').read_text()); pairs=json.loads((R/'paired-analysis.json').read_text()); integration=json.loads((R/'integration.json').read_text())
BG='#0b1925';FG='#edf6fc';MUT='#adc3d0';GREEN='#7af0c3';ORANGE='#ffb174'
fontpath='C:/Windows/Fonts/malgun.ttf';boldpath='C:/Windows/Fonts/malgunbd.ttf'
pdfmetrics.registerFont(TTFont('K',fontpath));pdfmetrics.registerFont(TTFont('KB',boldpath))
def font(n,bold=False):return ImageFont.truetype(boldpath if bold else fontpath,n)
def chart(key,title,unit,maxval,name,factor=1):
 im=Image.new('RGB',(1400,780),BG);d=ImageDraw.Draw(im)
 d.text((65,35),title,font=font(34,True),fill=FG);d.text((65,95),'검증 시드 3001–3100, 각 레벨·모드 100회',font=font(20),fill=MUT)
 for j in range(5):
  value=maxval*j/4;y=640-value/maxval*440;d.line((115,y,1335,y),fill='#2b4353',width=1);d.text((45,y-12),f'{value:g}',font=font(18),fill=MUT)
 for level in range(1,6):
  x=155+(level-1)*240
  for on,col in [(False,ORANGE),(True,GREEN)]:
   value=next(r for r in summary if r['level']==level and r['on']==on)[key]*factor;bx=x+(100 if on else 0);y=640-value/maxval*440
   d.rectangle((bx,y,bx+70,640),fill=col);d.text((bx-3,y-34),f'{value:.2f}' if factor==1 else f'{value:.0f}%',font=font(21,True),fill=col)
  d.text((x+30,668),f'레벨 {level}',font=font(22),fill=FG)
 d.text((65,145),unit,font=font(18),fill=MUT);d.text((940,140),'OFF',font=font(22,True),fill=ORANGE);d.text((1110,140),'ON',font=font(22,True),fill=GREEN)
 d.text((65,732),'같은 지형·외란·자동 목표 추종기에서 충돌 보조만 변경',font=font(19),fill=MUT);im.save(R/name)
chart('collisions','평균 충돌 사건 수','회 / 실행',4,'mean_collisions.png')
chart('collisionFree','충돌 없이 임무를 완료한 비율','%',100,'collision_free.png',100)
chart('successfulTime','평균 임무 완료 시간','초',60,'completion_time.png')
def convergence():
 im=Image.new('RGB',(1400,780),BG);d=ImageDraw.Draw(im);d.text((65,40),'V2 수치적분: 시간 간격을 줄이면 오차가 감소',font=font(32,True),fill=FG)
 d.text((65,105),'일정 추력 100 px/s², 선형 저항 0.65 s⁻¹, 2초 위치를 해석해와 비교',font=font(21),fill=MUT)
 pts=[]
 for i,r in enumerate(integration):
  x=230+i*300;y=620-r['error']/3*400;pts.append((x,y));d.text((x-45,660),f"1/{round(1/r['dt'])}",font=font(25),fill=FG);d.text((x-50,y-45),f"{r['error']:.4f}",font=font(23,True),fill=GREEN)
 d.line((140,620,1270,620),fill=MUT,width=2);d.line(pts,fill=GREEN,width=4)
 for x,y in pts:d.ellipse((x-7,y-7,x+7,y+7),fill=GREEN)
 d.text((65,175),'오차 (px)',font=font(20),fill=MUT);d.text((580,725),'시간 간격 dt (초)',font=font(21),fill=MUT)
 for v in [0,1,2,3]:d.text((80,610-v/3*400),str(v),font=font(20),fill=MUT)
 im.save(R/'integration_convergence.png')
convergence()
def text(c,x,y,s,size=17,color=FG,bold=False):
 s=s.replace('−','-')
 c.setFillColor(HexColor(color));c.setFont('KB' if bold else 'K',size);c.drawString(x,y,s)
def wrap(c,s,x,y,width,size=17,color=FG,leading=None):
 leading=leading or size*1.55
 for para in s.split('\n'):
  line=''
  for ch in para:
   if pdfmetrics.stringWidth(line+ch,'K',size)>width:text(c,x,y,line,size,color);y-=leading;line=ch
   else:line+=ch
  text(c,x,y,line,size,color);y-=leading
 return y
def base(c,title,num,sub=''):
 c.setFillColor(HexColor(BG));c.rect(0,0,960,540,fill=1,stroke=0);text(c,42,501,'AEGIS / DRONE RESCUE LAB',10,GREEN);text(c,42,450,title,27,FG,True)
 if sub:text(c,42,416,sub,12.5,MUT)
 text(c,42,24,'소프트웨어랩  허원석 2023104138',10,MUT);text(c,890,24,f'{num:02}',10,MUT)
def blocks(c,items,y=355):
 for title,body in items:
  text(c,48,y,title,19,GREEN,True);y=wrap(c,body,48,y-33,815,16)-25
def picture(c,name):c.drawImage(str(R/name),45,52,870,350,preserveAspectRatio=True,anchor='c')

old=ROOT/'tmp/pre-review-artifacts';old.mkdir(exist_ok=True)
for name in ['slides/발표자료.pdf','video/script.txt','video/시연순서.txt','TP계획서_2023104138_허원석.pdf','README.md','LOCAL_V2.md']:
 p=ROOT/name;dest=old/name;dest.parent.mkdir(parents=True,exist_ok=True)
 if p.exists() and not dest.exists():shutil.copy2(p,dest)
c=canvas.Canvas(str(ROOT/'slides/발표자료.pdf'),pagesize=(960,540));c.setTitle('AEGIS: 미로 드론 게임과 조종 보조의 검증')
base(c,'AEGIS',1)
text(c,42,366,'미로 속 드론 구조 게임',25,FG,True)
text(c,42,307,'충돌 보조를 켜면',20,GREEN)
text(c,42,275,'얼마나 안전해질까?',20,GREEN)
text(c,42,146,'허원석  2023104138',16,MUT)
c.drawImage(str(R/'level5.png'),320,97,604,352)
text(c,320,72,'레벨 5 자동 시연   /   시드 3010   /   보조 ON',12,MUT)
c.showPage()
base(c,'보조 기능은 충돌을 줄이는가?',2,'같은 자동 조종 규칙에서 안전성과 시간 비용을 함께 비교')
blocks(c,[('문제','굴곡진 통로와 움직이는 위험을 통과해 구조 임무를 완수합니다.'),('비교 대상','OFF는 지형 경로를 따라 목표를 추종합니다. ON은 여기에 충돌 예측 보정을 추가합니다.'),('판단 범위','게임 시뮬레이션의 정량 비교입니다. 인간보다 잘 조종한다는 주장은 하지 않습니다.')]);c.showPage()
base(c,'전력 두 곳을 복구하고 연구원과 함께 귀환합니다',3)
c.drawImage(str(R/'level5.png'),42,83,608,355)
for y,title,desc in [(393,'이동과 감속','WASD로 이동하고 Shift로 감속'),(308,'목표에서 작업','속도를 줄이고 E를 0.8초 유지'),(223,'위험 확인','주황 원은 장애물, 점선은 발사 예고'),(138,'보조 전환','F로 충돌 보조 켜기와 끄기')]:
 text(c,668,y,title,17,GREEN,True)
 text(c,668,y-27,desc,14,FG)
c.showPage()
base(c,'수치적분과 랜덤을 실제 게임에 적용',4)
blocks(c,[('3강 수치적분','가속도·바람·저항으로 속도를 갱신하고, 새 속도로 위치를 적분합니다. dt는 1/120초입니다.'),('5강 랜덤','고정 시드로 돌풍 시각·세기와 투사체 시각, 장애물 위상을 재현합니다.'),('Git 및 응용','강의 계산을 5개 미로, 구조 미션, 같은 엔진의 자동 실험으로 확장했습니다.')]);c.showPage()
base(c,'현재 관측으로 0.85초 내 접근을 예측',5,'두 모드 모두 최대 추력 230 px/s², 미래 외란 사건을 미리 읽지 않음')
text(c,48,350,'t* = clamp( −(p · v) / (v · v + 1), 0, 0.85 )',24,GREEN,True)
blocks(c,[('입력과 경로','BFS로 정적 벽을 우회하고, 같은 속도 목표 추종기를 사용합니다.'),('충돌 보조','이동 위험과의 상대 위치·속도로 최근접 거리를 추정합니다. 위험 시 회피 추력을 더하고 벽 접근 시 감속합니다.')],y=280);c.showPage()
base(c,'검증 시드 100개로 1,000회 쌍별 비교',6,'5레벨 × 100시드 × OFF/ON. 개발 시드 2001–2010과 구분')
blocks(c,[('같게 유지','시드 3001–3100, 초기 상태, 지형, 미리 생성한 위험 사건, 기본 조종기와 추력 상한'),('지표 정의','벽 접촉과 같은 장애물의 0.25초 내 재접촉은 한 사건입니다. 각 투사체 피격은 한 번으로 셉니다.'),('해석 방법','성공률, 무충돌 완료율, 충돌 사건, 시간을 함께 보고 ON이 나쁜 시드도 남겼습니다.')]);c.showPage()
base(c,'레벨 5의 평균 충돌은 3.20회에서 1.03회로 감소',7,'충돌 67.8% 감소. 쌍별 평균 차 ON−OFF = −2.17회 [95% 구간 −2.49, −1.85]')
picture(c,'mean_collisions.png');c.showPage()
base(c,'무충돌 완료율은 개선됐지만 성공률은 같음',8,'검증 1,000회 모두 임무 완료. 성공률 향상 주장은 하지 않음')
picture(c,'collision_free.png');c.showPage()
base(c,'레벨 5의 완료 시간은 평균 1.43초 증가',9,'52.21초에서 53.64초. 각 레벨에서 같은 시드 100쌍을 비교')
def time_difference():
 im=Image.new('RGB',(1500,600),BG)
 d=ImageDraw.Draw(im)
 d.text((30,8),'평균 완료 시간 차이 (ON - OFF, 초)',font=font(32,True),fill=FG)
 d.text((990,14),'선은 부트스트랩 95% 신뢰구간',font=font(24),fill=MUT)
 for j in range(5):
  x=182+j*130
  d.line((x,80,x,520),fill='#304755',width=2)
  d.text((x,551),f'{j/2:g}',anchor='mm',font=font(24),fill=MUT)
 for i,row in enumerate(pairs):
  y=125+i*88
  v=row['penalizedTimeDifference']
  lo,hi=row['timeCI95']
  d.text((32,y),f'레벨 {i+1}',anchor='lm',font=font(27,True),fill=FG)
  d.rectangle((182,y-18,182+260*v,y+18),fill='#287c70')
  left,right=182+260*lo,182+260*hi
  d.line((left,y,right,y),fill=FG,width=4)
  for x in (left,right):d.line((x,y-10,x,y+10),fill=FG,width=3)
  x=182+260*v
  d.ellipse((x-8,y-8,x+8,y+8),fill=GREEN)
  d.text((790,y),f'+{v:.2f}초',anchor='lm',font=font(32,True),fill=GREEN)
  d.text((1000,y),f'95% 구간   {lo:.2f} ~ {hi:.2f}초',anchor='lm',font=font(26),fill=FG)
 im.save(R/'time_difference.png')
time_difference()
c.drawImage(str(R/'time_difference.png'),42,49,876,350)
c.showPage()
base(c,'유리한 평균 안에도 불리한 실행이 존재',10,'레벨 5의 100쌍 중 ON이 더 충돌한 경우는 3쌍')
blocks(c,[('반례','레벨 5, 시드 3010: OFF 1회, ON 2회 충돌. 회피 경로가 달라지면 다음 위험과 만나는 시각도 바뀔 수 있습니다.'),('디버깅에서 바뀐 결론','벽 칸별 중복 집계를 수정한 뒤 개발 시드 OFF도 모두 성공했습니다. 이전 성공률 향상 주장을 철회했습니다.'),('분석 한계','레벨별 지형과 위험이 함께 바뀌므로 난이도의 단조 증가나 각 위험 효과의 단순 합을 주장하지 않습니다.')]);c.showPage()
base(c,'V2 엔진 자체의 적분 오차가 1차 수렴',11,'dt 절반에서 오차 약 절반. dt 1/30–1/240의 레벨 5 비교에서도 충돌 감소 방향 유지')
picture(c,'integration_convergence.png');c.showPage()
base(c,'충돌 감소의 효과와 시간 비용을 확인',12)
blocks(c,[('결론','검증 환경에서 보조 ON은 레벨 2–5 평균 충돌을 줄였지만 완료 시간이 늘었습니다. 모든 경우에 우월하지는 않습니다.'),('개선 방향','벽 모서리와 이동 장애물의 경로를 함께 고려하는 예측을 개선하고, 별도 인간 조종 실험이 필요합니다.'),('재현과 출처','node tools/validate-v2.cjs / results/v2 원자료\n교수 과제 안내, 소프트웨어랩 3강·5강·Git 강의자료. GitHub: hws00/drone-rescue-lab')]);c.showPage();c.save()

script='''[슬라이드 1 / 00:00–00:18]
안녕하세요. 허원석입니다. 미로 속에서 드론으로 전력을 복구하고 연구원을 구조하는 게임, AEGIS를 만들었습니다. 게임을 완성하는 것과 함께, 충돌 방지 보조가 실제로 효과가 있는지를 같은 조건에서 비교했습니다.

[슬라이드 2 / 00:18–00:40]
질문은 보조 기능이 충돌을 얼마나 줄이고, 그 대신 시간이 얼마나 늘어나는가입니다. 사람마다 조종 능력이 다르기 때문에 자동 목표 추종기를 기준으로 잡았습니다. 두 모드의 기본 조종 규칙은 같고 충돌 보조만 다릅니다. 따라서 사람보다 잘한다는 실험은 아닙니다.

[슬라이드 3 및 실제 게임 시연 / 00:40–01:25]
먼저 게임을 보여드리겠습니다. 미로 레벨은 다섯 개입니다. 이동은 WASD, 감속은 SHIFT입니다. 목표에서 속도를 줄이고 E를 누르면 작업합니다. 가만히 있는 것만으로는 완료되지 않습니다.
회색은 벽이고, 주황색 원은 이동 장애물입니다. 청록색 화살표는 바람의 방향입니다. 붉은 점선은 곧 투사체가 발사될 경로이므로 피해야 합니다.
F를 누르면 보조를 끄고 켤 수 있습니다. 보조가 있어도 충돌할 수 있고 직접 목표로 이동해야 합니다. 전력 두 곳을 복구한 뒤 연구원을 구조하고 시작 지점으로 돌아오는 것이 임무입니다.

[슬라이드 4 / 01:25–01:47]
핵심 연계는 3강 수치적분과 5강 랜덤입니다. 가속도와 바람, 속도에 비례하는 저항으로 속도를 갱신하고, 그 속도로 위치를 적분합니다. 시간 간격은 120분의 1초입니다. 랜덤 시드를 고정하면 위험이 등장하는 시간과 세기를 다시 똑같이 만들 수 있습니다.

[슬라이드 5 / 01:47–02:10]
자동 조종기는 벽을 피하는 경로를 찾고 목표 속도를 따라갑니다. 보조는 상대 위치와 속도로 약 0.85초 안의 가장 가까운 접근을 예측합니다. 위험하면 회피 방향의 추력을 더하고 벽에 접근하면 감속합니다. 최대 추력은 두 모드 모두 같고, 미래의 바람을 미리 알지는 못합니다.

[슬라이드 6 / 02:10–02:36]
개발 시드와 구분한 검증 시드 100개를 다섯 레벨에서 두 모드로 실행해 총 천 회를 비교했습니다. 지도와 위험 사건은 같지만, 보조 때문에 경로와 도착 시간이 달라질 수 있습니다. 벽을 긁는 동안 같은 접촉을 반복해서 세지 않도록, 0.25초 안의 재접촉을 한 사건으로 정의했습니다. 투사체는 각 발당 한 번입니다.

[슬라이드 7 / 02:36–02:58]
레벨 5의 평균 충돌은 OFF 3.20회에서 ON 1.03회로 약 68퍼센트 감소했습니다. 같은 시드끼리 뺀 평균 차이는 마이너스 2.17회이고, 부트스트랩 95퍼센트 구간도 0보다 작았습니다. 레벨 1에서는 둘 다 충돌이 없어 개선 여지가 없었습니다.

[슬라이드 8 / 02:58–03:18]
무충돌 완료율은 레벨 5에서 0퍼센트에서 31퍼센트로 증가했습니다. 다만 모든 검증 실행이 임무 자체는 완료했습니다. 따라서 성공률이 향상됐다고 말하지 않고, 충돌 없이 완료하는 비율이 좋아졌다고 구분합니다.

[슬라이드 9 / 03:18–03:39]
시간 비용도 있었습니다. 레벨 5의 평균 시간은 52.21초에서 53.64초로 약 1.43초 늘었습니다. 충돌이 없는 레벨 1에서도 벽 접근 시 감속 때문에 시간이 조금 늘었습니다. 보조의 가치는 속도와 충돌을 함께 보고 판단해야 합니다.

[슬라이드 10 / 03:39–04:08]
보조가 항상 유리하지는 않았습니다. 레벨 5의 시드 3010에서는 OFF가 한 번, ON이 두 번 충돌했습니다. 회피 경로가 달라지면 다음 위험과 만나는 시각도 바뀔 수 있습니다. 검토 중에는 벽 칸마다 충돌을 중복 집계하는 버그도 발견했습니다. 수정 후 OFF도 모두 성공해서, 이전 성공률 향상 해석을 철회했습니다.

[슬라이드 11 / 04:08–04:31]
수치적분은 V2 엔진 자체를 해석해와 비교했습니다. 시간 간격을 절반으로 줄이면 위치 오차도 약 절반으로 줄어 1차 수렴을 확인했습니다. 레벨 5의 30개 시드에서 시간 간격을 바꿔도 평균 충돌 감소의 방향은 유지됐습니다. 다만 개별 충돌 수는 조금 달라졌습니다.

[슬라이드 12 / 04:31–04:55]
정리하면 강의의 수치적분과 랜덤을 실제 게임과 재현 가능한 실험에 적용했습니다. 이 환경에서는 보조가 평균 충돌을 줄였지만 시간이 늘었고 불리한 사례도 있었습니다. 앞으로는 복잡한 경로 예측과 사람의 조종 실험이 필요합니다. 코드와 원자료, 재현 명령을 함께 제공합니다. 감사합니다.
'''
if not (ROOT/'video/발표영상.mp4').exists():
 (ROOT/'video/script.txt').write_text(script,encoding='utf-8')
(ROOT/'video/시연순서.txt').write_text('''녹화 목표 4분55초, 실제 길이는 녹화 후 확인. 교수 허용 범위4–6분, 사용자 선호5분 이내.
script.txt의 대괄호 구간은 안내이며 읽지 않는다. 실제 발화가 달라지면 대본을 수정한다.
00:40부터 실제 게임을 35초 이상 표시. 권장45초. 레벨3으로 시작해 WASD/SHIFT/E/F를 시연한다.
조작이 미숙하면 먼저 연습한다. 시연에서 자동 시연을 쓰면 자동 시연이라고 말한다.
비교 실험실에는 저장된 검증1,000회 결과가 먼저 표시된다. 개발100회 버튼은 별도 데이터이다.
검증 반례는 비교 실험실에서 레벨5, 시드3010을 입력해 동시 재생할 수 있다.
녹화는 720p 권장. 최종 video/발표영상.mp4 저장 후 전체 ZIP100MB 미만 확인.
현재 영상은 아직 없다. 계획된 시간표는 실제 녹화 시간의 증거가 아니다.
''',encoding='utf-8')
print('V2 figures, 12-slide PDF and narration generated.')
