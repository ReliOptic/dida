# Dida 제품 방향과 와이어프레임

Dida는 맥, 아이폰, 여러 작업 도구에서 사용자가 고른 자료를 Google Drive에 날짜별로 모으고, 하루 동안 모인 내용을 데일리 브리프로 보여주는 3D 다람쥐입니다. 디다가 도토리를 주워 모으듯, 사용자는 파일을 건네거나 보관할 사진과 노트를 고릅니다.

[전체 슬라이드 PDF](wireframes/Dida-flow.pdf) · [사진 선택을 체험할 수 있는 HTML 다운로드](https://raw.githubusercontent.com/ReliOptic/dida/main/docs/wireframes/Dida-flow.html)

## Mac에서 자료 모으기

캐릭터에 파일을 놓으면 PDF 푯말이나 사진 썸네일을 보여줍니다. 클릭하면 보관함, 우클릭하면 설정이 열립니다. 다음 버전에서는 기기에 저장된 상태와 Drive 서버에서 확인된 상태를 화면에서 구분합니다.

![맥의 파일 드롭, 보관함, 저장 위치 및 동기화 설정](wireframes/01-mac.png)

## iPhone에서 오늘 사진 고르기

홈 화면 위젯을 중심으로 설계합니다. Apple 단축어의 개인용 자동화에서 원하는 시간을 지정하면, 그날의 사진을 검토할 수 있도록 알립니다. 위젯 또는 알림을 눌러 사진을 열고, 제외할 사진만 선택 해제한 뒤 나머지를 Drive에 저장합니다. 저녁 9시는 예시입니다. WidgetKit 위젯을 제공하고 사진 권한, 선택 화면, App Intents를 연결하는 소형 iOS 앱을 함께 구성합니다.

![아이폰 단축어 자동화, 홈 화면 위젯, 오늘 사진 선택](wireframes/02-iphone.png)

## Google Drive 날짜별 보관과 데일리 브리프

Mac 파일, iPhone 사진, Obsidian 노트, Notion 페이지, Slack 메시지를 한 곳에 모읍니다. 초기에는 공유 메뉴를 통해 사용자가 고른 자료를 받고, 이후 서비스별로 지정한 범위에 자동 수집을 추가합니다.

사진은 촬영일, 다른 자료는 수집일을 기준으로 `Dida/YYYY/MM/DD/` 아래에 보관합니다. 저장이 확인된 항목을 바탕으로 하루 한 번 브리프를 만들고, Mac과 iPhone에서 같은 브리프를 열어 원본으로 이동할 수 있게 합니다.

![연결 서비스, 날짜별 Google Drive 보관함, 데일리 브리프](wireframes/03-drive-daily-brief.png)

## Google Drive 검증 상태

v0.2.0은 사용자가 지정한 폴더에 파일을 복사하고 Mac용 Google Drive가 서버 동기화를 맡습니다. 폴더 연결, 파일 복사, 자동 분류, 설정 유지 테스트는 통과했습니다. 연결된 Google Drive 계정에서 폴더 검색은 가능했으며, Mac용 Drive를 통한 실제 서버 업로드는 아직 검증이 필요합니다.

## 개발 순서

| 목표 버전 | 범위 |
| --- | --- |
| v0.3 | Google OAuth 직접 연결, 날짜별 저장, 중복 방지 |
| v0.4 | iPhone 위젯, 단축어 자동화, 오늘 사진 선별 |
| v0.5 | 데일리 브리프 자동 생성, Mac과 iPhone 동기화 |
| v0.6 | Obsidian, Notion, Slack 연동 |

신규 기능은 설계 단계입니다. HTML 시안은 예시 사진의 선택 상태만 바꿉니다.
