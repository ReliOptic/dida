# Dida 제품 방향과 와이어프레임

Dida는 맥, 아이폰, 여러 작업 도구에서 사용자가 고른 자료를 Google Drive에 날짜별로 모으고, 하루 동안 모인 내용을 데일리 브리프로 보여주는 3D 다람쥐입니다. 디다가 도토리를 주워 모으듯, 사용자는 파일을 건네거나 보관할 사진과 노트를 고릅니다.

[전체 슬라이드 PDF](wireframes/Dida-flow.pdf) · [사진 선택을 체험할 수 있는 HTML 다운로드](https://raw.githubusercontent.com/ReliOptic/dida/main/docs/wireframes/Dida-flow.html)

## Mac에서 자료 모으기

캐릭터에 파일을 놓으면 PDF 푯말이나 사진 썸네일을 보여줍니다. 클릭하면 보관함, 우클릭하면 설정이 열립니다. 0.6 베타에서는 기기에 저장된 상태와 Drive 서버에서 확인된 상태를 화면에서 구분합니다.

![맥의 파일 드롭, 보관함, 저장 위치 및 동기화 설정](wireframes/01-mac.png)

## iPhone에서 오늘 사진 고르기

Apple 단축어의 개인용 자동화에서 원하는 시간을 지정하면, 그날의 사진을 검토할 수 있도록 알립니다. 알림을 눌러 사진을 열고, 제외할 사진만 선택 해제한 뒤 나머지를 Drive에 저장합니다. 저녁 9시는 예시입니다. 사진 선별과 App Intents를 iOS 앱에 구현했습니다. 아래 원안의 홈 화면 위젯은 Claude에서 별도로 개발할 예정입니다.

![아이폰 단축어 자동화, 홈 화면 위젯, 오늘 사진 선택](wireframes/02-iphone.png)

## Google Drive 날짜별 보관과 데일리 브리프

Mac 파일, iPhone 사진, Obsidian 노트, Notion 페이지, Slack 메시지를 한 곳에 모읍니다. Mac에서 링크를 끌어 놓거나 직접 입력합니다. 자동 수집은 사용자가 지정한 폴더, 페이지, 메시지와 채널에 한정합니다.

사진은 촬영일, 다른 자료는 수집일을 기준으로 `Dida/YYYY/MM/DD/` 아래에 보관합니다. 저장이 확인된 항목을 바탕으로 하루 한 번 브리프를 만들고, Mac과 iPhone에서 같은 브리프를 열어 원본으로 이동할 수 있게 합니다.

![연결 서비스, 날짜별 Google Drive 보관함, 데일리 브리프](wireframes/03-drive-daily-brief.png)

## 베타 실행 화면

테스트 자료를 넣은 Electron 보관함과 iPhone 시뮬레이터에서 캡처했습니다.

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

[연결 및 검증 안내](SETUP.md) · [iPhone 연동 규칙](DRIVE.md)

위 슬라이드와 HTML은 초기 설계 시안입니다. 현재 베타는 Mac과 iPhone이 같은 Google Cloud 프로젝트를 사용합니다. 실제 계정 연결 전에 [설정](SETUP.md)을 확인하세요.
