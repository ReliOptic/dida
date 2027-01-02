// What the spec session starts from: motion, haptics, screens, states and open decisions.
import {SPRINGS,PULL,BUD} from '@/components/liquid-glass/engine'
import {TAB_BAR} from '@/components/liquid-glass/glass-tab-bar-motion'

// The kit writes a spring as speed (omega) and damping ratio (zeta).
// SwiftUI takes the period: response = 2π / omega, dampingFraction = zeta.
const swift=({omega,zeta})=>({response:+(2*Math.PI/omega).toFixed(3),damping:+zeta.toFixed(3)})
const period=({response,damping})=>({response,damping})
export const springs=[
  {key:'press',title:'Press',where:'모든 유리 버튼의 눌림',from:'SPRINGS.press',...swift(SPRINGS.press)},
  {key:'swellX',title:'Swell, 가로',where:'손끝 아래에서 부풀 때',from:'SPRINGS.hoverX',...swift(SPRINGS.hoverX)},
  {key:'swellY',title:'Swell, 세로',where:'가로와 어긋나게 출렁임',from:'SPRINGS.hoverY',...swift(SPRINGS.hoverY)},
  {key:'melt',title:'Merge',where:'저장 버튼의 물방울이 합쳐질 때',from:'SPRINGS.dropletIn',...swift(SPRINGS.dropletIn)},
  {key:'split',title:'Split',where:'저장 뒤 물방울이 다시 떨어질 때',from:'SPRINGS.dropletOut',...swift(SPRINGS.dropletOut)},
  {key:'bud',title:'Bud',where:'지우기 버튼과 검색 갈래가 돋을 때',from:'SPRINGS.budOut',...swift(SPRINGS.budOut)},
  {key:'travel',title:'Travel',where:'종류 탭의 렌즈 이동',from:'SPRINGS.slide',...swift(SPRINGS.slide)},
  {key:'drag',title:'Drag',where:'손가락을 따라가는 렌즈',from:'SPRINGS.drag',...swift(SPRINGS.drag)},
  {key:'settle',title:'Settle',where:'탭바와 날짜 선택이 자리 잡을 때',from:'TAB_BAR.settle',...period(TAB_BAR.settle)},
  {key:'rise',title:'Rise',where:'탭 렌즈가 떠오를 때',from:'TAB_BAR.rise',...period(TAB_BAR.rise)},
  {key:'release',title:'Release',where:'당긴 버튼을 놓을 때',from:'PULL.release',response:PULL.release,damping:+(1-PULL.releaseBounce).toFixed(2)}
]

// Time for an underdamped spring to first reach its target, in ms. Haptics land there.
const reach=({omega,zeta})=>Math.round(1000*(Math.PI-Math.acos(zeta))/(omega*Math.sqrt(1-zeta*zeta)))
export const haptics={
  touch:{title:'Touch',when:'유리를 누르는 순간',events:[[0,.45,.3]]},
  tick:{title:'Tick',when:'렌즈가 탭이나 날짜를 지날 때',events:[[0,.4,.7]]},
  merge:{title:'Merge',when:'물방울이 본체에 닿을 때',events:[[0,.5,.4],[reach(SPRINGS.dropletIn),.8,.25]]},
  bud:{title:'Bud',when:'물방울이 떨어져 나올 때',events:[[Math.round(BUD.wait*1000),.35,.8]]},
  catch:{title:'Catch',when:'다람쥐가 파일을 쥘 때',events:[[0,.3,.2],[320,.7,.3]]},
  done:{title:'Done',when:'끝까지 밀어 확정할 때',events:[[0,.9,.5]]},
  error:{title:'Refuse',when:'받을 수 없을 때',events:[[0,.7,.7],[120,.5,.7]]}
}

// The iPhone's screens. `now` is in the app today, `next` is proposed here.
export const screens=[
  {id:'welcome',via:'첫 실행',title:'Welcome',area:'start',is:'now',say:'첫 실행. 사진 권한 하나만 묻는다.',kit:['GlassActionButton'],native:'glassProminent'},
  {id:'connect',via:'사진 권한 허용 뒤',title:'Connect Drive',area:'start',is:'next',say:'연결하면 무엇이 생기는지 날짜별 묶음으로 먼저 보여 준다.',kit:['GlassActionButton'],native:'ASWebAuthenticationSession'},
  {id:'consent',via:'Connect Google Drive',title:'Google sign-in',area:'start',is:'now',say:'시스템 브라우저의 Google 화면. 여기서는 모형이며 아무것도 입력받지 않는다.',kit:[],native:'GoogleSignIn'},
  {id:'photos',via:'첫 탭',title:'Photos',area:'main',is:'now',say:'오늘 찍은 사진을 골라 한 번에 저장한다.',kit:['GlassActionButton','GlassTabBar'],native:'PhotoKit, LazyVGrid'},
  {id:'brief',via:'둘째 탭, 위젯, 알림',title:'Brief',area:'main',is:'now',say:'오늘 일정과 그에 맞는 파일, 그 아래 저장한 것.',kit:['GlassTabBar'],native:'matchedGeometryEffect'},
  {id:'calendar',via:'Brief의 날짜 제목',title:'Calendar',area:'main',is:'now',say:'날짜 띠가 그 자리에서 한 달로 펼쳐진다. 양옆으로 지난달과 다음 달이 있다.',kit:[],native:'LazyVGrid, contentTransition'},
  {id:'ahead',via:'날짜 띠를 왼쪽으로 밀기',title:'Days ahead',area:'main',is:'next',say:'띠는 오늘을 지나 이어진다. 멀수록 옅고, 누르면 그날 일정이 나온다.',kit:[],native:'ScrollView, scrollPosition'},
  {id:'event',via:'일정 줄',title:'Event',area:'main',is:'next',say:'가기 전에 할 것과 이미 저장해 둔 파일.',kit:['GlassButton'],native:'NavigationStack'},
  {id:'read',via:'Brief의 Read',title:'Read',area:'main',is:'now',say:'하루를 위에서 아래로 한 번에 읽는다. 끝에서도 Tiffin 드로어와 내 AI로 이어진다.',kit:['GlassButton'],native:'sheet, ScrollView'},
  {id:'play',via:'Brief의 Tiffin',title:'Tiffin drawer',area:'main',is:'now',say:'그날의 Tiffin 링크가 드로어 안에서 바로 재생된다. 손잡이를 끌어내리면 브리프로 돌아온다.',kit:[],native:'sheet, WKWebView'},
  {id:'hand',via:'Brief의 Your AI',title:'Your AI',area:'main',is:'now',say:'무엇이 나가는지 먼저 보이고, 고른 앱으로 넘어간다.',kit:['GlassButton'],native:'ShareLink'},
  {id:'library',via:'셋째 탭',title:'Library',area:'main',is:'next',say:'종류별 피드. 날짜를 몰라도 찾는다.',kit:['GlassTabs','GlassSearch'],native:'List, sections by day'},
  {id:'search',via:'Library의 돋보기',title:'Search',area:'main',is:'next',say:'비워 두면 갈래가 물방울로 돋고, 쓰면 결과로 자란다.',kit:['GlassSearch'],native:'searchable, searchScopes'},
  {id:'filter',via:'Library의 필터',title:'Filter',area:'main',is:'next',say:'출처와 기간. 결과 수가 버튼에 바로 나온다.',kit:['Checkbox','GlassButton'],native:'sheet, Toggle'},
  {id:'detail',via:'모든 카드와 줄',title:'Item',area:'main',is:'next',say:'카드가 그 자리에서 커진다. 아래로 끌면 중간에도 되돌아간다.',kit:['GlassButton'],native:'navigationTransition(.zoom)'},
  {id:'settings',via:'모든 탭의 오른쪽 위',title:'Settings',area:'settings',is:'next',say:'켜고 끄는 것은 여기서 바로. 자세한 것은 한 단계 안에.',kit:['GlassButton'],native:'List, insetGrouped'},
  {id:'account',via:'설정 맨 위 계정',title:'Account and folder',area:'settings',is:'next',say:'연결 계정, 폴더 위치, 저장 공간.',kit:['GlassButton'],native:'NavigationStack'},
  {id:'disconnect',via:'계정의 Disconnect',title:'Disconnect',area:'settings',is:'next',say:'무엇이 남고 무엇이 멈추는지 말한 뒤, 밀어서 확정한다.',kit:['GlassSlideToConfirm'],native:'DragGesture, sheet'},
  {id:'agents',via:'설정',title:'Agents',area:'settings',is:'next',say:'폴더를 읽는 에이전트와 웹으로 들어온 에이전트.',kit:['Switch'],native:'Toggle'},
  {id:'agent',via:'에이전트 이름',title:'Hand over the folder',area:'settings',is:'next',say:'에이전트마다 다른 연결 방법과 복사할 한 줄.',kit:['GlassActionButton'],native:'UIPasteboard'},
  {id:'pair',via:'Let an agent in, 알림',title:'Let an agent in',area:'settings',is:'next',say:'에이전트 화면의 번호를 보고 들인다.',kit:['GlassActionButton'],native:'sheet, presentationDetents'},
  {id:'collect',via:'설정',title:'Collect',area:'settings',is:'next',say:'이 iPhone이 모으는 것만. 누르면 켜지고 꺼진다.',kit:[],native:'LazyVGrid, Toggle'},
  {id:'macs',via:'Collect의 Your Mac',title:'Your Mac',area:'settings',is:'next',say:'Mac이 모으는 폴더. 여기서도 바꿀 수 있다.',kit:['Switch'],native:'Toggle'},
  {id:'gcal',via:'설정',title:'Google Calendar',area:'settings',is:'next',say:'보일 캘린더와 에이전트에게 보일지.',kit:['Switch'],native:'Toggle'},
  {id:'flows',via:'설정',title:'Shortcuts',area:'settings',is:'next',say:'무엇이 부르고 무엇을 하는지, 마지막으로 언제 됐는지.',kit:[],native:'AppShortcutsProvider'},
  {id:'flow',via:'Shortcuts의 줄',title:'One shortcut',area:'settings',is:'next',say:'한 번 할 설정과 지금 해 보기.',kit:['GlassActionButton'],native:'AppIntent, openURL'},
  {id:'sync',via:'설정',title:'Sync and offline',area:'settings',is:'next',say:'주기, 셀룰러, 오프라인 보관 기간.',kit:['GlassSelect','Switch'],native:'BGAppRefreshTask'},
  {id:'notifications',via:'설정',title:'Notifications',area:'settings',is:'next',say:'언제, 무엇을 알릴지. 시각은 바퀴를 돌려 정한다.',kit:['Switch','GlassDateReel'],native:'DatePicker(.wheel)'},
  {id:'widget',via:'설정',title:'Widget and look',area:'settings',is:'next',say:'위젯을 실물로 보며 내용과 색을 고른다.',kit:['GlassTabs','Switch'],native:'WidgetKit, AppIntent'},
  {id:'privacy',via:'설정',title:'Privacy',area:'settings',is:'next',say:'Dida가 볼 수 있는 것과 없는 것을 권한별로 편다.',kit:['GlassAccordion'],native:'DisclosureGroup'},
  {id:'about',via:'설정',title:'About',area:'settings',is:'next',say:'버전, 라이선스, 문제 알리기.',kit:[],native:'List'},
  {id:'home',via:'홈 화면, 잠금 화면',title:'Home Screen',area:'outside',is:'now',say:'위젯에서 원문까지 두 번.',kit:[],native:'WidgetKit, App Group'},
  {id:'shortcuts',via:'단축어 앱, Siri',title:'Shortcuts app',area:'outside',is:'next',say:'오늘 사진 확인은 이미 있다. 네 가지를 더한다.',kit:[],native:'AppShortcutsProvider'},
  {id:'share',via:'다른 앱의 공유 버튼',title:'Share sheet',area:'outside',is:'next',say:'누르면 저장된다. 쓸 것도 고를 것도 없다.',kit:['GlassButton'],native:'Share extension, App Group'}
]
export const areas={start:'시작',main:'매일 쓰는 화면',settings:'설정',outside:'앱 밖'}

// The same four conditions on every screen that reads from somewhere.
export const conditions=[['ready','정상'],['empty','빈 상태'],['loading','불러오는 중'],['error','오류'],['offline','오프라인']]
export const states=[
  {id:'photos',empty:'Photos you take today appear here',loading:'격자 자리 여섯 칸, 숫자는 그대로',error:'Couldn’t save 2 photos · Retry',offline:'저장은 되고 Waiting으로 남는다'},
  {id:'brief',empty:'Nothing saved yet · Pick today’s photos',loading:'지난번 브리프를 먼저 보여 주고 띠만 깜빡인다',error:'Couldn’t reach Drive · Try again',offline:'보관한 브리프와 저장 시각'},
  {id:'read',empty:'모은 것이 없으면 Read, Tiffin, Your AI가 나오지 않는다',loading:'해당 없음. 받은 브리프를 읽는다',error:'보관한 브리프를 읽는다',offline:'Offline 줄을 누르면 보관한 브리프가 열린다'},
  {id:'play',empty:'그날 모은 Tiffin 링크가 없으면 버튼이 드로어 대신 Tiffin을 연다',loading:'어두운 바닥이 먼저 나오고 작품이 차오른다',error:'This didn’t load · Try again',offline:'Offline 줄이 대신 나온다'},
  {id:'hand',empty:'해당 없음',loading:'해당 없음',error:'해당 없음',offline:'Offline 줄이 대신 나온다'},
  {id:'event',empty:'파일도 할 것도 없으면 시각과 장소만',loading:'지난번 일정을 먼저 보여 준다',error:'지난번 일정과 읽은 시각',offline:'보관한 45일. 체크는 연결되면 반영'},
  {id:'gcal',empty:'Show what’s ahead가 꺼진 목록',loading:'스위치가 그 자리에서 기다린다',error:'Google signed you out · Reconnect',offline:'바꿀 수 있고, 연결되면 적용'},
  {id:'flows',empty:'Not yet',loading:'해당 없음',error:'마지막 실행이 실패하면 시각 대신 Didn’t run',offline:'저장은 Waiting으로 남고 나머지는 그대로'},
  {id:'share',empty:'해당 없음',loading:'파일을 받는 동안 다람쥐가 들고 있다',error:'Not saved · Save',offline:'Saved to today. 연결되면 올라간다'},
  {id:'pair',empty:'기다리는 번호가 없으면 열리지 않는다',loading:'Letting in',error:'That number expired',offline:'Needs a connection'},
  {id:'library',empty:'Drop a file on your Mac to begin',loading:'날짜 제목과 줄 자리',error:'Couldn’t reach Drive · Try again',offline:'보관한 기간만, 경계선에 날짜 표시'},
  {id:'search',empty:'No matches',loading:'기기 결과가 먼저, Drive 결과는 합류',error:'기기 결과만 보여 준다',offline:'기기 결과만 보여 준다'},
  {id:'detail',empty:'해당 없음',loading:'카드 그림을 키워 쓰고 원본이 오면 바꾼다',error:'This file was moved or deleted in Drive',offline:'보관본이 있으면 연다. 없으면 버튼이 꺼진다'},
  {id:'account',empty:'Connect Google Drive',loading:'주소 자리 한 줄',error:'Google signed you out · Reconnect',offline:'마지막으로 확인한 상태'},
  {id:'agents',empty:'에이전트 네 개가 모두 꺼진 목록',loading:'스위치가 그 자리에서 기다린다',error:'Couldn’t check · Try again',offline:'바꿀 수 있고, 연결되면 적용'},
  {id:'home',empty:'0 Brief, 0 Photos와 다람쥐',loading:'마지막 타임라인',error:'마지막 타임라인',offline:'마지막 타임라인'}
]

// Open questions for the spec session. `pick` is the option this prototype uses.
export const decisions=[
  {id:'tabs',ask:'탭은 몇 개인가',see:'library',options:['Photos, Brief, Library','Photos, Brief (지금)','Library를 첫 탭으로'],why:'지금은 날짜를 모르면 찾을 길이 없다.'},
  {id:'settings',ask:'설정은 어디로 들어가나',see:'settings',options:['오른쪽 위 버튼','네 번째 탭'],why:'매일 쓰는 화면이 아니므로 탭 자리를 주지 않았다.'},
  {id:'previews',ask:'종류별 미리보기를 늘리나',see:'brief',options:['표, 소리, 코드, 묶음까지','PDF와 사진만 (지금)'],why:'지금은 사진, 영상, 링크, 노트를 뺀 모든 파일이 같은 문서 카드다.'},
  {id:'webloc',ask:'링크가 든 파일(.webloc, .url)은',see:null,options:['링크로 풀어서 저장','파일로 저장 (지금)'],why:'다람쥐는 Link 팻말을 들지만 저장은 Files로 간다. 두 규칙이 어긋난다.'},
  {id:'markdown',ask:'놓은 .md 파일은',see:null,options:['노트 카드로 본문을 보여 줌','문서 카드 (지금)'],why:'Mac은 Notes and links로 분류하는데 iPhone은 문서로 그린다.'},
  {id:'folder',ask:'폴더째 놓으면',see:null,options:['그 폴더를 지켜보며 새 파일을 모음 (지금)','안의 파일을 한 번에 받음'],why:'폴더 하나를 놓으면 그 자리부터 계속 모인다. 이미 든 파일은 보고 고른다.'},
  {id:'undo',ask:'놓은 뒤 되돌리기',see:null,options:['알림에서 Undo 5초','없음 (지금)'],why:'놓으면 곧바로 올라가므로, 잘못 놓았을 때 Drive까지 가야 한다.'},
  {id:'offline',ask:'오프라인 보관 기간',see:'sync',options:['30일','7일','60일'],why:'날짜 띠가 60일이므로 그 절반을 기본값으로 두었다.'},
  {id:'interval',ask:'iPhone 동기화 주기 표현',see:'sync',options:['“About every hour”처럼 대략','분 단위 선택'],why:'iOS는 백그라운드 새로고침 시각을 보장하지 않는다. 지킬 수 없는 숫자를 쓰지 않는다.'},
  {id:'agents',ask:'iPhone에서 에이전트 연결은',see:'agents',options:['폴더를 넘기는 방법과 한 줄 복사','앱 안에서 직접 로그인'],why:'파일은 본인 Drive에 있고, 각 에이전트는 자기 Drive 연결로 읽는다.'},
  {id:'share',ask:'iPhone에서 파일과 링크 넣기',see:'shortcuts',options:['공유 시트 확장을 만든다','사진만 (지금)'],why:'지금 iPhone은 사진만 넣을 수 있다. 링크와 PDF는 Mac에서만 된다.'},
  {id:'web',ask:'웹 로그인을 어디에 맡기나',see:null,options:['Dida 최소 Auth 서버, 로그인과 번호 승인 전용','서버 없이 한 시간마다 다시 로그인'],why:'정했다. 파일은 Drive로 바로 간다. 서버는 별도 세션에서 만든다.'},
  {id:'plan',ask:'준비할 것은 누가 쓰나',see:'event',options:['Mac의 에이전트, 없으면 파일만','iPhone 안의 모델도 함께'],why:'파일을 읽어야 쓸 수 있는 말이다. 근거 없이 지어낸 할 일은 없는 것보다 나쁘다.'},
  {id:'planShared',ask:'일정을 본인 Drive에도 두나',see:'gcal',options:['plan.json으로 제목과 시각만','기기에만 둔다'],why:'Drive에 있어야 Mac과 에이전트가 읽는다. 참석자와 메모는 넣지 않는다.'},
  {id:'audio',ask:'오디오 브리프를 만드나',see:null,options:['만들지 않고 그날 폴더를 넘긴다','짧은 음성 브리프를 직접 만든다'],why:'Gemini Notebook이 이미 잘한다. Dida는 거기에 넣을 재료를 정리한다.'},
  {id:'disconnect',ask:'연결 해제 확인',see:'disconnect',options:['밀어서 확정','버튼 두 개 대화상자'],why:'잘못 누르면 동기화가 멈춘다. 드문 일이라 한 번 더 손을 쓰게 했다.'}
]
