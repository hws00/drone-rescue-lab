"""Generate submission PDFs and figures from measured data (ReportLab + Pillow)."""
import json,sys,platform,math
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from PIL import Image,ImageDraw,ImageFont
import reportlab,PIL
ROOT=Path(__file__).resolve().parents[1]
pdfmetrics.registerFont(TTFont('K','C:/Windows/Fonts/malgun.ttf'))
pdfmetrics.registerFont(TTFont('KB','C:/Windows/Fonts/malgunbd.ttf'))
FONT='C:/Windows/Fonts/malgun.ttf'; BOLD='C:/Windows/Fonts/malgunbd.ttf'
BG='#0b1420';FG='#e8f1f7';MUT='#9ab0c2';GREEN='#7af0c3';ORANGE='#ffac78'
S=json.loads((ROOT/'results/summary.json').read_text()); I=json.loads((ROOT/'results/integration.json').read_text()); A=json.loads((ROOT/'results/paired_analysis.json').read_text())
def f(n,b=False):return ImageFont.truetype(BOLD if b else FONT,n)
def chart(key,title,unit,limit,name):
 im=Image.new('RGB',(1400,780),BG);d=ImageDraw.Draw(im);d.text((65,40),title,font=f(34,True),fill=FG);d.text((65,94),'각 조건 30회 / 동일 시나리오의 보조 OFF·ON 비교',font=f(20),fill=MUT)
 left,top,bottom=130,190,650
 for i in range(6):
  y=bottom-(bottom-top)*i/5;d.line((left,y,1320,y),fill='#263747',width=1);d.text((30,y-12),f'{limit*i/5:g}',font=f(18),fill=MUT)
 for j,level in enumerate([.5,1,2,4]):
  for k,on in enumerate([False,True]):
   r=next(x for x in S if x['level']==level and x['on']==on);v=r[key]*(100 if key=='collisionFree' else 1);x=190+j*290+k*85;y=bottom-(bottom-top)*v/limit;d.rectangle((x,y,x+65,bottom),fill=GREEN if on else ORANGE);d.text((x-2,y-32),f'{v:.1f}',font=f(20,True),fill=FG)
  d.text((190+j*290,685),f'돌풍 {level:g}×',font=f(20),fill=MUT)
 d.text((1100,100),'OFF',font=f(20),fill=ORANGE);d.text((1200,100),'ON',font=f(20),fill=GREEN);d.text((45,145),unit,font=f(18),fill=MUT);im.save(ROOT/'results'/name)
chart('collisionFree','충돌 없는 실행 비율','%',100,'collision_free.png')
chart('successfulTime','평균 미션 완료 시간','s',30,'completion_time.png')
chart('maxImpact','실행별 최대 충돌 접근 속도의 평균','px/s',120,'impact_speed.png')
def trajectory():
 cases=json.loads((ROOT/'results/replays.json').read_text());case=next(x for x in cases if x['seed']==1011);im=Image.new('RGB',(1400,780),BG);d=ImageDraw.Draw(im);d.text((65,40),'실패 사례: 돌풍 4×, 시드 1011',font=f(34,True),fill=FG);d.text((65,95),'같은 외란에서도 보조가 더 많이 충돌한 사례를 포함',font=f(21),fill=MUT)
 for key,color in [('a',ORANGE),('b',GREEN)]:
  pts=[(80+p['x'],680-p['y']*.65) for p in case[key]['frames']];d.line(pts,fill=color,width=4)
 d.line((80,452,1280,452),fill='#3a5060',width=1);d.text((70,685),f"OFF 충돌 {case['a']['collisions']}회",font=f(22),fill=ORANGE);d.text((460,685),f"ON 충돌 {case['b']['collisions']}회",font=f(22),fill=GREEN);d.text((850,685),'x: 위치(px), y: 위치(px)',font=f(18),fill=MUT)
 for x in [0,300,600,900,1200]:d.text((80+x,645),str(x),font=f(16),fill=MUT)
 for y in [0,200,400,600]:d.text((20,680-y*.65),str(y),font=f(16),fill=MUT)
 im.save(ROOT/'results/failure_trajectory.png')
trajectory()
def text(c,x,y,s,size=14,color=FG,bold=False):c.setFillColor(HexColor(color));c.setFont('KB' if bold else 'K',size);c.drawString(x,y,s)
def wrap(c,s,x,y,width,size=15,color=FG,leading=None):
 leading=leading or size*1.65
 for para in s.split('\n'):
  line=''
  for ch in para:
   if pdfmetrics.stringWidth(line+ch,'K',size)>width:
    text(c,x,y,line,size,color);y-=leading;line=ch
   else:line+=ch
  text(c,x,y,line,size,color);y-=leading
 return y
def base(c,title,num,sub=''):
 c.setFillColor(HexColor(BG));c.rect(0,0,960,540,fill=1,stroke=0);text(c,45,500,'AEGIS / DRONE RESCUE LAB',10,GREEN,True);text(c,45,446,title,27,FG,True)
 if sub:text(c,45,412,sub,13,MUT)
 text(c,45,24,'소프트웨어랩 Term Project  |  허원석',10,MUT);text(c,892,24,f'{num:02d}',10,MUT)
def blocks(c,items,y=350):
 for title,body in items:
  text(c,50,y,title,18,GREEN,True);y=wrap(c,body,50,y-32,850,16)-28
def picture(c,name,x=45,y=65,w=870,h=320):c.drawImage(str(ROOT/'results'/name),x,y,w,h,preserveAspectRatio=True,anchor='c',mask='auto')
def drone(c,cx,cy,scale=1):
 c.saveState();c.translate(cx,cy);c.scale(scale,scale);c.setStrokeColor(HexColor(GREEN));c.setLineWidth(4)
 c.line(-55,-40,55,40);c.line(-55,40,55,-40)
 for x in [-55,55]:
  for y in [-40,40]:c.circle(x,y,25,fill=0)
 c.setFillColor(HexColor('#d9e7ef'));c.roundRect(-30,-20,60,40,10,fill=1,stroke=0);c.setFillColor(HexColor(GREEN));c.rect(-12,-5,24,10,fill=1,stroke=0);c.restoreState()
c=canvas.Canvas(str(ROOT/'slides/발표자료.pdf'),pagesize=(960,540));c.setTitle('AEGIS - 드론 충돌 방지 조종 보조의 효과 분석')
base(c,'AEGIS',1);text(c,48,385,'돌풍 속 드론 구조 게임',29,FG,True);text(c,48,340,'충돌 방지 조종 보조의 효과 분석',22,GREEN);text(c,48,245,'허원석  2023104138',17,MUT);text(c,48,210,'수치적분 · 벡터 · 랜덤 · Git',16,MUT);drone(c,760,280,1.5);c.showPage()
base(c,'조종 보조는 안전성을 높이면서 얼마나 느려질까?',2,'게임을 완성하고 동일 조건의 자동 실험으로 효과와 비용을 함께 측정')
blocks(c,[('문제','돌풍과 이동 장애물은 목표 방향 조종만으로 대응하기 어렵습니다.'),('비교','동일한 기본 목표 추종기에 충돌 예측 보정을 추가합니다.'),('판단 기준','충돌 없는 실행 비율과 완료 시간을 함께 보고 불리한 사례도 확인합니다.')]);c.showPage()
base(c,'네 개의 목표로 완결되는 구조 임무',3,'실제 게임 시연: 최소 30초 이상')
for j,label in enumerate(['전력 A 복구','전력 B 복구','연구원 구조','착륙장 귀환']):
 x=50+j*225;c.setFillColor(HexColor('#17303d'));c.roundRect(x,225,205,120,8,fill=1,stroke=0);text(c,x+20,295,f'0{j+1}',24,GREEN,True);text(c,x+20,255,label,17)
text(c,50,165,'WASD 이동   SHIFT 감속   F 보조 ON/OFF   ESC 일시정지',17,MUT);text(c,50,125,'목표 반경 45 px, 속도 65 px/s 미만으로 0.55초 유지',16,MUT);c.showPage()
base(c,'수업의 계산을 게임의 움직임에 적용',4)
blocks(c,[('3강 수치적분','가속도와 저항으로 속도·위치를 1/120초마다 갱신합니다.'),('4강 벡터 / 5강 랜덤','상대 위치·속도의 내적으로 충돌 접근을 예측하고, 고정 시드로 외란을 재현합니다.'),('1강 사인파 / Git','이벤트 효과음을 합성하고 기능별 개발 이력과 재현 명령을 기록합니다.')]);c.showPage()
base(c,'게임과 실험이 하나의 물리 엔진을 공유',5)
blocks(c,[('입력','수동 모드: 키보드 / 자동 실험: 동일한 PD 목표 추종 규칙'),('보조와 물리','추력 제한 → 선택적 충돌 보정 → 바람·저항 → 속도·위치 적분'),('출력','게임 화면, 충돌 판정, 목표 완료, 실험 CSV를 같은 상태에서 생성합니다.')]);c.showPage()
base(c,'1.15초 이내 최근접 접근을 예측해 추력을 보정',6,'현재 관측값만 사용하며 미래 돌풍을 미리 읽지 않음')
text(c,50,345,'t* = clamp( -(p · v) / (v · v), 0, 1.15 )',25,GREEN,True)
blocks(c,[('감지','260 px 안의 장애물에 대해 예측 거리와 안전 반경을 비교합니다.'),('개입','위험할 때 바깥 방향 보정과 접근 속도 감쇠를 더합니다. 최종 추력 상한은 두 조건 모두 230 px/s²입니다.')],y=275);c.showPage()
base(c,'120개 상황을 OFF와 ON으로 각각 실행',7,'총 240회 / 사람의 숙련도 변화가 개입하지 않는 폐루프 비교')
blocks(c,[('같게 유지','시드 1001~1030, 초기 상태, 목표, 돌풍 사건, 이동 장애물, 물리와 기본 조종 규칙'),('다르게 적용','충돌 방지 보조만 ON/OFF. 상태가 달라지면 피드백 명령도 달라집니다.'),('외란 범위','돌풍 배율 0.5 / 1 / 2 / 4. 모든 실행과 실패를 원본 CSV에 남깁니다.')]);c.showPage()
base(c,'극한 돌풍에서 충돌 없는 실행이 30%에서 90%로 증가',8,'각 조건 30회. 미션 완료율은 모든 조건 100%로 동일')
picture(c,'collision_free.png');c.showPage()
base(c,'안전성 향상에는 완료 시간 증가가 동반',9,'돌풍 4×: 22.09초 → 23.88초, 약 1.80초 증가')
picture(c,'completion_time.png');c.showPage()
base(c,'모든 상황에서 보조가 유리하지는 않음',10,'돌풍 4×, 시드 1011: OFF 3회 / ON 4회 충돌')
picture(c,'failure_trajectory.png',45,115,870,270);text(c,50,75,'유한한 추력, 단기 선형 예측, 회피 후 재접촉을 개선할 필요가 있습니다',15,MUT);c.showPage()
base(c,'시간 간격을 줄이면 해석해 대비 위치 오차가 감소',11,'일정 가속도와 선형 저항, 초기 속도 0, 2초 위치 검증')
text(c,55,355,'시간 간격 (s)',19,GREEN,True);text(c,380,355,'위치 오차 (px)',19,GREEN,True)
for j,r in enumerate(I):text(c,55,310-j*43,f"1/{round(1/r['dt'])}",20);text(c,380,310-j*43,f"{r['error']:.4f}",20)
text(c,50,85,'결정적 재실행, 외란 불변성, 추력 상한과 제동 방향도 자동 검사',15,MUT);c.showPage()
base(c,'정해진 환경에서 충돌을 줄이고 비용과 한계를 확인',12)
blocks(c,[('결론','강한 외란에서 충돌 없는 실행 비율이 개선됐지만 완료 시간이 증가했습니다.'),('한계','단일 게임 지형과 30개 시드의 시뮬레이션입니다. 인간 조종 성능이나 실제 드론 안전성으로 일반화하지 않습니다.'),('재현','GitHub hws00/drone-rescue-lab / node tools/experiment.cjs / 원본 CSV 제공')]);c.showPage();c.save()

# Plan follows the supplied form's seven numbered fields and student/repository table.
c=canvas.Canvas(str(ROOT/'TP계획서_2023104138_허원석.pdf'),pagesize=(595.28,841.89));c.setTitle('소프트웨어랩 Term Project 계획서')
def planheader(n):
 text(c,42,793,'소프트웨어랩 Term Project 계획서',19,'#142a3b',True);text(c,42,767,'학번 2023104138     이름 허원석',11,'#263f50');text(c,42,746,'GitHub 저장소 URL: https://github.com/hws00/drone-rescue-lab',9,'#263f50');text(c,42,30,f'{n} / 2',9,'#526575')
def field(title,body,y):
 text(c,42,y,title,12,'#142a3b',True);return wrap(c,body,42,y-24,510,10.5,'#263f50',17)-20
planheader(1);y=705
y=field('1. 주제명','AEGIS: 돌풍과 이동 장애물 환경의 드론 구조 게임 및 충돌 방지 조종 보조 효과 분석',y)
y=field('2. 연계 강의 및 응용 내용','3강 적분·미분: semi-implicit Euler로 가속도, 속도, 위치를 갱신한다. 4강 행렬·벡터: 상대 위치·속도의 내적으로 최근접 접근을 예측한다. 5강 랜덤: 시드 기반 외란을 생성한다. 1강 사인파: 이벤트 효과음을 합성한다. Git 강의: 기능별 커밋과 재현 과정을 기록한다. 강의 예제의 수치 계산을 수동 게임, 충돌 보조, 반복 비교 실험으로 확장한다.',y)
y=field('3. 동기 및 목표','목표 방향으로 조종해도 돌풍과 이동 장애물 때문에 충돌할 수 있다. 직접 조종 가능한 구조 게임을 제작하고, 동일한 기본 조종기에 보조를 추가했을 때 충돌 감소와 완료 시간의 교환 관계를 검증한다. 실제 드론 안전성이나 사람보다 우수한 조종 능력을 주장하지 않는다.',y)
y=field('4. 구현 기능 목록','필수: WASD 조종, 관성·저항·돌풍, 이동 장애물과 충돌 판정, 전력 노드 2개·구조·귀환 미션, 성공·실패·재시작, 보조 ON/OFF, 동일 시나리오 비교 재생, 240회 자동 실험과 CSV 저장.\n선택: 합성 효과음, 개입 시각화, 반복 표본 불확실성 분석. 필수 기능은 공통 물리 엔진을 사용한다.',y)
c.showPage();planheader(2);y=705
y=field('5. 성공 기준 및 평가 방법','구현 검증: 네 목표를 순서대로 완료하고 성공/실패와 재시작이 동작해야 한다. 같은 시드를 반복하면 결과가 같아야 한다. 두 조건의 추력 상한이 같아야 한다.\n수치 검증: 일정 가속도·저항의 해석해와 비교하여 dt를 절반으로 줄일 때 오차가 감소하는지 확인한다.\n효과 평가: 시드 30개 × 돌풍 4단계 × ON/OFF 2조건을 실행한다. 주 지표는 충돌 없는 실행 비율, 보조 지표는 충돌 수·충돌 접근 속도·완료율·시간·편차·개입 비율이다. 성능 향상은 가설이며 실제 결과와 불리한 사례를 함께 보고한다.',y)
y=field('6. 개발 환경 및 데이터','Windows 11, Node.js v24.24.0, JavaScript, Canvas 2D, Web Audio, Git/GitHub. 게임 실행에 외부 라이브러리·유료 API가 필요하지 않다. 데이터는 프로그램이 생성한 120개 외란 시나리오와 240개 실험 결과이며 JSON·CSV로 제공한다.\nChatGPT/Codex를 기획 구체화·코드·문서 작성과 디버깅에 사용하고, 결정적 반복·동일 조건 비교·해석해 검증·브라우저 시연으로 확인한다.',y)
y=field('7. 참고자료','소프트웨어랩 3강 Integration/Differentiation, 4강 Matrix, 5강 Random processing, 1강 사인파, 13주차 Git 강의자료. Term Project 안내 통합본 및 제공 계획서 양식. 최근접 접근 공식은 상대 거리 제곱의 시간 미분으로 유도한다. 외부 게임 에셋은 사용하지 않는다.',y)
c.save()
(ROOT/'results/environment.txt').write_text(f'OS: {platform.platform()}\nPython: {sys.version}\nReportLab: {reportlab.Version}\nPillow: {PIL.__version__}\nNode: v24.24.0\nGame dependencies: none\n',encoding='utf8')
print('Generated 12 slides, 2-page plan, and 4 figures.')
