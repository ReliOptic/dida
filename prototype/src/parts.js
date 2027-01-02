// Every component that can be rated, screen by screen. `id` is what ratings are
// saved under, so it never changes. `at` finds the component on the live screen.
// `box` is its place on the capture of the real iPhone app, in points.
const L='LOCKED',I='IMPROVE-ONLY',O='OPEN'
export const locks=[[L,'잠금','손대지 않는다'],[I,'개선만','전후를 비교해 나을 때만 바꾼다'],[O,'자유','마음껏 바꾼다']]
const part=(id,name,at,file,rec,why,more)=>({id,name,at,file,rec,why,...more})
const same=id=>({same:id})

const mac=[
  {id:'idle',title:'다람쥐와 한 줄',parts:[
    part('mac-squirrel','다람쥐 모습','#squirrel','app/animate.js, app/stage.js',L,'처음부터 지켜 온 얼굴이다'),
    part('mac-idle','쉬는 동작','#squirrel','app/animate.js durationOf',I,'동작은 좋고 가짓수는 늘 수 있다',{play:'idle',spot:.2}),
    part('mac-catch','파일을 받는 모습','#squirrel','app/drop.js',L,'드롭은 다람쥐가 먼저 받는다',{play:'drop',spot:.44}),
    part('mac-sign','종류 팻말','#squirrel','app/sign.js paintSign',I,'여러 종류일 때 읽는 시간이 짧다',{play:'mixed',spot:.6}),
    part('mac-react','종류별 반응','#squirrel','app/sign.js reactionTo',O,'새로 넣었고 아직 확정하지 않았다',{play:'paper',spot:.76}),
    part('mac-notice','저장 알림','#notice','app/main.js message',I,'짧고 잘 보인다. 되돌리기가 없다',{play:'drop',until:'notice'}),
    part('mac-prompt','발밑 한 줄','#prompt','app/index.html #prompt',L,'다람쥐만 있을 때 말을 거는 자리다')]},
  {id:'board',title:'메뉴판',parts:[
    part('mac-glass','유리 판','#box','app/style.css #box, desktop/glass.mm',L,'AppKit 유리 재질을 지킨다',{spot:.03}),
    part('mac-tail','말풍선 꼬리','.tail','app/panel.js',L,'늘 가슴을 가리키도록 맞춰 두었다'),
    part('mac-title','제목과 날짜','header .title','app/main.js render',I,'또렷하다. 날짜가 작다'),
    part('mac-add','더하기 버튼','#add','app/index.html #add',I,'자리는 좋고 모양은 다듬을 만하다'),
    part('mac-more','더 보기 버튼','#more','app/index.html #more',I,'더하기 버튼과 한 벌이다'),
    part('mac-today','오늘 숫자','#readBrief','app/main.js renderHome',L,'한눈에 읽힌다'),
    part('mac-week','7일 막대','#week','app/main.js renderWeek',I,'눌러서 그날로 간다는 티가 적다'),
    part('mac-shelf','Library 제목','#shelf','app/main.js renderHome',O,'정리 버튼과 자리를 나눠 쓴다'),
    part('mac-files','파일 줄','#files','app/main.js renderHome',I,'최근 파일이 그림으로 먼저 보인다'),
    part('mac-drive','동기화 고리','#sync','app/main.js renderSync',I,'고리 하나로 상태가 읽히고 누르면 바로 맞춘다')]},
  {id:'add',title:'더하기',parts:[
    part('mac-add-menu','놓고 고르는 자리','#pick','app/index.html #adding',I,'놓고, 붙이고, 폴더에서 고른다'),
    part('mac-link','링크와 메모 칸','#paste','app/index.html #paste',O,'칸 하나가 링크와 메모를 알아서 가른다'),
    part('mac-add-places','이 Mac의 폴더','#places','app/main.js renderPlaces',I,'폴더가 안에 든 것과 함께 보인다'),
    part('mac-con-kind','서비스 고르기','#services','app/main.js renderPlaces',O,'로고를 바로 누른다')]},
  {id:'place',title:'로컬 폴더 하나',parts:[
    part('mac-place-keep','새 파일 지켜보기','#placeBar','app/index.html #placeBar',I,'스위치 하나로 이 폴더가 계속 모인다'),
    part('mac-place-files','폴더 안 파일','#placeFiles','app/main.js openPlace',I,'보고 골라서 담는다')]},
  {id:'more',title:'더 보기 메뉴',parts:[part('mac-more-menu','더 보기 메뉴','#moreMenu','app/index.html #moreMenu',I,'설정과 종료가 섞여 있다')]},
  {id:'empty',title:'빈 보관함',parts:[part('mac-dropzone','놓는 자리 안내','#dropzone','app/index.html #dropzone',O,'다람쥐가 받으므로 없어도 된다')]},
  {id:'loose',title:'Drive 연결 전 메뉴판',parts:[
    part('mac-sort','정리 버튼','#sort','app/main.js renderHome',O,'Drive를 연결하면 쓸 일이 없다'),
    part('mac-connect','Drive 연결 버튼','#sync','app/main.js renderSync',I,'할 일이 하나로 모인다')]},
  {id:'repair',title:'연결이 끊겼을 때',parts:[part('mac-repair','연결 오류 줄','#repair','app/main.js renderHome',I,'누르면 바로 고치는 곳으로 간다')]},
  {id:'brief',title:'일일 브리프',parts:[
    part('mac-brief-day','날짜 이동','#brief .rhythm .between','app/main.js moveDay',I,'키보드로도 움직인다'),
    part('mac-brief-sum','하루 요약','#briefSummary','app/main.js renderBrief',I,'한 줄이 알맞다'),
    part('mac-brief-rows','브리프 목록','#briefRows','app/main.js renderBrief',I,'미리보기가 없어 이름만 남는다'),
    part('mac-brief-save','브리프 저장 버튼','#saveReport','app/main.js renderBrief',O,'자동 저장이 있어 쓸 일이 적다')]},
  {id:'waiting',title:'대화, 기다리는 중',parts:[
    part('mac-talk-asked','내가 한 말','header .title','app/conversation.js add',O,'이번에 새로 만들었다'),
    part('mac-talk-wait','기다리는 도토리','.turn:last-child .thinking','app/conversation.js add',O,'이번에 새로 만들었다'),
    part('mac-talk-stop','멈춤 버튼','#promptSend','app/main.js offer',O,'이번에 새로 만들었다')]},
  {id:'thinking',title:'대화, 답이 나오는 중',parts:[part('mac-talk-stream','흘러나오는 답','.turn:last-child .part','app/answer.js',O,'이번에 새로 만들었다',{play:'stream'})]},
  {id:'talk',title:'대화, 되물을 때',parts:[
    part('mac-talk-choices','눌러서 고르기','.choices','app/conversation.js finish',O,'이번에 새로 만들었다'),
    part('mac-talk-end','대화 끝내기','#endTalk','app/main.js end',O,'이번에 새로 만들었다'),
    part('mac-talk-field','풍선 안 입력줄','#composer','app/index.html #composer',I,'답과 입력이 한 덩어리다')]},
  {id:'due',title:'대화, 숫자와 파일로 답할 때',parts:[
    part('mac-talk-result','답으로 나온 파일','.turn .things','app/answer.js Items',O,'이번에 새로 만들었다'),
    part('mac-part-figure','큰 답 하나','.turn .figure','app/answer.js Figure',O,'문장 대신 답만 크게 보인다')]},
  {id:'draft',title:'대화, 초안과 할 일',parts:[
    part('mac-part-draft','초안 종이','.turn .draft','app/answer.js Draft',O,'바로 복사하고 보관한다'),
    part('mac-part-steps','할 일 줄','.turn .steps','app/answer.js Steps',O,'하나씩 지워 간다')]},
  {id:'parts',title:'대화, 막대와 날짜',parts:[
    part('mac-part-bars','비교 막대','.turn .bars','app/answer.js Bars',O,'금액을 길이로 견준다'),
    part('mac-part-days','날짜 줄','.turn .days','app/answer.js Days',O,'언제인지가 먼저 보인다')]},
  {id:'peek',title:'대화, 결과를 펼쳤을 때',parts:[part('mac-talk-peek','답 안에서 펼친 결과','.turn .peek:not([hidden])','app/answer.js peek',O,'이번에 새로 만들었다')]},
  {id:'failed',title:'대화, 멈추거나 실패했을 때',parts:[
    part('mac-talk-stopped','멈춘 답','.turn.stopped','app/conversation.js stop',O,'이번에 새로 만들었다'),
    part('mac-talk-failed','받지 못한 답','.turn.failed','app/conversation.js fail',O,'이번에 새로 만들었다')]},
  {id:'news',title:'못 본 답이 있을 때',parts:[part('mac-talk-news','새 답 점','#prompt','app/style.css #prompt[data-news]',O,'이번에 새로 만들었다')]},
  {id:'settings',title:'설정',parts:[
    part('mac-set-back','뒤로 가기','#back','app/main.js back',I,'모든 안쪽 화면이 함께 쓴다'),
    part('mac-set-list','설정 타일','#panes','app/index.html #panes',I,'로고와 모양으로 지금 값이 보인다'),
    part('mac-set-login','로그인할 때 열기','#loginSetting','app/main.js loginSetting',I,'스위치 하나로 끝난다')]},
  {id:'drive',title:'저장 위치',parts:[
    part('mac-store-card','저장 위치 카드','#drive .card','app/main.js renderStorage',I,'어디에 있는지 한눈에 보인다'),
    part('mac-store-rows','Drive 동작 목록','#drive .group','app/main.js renderStorage',I,'필요한 것만 나온다')]},
  {id:'local',title:'저장 위치, Drive 연결 전',parts:[
    part('mac-store-filing','정리 방식 고르기','#filingOptions','app/main.js renderStorage',O,'날짜별 정리 하나로 줄일 수 있다'),
    part('mac-store-login','Google Drive 연결','#googleLogin','app/main.js renderStorage',I,'브라우저에서 한 번에 끝난다'),
    part('mac-store-folder','폴더에 보관','#chooseFolder','app/main.js renderStorage',I,'Drive 없이도 쓸 수 있다')]},
  {id:'account',title:'계정',parts:[
    part('mac-acc-card','계정 카드','#account .card','app/index.html #account',I,'끊으면 무엇이 남는지 말해 준다'),
    part('mac-acc-again','다시 연결','#reconnect','app/index.html #reconnect',I,'브라우저에서 한 번에 끝난다'),
    part('mac-acc-off','연결 끊기','#disconnect','app/index.html #disconnect',O,'한 번 누르면 바로 끊긴다')]},
  {id:'appearance',title:'크기와 투명도',parts:[
    part('mac-look-pet','다람쥐 크기·투명도','#appearance fieldset:nth-of-type(1)','app/panel.js bindAppearance',L,'따로 조절하는 기능을 지키기로 했다'),
    part('mac-look-board','메뉴판 크기·투명도','#appearance fieldset:nth-of-type(2)','app/panel.js bindAppearance',L,'따로 조절하는 기능을 지키기로 했다'),
    part('mac-look-reset','기본값으로','#resetAppearance','app/index.html #resetAppearance',I,'되돌릴 길이 하나면 된다')]},
  {id:'character',title:'다람쥐 성격',parts:[
    part('mac-char-set','움직임 정하기','#behavior .group','app/index.html #behavior',I,'세 가지면 충분하다'),
    part('mac-char-play','동작 미리 보기','#behavior .between','app/main.js #play',O,'고르고 누르는 두 단계가 번거롭다')]},
  {id:'schedule',title:'브리프 시각',parts:[part('mac-sched','저장 시각','#schedule .group','app/index.html #schedule',I,'두 줄로 끝난다')]},
  {id:'agents',title:'에이전트',parts:[
    part('mac-ag-list','답하는 에이전트','#agentRows','app/main.js renderAgents',I,'로고로 고르고 상태가 한 줄에 있다'),
    part('mac-ag-can','허락 스위치','#agents .group:nth-of-type(2)','app/index.html #agents',I,'허락 범위가 분명하다')]},
  {id:'sources',title:'자동 수집',parts:[
    part('mac-src-state','수집 상태','#collectionState','app/main.js renderSources',I,'몇 곳을 보는지 바로 안다'),
    part('mac-src-list','수집하는 곳','#connectionsList','app/main.js renderSources',I,'상태 문구가 짧다'),
    part('mac-src-add','수집할 곳 더하기','#another','app/index.html #another',I,'자리가 알맞다')]},
  {id:'source',title:'수집하는 곳 하나',parts:[
    part('mac-one-card','수집하는 곳 카드','#connection .card','app/main.js renderConnection',I,'이름과 상태만 있다'),
    part('mac-one-on','켜고 끄기','#connection label.row','app/main.js #sourceActive',I,'스위치 하나로 끝난다'),
    part('mac-one-off','수집 끊기','#removeSource','app/index.html #removeSource',O,'확인 없이 바로 끊긴다')]},
  {id:'connect',title:'수집할 곳 고르기',parts:[
    part('mac-con-opts','모을 파일과 범위','#watchFolder','app/index.html #watchFolder',O,'물어보는 것이 많다'),
    part('mac-con-go','폴더 고르기 버튼','#addConnection','app/index.html #addConnection',I,'할 일을 그대로 말한다')]},
  {id:'token',title:'Notion과 Slack 연결',parts:[part('mac-con-token','링크와 접근 키 칸','#sourceToken','app/main.js renderSourceForm',O,'접근 키를 직접 구해 와야 한다')]},
  {id:'folder',title:'새 폴더',parts:[part('mac-folder','폴더 만들기','#make','app/index.html #make',O,'날짜별 정리와 겹친다')]}
]


const phoneNow=[
  {id:'welcome',title:'첫 화면',real:'welcome',parts:[
    part('ios-hello-pet','큰 다람쥐','[data-part=hello-pet]','ios/Dida/Screens.swift welcome',L,'첫인상을 맡는다',{box:[97,196,228,400]}),
    part('ios-hello-line','첫 문장','[data-part=hello-line]','ios/Dida/Screens.swift welcome',I,'무엇을 하는 앱인지 한 줄로 말한다',{box:[16,591,370,104]}),
    part('ios-hello-go','사진 허용 버튼','[data-part=hello-go]','ios/Dida/Screens.swift ActionBar',I,'할 일이 하나뿐이다',{box:[20,715,362,60]})]},
  {id:'photos',title:'사진',real:'photos',parts:[
    part('ios-bg','배경','[data-part=bg]','ios/Dida/Style.swift Ambient',I,'숲의 색이 은은하게 남는다',{box:[0,0,402,60]}),
    part('ios-count','큰 숫자','[data-part=count]','ios/Dida/Screens.swift Stage',L,'멀리서도 읽힌다',{box:[24,121,96,42]}),
    part('ios-pet','선반 위 다람쥐','[data-part=pet]','ios/Dida/Style.swift Squirrel',L,'디다의 얼굴이다',{box:[198,65,70,119]}),
    part('ios-menu','설정 버튼','[data-part=menu]','ios/Dida/Screens.swift Corner',O,'설정 화면 제안과 함께 정해야 한다',{box:[337,66,44,44]}),
    part('ios-sync','동기화 고리','[data-part=sync]','ios/Dida/Screens.swift SyncButton',I,'고리 하나로 상태가 읽히고 누르면 바로 맞춘다',{box:[286,66,44,44]}),
    part('ios-ledge','날짜 선반','[data-part=ledge]','ios/Dida/Screens.swift review',I,'유리 재질과 높이가 알맞다',{box:[16,180,370,57]}),
    part('ios-all','모두 고르기','[data-part=all]','ios/Dida/Screens.swift review',I,'손 한 번으로 바뀐다',{box:[283,187,84,44]}),
    part('ios-tile','사진 타일','.card','ios/Dida/Photos.swift Tile',I,'사진이 주인공이다',{box:[16,249,179,239]}),
    part('ios-check','고름 표시','.card>span','ios/Dida/Photos.swift Tile',I,'또렷하다. 사진을 조금 가린다',{box:[345,448,32,32],nudge:-8}),
    part('ios-banner','Drive 연결 줄','[data-part=banner]','ios/Dida/Screens.swift DriveBanner',I,'지금 필요한 말만 한다',{box:[16,731,370,51]}),
    part('ios-tabs','탭바','[aria-label=Tabs]','ios/Dida/Style.swift quietTabBar',O,'탭 수를 아직 정하지 않았다',{box:[107,790,188,62]})]},
  {id:'save',title:'사진, 연결한 뒤',parts:[
    part('ios-save','사진 저장 버튼','[data-part=save]','ios/Dida/Screens.swift ActionBar',I,'개수가 그대로 글자에 나온다')]},
  {id:'brief',title:'브리프',real:'brief',parts:[
    part('ios-day','날짜 제목','[data-part=day]','ios/Dida/Brief.swift BriefScreen',I,'누르면 그 자리에서 한 달로 펼쳐진다',{box:[24,84,132,34]}),
    same('ios-count'),same('ios-pet'),same('ios-menu'),same('ios-sync'),
    part('ios-strip','날짜 띠','[data-part=strip]','ios/Dida/Brief.swift DayStrip',L,'넘기는 동안 몇 월인지 늘 보인다',{box:[16,180,370,100]}),
    part('ios-card-photo','사진 카드','[data-look=photo]','ios/Dida/Brief.swift picture',I,'크고 시원하다',{box:[16,292,370,188]}),
    part('ios-card-doc','문서 카드','[data-look=document]','ios/Dida/Brief.swift paper',I,'첫 쪽이 보인다. 나머지 종류는 비어 있다',{box:[16,493,179,179]}),
    part('ios-card-link','링크 카드','[data-look=link]','ios/Dida/Brief.swift site',I,'주소와 그림이 함께 나온다',{box:[207,493,179,179]}),
    part('ios-card-note','노트 카드','[data-look=note]','ios/Dida/Brief.swift note',I,'본문이 바로 읽힌다'),
    part('ios-card-video','영상 카드','[data-look=video]','ios/Dida/Brief.swift picture',I,'사진과 같은 틀이라 가볍다'),
    same('ios-tabs')]},
  {id:'empty',title:'빈 날',real:'empty',parts:[
    part('ios-empty','빈 날 안내','[data-part=empty]','ios/Dida/Brief.swift EmptyDay',I,'돌아갈 길이 하나 있다',{box:[16,292,370,148]})]},
  {id:'earlier',title:'예전 브리프',parts:[part('ios-earlier','예전 브리프 카드','[data-part=earlier]','ios/Dida/Brief.swift earlier',O,'예전 Mac 버전이 남긴 글만 보여 준다')]},
  {id:'status',title:'알려 줄 말이 있을 때',parts:[part('ios-status','알림 알약','[data-part=status]','ios/Dida/Screens.swift StatusPill',I,'잠깐 보이고 사라진다')]},
  {id:'calendar',title:'달력',real:'calendar',parts:[part('ios-calendar','펼친 달력','[data-part=month]','ios/Dida/Brief.swift MonthGrid',I,'제자리에서 펼쳐지고 점이 그대로 이어진다',{box:[16,180,370,350]})]},
  {id:'menu',title:'설정 풍선',real:'menu',parts:[part('ios-menu-list','설정 풍선','[data-part=prefs]','ios/Dida/Screens.swift Preferences',O,'버튼에서 열리고 켠 것은 채워진다',{box:[81,123,310,182]})]},
  {id:'home',title:'홈 화면 위젯',real:'home',parts:[
    part('ios-widget','위젯 판','[data-part=widget]','ios/DidaWidget/DidaWidget.swift',I,'홈 화면에서 디다를 알아본다',{box:[27,90,348,164],spot:.9}),
    part('ios-widget-n','위젯 숫자 둘','[data-part=widget-n]','ios/DidaWidget/DidaWidget.swift',I,'각각 다른 화면으로 간다',{box:[40,104,120,36]}),
    part('ios-widget-links','위젯 원문 줄','[data-part=widget-links]','ios/DidaWidget/DidaWidget.swift',L,'두 번 눌러 원문까지 가는 약속이다',{box:[40,162,186,76]})]}
]

const n=(id,name,at,rec,why,more)=>part('new-'+id,name,at,'',rec,why,more)
const phoneNext=[
  {id:'connect',title:'Drive 연결',parts:[n('tree','날짜별 묶음','[data-part=days]',I,'무엇이 생기는지 모양으로 안다'),n('connect','연결 버튼과 나중에','.device .screen>button, .screen>[data-slot], .screen button',I,'건너뛸 수 있다')]},
  {id:'photos',title:'사진',parts:[n('gear','설정 버튼','[data-part=menu]',O,'점 셋을 대신한다'),n('tabs','탭 셋','[aria-label=Tabs]',O,'Library 탭이 늘어난다'),n('merge','물방울 저장 버튼','[data-part=save]',I,'저장이 끝난 것을 모양으로 안다')]},
  {id:'brief',title:'오늘과 일정',parts:[n('plan','오늘 일정','[data-part=plan]',O,'다음 일정이 먼저 펼쳐지고 맞는 파일이 옆에 있다'),n('exits','읽기, Tiffin, 내 AI','[data-part=exits]',O,'상태 줄 자리에 바로 쓰는 버튼이 온다'),n('hero-tight','낮춘 첫머리','[data-part=stage]',O,'일정과 카드가 더 위로 올라온다')]},
  {id:'read',title:'브리프 읽기',parts:[n('read','이어 읽는 하루','[data-part=read]',O,'열지 않고도 내용을 안다')]},
  {id:'play',title:'Tiffin 드로어',parts:[n('play','바로 재생되는 드로어','[data-part=work]',O,'앱을 떠나지 않고 본다')]},
  {id:'hand',title:'내 AI에 넘기기',parts:[n('hand','넘길 글 미리 보기','[data-part=hand-text]',O,'무엇이 나가는지 보인다')]},
  {id:'ahead',title:'앞날',parts:[n('ahead','옅은 날짜 띠','[data-part=strip]',O,'멀수록 옅어진다')]},
  {id:'event',title:'일정 하나',parts:[n('ev-todo','가기 전에','[data-group=Before]',O,'할 것만 짧게'),n('ev-ready','준비된 파일','[data-group=Ready]',O,'저장해 둔 것이 따라온다')]},
  {id:'library',title:'라이브러리',parts:[n('lib-papers','문서 선반','[data-part=papers]',O,'모은 문서가 첫 쪽 그대로 보인다'),n('lib-search','돋보기','[aria-label=Search]',I,'날짜를 몰라도 찾는다'),n('lib-kinds','종류 탭','[aria-label=Type]',I,'렌즈가 미끄러진다'),n('lib-filter','필터 버튼','[aria-label^=Filter]',I,'켜지면 색이 바뀐다'),n('lib-list','날짜별 목록','.scroll section .group',I,'작은 그림으로 구분한다')]},
  {id:'search',title:'검색',parts:[n('search','물방울 검색','[data-part=search]',I,'갈래가 돋아난다')]},
  {id:'filter',title:'필터',parts:[n('when','기간','[aria-label=When]',I,'세 가지면 충분하다'),n('from','출처','[role=dialog] .group',O,'다섯 줄이 길다'),n('show','결과 보기 버튼','[role=dialog] .mt-6',I,'몇 개인지 먼저 보인다')]},
  {id:'detail',title:'자료 하나',parts:[n('hero','커지는 그림','[data-part=hero]',I,'끌어내려 닫는다'),n('facts','자료 정보','dl.group',I,'네 줄로 끝난다'),n('acts','열기와 공유','[data-part=acts]',I,'엄지가 닿는 자리다')]},
  {id:'settings',title:'설정',parts:[n('set-acc','Drive 타일','[data-group=Drive]',I,'상태가 한 줄에 보인다'),n('set-files','내 파일 묶음','[data-group="Your files"]',I,'로고를 누르면 바로 켜지고 꺼진다'),n('set-phone','이 iPhone 묶음','[data-group="This iPhone"]',I,'지금 값이 보인다'),n('set-dida','Dida 묶음','[data-group=Dida]',O,'자주 쓰지 않는다')]},
  {id:'account',title:'계정과 폴더',parts:[n('acc-drive','계정 상태','[data-group="Google Drive"]',I,'끊기면 고치는 줄이 나온다'),n('acc-folder','폴더와 용량','[data-group=Folder]',I,'볼 수 있는 범위를 말해 준다'),n('acc-off','연결 끊기 줄','.group:has(.text-warn.justify-center)',I,'맨 아래 혼자 있다')]},
  {id:'disconnect',title:'연결 끊기',parts:[n('off-what','남는 것과 멈추는 것','[role=dialog] .group',I,'네 줄로 안심시킨다'),n('off-slide','밀어서 끊기','[role=dialog] .pt-6',I,'실수로 끊기지 않는다')]},
  {id:'agents',title:'에이전트',parts:[n('ag-who','폴더를 읽는 에이전트','[data-group="Who reads your folder"]',I,'네 줄로 비교된다'),n('ag-web','웹으로 들어온 에이전트','[data-group="Signed in on the web"]',O,'누가 들어와 있는지 보이고 바로 내보낸다')]},
  {id:'pair',title:'에이전트 들이기',parts:[n('pair','번호 맞추기','[data-part=pair]',O,'비밀번호를 건네지 않는다')]},
  {id:'collect',title:'모으기',parts:[n('col-phone','이 iPhone','[data-group="This iPhone"]',O,'이 기기 것만 앞에 있다')]},
  {id:'macs',title:'내 Mac',parts:[n('ag-src','자동 수집 스위치','[data-group="Collects while awake"]',O,'Mac이 켜져야 반영된다')]},
  {id:'gcal',title:'Google Calendar',parts:[n('gcal','캘린더 고르기','[data-group=Calendars]',O,'보일 것만 켠다')]},
  {id:'flows',title:'단축어 설정',parts:[n('flows','부르는 것과 하는 일','.scroll .flex-col',O,'그림 한 줄로 이어진다')]},
  {id:'flow',title:'단축어 하나',parts:[n('flow-set','한 번 할 설정','[data-group="Set up once"]',O,'앱이 대신 못 하는 일만 남는다'),n('flow-try','지금 해 보기','[data-part=flow-acts]',O,'되는지 바로 안다')]},
  {id:'agent',title:'폴더 넘기기',parts:[n('ag-use','에이전트 켜기','.sw',I,'스위치 하나다'),n('ag-steps','두 단계 안내','[data-group="Hand over the folder"]',O,'앱 밖에서 할 일이 남는다'),n('ag-copy','한 줄 복사','.scroll>.pt-6',I,'복사됐는지 버튼이 알려 준다')]},
  {id:'sync',title:'동기화',parts:[n('sync-now','지금 상태','[data-group=Now]',I,'기다리는 개수가 보인다'),n('sync-often','주기와 보관','.scroll>.flex-col',O,'기간을 아직 정하지 않았다')]},
  {id:'notifications',title:'알림',parts:[n('ntf-what','알림 세 가지','[data-group="Tell me when"]',I,'셋이면 충분하다'),n('ntf-reel','시각 바퀴','.reel',I,'굴리는 맛이 있다')]},
  {id:'widget',title:'위젯 꾸미기',parts:[n('wd-see','위젯 미리 보기','.bg-well.rounded-3xl',I,'바꾸는 즉시 보인다'),n('wd-show','보여 줄 것','[aria-label=Shows]',I,'세 가지로 끝난다'),n('wd-color','색','[aria-label=Color]',O,'세 색을 아직 고르는 중이다'),n('wd-feel','진동 스위치','[data-group=Feel]',I,'스위치 하나다')]},
  {id:'privacy',title:'개인정보',parts:[n('prv','권한별 설명','.scroll>.pt-4',I,'궁금한 것만 편다')]},
  {id:'about',title:'앱 정보',parts:[n('abt-pet','다람쥐와 버전','.scroll>.items-center',I,'다람쥐가 한 번 더 나온다'),n('abt-more','문제 알리기','[data-group=More]',I,'두 줄이면 된다')]},
  {id:'shortcuts',title:'단축어',parts:[n('short','단축어 타일','.grid',I,'말로도 부른다')]},
  {id:'share',title:'공유 시트',parts:[n('share','저장된 순간','[data-part=share]',O,'묻지 않고 저장한다')]}
]
phoneNext[0].parts[1].at='[data-part=connect]'

const byId={}
export const groups=[['mac','Mac 앱',mac,true],['now','iPhone 앱',phoneNow,true],['next','iPhone 제안',phoneNext,false]].map(([id,title,screens,inApp])=>{
  for(const s of screens)for(const p of s.parts)if(!p.same)byId[p.id]=Object.assign(p,{group:id,inApp,screen:s.id,where:title+' · '+s.title})
  return {id,title,inApp,screens:screens.map(s=>({...s,parts:s.parts.map(p=>p.same?byId[p.same]:p)}))}
})
export const all=Object.values(byId)

