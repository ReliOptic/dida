# Dida · 디다

맥 바탕화면에서 파일을 도토리처럼 모으는 작은 다람쥐입니다. 평소에는 배경이나 창 테두리 없이 디다만 보입니다. 얼굴을 누르면 보관함이 열립니다.

[선택한 B 시안](art/concepts/Dida-B.png)의 적갈색 펠트, 청록색 모직 케이프와 나무 단추를 3D로 만들었습니다. [애셋 안내서](art/CHARACTER.md)에서 클립 이름과 프레임, 재질 연결 방법을 볼 수 있습니다.

<img src="app/assets/dida.png" width="400" alt="도토리를 양 앞발로 쥔 디다의 3D 렌더">

## 맥에서 쓰기

1. Apple Silicon 맥은 `Dida-2-arm64.zip`, Intel 맥은 `Dida-2-x64.zip`을 풀고 Dida.app을 응용 프로그램으로 옮깁니다. 두 빌드는 macOS 12 이상을 대상으로 합니다. 테스트용 임시 서명을 사용하며 Apple 개발자 인증 및 공증은 받지 않았습니다. macOS가 실행을 제한할 수 있습니다.
2. 디다를 원하는 곳으로 끌어 놓습니다. 디다를 클릭하면 보관함, 우클릭하면 설정이 열립니다. 보관함 우측 상단의 전원 버튼으로 앱을 종료합니다.
3. **Google Drive에 모으기**에서 저장 위치를 선택합니다. 먼저 Mac용 Google Drive 앱에 로그인한 뒤 Finder에 표시되는 내 드라이브 안의 폴더를 선택하세요. 디다는 선택한 위치에 전용 Dida 폴더를 만들고, 동기화는 Mac용 Google Drive가 담당합니다. 일반 로컬 폴더를 선택하면 로컬에만 저장됩니다.
4. **새 폴더**를 누르면 만든 폴더가 바로 열립니다. Finder에서 디다에게 파일을 끌어다 놓거나 **파일 추가**로 여러 개를 선택합니다. 보관함을 닫아도 현재 폴더가 유지됩니다. 앱을 다시 시작하면 마지막 보관함의 최상위 폴더가 열립니다.
5. **자동 정리**로 유형별 개수를 확인한 뒤 **정리하기**를 누릅니다. 현재 폴더의 사본만 확장자에 따라 정리합니다. **Finder에서 열기**로 저장한 파일을 확인할 수 있습니다.

저장 위치를 바꿀 때 **기존 보관함도 함께 복사**를 체크하면 로컬 보관함에 있던 자료와 폴더 구조를 함께 가져갑니다. 원래 보관함은 유지되며, 다시 연결할 때 또 복사하면 같은 이름에 번호가 붙습니다. 로컬 기본 경로는 Electron 사용자 데이터 폴더 아래의 `Dida`입니다. 앱은 파일을 복사하고, 동일한 이름에는 번호를 붙입니다. 별도 색인에 기록된 자료만 표시하며 Finder에서 직접 옮기거나 수정한 파일은 다시 연결되지 않을 수 있습니다. Google Drive의 업로드 완료 여부는 Finder에서 확인하세요. Drive 계정의 비밀번호나 토큰을 받지 않습니다.

## 설정

디다를 우클릭하거나 보관함에서 톱니바퀴를 누르세요. 앱에 포커스가 있으면 ⌘ + , 로도 열 수 있습니다. Esc로 닫으면 다시 캐릭터만 보입니다. 변경 사항은 이 기기에 저장됩니다.

- **평소 움직임**을 쉬기, 보통, 활발하게 중에서 고릅니다. 쉬기는 자발적인 큰 동작을 멈춥니다. 마우스 따라보기는 별도로 끌 수 있습니다.
- **동작 미리보기**에서 탐색·세수·숨기기·간식·낮잠을 재생합니다. 실제 파일을 변경하지 않습니다.
- **놓은 파일 바로 분류**를 켜면 새로 들어오는 파일을 현재 폴더 아래의 문서, 이미지, 동영상 등으로 분류합니다. 기존 파일은 보관함의 자동 정리로 따로 정리합니다.
- **저장 위치**에서 대상 폴더를 확인하거나 바꿉니다. 파일이 저장됐다는 표시는 선택한 폴더에 사본을 쓰고 크기를 검증했다는 뜻입니다. 브라우저에만 저장하는 경우에는 IndexedDB 쓰기 완료를 표시합니다.

## 캐릭터와 동작

- Three.js의 절차적 3D 모델입니다. Shift를 누른 채 마우스를 좌우로 끌거나 키보드 좌우 방향키를 누르면 모델을 회전할 수 있습니다.
- 평소에 숨을 쉬고 코와 귀를 씰룩이며 주위를 살핍니다. 옆으로 뛰어가 냄새를 좇고 앞발로 볼을 닦거나 도토리를 묻는 동작이 이어집니다. 간식으로 도토리를 먹고, 한동안 조용하면 졸기도 합니다.
- 메뉴가 닫힌 상태에서 파일을 캐릭터의 보이는 부분으로 끌어 놓습니다. 3D 모델 표면과 커서의 교차점을 검사해 투명 여백에 놓은 파일은 받지 않습니다. PDF는 붉은 PDF 푯말을, 사진은 ‘사진’ 글자와 축소판을 양 앞발에 듭니다. 48 MB 초과 또는 디코딩할 수 없는 사진은 그림과 사진 라벨을 씁니다. 여러 파일을 놓으면 종류별 푯말이 수량과 함께 차례로 나타납니다. 드롭한 파일을 미리보기용 서버로 보내지 않습니다.
- 시스템의 동작 줄이기 설정을 따릅니다. 소프트웨어 기반 WebGL 2에서는 모델의 세부 묘사를 줄이고, WebGL 2가 없으면 정지 이미지로 전환합니다.

## 설치 없이 열기

단일 파일 `Dida-2.html`을 Chrome이나 Edge에서 열어 파일을 모아 볼 수 있습니다. 웹 버전은 브라우저 창 안에서 작동합니다. Mac 앱, 다른 브라우저, 미리보기 사이트와 로컬 보관함이 각각 분리됩니다. 중요한 파일은 쓰기 권한을 허용한 실제 폴더에 저장하세요.

## 개발

Node.js 22.12 이상과 npm을 사용합니다.

```sh
npm ci
npm start
```

- `npm run dev`로 3000번 포트에서 웹 미리보기를 실행합니다. 웹은 처음에는 해당 브라우저의 IndexedDB에 저장합니다. Chrome이나 Edge에서 최상위 창으로 열면 저장 위치에서 폴더를 연결해 다음 드롭부터 계속 그곳에 기록할 수 있습니다. 브라우저가 권한을 다시 요청하면 저장 위치에서 허용하세요. 사이트 데이터를 지우면 브라우저 보관함과 연결 정보, 색인이 사라집니다. 디스크에 저장한 파일은 유지됩니다. 화면에서 투명하게 남은 영역에는 브라우저 기본 바탕색이 보일 수 있습니다.
- `npm run build && node scripts/portable.mjs`로 단일 HTML을 만들고 `node test/portable.mjs`로 독립 실행을 검사합니다.
- `npm run mac`으로 두 아키텍처의 ZIP을 만듭니다. macOS에서는 codesign으로 임시 서명합니다. 다른 시스템에서 로컬 Electron 배포본과 Apple Codesign을 사용할 때는 `ELECTRON_ZIP_DIR` 및 `RCODESIGN`에 각각 디렉터리와 실행 파일 경로를 지정합니다.
- 아래 명령으로 앱과 동일한 모델에서 에셋을 내보냅니다. 웹 도구에는 Playwright Chromium, 애니메이션 WebP에는 FFmpeg, 편집용 장면에는 Blender 4.3.2를 사용했습니다. 환경 변수 `CHROMIUM`으로 다른 Chromium 실행 파일을 지정할 수 있습니다.
- `npm test`로 저장소 동작을 검사합니다. 미리보기를 켠 상태에서 `node test/drop.mjs`로 드롭과 회전을, `node test/browser.mjs`로 웹 동작을, `node test/settings.mjs`로 설정, 푯말과 파일 시스템 연결을 검사합니다. 빌드 후 `node test/desktop.mjs`로 Electron 동작을 검사합니다. Linux의 별도 디스플레이 없는 테스트는 `HEADLESS=1`을 사용합니다. 설치된 Electron을 쓰려면 `ELECTRON_BIN`에 실행 파일 경로를 지정합니다.

이 프로젝트의 맥용 테스트 빌드는 Linux에서 크로스 패키징했습니다. 실제 macOS와 Google Drive의 원격 동기화는 별도 확인이 필요합니다.

## 에셋 만들기와 검증

프로젝트 디렉터리에서 아래 명령을 실행합니다. 기본 내보내기 폴더는 `release/character`입니다. 먼저 `npx playwright install chromium`으로 브라우저를 설치하거나 이미 설치되어 있는 Chromium을 지정합니다.

```sh
node scripts/export.mjs release/character
node scripts/textures.mjs release/character
node scripts/render.mjs release/character
node scripts/render.mjs release/character --habits
node scripts/render.mjs release/character --signs
blender -b --python-exit-code 1 -P scripts/studio.py -- release/character
node test/character.mjs release/character --proofs
blender -b release/character/model/Dida-B.blend --python-exit-code 1 -P test/scene.py
```

- `scripts/render.mjs`는 앱 아이콘과 정지 이미지를 갱신합니다. PNG만 다시 만들려면 경로 뒤에 `--stills-only`, WebP만 만들려면 `--motion-only`를 붙입니다.
- `test/character.mjs`는 GLB 다섯 개를 GLTFLoader로 다시 읽습니다. 두 캐릭터의 열 개의 클립을 각각 초당 24프레임으로 샘플링해 관절과 모프를 비교하고, 각 소품이 고밀도 모델과 일치하는지 검사합니다. `--proofs` 옵션은 다시 읽은 모델로 투명 PNG도 렌더링합니다.
- `test/scene.py`는 저장한 Blender 파일을 다시 열어 786프레임 전체에서 카드가 보이는 구간을 검사합니다.
