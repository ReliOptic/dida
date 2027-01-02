# Dida 제품 방향과 와이어프레임

Dida는 맥, 아이폰, 여러 작업 도구에서 사용자가 고른 자료를 Google Drive에 날짜별로 모으고, 하루 동안 모인 내용을 데일리 브리프로 보여주는 3D 다람쥐입니다. 디다가 도토리를 주워 모으듯, 사용자는 파일을 건네거나 보관할 사진과 노트를 고릅니다.

[전체 슬라이드 PDF](wireframes/Dida-flow.pdf) · [사진 선택을 체험할 수 있는 HTML 다운로드](https://raw.githubusercontent.com/ReliOptic/dida/main/docs/wireframes/Dida-flow.html)

## Mac에서 자료 모으기

캐릭터에 파일을 놓으면 PDF 푯말이나 사진 썸네일을 보여줍니다. 클릭하면 보관함, 우클릭하면 설정이 열립니다. 0.6 베타에서는 기기에 저장된 상태와 Drive 서버에서 확인된 상태를 화면에서 구분합니다.

![맥의 파일 드롭, 보관함, 저장 위치 및 동기화 설정](wireframes/01-mac.png)

## 디다가 먼저 찾는 자료

Mac에 디다를 띄워 두고 폴더와 파일 종류를 한 번 선택합니다. 예를 들어 다운로드 폴더에서는 PDF를, 데스크탑에서는 스크린샷만 가져올 수 있습니다. 디다가 파일을 발견하면 탐색하고 숨기는 동작과 함께 수집한 곳과 개수를 알려 줍니다. 데일리 브리프에는 출처와 원본 위치를 확인할 수 있는 링크가 남습니다.

자동 수집은 사용자가 연결한 위치와 규칙에 따라 동작합니다. Mac 폴더는 1분마다, Obsidian·Notion·Slack은 기본 15분마다 확인합니다. Mac 폴더는 한 번에 세 개까지 수집합니다. 자동 수집을 잠시 멈추거나 연결을 해제할 수 있습니다.

## iPhone에서 오늘 사진 고르기

Apple 단축어의 개인용 자동화에서 원하는 시간을 지정하면, 그날의 사진을 검토할 수 있도록 알립니다. 알림을 눌러 사진을 열고, 제외할 사진만 선택 해제한 뒤 나머지를 Drive에 저장합니다. 저녁 9시는 예시입니다. 사진 선별과 App Intents를 iOS 앱에 구현했습니다. 아래 원안의 홈 화면 위젯은 Claude에서 별도로 개발할 예정입니다.

![아이폰 단축어 자동화, 홈 화면 위젯, 오늘 사진 선택](wireframes/02-iphone.png)

## Google Drive 날짜별 보관과 데일리 브리프

Mac 파일, iPhone 사진, Obsidian 노트, Notion 페이지, Slack 메시지를 한 곳에 모읍니다. Mac에서 링크를 끌어 놓거나 직접 입력합니다. 자동 수집은 사용자가 지정한 폴더, 페이지, 메시지와 채널에 한정합니다.

사진은 촬영일, 다른 자료는 수집일을 기준으로 `Dida/YYYY/MM/DD/` 아래에 보관합니다. 저장이 확인된 항목을 바탕으로 하루 한 번 브리프를 만들고, Mac과 iPhone에서 같은 브리프를 열어 원본으로 이동할 수 있게 합니다.

![연결 서비스, 날짜별 Google Drive 보관함, 데일리 브리프](wireframes/03-drive-daily-brief.png)

## 베타 실행 화면

macOS 26은 NSGlassEffectView, 이전 버전은 NSVisualEffectView로 보관함 영역만 처리합니다. 다람쥐의 발과 보관함 아래쪽을 맞추고 화면 가장자리에서는 보관함이 반대쪽에 열립니다. [Mac 실행 검사](https://github.com/ReliOptic/dida/actions/runs/53216910454)

| macOS 15 · 보관함 | macOS 26 · 보관함 |
| --- | --- |
| <img src="screens/ui-home.png" width="430" alt="macOS 15 라이트 모드의 보관함"> | <img src="screens/ui-dark.png" width="430" alt="macOS 26 다크 모드의 보관함"> |

| 다람쥐와 메뉴판 | 다람쥐 1.30배 · 100%, 메뉴판 0.90배 · 40% |
| --- | --- |
| <img src="screens/ui-night-settings.png" width="430" alt="두 쌍의 크기와 투명도 슬라이더, 기본값으로 되돌리기"> | <img src="screens/ui-preview.png" width="430" alt="메뉴판은 작고 흐리게, 다람쥐는 크게 선명하게 조절한 상태"> |

위 이미지는 Mac에서 실행한 앱의 투명한 렌더링 화면입니다. AppKit 뷰의 종류와 배치, 투명도는 별도로 검사합니다. 바탕화면의 굴절은 PNG에 포함되지 않습니다.

| 받을 준비 | PDF | 사진 | 링크 |
| --- | --- | --- | --- |
| <img src="screens/welcome.png" width="210" alt="귀를 세우고 앞발을 내민 디다"> | <img src="screens/receive-cache.png" width="210" alt="PDF 푯말"> | <img src="screens/receive-wash.png" width="210" alt="사진 미리보기"> | <img src="screens/receive-scout.png" width="210" alt="링크 푯말"> |

아래는 테스트 자료로 확인한 설정과 수집 화면입니다.

| 저장 및 정리 | 캐릭터 |
| --- | --- |
| <img src="screens/ui-storage.png" width="430" alt="보관함과 새 파일 정리 방식 선택"> | <img src="screens/ui-behavior.png" width="430" alt="평소 움직임과 동작 미리보기"> |

아래는 테스트 자료로 실행한 Electron 보관함과 iPhone 시뮬레이터입니다.

| Mac 수집 범위 | 연결 상태 |
| --- | --- |
| <img src="screens/auto-pick.png" width="430" alt="Mac 폴더의 PDF만 선택"> | <img src="screens/auto-watching.png" width="430" alt="자동 수집 목록과 마지막 확인 시각"> |

| 새 파일 발견 | 원본 위치 확인 |
| --- | --- |
| <img src="screens/auto-found.png" width="238" alt="리서치 폴더에서 한 건을 모은 디다"> | <img src="screens/auto-brief.png" width="430" alt="브리프에서 Mac의 원본 보기"> |

| 데일리 브리프 | Obsidian 자동 수집 |
| --- | --- |
| <img src="screens/daily-brief.png" width="430" alt="파일과 링크를 원본으로 열 수 있는 날짜별 브리프"> | <img src="screens/daily-sources.png" width="430" alt="Obsidian의 마지막 확인 시각과 폴더 연결 설정"> |

| iPhone 첫 실행 | 오늘 사진 선별 |
| --- | --- |
| <img src="screens/first-launch.png" width="275" alt="사진 접근 권한 요청 전 안내"> | <img src="screens/today.png" width="275" alt="오늘 사진 선택과 Google Drive 연결 버튼"> |

## 개발 순서와 0.6 베타 범위

| 단계 | 구현한 기능 |
| --- | --- |
| 0.3 | Mac Google OAuth, 날짜별 저장, 같은 내용 중복 제외, 전송 확인과 재시도 |
| 0.4 | iPhone 사진 선별, 단축어 자동화와 알림. 위젯은 별도 진행 |
| 0.5 | Mac 데일리 브리프 예약 저장과 알림, iPhone에서 같은 브리프 열기 |
| 0.6 | Obsidian 폴더, Notion 페이지, Slack 메시지와 채널 새 글 수집 |
| 0.6 베타 3 | 지정한 Mac 폴더의 새 자료 탐색, 소량씩 자동 보관, 원본 찾기 |
| 0.6 베타 4 | 새 파일 정리 방식 통합, 수집할 곳별 관리 |
| 0.6 베타 5 | macOS 네이티브 유리 효과, 보관함에 직접 드롭, Finder와 자동 정리 바로 실행 |
| 0.6 베타 6 | 다람쥐 우선 드롭, 파일별 반응과 저장 알림, 아이콘 통일, 크기와 투명도 개별 설정 |
| 다음 | 브라우저 한 번으로 Drive 연결, 에이전트 5종과 한 줄 프롬프트, `daily-brief.json`, iPhone 위젯과 Liquid Glass 화면 |

[연결 및 검증 안내](SETUP.md) · [iPhone 연동 규칙](DRIVE.md)

위 슬라이드와 HTML은 초기 설계 시안입니다. 현재 베타는 Mac과 iPhone이 같은 Google Cloud 프로젝트를 사용합니다. 실제 계정 연결 전에 [설정](SETUP.md)을 확인하세요.
