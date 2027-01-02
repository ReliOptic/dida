# Dida 스펙 시드

시제품(`prototype/`)이 제품 함수와 실제 파일로 계산한 표입니다. `npm run spec`으로 다시 만듭니다. 손으로 고치지 마세요.

## Dida를 쓰는 이유

오디오 브리프로 겨루지 않는다. Dida는 어떤 AI든 읽을 수 있는 하루치 폴더를 만들고, 그 폴더를 오늘 일정 옆에 놓는다.

| 견주는 것 | 그쪽이 잘하는 일 | Dida가 대신 맡는 일 | 확인하는 법 |
|---|---|---|---|
| Gemini Notebook (옛 NotebookLM) | 고른 자료를 깊이 읽고 오디오와 영상으로 설명한다 | 자료를 고르기 전 단계. 놓거나 공유하면 날짜 폴더에 정리되고 노트북을 만들 필요가 없다 | 저장에 드는 손동작 1번, 묻는 말 0개 |
| Gemini Daily Brief | Google 안의 메일과 일정으로 아침 요약을 만든다 | 내 Mac과 iPhone에서 직접 남긴 것이 재료다. 요약에서 원본까지 두 번에 간다 | 일정을 눌러 관련 파일이 열리기까지 2번 |
| Google Drive | 아무 파일이나 보관한다 | 날짜와 중복을 알아서 처리하고, 다가오는 일정에 맞는 파일을 꺼내 놓는다 | 다음 일정 중 파일이 붙은 비율을 잰다 |
| 한 회사의 에이전트 | 그 서비스 안에서 일한다 | 폴더가 본인 Drive에 있어 Claude, ChatGPT, Gemini, Muse, Pickle을 바꿔도 남는다 | 에이전트를 바꾼 뒤 옮길 파일 0개 |

## 어디서 무엇이 되나

화면은 하나이고 웹이 기본이다. Mac 앱은 같은 화면을 앱 안에 담아 열고, 뒤에서 도는 일을 더한다. 원격 페이지를 Mac 기능에 연결하지 않는다.

| 할 일 | 웹 | Mac 앱 | iPhone | 상태 |
|---|---|---|---|---|
| 파일과 링크 저장 | 파일 고르기, 끌어 놓기, 붙여넣기 | 다람쥐에 놓기 | 사진, 공유 시트 | Mac 있음, 웹과 공유 시트 제안 |
| 하루 보기, 찾기, 원본 열기 | 됨 | 됨, Finder에서도 | 됨 | 웹 제안 |
| 일정과 준비할 것 | 됨 | 됨 | 됨 | 제안 |
| 에이전트에게 묻기 | 안 됨. 쓰는 에이전트가 이 페이지로 들어온다 | 됨. 본인 계정의 에이전트를 뒤에서 실행 | 폴더 넘기기 | Mac 있음 |
| 폴더 지켜보기, 밤 브리프 | 안 됨 | 앱이 켜져 있는 동안 | 안 됨 | Mac 있음 |
| 바탕 화면의 다람쥐 | 페이지 안에만 | 모든 창 위 | 위젯 | Mac 있음 |
| 오프라인 | 마지막으로 연 하루만 읽기 | 모두 됨, 연결되면 올림 | 보관 기간만 | Mac 있음 |

## 웹을 만드는 방법

제품의 app/에는 window.mac이 없을 때 도는 브라우저 모드가 이미 있다. 새로 짓지 않고 그 경계를 정리한다.

| 항목 | 정한 것 |
|---|---|
| 코드 | app/ 한 벌. 화면은 host 하나만 부르고 window.mac을 직접 보지 않는다 |
| host의 함수 | status, add, link, find, open, undo, plan, watch?, ask?, reveal? 물음표는 Mac에만 있고, 없으면 그 버튼을 만들지 않는다 |
| Mac 앱 | 빌드에 담긴 사본을 연다. preload는 이 로컬 페이지에만 붙고 다른 주소로는 이동하지 않는다 |
| 주소 | /?day=2027-01-02, /?q=lease. 새로 고치거나 주소를 보내도 같은 화면이 나온다 |
| 폭 | 400px부터. 720px보다 좁으면 한 줄로 쌓인다 |
| 업로드 | 브라우저에서 SHA-256을 계산해 같은 것을 먼저 찾고, 없으면 이어 올리기로 Drive에 바로 보낸다. 서버는 파일 내용을 받지 않는다 |

## 로그인

Dida 최소 Auth 서버는 로그인과 번호 승인만 맡는다. 파일은 이 서버를 거치지 않고 Drive로 바로 간다. 웹, Mac, iPhone의 OAuth 클라이언트는 같은 Google Cloud 프로젝트에 둔다. drive.file은 프로젝트가 다르면 서로의 파일을 볼 수 없다.

| 어디서 | 방법 | 토큰이 있는 곳 | 끊는 법 |
|---|---|---|---|
| Mac | 시스템 브라우저, http://127.0.0.1 loopback, PKCE | 키체인 | 설정의 Disconnect |
| iPhone | GoogleSignIn | 키체인 | 계정의 Disconnect |
| 웹, 사람 | Google 인증 코드 방식. 결과는 최소 Auth 서버로 | 새로 고침 토큰은 Dida 최소 Auth 서버에 암호화해서, 브라우저에는 HttpOnly, Secure, SameSite=Lax 쿠키만 | Sign out, 30일 미사용 |
| 웹, 에이전트 | 아래의 번호 승인. 에이전트 화면에 Google 비밀번호를 쓰지 않는다 | 에이전트 전용 쿠키. Google 토큰은 주지 않는다 | iPhone의 Agents에서 Sign out, 7일 미사용 |
| Tiffin | 바꾸지 않는다. Tiffin 금고의 토큰을 웹 로그인에 쓰거나 밖으로 내보내지 않는다 | Tiffin | 해당 없음 |

## 에이전트가 웹으로 들어오는 순서

Muse와 Pickle은 클라우드의 브라우저로 들어온다. 그 브라우저의 Google 로그인은 막힐 수 있어 번호 승인을 기본 길로 둔다.

| 순서 | 화면 | 규칙 |
|---|---|---|
| 1 | 에이전트가 웹에서 Use your iPhone을 누르면 네 자리 번호가 나온다 | 번호는 2분 동안 한 번만 쓴다. 다섯 번 틀리면 새로 시작한다 |
| 2 | iPhone에 같은 번호와 함께 이름, 브라우저, 대략의 위치가 뜬다 | 사람이 누르기 전에는 들어오지 못한다. 알림만으로 승인하지 않는다 |
| 3 | 에이전트 화면이 오늘로 바뀐다 | 읽기, 찾기, 오늘에 넣기만 된다. 지우기, 설정, 연결, 로그아웃은 서버가 거절한다 |
| 4 | 넣은 파일에 didaSource로 에이전트 이름이 남는다 | iPhone의 Filter에서는 The web에 든다 |
| 5 | Agents에 마지막 사용 시각이 보인다 | Sign out 뒤 첫 요청부터 막힌다 |

## 에이전트가 쓸 수 있는 화면의 조건

사람용 화면과 에이전트용 화면을 나누지 않는다. 키보드와 화면 낭독기로 되는 것은 에이전트도 된다.

| 조건 | 이유 |
|---|---|
| 끌어 놓기로 되는 일은 input type=file로도 된다 | 원격 브라우저는 Finder에서 끌어 올 수 없다 |
| 버튼과 입력칸은 모두 이름이 있는 HTML 요소다 | 그림을 읽지 않고 이름으로 찾는다 |
| 결과는 role=status 한 곳에 글로 나온다 | 저장됐는지 확인하고 다음으로 간다 |
| 마우스를 올려야만 보이는 것이 없다 | 보이지 않으면 누르지 못한다 |
| 파일 내용은 자료일 뿐이고 페이지의 지시가 될 수 없다 | 저장된 글이 에이전트에게 명령하는 일을 막는다. 권한을 읽기와 넣기로 좁힌 까닭이다 |
| WebMCP 도구는 뒤로 미룬다 | Chrome에서 시험 중이다. 위 조건만으로 먼저 된다 |

## iPhone이 모으는 것

Collect의 첫 화면은 이 iPhone 것만 보인다. Mac의 세 스위치는 Your Mac 안에 있다.

| 이름 | 어떻게 | 권한 | 실패하면 | 상태 |
|---|---|---|---|---|
| Photos | 오늘 찍은 사진을 보여 주고 사람이 고른다 | 사진, 전체 또는 일부 | 일부만 허용이면 허용한 사진만 | 있음 |
| Screenshots | PHAsset의 mediaSubtypes에 photoScreenshot이 있으면 Photos 안에 함께 보인다. 스스로 올리지 않는다 | Photos와 같음 | Photos와 같음 | 제안 |
| Share sheet | 공유 확장. 누르면 바로 저장하고 Undo를 보인다 | 없음 | App Group에 적어 두고 앱이 올린다. Waiting으로 보인다 | 제안 |
| Your Mac | Downloads, Screenshots, Obsidian vault 스위치 | Mac에서 받은 폴더 권한 | Mac이 자고 있으면 깨어난 뒤 적용 | 제안 |

## 단축어

앱이 하는 일은 AppIntent 다섯 개를 내놓는 것까지다. 자동화와 동작 버튼은 사람이 한 번 고른다. 앱은 방법을 보여 주고, 실제로 실행된 시각을 기록해 연결 여부를 알린다.

| 이름 | 받는 것 | 하는 일 | 돌려주는 것 | 앱 열림 | 안 될 때의 말 | 상태 |
|---|---|---|---|---|---|---|
| Save to Dida | IntentFile 여러 개 또는 URL | 공유 확장과 같은 저장 함수 | 저장한 개수 | 아니요 | Open Dida to connect Drive | 제안 |
| Pick today’s photos | 없음 | dida://photos | 없음 | 예 | 앱 안에서 권한을 묻는다 | 제안 |
| Check today’s photos | 없음 | 오늘 사진을 세고 한 장이라도 있으면 알림 | 개수 | 아니요 | Open Dida to allow photos | 있음 |
| Open today’s brief | 없음 | dida://brief?day=today | 없음 | 예 | 마지막으로 받은 브리프 | 제안 |
| What’s next | 없음 | 보관한 일정에서 다음 하나를 읽는다 | 일정 이름, 시각, 붙은 파일 수 | 아니요 | Nothing else today | 제안 |

## 단축어를 부르는 곳

AppShortcutsProvider 하나에 다섯 개를 모두 넣는다. 문구에는 앱 이름이 들어간다.

| 부르는 곳 | 앱이 준비하는 것 | 사람이 하는 것 | 연결됐는지 아는 법 |
|---|---|---|---|
| Siri, Spotlight, 단축어 앱 | AppShortcutsProvider | 없음. 설치하면 바로 | 늘 Ready |
| 동작 버튼, 제어 센터, 잠금 화면 | ControlWidget 하나, Pick today’s photos. iOS 18부터 | 설정에서 한 번 고른다 | 실행된 시각 |
| 시각 자동화 | Check today’s photos | 단축어 앱에서 시각을 고르고 바로 실행으로 둔다 | 실행된 시각 |
| 스크린샷 자동화 | Save to Dida가 IntentFile을 받는다 | 단축어 앱에서 고른다. iOS 27부터이며 그 아래에서는 줄을 숨긴다 | 실행된 시각 |
| 알림 | 동작 없이도 같은 일을 하도록 앱 안의 알림 시각을 둔다 | Notifications에서 켠다 | 켬 또는 끔 |

## Google Calendar

기본 로그인과 떼어 놓은 선택 기능이다. 켜지 않아도 나머지는 그대로 된다. 읽기만 하며 일정을 만들거나 바꾸지 않는다.

| 항목 | 정한 것 |
|---|---|
| 범위 | calendar.readonly. 기본 로그인은 drive.file만 요청하고, Show what’s ahead를 켤 때 addScopes로 따로 요청한다. grantedScopes로 받은 것만 쓴다 |
| 심사 | calendar.readonly는 민감 스코프다. 심사를 통과하기 전까지는 gws나 개인 OAuth로 읽거나 선택 토글 뒤에 둔다. 공개 빌드의 기본 로그인에는 넣지 않는다 |
| 읽는 기간 | 어제부터 45일 뒤까지. 달력을 넘기면 그 달만 더 읽는다. 최대 1년 뒤 |
| 요청 | 캘린더마다 events.list, singleEvents=true, orderBy=startTime, timeMin, timeMax, pageToken 끝까지 |
| 새로 읽는 때 | 앱을 열 때와 당겨 내릴 때, 15분이 지났을 때. 첫 판은 syncToken을 쓰지 않는다. 기간 지정과 함께 쓸 수 없기 때문이다 |
| 빼는 것 | 거절한 일정, 취소된 일정, workingLocation, birthday |
| 종일 일정 | 시각 없이 맨 위 한 줄. 끝 날짜는 포함하지 않는다 |
| 시간대 | 일정에 적힌 시각을 기기의 현재 시간대로 바꾼다. 날짜도 바꾼 뒤 정한다 |
| 미래 날짜 | 날짜 띠는 오늘에서 45일 뒤까지 이어진다. 오늘은 또렷하고, 내일 72%에서 하루에 1%씩 옅어져 55%에서 멈춘다. 저장은 채운 점, 일정은 빈 점 |
| 붙는 파일 | 제목과 장소의 낱말이 파일 이름과 둘 이상 겹치거나, 일정에 적힌 링크가 저장한 링크와 같을 때. 최대 세 개. 한 낱말만 겹치면 붙이지 않는다 |
| 준비할 것 | Mac의 에이전트가 오늘과 내일 일정, 붙은 파일을 읽고 일정마다 최대 두 줄을 쓴다. 근거 파일이 없으면 쓰지 않는다. Mac이 없으면 파일만 보인다 |
| 끊으면 | 기기에 보관한 일정과 plan.json을 지운다. 저장한 파일은 그대로다 |

## plan.json

daily-brief.json의 형식은 바꾸지 않는다. Tiffin이 그대로 읽는다. 일정은 본인 Drive의 그날 폴더에 따로 두고, Read the plan을 끄면 올리지 않고 기기에만 둔다.

| 필드 | 형식 | 쓰는 쪽 |
|---|---|---|
| day, updatedAt | YYYY-MM-DD, 시간대가 있는 ISO 8601 | 마지막으로 읽은 기기 |
| events[].id, start, end, allDay | 캘린더와 일정 ID를 합친 SHA-256, ISO 8601, 참 또는 거짓 | 같음 |
| events[].title, place | 글. 참석자, 설명, 회의 링크는 넣지 않는다 | 같음 |
| events[].files | 붙은 파일의 didaKey, 최대 3 | 같음 |
| events[].todo[].id, text, done, from | 글과 체크, 근거가 된 didaKey | text는 Mac의 에이전트, done은 누른 기기 |
| Drive 속성 | didaRole=plan, didaDay, didaKey | 같음. 서로 다른 기기의 done은 하나라도 참이면 참 |

## 끝났다고 말하는 조건

화면 캡처나 시험 기록이 있어야 통과다.

| 무엇 | 통과 |
|---|---|
| 공유 시트 | Safari에서 링크를 공유해 앱을 열지 않고 그날 폴더에 파일이 하나 생긴다. 다시 공유해도 하나다 |
| 단축어 | 다섯 개가 단축어 앱에 보이고, 권한과 연결이 없을 때 정한 말을 돌려준다 |
| 달력 | 오늘에서 45일 뒤까지 밀리고, 미래 날짜를 누르면 저장이 아니라 일정이 보인다 |
| 일정 거절 | Calendar 범위를 거절해도 저장과 브리프가 모두 된다 |
| 웹 | 사람이 로그인해 올린 파일이 Mac과 iPhone에 보이고 didaKey가 같다 |
| 에이전트 | 리눅스 가상 머신의 Chromium에서 번호 승인, 파일 넣기, 찾기가 끌어 놓기 없이 끝난다 |
| 에이전트 거절 | 에이전트 쿠키로 지우기를 요청하면 403이고, Sign out 뒤에는 모든 요청이 401이다 |
| Mac | 같은 화면이 오프라인에서 열리고, 원격 주소에는 preload가 붙지 않는다 |

## 놓은 파일의 처리

| 확장자 | 샘플 | MIME | 팻말 | 분류 | 미리보기 | 다람쥐 | iPhone 지금 | iPhone 제안 |
|---|---|---|---|---|---|---|---|---|
| jpg | Ocean Beach.jpg | image/jpeg | Photo | Photos | 이미지 | 얼굴을 씻는다 | 사진 | 사진 |
| jpg | Fog on the bridge.jpg | image/jpeg | Photo | Photos | 이미지 | 얼굴을 씻는다 | 사진 | 사진 |
| png | Screenshot.png | image/png | Photo | Photos | 이미지 | 얼굴을 씻는다 | 사진 | 사진 |
| webp | Twin Peaks.webp | image/webp | Photo | Photos | 이미지 | 얼굴을 씻는다 | 사진 | 사진 |
| heic | IMG_2041.heic | image/heic | Photo | Photos | 기호와 확장자 | 얼굴을 씻는다 | 사진 | 사진 |
| svg | Acorn mark.svg | image/svg+xml | Photo | Photos | 이미지 | 얼굴을 씻는다 | 문서 | 사진 |
| pdf | Meetup agenda.pdf | application/pdf | PDF | Files | 첫 쪽 | 땅에 묻는다 | 문서 | 문서 |
| md | Interview notes.md | text/markdown | Doc | Notes and links | 앞 12줄 | 땅에 묻는다 | 문서 | 글 |
| txt | Packing list.txt | text/plain | Doc | Files | 앞 12줄 | 땅에 묻는다 | 문서 | 글 |
| docx | Venue letter.docx | application/vnd.openxmlformats-officedocument.wordprocessingml.document | Doc | Files | 앞 12줄 | 땅에 묻는다 | 문서 | 글 |
| xlsx | Budget.xlsx | application/vnd.openxmlformats-officedocument.spreadsheetml.sheet | Sheet | Files | 표 앞 6줄 | 도토리를 먹는다 | 문서 | 표 |
| csv | Sign-ups.csv | text/csv | Sheet | Files | 표 앞 6줄 | 도토리를 먹는다 | 문서 | 표 |
| pptx | Demo night.pptx | application/vnd.openxmlformats-officedocument.presentationml.presentation | Slides | Files | 첫 슬라이드 | 도토리를 먹는다 | 문서 | 슬라이드 |
| mp4 | Waves.mp4 | video/mp4 | Video | Files | 첫 장면, 재생 | 주위를 살핀다 | 영상 | 영상 |
| webm | Waves.webm | video/webm | Video | Files | 첫 장면, 재생 | 주위를 살핀다 | 문서 | 영상 |
| mp3 | Voice memo.mp3 | audio/mpeg | Audio | Files | 파형, 재생 | 도토리를 먹는다 | 문서 | 소리 |
| wav | Chime.wav | audio/wav | Audio | Files | 파형, 재생 | 도토리를 먹는다 | 문서 | 소리 |
| json | settings.json | application/json | JSON | Files | 앞 14줄 | 도토리를 먹는다 | 문서 | 코드 |
| py | tidy.py | text/x-python | PY | Files | 앞 14줄 | 도토리를 먹는다 | 문서 | 코드 |
| html | index.html | text/html | HTML | Files | 앞 14줄 | 도토리를 먹는다 | 문서 | 코드 |
| https | Golden Gate Park | text/uri-list | Link | Notes and links | 주소 카드 | 주위를 살핀다 | 링크 | 링크 |
| Notion | Project home | text/uri-list | Link | Notes and links | 주소 카드 | 주위를 살핀다 | 노트 | 노트 |
| Slack | Team thread | text/uri-list | Link | Notes and links | 주소 카드 | 주위를 살핀다 | 노트 | 노트 |
| Obsidian | Daily note | text/uri-list | Link | Notes and links | 주소 카드 | 주위를 살핀다 | 노트 | 노트 |
| webloc | Bookmark.webloc | – | Link | Files | 기호와 확장자 | 주위를 살핀다 | 문서 | 문서 |
| http | Plain http | text/uri-list | – | 거절 | – | 들여다보고 만다 | – | – |
| zip | Site assets.zip | application/zip | Zip | Files | 파일 목록 | 도토리를 먹는다 | 문서 | 묶음 |
| fig | Board.fig | – | Design | Files | 기호와 확장자 | 도토리를 먹는다 | 문서 | 문서 |
| stl | Acorn.stl | model/stl | STL | Files | 기호와 확장자 | 도토리를 먹는다 | 문서 | 문서 |
| 없음 | LICENSE | – | File | Files | 기호와 확장자 | 도토리를 먹는다 | 문서 | 문서 |
| 5개 | Mixed drop | – | 5종 차례로 | 각자 | 첫 파일 | 땅에 묻는다 | – | – |
| 폴더 | Trip folder | – | – | 지켜보기 | – | 폴짝 뛴다 | – | – |

## iPhone 화면

| 화면 | 지금 | 들어가는 길 | 하는 일 | 유리 컴포넌트 | SwiftUI |
|---|---|---|---|---|---|
| Welcome | 있음 | 첫 실행 | 첫 실행. 사진 권한 하나만 묻는다. | GlassActionButton | glassProminent |
| Connect Drive | 제안 | 사진 권한 허용 뒤 | 연결하면 무엇이 생기는지 날짜별 묶음으로 먼저 보여 준다. | GlassActionButton | ASWebAuthenticationSession |
| Google sign-in | 있음 | Connect Google Drive | 시스템 브라우저의 Google 화면. 여기서는 모형이며 아무것도 입력받지 않는다. | – | GoogleSignIn |
| Photos | 있음 | 첫 탭 | 오늘 찍은 사진을 골라 한 번에 저장한다. | GlassActionButton, GlassTabBar | PhotoKit, LazyVGrid |
| Brief | 있음 | 둘째 탭, 위젯, 알림 | 오늘 일정과 그에 맞는 파일, 그 아래 저장한 것. | GlassTabBar | matchedGeometryEffect |
| Calendar | 있음 | Brief의 날짜 제목 | 날짜 띠가 그 자리에서 한 달로 펼쳐진다. 양옆으로 지난달과 다음 달이 있다. | – | LazyVGrid, contentTransition |
| Days ahead | 제안 | 날짜 띠를 왼쪽으로 밀기 | 띠는 오늘을 지나 이어진다. 멀수록 옅고, 누르면 그날 일정이 나온다. | – | ScrollView, scrollPosition |
| Event | 제안 | 일정 줄 | 가기 전에 할 것과 이미 저장해 둔 파일. | GlassButton | NavigationStack |
| Read | 있음 | Brief의 Read | 하루를 위에서 아래로 한 번에 읽는다. 끝에서도 Tiffin 드로어와 내 AI로 이어진다. | GlassButton | sheet, ScrollView |
| Tiffin drawer | 있음 | Brief의 Tiffin | 그날의 Tiffin 링크가 드로어 안에서 바로 재생된다. 손잡이를 끌어내리면 브리프로 돌아온다. | – | sheet, WKWebView |
| Your AI | 있음 | Brief의 Your AI | 무엇이 나가는지 먼저 보이고, 고른 앱으로 넘어간다. | GlassButton | ShareLink |
| Library | 제안 | 셋째 탭 | 종류별 피드. 날짜를 몰라도 찾는다. | GlassTabs, GlassSearch | List, sections by day |
| Search | 제안 | Library의 돋보기 | 비워 두면 갈래가 물방울로 돋고, 쓰면 결과로 자란다. | GlassSearch | searchable, searchScopes |
| Filter | 제안 | Library의 필터 | 출처와 기간. 결과 수가 버튼에 바로 나온다. | Checkbox, GlassButton | sheet, Toggle |
| Item | 제안 | 모든 카드와 줄 | 카드가 그 자리에서 커진다. 아래로 끌면 중간에도 되돌아간다. | GlassButton | navigationTransition(.zoom) |
| Settings | 제안 | 모든 탭의 오른쪽 위 | 켜고 끄는 것은 여기서 바로. 자세한 것은 한 단계 안에. | GlassButton | List, insetGrouped |
| Account and folder | 제안 | 설정 맨 위 계정 | 연결 계정, 폴더 위치, 저장 공간. | GlassButton | NavigationStack |
| Disconnect | 제안 | 계정의 Disconnect | 무엇이 남고 무엇이 멈추는지 말한 뒤, 밀어서 확정한다. | GlassSlideToConfirm | DragGesture, sheet |
| Agents | 제안 | 설정 | 폴더를 읽는 에이전트와 웹으로 들어온 에이전트. | Switch | Toggle |
| Hand over the folder | 제안 | 에이전트 이름 | 에이전트마다 다른 연결 방법과 복사할 한 줄. | GlassActionButton | UIPasteboard |
| Let an agent in | 제안 | Let an agent in, 알림 | 에이전트 화면의 번호를 보고 들인다. | GlassActionButton | sheet, presentationDetents |
| Collect | 제안 | 설정 | 이 iPhone이 모으는 것만. 누르면 켜지고 꺼진다. | – | LazyVGrid, Toggle |
| Your Mac | 제안 | Collect의 Your Mac | Mac이 모으는 폴더. 여기서도 바꿀 수 있다. | Switch | Toggle |
| Google Calendar | 제안 | 설정 | 보일 캘린더와 에이전트에게 보일지. | Switch | Toggle |
| Shortcuts | 제안 | 설정 | 무엇이 부르고 무엇을 하는지, 마지막으로 언제 됐는지. | – | AppShortcutsProvider |
| One shortcut | 제안 | Shortcuts의 줄 | 한 번 할 설정과 지금 해 보기. | GlassActionButton | AppIntent, openURL |
| Sync and offline | 제안 | 설정 | 주기, 셀룰러, 오프라인 보관 기간. | GlassSelect, Switch | BGAppRefreshTask |
| Notifications | 제안 | 설정 | 언제, 무엇을 알릴지. 시각은 바퀴를 돌려 정한다. | Switch, GlassDateReel | DatePicker(.wheel) |
| Widget and look | 제안 | 설정 | 위젯을 실물로 보며 내용과 색을 고른다. | GlassTabs, Switch | WidgetKit, AppIntent |
| Privacy | 제안 | 설정 | Dida가 볼 수 있는 것과 없는 것을 권한별로 편다. | GlassAccordion | DisclosureGroup |
| About | 제안 | 설정 | 버전, 라이선스, 문제 알리기. | – | List |
| Home Screen | 있음 | 홈 화면, 잠금 화면 | 위젯에서 원문까지 두 번. | – | WidgetKit, App Group |
| Shortcuts app | 제안 | 단축어 앱, Siri | 오늘 사진 확인은 이미 있다. 네 가지를 더한다. | – | AppShortcutsProvider |
| Share sheet | 제안 | 다른 앱의 공유 버튼 | 누르면 저장된다. 쓸 것도 고를 것도 없다. | GlassButton | Share extension, App Group |

## 상태

| 화면 | 빈 상태 | 불러오는 중 | 오류 | 오프라인 |
|---|---|---|---|---|
| Photos | Photos you take today appear here | 격자 자리 여섯 칸, 숫자는 그대로 | Couldn’t save 2 photos · Retry | 저장은 되고 Waiting으로 남는다 |
| Brief | Nothing saved yet · Pick today’s photos | 지난번 브리프를 먼저 보여 주고 띠만 깜빡인다 | Couldn’t reach Drive · Try again | 보관한 브리프와 저장 시각 |
| Read | 모은 것이 없으면 Read, Tiffin, Your AI가 나오지 않는다 | 해당 없음. 받은 브리프를 읽는다 | 보관한 브리프를 읽는다 | Offline 줄을 누르면 보관한 브리프가 열린다 |
| Tiffin drawer | 그날 모은 Tiffin 링크가 없으면 버튼이 드로어 대신 Tiffin을 연다 | 어두운 바닥이 먼저 나오고 작품이 차오른다 | This didn’t load · Try again | Offline 줄이 대신 나온다 |
| Your AI | 해당 없음 | 해당 없음 | 해당 없음 | Offline 줄이 대신 나온다 |
| Event | 파일도 할 것도 없으면 시각과 장소만 | 지난번 일정을 먼저 보여 준다 | 지난번 일정과 읽은 시각 | 보관한 45일. 체크는 연결되면 반영 |
| Google Calendar | Show what’s ahead가 꺼진 목록 | 스위치가 그 자리에서 기다린다 | Google signed you out · Reconnect | 바꿀 수 있고, 연결되면 적용 |
| Shortcuts | Not yet | 해당 없음 | 마지막 실행이 실패하면 시각 대신 Didn’t run | 저장은 Waiting으로 남고 나머지는 그대로 |
| Share sheet | 해당 없음 | 파일을 받는 동안 다람쥐가 들고 있다 | Not saved · Save | Saved to today. 연결되면 올라간다 |
| Let an agent in | 기다리는 번호가 없으면 열리지 않는다 | Letting in | That number expired | Needs a connection |
| Library | Drop a file on your Mac to begin | 날짜 제목과 줄 자리 | Couldn’t reach Drive · Try again | 보관한 기간만, 경계선에 날짜 표시 |
| Search | No matches | 기기 결과가 먼저, Drive 결과는 합류 | 기기 결과만 보여 준다 | 기기 결과만 보여 준다 |
| Item | 해당 없음 | 카드 그림을 키워 쓰고 원본이 오면 바꾼다 | This file was moved or deleted in Drive | 보관본이 있으면 연다. 없으면 버튼이 꺼진다 |
| Account and folder | Connect Google Drive | 주소 자리 한 줄 | Google signed you out · Reconnect | 마지막으로 확인한 상태 |
| Agents | 에이전트 네 개가 모두 꺼진 목록 | 스위치가 그 자리에서 기다린다 | Couldn’t check · Try again | 바꿀 수 있고, 연결되면 적용 |
| Home Screen | 0 Brief, 0 Photos와 다람쥐 | 마지막 타임라인 | 마지막 타임라인 | 마지막 타임라인 |

## 유리 컴포넌트와 SwiftUI

| liquid-glass | 쓴 곳 | SwiftUI |
|---|---|---|
| GlassTabBar | iPhone 탭, 끝에서 늘어남 | TabView, .glassEffect(.regular.interactive()) |
| GlassTabs | 종류·기간·위젯 고르기 | Picker 대신 GlassEffectContainer와 matchedGeometryEffect |
| GlassActionButton | 사진 저장, 한 줄 복사 | GlassEffectContainer(spacing: 14)에서 glassEffectID로 합치기 |
| GlassSearch | Library 검색, 갈래 물방울 | searchable, searchScopes |
| GlassInput | 다람쥐 아래 한 줄, 지우기 물방울 | TextField, .glassEffect, glassEffectTransition(.matchedGeometry) |
| GlassSlideToConfirm | Drive 연결 해제 | DragGesture와 스프링, 끝에서 Done |
| GlassAccordion | 권한 설명 | DisclosureGroup, .spring |
| GlassDateReel | 알림 시각 | DatePicker(.wheel) |
| GlassSelect | 주기와 보관 기간 | Menu, Picker |
| Switch | 모든 켜고 끄기 | Toggle |
| RangeSlider | Mac의 크기와 투명도 | Mac 전용 |
| Checkbox | 출처 거르기 | Toggle(.checkbox) 모양 |
| GlassButton | 뒤로, 닫기, 공유 | .buttonStyle(.glass), .glassProminent |

## 스프링

원본은 `bilalgursen/liquid-glass`의 상수이고 `response = 2π / omega`, `dampingFraction = zeta`로 옮겼습니다.

| 이름 | 쓰는 곳 | 원본 상수 | response | dampingFraction |
|---|---|---|---|---|
| Press | 모든 유리 버튼의 눌림 | SPRINGS.press | 0.393 | 0.6 |
| Swell, 가로 | 손끝 아래에서 부풀 때 | SPRINGS.hoverX | 0.37 | 0.42 |
| Swell, 세로 | 가로와 어긋나게 출렁임 | SPRINGS.hoverY | 0.524 | 0.34 |
| Merge | 저장 버튼의 물방울이 합쳐질 때 | SPRINGS.dropletIn | 0.483 | 0.7 |
| Split | 저장 뒤 물방울이 다시 떨어질 때 | SPRINGS.dropletOut | 1.257 | 0.72 |
| Bud | 지우기 버튼과 검색 갈래가 돋을 때 | SPRINGS.budOut | 0.582 | 0.75 |
| Travel | 종류 탭의 렌즈 이동 | SPRINGS.slide | 0.449 | 0.75 |
| Drag | 손가락을 따라가는 렌즈 | SPRINGS.drag | 0.157 | 0.999 |
| Settle | 탭바와 날짜 선택이 자리 잡을 때 | TAB_BAR.settle | 0.4 | 0.85 |
| Rise | 탭 렌즈가 떠오를 때 | TAB_BAR.rise | 0.25 | 1 |
| Release | 당긴 버튼을 놓을 때 | PULL.release | 0.5 | 0.58 |

## 햅틱

| 이름 | 언제 | ms · 세기 · 날카로움 |
|---|---|---|
| Touch | 유리를 누르는 순간 | 0 · 0.45 · 0.3 |
| Tick | 렌즈가 탭이나 날짜를 지날 때 | 0 · 0.4 · 0.7 |
| Merge | 물방울이 본체에 닿을 때 | 0 · 0.5 · 0.4, 253 · 0.8 · 0.25 |
| Bud | 물방울이 떨어져 나올 때 | 117 · 0.35 · 0.8 |
| Catch | 다람쥐가 파일을 쥘 때 | 0 · 0.3 · 0.2, 320 · 0.7 · 0.3 |
| Done | 끝까지 밀어 확정할 때 | 0 · 0.9 · 0.5 |
| Refuse | 받을 수 없을 때 | 0 · 0.7 · 0.7, 120 · 0.5 · 0.7 |

## 정할 것

1. **탭은 몇 개인가**
   - 정한 안: Photos, Brief, Library (지금) (시제품 기본안)
   - 다른 안: Photos, Brief / Library를 첫 탭으로
   - 근거: 지금은 날짜를 모르면 찾을 길이 없다.
2. **설정은 어디로 들어가나**
   - 정한 안: 오른쪽 위 버튼 (시제품 기본안)
   - 다른 안: 네 번째 탭
   - 근거: 매일 쓰는 화면이 아니므로 탭 자리를 주지 않았다.
3. **종류별 미리보기를 늘리나**
   - 정한 안: 표, 소리, 코드, 묶음까지 (시제품 기본안)
   - 다른 안: PDF와 사진만 (지금)
   - 근거: 지금은 사진, 영상, 링크, 노트를 뺀 모든 파일이 같은 문서 카드다.
4. **링크가 든 파일(.webloc, .url)은**
   - 정한 안: 링크로 풀어서 저장 (시제품 기본안)
   - 다른 안: 파일로 저장 (지금)
   - 근거: 다람쥐는 Link 팻말을 들지만 저장은 Files로 간다. 두 규칙이 어긋난다.
5. **놓은 .md 파일은**
   - 정한 안: 노트 카드로 본문을 보여 줌 (시제품 기본안)
   - 다른 안: 문서 카드 (지금)
   - 근거: Mac은 Notes and links로 분류하는데 iPhone은 문서로 그린다.
6. **폴더째 놓으면**
   - 정한 안: 그 폴더를 지켜보며 새 파일을 모음 (지금) (시제품 기본안)
   - 다른 안: 안의 파일을 한 번에 받음
   - 근거: 폴더 하나를 놓으면 그 자리부터 계속 모인다. 이미 든 파일은 보고 고른다.
7. **놓은 뒤 되돌리기**
   - 정한 안: 알림에서 Undo 5초 (시제품 기본안)
   - 다른 안: 없음 (지금)
   - 근거: 놓으면 곧바로 올라가므로, 잘못 놓았을 때 Drive까지 가야 한다.
8. **오프라인 보관 기간**
   - 정한 안: 30일 (시제품 기본안)
   - 다른 안: 7일 / 60일
   - 근거: 날짜 띠가 60일이므로 그 절반을 기본값으로 두었다.
9. **iPhone 동기화 주기 표현**
   - 정한 안: “About every hour”처럼 대략 (시제품 기본안)
   - 다른 안: 분 단위 선택
   - 근거: iOS는 백그라운드 새로고침 시각을 보장하지 않는다. 지킬 수 없는 숫자를 쓰지 않는다.
10. **iPhone에서 에이전트 연결은**
   - 정한 안: 폴더를 넘기는 방법과 한 줄 복사 (시제품 기본안)
   - 다른 안: 앱 안에서 직접 로그인
   - 근거: 파일은 본인 Drive에 있고, 각 에이전트는 자기 Drive 연결로 읽는다.
11. **iPhone에서 파일과 링크 넣기**
   - 정한 안: 공유 시트 확장을 만든다 (시제품 기본안)
   - 다른 안: 사진만 (지금)
   - 근거: 지금 iPhone은 사진만 넣을 수 있다. 링크와 PDF는 Mac에서만 된다.
12. **웹 로그인을 어디에 맡기나**
   - 정한 안: Dida 최소 Auth 서버, 로그인과 번호 승인 전용 (시제품 기본안)
   - 다른 안: 서버 없이 한 시간마다 다시 로그인
   - 근거: 정했다. 파일은 Drive로 바로 간다. 서버는 별도 세션에서 만든다.
13. **준비할 것은 누가 쓰나**
   - 정한 안: Mac의 에이전트, 없으면 파일만 (시제품 기본안)
   - 다른 안: iPhone 안의 모델도 함께
   - 근거: 파일을 읽어야 쓸 수 있는 말이다. 근거 없이 지어낸 할 일은 없는 것보다 나쁘다.
14. **일정을 본인 Drive에도 두나**
   - 정한 안: plan.json으로 제목과 시각만 (시제품 기본안)
   - 다른 안: 기기에만 둔다
   - 근거: Drive에 있어야 Mac과 에이전트가 읽는다. 참석자와 메모는 넣지 않는다.
15. **오디오 브리프를 만드나**
   - 정한 안: 만들지 않고 그날 폴더를 넘긴다 (시제품 기본안)
   - 다른 안: 짧은 음성 브리프를 직접 만든다
   - 근거: Gemini Notebook이 이미 잘한다. Dida는 거기에 넣을 재료를 정리한다.
16. **연결 해제 확인**
   - 정한 안: 밀어서 확정 (시제품 기본안)
   - 다른 안: 버튼 두 개 대화상자
   - 근거: 잘못 누르면 동기화가 멈춘다. 드문 일이라 한 번 더 손을 쓰게 했다.
