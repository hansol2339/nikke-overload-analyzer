# NIKKE Overload Analyzer

**승리의 여신: 니케(GODDESS OF VICTORY: NIKKE)** 블라블라링크(Blablalink) 데이터 기반 오버로드 장비 분석 및 공유 웹 애플리케이션입니다.  
별도의 백엔드 서버나 빌드 도구 없이 **GitHub Pages**에 폴더 그대로 업로드해 즉시 운영할 수 있도록 순수 ES Modules와 객체지향(OOP) 아키텍처로 설계했습니다.

---

## 주요 특징

- **Zero-Backend & Zero-Build**: 별도 서버·DB·번들러 없이 GitHub Pages에 푸시만 하면 바로 동작합니다.
- **하드코딩 유저 ID 완전 제거**: 북마크릿 실행 시 URL 파라미터 → Blablalink 프로필 API → 쿠키 → 웹 스토리지 → 수동 입력 폴백 순으로 현재 로그인한 유저의 `intl_open_id`와 `nikke_area_id`를 동적으로 감지합니다.
- **원클릭 자동 전송 (URL 해시 압축)**: 팝업 차단 우회 패턴(`window.open` 선실행)과 브라우저 내장 `CompressionStream('deflate-raw')`를 결합해 클릭 한 번으로 GitHub Pages 새 탭에 데이터를 자동 전달합니다.
- **링크 하나로 스펙 공유**: 압축된 URL 해시(`#d=...`)를 복사해 DB 없이 다른 유저에게 본인의 오버로드 표를 공유할 수 있습니다.
- **완전한 클라이언트 보안**: 모든 데이터는 사용자 브라우저(`localStorage`)와 URL 해시 내에서만 처리됩니다.

---

## 프로젝트 구조 (OOP Architecture)

```text
nikke-overload-analyzer/
├── index.html                        # 진입점 (GitHub Pages 루트)
├── README.md                         # 프로젝트 문서
├── LICENSE.txt                       # MIT 라이선스
├── css/
│   └── style.css                     # 다크 테마 및 스크롤/애니메이션 스타일
├── src/
│   ├── main.js                       # NikkeOverloadApp (컨트롤러 / 의존성 조립)
│   ├── config/
│   │   └── constants.js              # 옵션 매핑, 테이블 스키마, 스토리지 키 상수
│   ├── models/
│   │   └── NikkeOverload.js          # OverloadStat, NikkeOverloadRecord, OverloadRoster 도메인 모델
│   ├── services/
│   │   ├── CodecService.js           # deflate-raw + Base64URL 압축/해제 및 공유 링크 생성
│   │   ├── DataParserService.js      # Raw Blablalink JSON / 집계 Row 파싱 및 정규화
│   │   ├── StorageService.js         # localStorage 영속화 및 UTF-8 BOM CSV 내보내기
│   │   └── BookmarkletFactory.js     # 배포 URL 자동 바인딩 북마크릿 빌더
│   └── ui/
│       └── DashboardView.js          # ToastNotifier, StatsSummaryView, OverloadTableView, ImportModalView
└── bookmarklet/
    └── blablalink-extractor.js       # 개발자/기여자용 북마크릿 OOP 원본 소스
```

---

## GitHub Pages 배포 방법

1. GitHub에서 새 **Public** 저장소를 생성합니다 (예: `nikke-overload-analyzer`).
2. 이 폴더의 모든 파일과 하위 폴더를 저장소 루트에 그대로 업로드(또는 `git push`)합니다.
3. 저장소 상단 **Settings → Pages**로 이동합니다.
4. **Build and deployment**에서 Source를 `Deploy from a branch`, Branch를 `main` / `/ (root)`로 선택하고 **Save**를 누릅니다.
5. 1~2분 뒤 발급되는 `https://<username>.github.io/<repo>/` 주소로 접속하면 북마크릿이 자동으로 본인 도메인에 바인딩되어 즉시 사용할 수 있습니다.

---

## 로컬 개발 실행

ES Modules(`<script type="module">`)을 사용하므로 `file://` 직접 열기 대신 로컬 정적 서버로 실행하세요.

```bash
# Python 3
python3 -m http.server 8000

# 또는 Node.js
npx serve .
```

브라우저에서 `http://localhost:8000`으로 접속하면 **샘플 데이터 체험** 버튼으로 UI와 기능을 바로 테스트할 수 있습니다.

---

## 사용 방법

1. 배포된 웹앱 상단의 **북마크릿 / 가져오기** 패널에서 **니케 오버로드 분석기** 버튼을 브라우저 북마크 바로 드래그합니다.
2. [Blablalink](https://www.blablalink.com/)에 로그인한 뒤 본인의 **니케 도감** 화면으로 이동합니다.
3. 북마크 바에 등록한 북마크릿을 클릭하면 새 탭으로 웹앱이 열리며 오버로드 분석 표가 자동으로 표시됩니다.
   - 팝업이 차단된 환경이라면 자동으로 클립보드에 JSON이 복사되며, 웹앱의 **수동 JSON 붙여넣기** 영역에 붙여넣어 사용할 수 있습니다.
