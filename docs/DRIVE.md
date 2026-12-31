# Dida의 Mac·iPhone 연동 규칙

같은 Google Cloud 프로젝트에서 발급한 플랫폼별 OAuth 클라이언트, 같은 사용자 계정, `drive.file` 권한을 씁니다. [Mac 전송 코드](../desktop/drive.cjs)와 [iPhone 전송 코드](../ios/Dida/Drive.swift)가 이 규칙을 공유합니다.

## 파일과 경로

```text
Dida/
  YYYY/MM/DD/
    사진/
    파일/
    노트와 링크/
    브리프.md
```

- 수집 기기의 현지 달력으로 날짜를 결정합니다. 사진은 촬영일, 다른 자료는 수집일입니다. EXIF가 없으면 수집일로 처리합니다. iPhone은 사진 보관함의 촬영일을 사용합니다.
- 기본 드라이브 루트에서 사용자 지정 속성 `didaRoot=1`이 있는 Dida 폴더를 찾습니다. 같은 이름의 다른 폴더와 합치지 않습니다. 하위 폴더는 부모 ID와 이름으로 찾습니다. 휴지통은 제외합니다.
- 기기 간 조회를 위해 Google Drive 파일의 `properties`에 아래 필드를 기록합니다. 인증 정보와 원문은 속성에 기록하지 않습니다.

| 키 | 값 |
| --- | --- |
| `didaDay` | 현지 날짜 `YYYY-MM-DD` |
| `didaRole` | 원본 사본은 `item`, 데일리 브리프는 `brief` |
| `didaKey` | 업로드한 바이트의 SHA-256, 소문자 16진수 |
| `didaSource` | `Mac`, `iPhone`, `Obsidian`, `Notion`, `Slack`, `링크`, `Dida` |

같은 계정에서 이미 확인된 `item`의 내용이 같으면 첫 사본을 유지합니다. 저장 뒤 서버의 `size`와 `sha256Checksum`을 확인합니다. Mac은 서버에서 확인한 항목만 포함해 날짜별 `brief` 한 개를 생성하고 내용이 바뀌면 갱신합니다. 동시 최초 쓰기에 대해 Drive는 폴더명이나 속성의 유일성을 보장하지 않으므로 브리프 조회에서도 같은 해시를 한 번만 셉니다.

## iPhone 위젯을 위한 경계

위젯은 이번 소스에 포함하지 않았습니다. [오늘 사진 확인](../ios/Dida/Photos.swift) 단축어는 알림만 보냅니다. 사진 접근 요청과 최종 선택은 [iOS 앱](../ios/Dida/DidaApp.swift)이 담당합니다. 새 위젯은 앱에서 선별 화면이나 해당 날짜의 브리프를 여는 진입점으로 연결할 수 있습니다. App Group, 위젯용 딥 링크와 타임라인은 별도 작업입니다.

브리프는 `didaDay`와 `didaRole=brief`로 조회한 뒤 `files/{id}?alt=media`로 읽는 UTF-8 Markdown입니다. Mac의 자동 저장 전에는 브리프가 없을 수 있습니다. 캐시에 표시할 경우 조회한 계정과 날짜를 구분하고 로그아웃 시 비웁니다.
