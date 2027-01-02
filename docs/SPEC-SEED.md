# Dida 스펙 시드

시제품(`prototype/`)이 제품 함수와 실제 파일로 계산한 표입니다. `npm run spec`으로 다시 만듭니다. 손으로 고치지 마세요.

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
| Brief | 있음 | 둘째 탭, 위젯, 알림 | 날짜별 피드. 띠를 넘기는 동안에도 몇 월인지 늘 보인다. | GlassTabBar | matchedGeometryEffect |
| Calendar | 있음 | Brief의 날짜 제목 | 날짜 띠가 그 자리에서 한 달로 펼쳐진다. 옆으로 넘기면 지난달이다. | – | LazyVGrid, contentTransition |
| Library | 제안 | 셋째 탭 | 종류별 피드. 날짜를 몰라도 찾는다. | GlassTabs, GlassSearch | List, sections by day |
| Search | 제안 | Library의 돋보기 | 비워 두면 갈래가 물방울로 돋고, 쓰면 결과로 자란다. | GlassSearch | searchable, searchScopes |
| Filter | 제안 | Library의 필터 | 출처와 기간. 결과 수가 버튼에 바로 나온다. | Checkbox, GlassButton | sheet, Toggle |
| Item | 제안 | 모든 카드와 줄 | 카드가 그 자리에서 커진다. 아래로 끌면 중간에도 되돌아간다. | GlassButton | navigationTransition(.zoom) |
| Settings | 제안 | 모든 탭의 오른쪽 위 | 켜고 끄는 것은 여기서 바로. 자세한 것은 한 단계 안에. | GlassButton | List, insetGrouped |
| Account and folder | 제안 | 설정 맨 위 계정 | 연결 계정, 폴더 위치, 저장 공간. | GlassButton | NavigationStack |
| Disconnect | 제안 | 계정의 Disconnect | 무엇이 남고 무엇이 멈추는지 말한 뒤, 밀어서 확정한다. | GlassSlideToConfirm | DragGesture, sheet |
| Agents and sources | 제안 | 설정 | 폴더를 읽는 에이전트와 자동으로 모으는 곳. | Switch | Toggle |
| Hand over the folder | 제안 | 에이전트 이름 | 에이전트마다 다른 연결 방법과 복사할 한 줄. | GlassActionButton | UIPasteboard |
| Sync and offline | 제안 | 설정 | 주기, 셀룰러, 오프라인 보관 기간. | GlassSelect, Switch | BGAppRefreshTask |
| Notifications | 제안 | 설정 | 언제, 무엇을 알릴지. 시각은 바퀴를 돌려 정한다. | Switch, GlassDateReel | DatePicker(.wheel) |
| Widget and look | 제안 | 설정 | 위젯을 실물로 보며 내용과 색을 고른다. | GlassTabs, Switch | WidgetKit, AppIntent |
| Privacy | 제안 | 설정 | Dida가 볼 수 있는 것과 없는 것을 권한별로 편다. | GlassAccordion | DisclosureGroup |
| About | 제안 | 설정 | 버전, 라이선스, 문제 알리기. | – | List |
| Home Screen | 있음 | 홈 화면, 잠금 화면 | 위젯에서 원문까지 두 번. | – | WidgetKit, App Group |
| Shortcuts | 제안 | 단축어 앱, Siri | 오늘 사진 확인은 이미 있다. 두 가지를 더한다. | – | AppShortcutsProvider |

## 상태

| 화면 | 빈 상태 | 불러오는 중 | 오류 | 오프라인 |
|---|---|---|---|---|
| Photos | Photos you take today appear here | 격자 자리 여섯 칸, 숫자는 그대로 | Couldn’t save 2 photos · Retry | 저장은 되고 Waiting으로 남는다 |
| Brief | Nothing saved yet · Pick today’s photos | 지난번 브리프를 먼저 보여 주고 띠만 깜빡인다 | Couldn’t reach Drive · Try again | 보관한 브리프와 저장 시각 |
| Library | Drop a file on your Mac to begin | 날짜 제목과 줄 자리 | Couldn’t reach Drive · Try again | 보관한 기간만, 경계선에 날짜 표시 |
| Search | No matches | 기기 결과가 먼저, Drive 결과는 합류 | 기기 결과만 보여 준다 | 기기 결과만 보여 준다 |
| Item | 해당 없음 | 카드 그림을 키워 쓰고 원본이 오면 바꾼다 | This file was moved or deleted in Drive | 보관본이 있으면 연다. 없으면 버튼이 꺼진다 |
| Account and folder | Connect Google Drive | 주소 자리 한 줄 | Google signed you out · Reconnect | 마지막으로 확인한 상태 |
| Agents and sources | 에이전트 네 개가 모두 꺼진 목록 | 스위치가 그 자리에서 기다린다 | Couldn’t check · Try again | 바꿀 수 있고, 연결되면 적용 |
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
   - 정한 안: Photos, Brief, Library (시제품 기본안)
   - 다른 안: Photos, Brief (지금) / Library를 첫 탭으로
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
12. **연결 해제 확인**
   - 정한 안: 밀어서 확정 (시제품 기본안)
   - 다른 안: 버튼 두 개 대화상자
   - 근거: 잘못 누르면 동기화가 멈춘다. 드문 일이라 한 번 더 손을 쓰게 했다.
