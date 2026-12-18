# NIKKE Overload Analyzer

**승리의 여신: 니케(GODDESS OF VICTORY: NIKKE)** 블라블라링크(Blablalink) 데이터 기반 오버로드 장비 분석·추천 매칭·공유 웹 애플리케이션입니다.  
별도의 백엔드 서버나 빌드 도구 없이 **GitHub Pages**와 **GitHub Actions**만으로 무료 운영할 수 있도록 순수 ES Modules와 객체지향(OOP) 아키텍처로 설계했습니다.

---

## 주요 특징

- **Zero-Backend & Zero-Build**: 별도 서버·DB·번들러 없이 GitHub Pages에 푸시만 하면 바로 동작합니다.
- **추천 오버로드 & 완성 줄 수(매칭) 자동 비교**: `letsdoro.com/guide`의 추천 오버로드를 `LV` 열 바로 옆에 표시하고, 고정 옵션과 선택 옵션(`중 N`)을 반영해 완성 줄 수(`11/12` 등)와 상세 툴팁을 자동 계산합니다.
- **GitHub Actions 주간 자동 크롤링**: Public 저장소 무료 표준 러너에서 Playwright로 추천 오버로드 가이드를 주기적으로 수집하고 변경 시에만 `data/recommended-overloads.json`을 자동 커밋합니다.
- **하드코딩 유저 ID·쿠키 완전 제거**: Base64 `openid` 디코딩을 포함한 6단계 폴백 체인으로 현재 로그인된 유저(또는 공개 도감 대상)의 ID를 동적 감지합니다.
- **원클릭 자동 전송 & URL 해시 공유**: `CompressionStream('deflate-raw')` 압축과 `#d=...` 해시로 별도 DB 없이 새 탭 전달 및 링크 공유를 지원합니다.

---

## 프로젝트 구조

```text
nikke-overload-analyzer/
├── .github/
│   └── workflows/
│       └── update-guide.yml          # GitHub Actions 주간 자동 크롤링 워크플로우
├── scripts/
│   └── crawl-letsdoro.mjs            # Playwright 기반 추천 오버로드 수집 스크립트
├── data/
│   └── recommended-overloads.json    # 추천 오버로드 데이터 (초기 80명, 자동 갱신 대상)
├── index.html                        # GitHub Pages 진입점
├── README.md                         # 프로젝트 문서
├── LICENSE.txt                       # MIT 라이선스
├── .gitignore                        # Git 제외 목록
├── css/
│   └── style.css                     # 다크 테마 및 스크롤/애니메이션 스타일
├── src/
│   ├── main.js                       # NikkeOverloadApp (메인 컨트롤러)
│   ├── config/
│   │   └── constants.js              # 옵션 매핑, 테이블 스키마, 필터 상수
│   ├── models/
│   │   └── NikkeOverload.js          # OverloadStat, NikkeOverloadRecord, OverloadRoster
│   ├── services/
│   │   ├── RecommendationService.js  # 추천 JSON 로드, 규칙 파싱, 매칭 줄 수 계산
│   │   ├── CodecService.js           # deflate-raw + Base64URL 압축/해제 및 공유 링크
│   │   ├── DataParserService.js      # Raw Blablalink JSON / 집계 Row 파싱
│   │   ├── StorageService.js         # localStorage 영속화 및 UTF-8 BOM CSV 내보내기
│   │   └── BookmarkletFactory.js     # 배포 URL 자동 바인딩 북마크릿 빌더
│   └── ui/
│       └── DashboardView.js          # ToastNotifier, StatsSummaryView, OverloadTableView, ImportModalView
└── bookmarklet/
    └── blablalink-extractor.js       # 개발자/기여자용 북마크릿 OOP 원본 소스
```

---

## GitHub 저장소 푸시 및 설정 방법

1. 로컬에 저장소를 클론하거나 기존 폴더에 이 파일들을 덮어씌웁니다.
   ```bash
   git clone https://github.com/hansol2339/nikke-overload-analyzer.git
   cd nikke-overload-analyzer
   # 압축 해제한 파일들을 이 폴더에 덮어쓴 뒤:
   git add .
   git commit -m "feat: add recommended overload matching, GitHub Actions crawler, and bookmarklet fixes"
   git push origin main
   ```
2. **GitHub Pages 활성화**: 저장소 **Settings → Pages**에서 Branch를 `main` / `/ (root)`로 선택 후 **Save**.
3. **GitHub Actions 권한 확인**: **Settings → Actions → General → Workflow permissions**가 **Read and write permissions**인지 확인한 뒤, **Actions → Update Recommended Overloads → Run workflow**로 첫 동작을 테스트합니다.

---

## 사용 방법

1. 배포된 웹앱 상단의 **북마크릿 / 가져오기** 패널에서 **니케 오버로드 분석기** 버튼을 북마크 바로 드래그합니다.
2. [Blablalink](https://www.blablalink.com/)에 로그인한 뒤 **시프티패드 → 니케 도감(`/shiftyspad/nikke-list`)** 화면으로 이동합니다.
3. 북마크릿을 클릭하면 새 탭으로 웹앱이 열리며 오버로드 분석 표와 추천 매칭 결과가 자동으로 표시됩니다.
