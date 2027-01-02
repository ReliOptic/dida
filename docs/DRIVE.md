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
    daily-brief.json
```

- 수집 기기의 현지 달력으로 날짜를 결정합니다. 사진은 촬영일, 다른 자료는 수집일입니다. EXIF가 없으면 수집일로 처리합니다. iPhone은 사진 보관함의 촬영일을 사용합니다.
- 기본 드라이브 루트에서 사용자 지정 속성 `didaRoot=1`이 있는 Dida 폴더를 찾습니다. 같은 이름의 다른 폴더와 합치지 않습니다. 하위 폴더는 부모 ID와 이름으로 찾습니다. 휴지통은 제외합니다.
- 기기 간 조회를 위해 Google Drive 파일의 `properties`에 아래 필드를 기록합니다. 인증 정보와 원문은 속성에 기록하지 않습니다.

| 키 | 값 |
| --- | --- |
| `didaDay` | 현지 날짜 `YYYY-MM-DD` |
| `didaRole` | 원본 사본은 `item`, 데일리 브리프는 `brief`, 같은 내용의 `daily-brief.json`은 `briefData` |
| `didaKey` | 업로드한 바이트의 SHA-256, 소문자 16진수 |
| `didaSource` | `Mac`, `iPhone`, `Obsidian`, `Notion`, `Slack`, `링크`, `Dida` |

같은 계정에서 이미 확인된 `item`의 내용이 같으면 첫 사본을 유지합니다. 저장 뒤 서버의 `size`와 `sha256Checksum`을 확인합니다. Mac은 서버에서 확인한 항목만 포함해 날짜별 `brief` 한 개를 생성하고 내용이 바뀌면 갱신합니다. 동시 최초 쓰기에 대해 Drive는 폴더명이나 속성의 유일성을 보장하지 않으므로 브리프 조회에서도 같은 해시를 한 번만 셉니다.

## daily-brief.json

Dida가 만들고 iPhone 앱과 위젯, 허락한 외부 도구가 읽습니다. 파일은 사용자 본인의 Drive에만 있습니다. [스키마와 생성 코드](../app/archive.js)

```json
{
  "day": "2027-01-02",
  "updatedAt": "2027-01-02T22:00:00+09:00",
  "summary": "사진 12장, 링크 2개",
  "counts": {"photos": 12, "files": 0, "links": 2},
  "items": [{
    "id": "SHA-256", "title": "도토리 저장법", "kind": "local", "excerpt": "건조와 냉장의 차이",
    "platformLabel": "example.org", "launchUrl": "https://example.org/"
  }]
}
```

- `counts`는 그날 모은 자료의 수입니다. `kind`는 원본이 열리는 곳이며 `tiffin`, `drive`, `obsidian`, `notion`, `slack`, `local` 중 하나입니다. 일반 웹 링크는 `local`입니다.
- `launchUrl`은 `https` 또는 `obsidian://open`만 허용합니다. 제목, 주소, 개수는 Dida가 채웁니다. 연결한 에이전트는 `summary`와 `excerpt`의 문장만 다듬습니다.
- Drive를 연결한 Mac은 낮에도 새 자료가 확인되면 이 파일을 갱신합니다. 지정 시각에는 `브리프.md` 저장, 에이전트 요약, 알림을 진행합니다. 내용이 같으면 `updatedAt`을 바꾸지 않아 다시 올리지 않습니다.

## iPhone 앱과 위젯

앱은 `didaDay`와 `didaRole=briefData`로 조회하고, 없으면 이전 버전의 `brief`(Markdown)를 읽습니다. 앱과 위젯은 App Group `group.com.relioptic.dida`의 오늘 브리프와 사진 수만 공유합니다. 로그아웃하면 브리프 캐시를 지웁니다.

| 주소 | 동작 |
| --- | --- |
| `dida://brief?day=today` | 위젯의 첫 탭. 오늘 브리프 |
| `dida://open?url=…` | 위젯의 항목. 검증한 `https` 또는 Obsidian 원본 |
| `dida://photos` | 오늘 사진 선별 |

iOS가 정하는 시점에 앱이 백그라운드에서 브리프를 새로 받습니다. Mac 앱이 실행되는 동안에만 자동 수집과 브리프 생성이 동작합니다. 잠자기나 종료로 놓친 날짜는 다음 실행 때 확인합니다. 새 자료가 없는 날은 파일을 만들지 않습니다.
