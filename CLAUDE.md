# 추첨 게임 개발 가이드

## 개요
single page 추첨 게임들을 만듭니다. 모든 게임은 아래 플랫폼 규격을 준수해야 합니다.

## 게임 메타데이터 주석 규격
모든 게임 index.html 파일 최상단에 아래 형식의 주석을 필수로 포함합니다:

<!--
@game-meta
{
  "id": "game-folder-name",
  "title": "게임 제목",
  "emoji": "🎮",
  "category": "카테고리",
  "description": "게임 설명 (1-2문장)",
  "features": ["특징1", "특징2"],
  "color": "accent-color-name",
  "badge": "NEW|인기|null",
  "version": "1.0.0",
  "updated": "2025-01-01",
  "author": {
    "name": "Euiyun Edwin Kim",
    "email": "geniuskey@gmail.com",
    "github": "geniuskey"
  },
  "urls": {
    "service": "https://playpick.euiyun.com/{id}/",
    "repository": "https://github.com/geniuskey/lottery"
  },
  "license": "MIT",
  "copyright": "© 2025 Euiyun Edwin Kim. Licensed under the MIT License."
}
@end-game-meta
-->

### 메타데이터 필드 설명
- id: 게임 폴더명과 동일 (URL 경로에 사용)
- title: 한글 게임 제목
- emoji: 대표 이모지 1개
- category: 레이싱|서바이벌|토너먼트|보드게임|회피게임|액션|퍼즐|전략|추첨
- description: 게임 설명 (40-80자 권장)
- features: 게임 특징 배열 (2개 권장, 이모지+텍스트 형식)
- color: marble|zombie|rps|bingo|chestnut|blue|green|purple|pink|orange|yellow|red|cyan
- badge: 뱃지 텍스트 (없으면 null)
- version: 시맨틱 버전
- updated: 최종 수정일
- license: 라이선스 유형
- copyright: 저작권 표시 문구

## SEO 메타 태그 규격
`<head>` 섹션에 다음 메타 태그를 포함하여 검색엔진 최적화 및 소셜 미디어 공유를 지원합니다.
메타데이터 필드값은 @game-meta의 해당 값을 사용합니다.

### 필수 메타 태그 템플릿
```html
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <script defer src="../assets/analytics.js"></script>

    <title>{title} – {검색어를 담은 짧은 설명} 추첨 게임 | PLAYPICK</title>

    <!-- SEO 기본 -->
    <meta name="description" content="{description}">
    <meta name="author" content="{author.name}">
    <meta name="keywords" content="{title}, 추첨, 게임, lottery, {category}, {추가 키워드}">
    
    <!-- Open Graph (카카오톡, 페이스북, 슬랙 등) -->
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="PLAYPICK">
    <meta property="og:title" content="{title} – {검색어를 담은 짧은 설명} 추첨 게임">
    <meta property="og:description" content="{description}">
    <meta property="og:url" content="{urls.service}">
    <meta property="og:locale" content="ko_KR">
    <meta property="og:image" content="https://playpick.euiyun.com/assets/og/{id}.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="{title} — PLAYPICK 추첨 게임">
    
    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="https://playpick.euiyun.com/assets/og/{id}.jpg">
    <meta name="twitter:title" content="{title} – {검색어를 담은 짧은 설명} 추첨 게임">
    <meta name="twitter:description" content="{description}">
    
    <!-- 추가 SEO -->
    <link rel="canonical" href="{urls.service}">
    <link rel="icon" type="image/svg+xml" href="../assets/icons/{id}.svg">
    <link rel="apple-touch-icon" href="../assets/icons/{id}.png">
    <meta name="robots" content="index, follow">
    
    <!-- 기타 리소스 -->
    <link href="https://fonts.googleapis.com/css2?family=..." rel="stylesheet">
</head>
```

### SEO 메타 태그 필드 설명
| 태그 | 용도 | 값 |
|------|------|-----|
| description | 검색 결과 설명 | @game-meta description |
| author | 제작자 | @game-meta author.name |
| keywords | 검색 키워드 | 제목, 카테고리, 관련어 조합 |
| og:type | 콘텐츠 유형 | "website" 고정 |
| og:site_name | 사이트명 | "PLAYPICK" 고정 |
| title | 검색 결과 제목 | 페이지마다 다르게, "추첨"을 포함해 이모지 없이 작성 |
| og:title | 공유 시 제목 | title에서 "\| PLAYPICK"을 뺀 값 |
| og:description | 공유 시 설명 | @game-meta description |
| og:url | 페이지 URL | @game-meta urls.service |
| og:locale | 언어/지역 | "ko_KR" 기본 |
| og:image | 공유 이미지 | `assets/og/{id}.jpg`의 전체 주소 (상대 경로 금지) |
| twitter:card | 카드 유형 | "summary_large_image" 고정 |
| canonical | 대표 URL | @game-meta urls.service |
| robots | 크롤링 지시 | "index, follow" 고정 |

`node --test scripts/test_metadata.cjs`가 메타데이터와 메타 태그의 빠진 항목을 찾습니다.

## 게임 이름과 확대
- 홈 카드, `<title>`, @game-meta title, `<h1>`, 도움말, 결과 복사에는 같은 게임 이름을 씁니다. 기준은 홈 카드입니다.
- 화면 확대를 막는 `user-scalable=no`와 `maximum-scale`은 쓰지 않습니다. iOS가 저절로 확대하지 않도록 모바일 입력창 글자는 16px 이상으로 합니다.
- 터치 기기의 입력창과 선택창은 `assets/about.css`(홈은 `assets/home.css`)가 16px로 맞춥니다. 입력 요소를 추가하거나 바꾸면 `node scripts/check_mobile_fields.cjs`(Playwright 필요)를 실행합니다.

## 아이콘 규격
- 게임마다 전용 아이콘 `assets/icons/{id}.svg`를 만듭니다. 사이트 아이콘은 `favicon.svg`입니다.
- 64×64 viewBox, 모서리 `rx="14"` 타일, 게임 고유의 배경 그라데이션 위에 핵심 소재 하나만 크게 그립니다. 글자와 이모지는 쓰지 않고, 16px에서도 알아볼 수 있어야 합니다.
- SVG를 만들거나 고친 뒤 `node scripts/build_icons.cjs`로 홈 화면용 180px PNG를 다시 만듭니다.

## 공유(OG) 이미지 규격
- 1200×630 JPG `assets/og/{id}.jpg`를 사용합니다. 홈은 `assets/og/home.jpg`입니다.
- `node scripts/build_og_images.cjs {id}`가 홈 카드의 제목·소개·그림과 게임 아이콘으로 만듭니다. 카드나 아이콘을 바꾸면 다시 실행합니다. 주인공이 글자에 가리면 스크립트의 `crop` 값을 조정합니다.
- 이미 공유된 이미지를 바꿀 때는 주소 뒤에 `?v=2`처럼 버전을 붙여야 메신저 캐시가 갱신됩니다.

## 게임 소개, 비슷한 게임 링크, 구조화 데이터
- 게임 화면 아래에 소개 글, 참가·당첨 인원, 비슷한 게임 4개를 둡니다. 스타일은 `assets/about.css`, 경기 중 스페이스바 스크롤 방지는 `assets/about.js`입니다.
- 문구는 `scripts/build_about.cjs`에서 고치고 `node scripts/build_about.cjs`로 모든 게임에 반영합니다. HTML의 `about:start`~`about:end` 사이는 직접 고치지 않습니다.
- 게임 이름, 한 줄 소개, 최대 인원은 홈 카드에서 가져옵니다. 게임을 추가하거나 빼면 소개 글도 함께 맞춥니다.
- 같은 스크립트가 `VideoGame`과 `BreadcrumbList` JSON-LD도 넣습니다. 별점이나 후기처럼 실제로 없는 값은 넣지 않습니다.
- 소개 글은 게임마다 다르게, 실제 규칙과 맞는 내용만 씁니다.

## Google Analytics 규격
게임 페이지의 `<head>`에서 공용 Analytics 태그를 불러옵니다. 포털에서는 `./assets/analytics.js`를 사용합니다.

```html
<script defer src="../assets/analytics.js"></script>
```

태그는 운영 주소(`playpick.euiyun.com`)와 옛 주소(`pages.euiyun.com/lottery/`)에서만 실행됩니다. 측정 ID는 `G-GFTNV73W8L`입니다.

## Side Bar 구성 규격
* 최상단: 좌측 title, 우측 ? 버튼(도움말 모달)
* 참여자 명단 입력
* 게임별 설정 요소 2-3개
* 참여자/설정은 localStorage에 저장하여 유지
* "🎮 시작", "↺"(초기화) 버튼
* 실시간 랭킹 보드
* 하단 footer: 결과 복사, GitHub, 커피 사주기 버튼

## 참여자 입력 규격
### 입력 형식
- **구분자**: 쉼표(,) 또는 줄바꿈으로 참여자 구분
- **복제 표기**: `이름*n` 형식으로 n명 생성 (예: 철수*3 → 철수 1, 철수 2, 철수 3). `이름*0`은 0명
- **placeholder**: `이름을 입력하세요 (줄바꿈 또는 쉼표)\n예: 철수, 영희*3, 민수`
- **기본값**: `영수, 영호, 영식, 영철, 광수, 상철`

### 파싱 함수 (공통)
게임마다 따로 만들지 않고 `assets/roster.js`를 게임 스크립트보다 먼저 불러와 씁니다.

```html
<script src="../assets/roster.js"></script>
```
```javascript
const { names, labels, total, overflow } = Roster.parse(textarea.value, MAX);
```
- `labels`는 서로 겹치지 않는 표시 이름입니다. 화면, 결과, 추첨 시드에 씁니다. `names`는 입력한 그대로의 이름입니다.
- `overflow`가 참이면 정원 초과를 화면에 알리고 시작을 막습니다. 두 목록은 정원까지만 담기므로 그대로 시작하면 뒤쪽 참가자가 추첨에서 빠집니다.
- 고친 뒤에는 `node --test scripts/test_roster.cjs`와 `node scripts/check_rosters.cjs`(Playwright 필요)를 실행합니다.

## 명단 이어쓰기와 결과 복사 (공통)
`assets/play.js`가 맡습니다. `scripts/build_about.cjs`가 모든 게임에 넣어 줍니다.
- **명단 이어쓰기**: 마지막에 쓴 명단을 다른 게임에서도 불러오고, 되돌리기 알림을 띄웁니다. 명단 입력창의 `input` 이벤트에 화면이 갱신되어야 합니다. 그림을 불러온 뒤에야 입력창을 여는 게임은 준비가 끝날 때 `Play.carry()`를 부릅니다.
- **결과 복사**: `await Play.copy(text)`를 씁니다. 게임 링크를 끝에 붙이고, 실제로 복사됐는지를 돌려줍니다. 결과 문구에 링크를 따로 넣지 않습니다.
- **측정**: 방문당 첫 추첨(`draw_start`)과 결과 복사(`share`)를 GA4로 보냅니다. 참가 인원수만 보내고 이름은 절대 보내지 않습니다.
- 고친 뒤에는 `node scripts/check_play.cjs`(Playwright 필요)를 실행합니다. 모든 게임을 끝까지 진행해 봅니다. `BROWSER=webkit`을 앞에 붙이면 Safari 엔진으로 확인합니다.

## 자동 테스트
`main` 푸시와 PR마다 GitHub Actions(`tests.yml`)가 `scripts/test_*.cjs`와 `scripts/check_*.cjs`를 모두 실행합니다. 같은 이름 형식으로 만든 새 파일도 자동으로 포함됩니다. 실패해도 사이트 배포는 막지 않으므로 푸시한 뒤 결과를 확인합니다.

## Footer 버튼 코드
```html
<div class="sidebar-footer">
  <a href="../" class="icon-btn" data-tooltip="추첨 포탈 홈">
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
  </a>
  <button class="icon-btn" id="copyResultBtn" data-tooltip="결과 복사">
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
  </button>
  <a href="https://github.com/geniuskey/lottery" target="_blank" class="icon-btn" data-tooltip="GitHub 저장소">
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"></path></svg>
  </a>
  <a href="https://buymeacoffee.com/euiyun" target="_blank" class="icon-btn" data-tooltip="커피 사주기 ☕">
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.216 6.415l-.132-.666c-.119-.598-.388-1.163-1.001-1.379-.197-.069-.42-.098-.57-.241-.152-.143-.196-.366-.231-.572-.065-.378-.125-.756-.192-1.133-.057-.325-.102-.69-.25-.987-.195-.4-.597-.634-.996-.788a5.723 5.723 0 00-.626-.194c-1-.263-2.05-.36-3.077-.416a25.834 25.834 0 00-3.7.062c-.915.083-1.88.184-2.75.5-.318.116-.646.256-.888.501-.297.302-.393.77-.177 1.146.154.267.415.456.692.58.36.162.737.284 1.123.366 1.075.238 2.189.331 3.287.37 1.218.05 2.437.01 3.65-.118.299-.033.598-.073.896-.119.352-.054.578-.513.474-.834-.124-.383-.457-.531-.834-.473-.466.074-.96.108-1.382.146-1.177.08-2.358.082-3.536.006a22.228 22.228 0 01-1.157-.107c-.086-.01-.18-.025-.258-.036-.243-.036-.484-.08-.724-.13-.111-.027-.111-.185 0-.212h.005c.277-.06.557-.108.838-.147h.002c.131-.009.263-.032.394-.048a25.076 25.076 0 013.426-.12c.674.019 1.347.067 2.017.144l.228.031c.267.04.533.088.798.145.392.085.895.113 1.07.542.055.137.08.288.111.431l.319 1.484a.237.237 0 01-.199.284h-.003c-.037.006-.075.01-.112.015a36.704 36.704 0 01-4.743.295 37.059 37.059 0 01-4.699-.304c-.14-.017-.293-.042-.417-.06-.326-.048-.649-.108-.973-.161-.393-.065-.768-.032-1.123.161-.29.16-.527.404-.675.701-.154.316-.199.66-.267 1-.069.34-.176.707-.135 1.056.087.753.613 1.365 1.37 1.502a39.69 39.69 0 0011.343.376.483.483 0 01.535.53l-.071.697-1.018 9.907c-.041.41-.047.832-.125 1.237-.122.637-.553 1.028-1.182 1.171-.577.131-1.165.2-1.756.205-.656.004-1.31-.025-1.966-.022-.699.004-1.556-.06-2.095-.58-.475-.458-.54-1.174-.605-1.793l-.731-7.013-.322-3.094c-.037-.351-.286-.695-.678-.678-.336.015-.718.3-.678.679l.228 2.185.949 9.112c.147 1.344 1.174 2.068 2.446 2.272.742.12 1.503.144 2.257.156.966.016 1.942.053 2.892-.122 1.408-.258 2.465-1.198 2.616-2.657.34-3.332.683-6.663 1.024-9.995l.215-2.087a.484.484 0 01.39-.426c.402-.078.787-.212 1.074-.518.455-.488.546-1.124.385-1.766zm-1.478.772c-.145.137-.363.201-.578.233-2.416.359-4.866.54-7.308.46-1.748-.06-3.477-.254-5.207-.498-.17-.024-.353-.055-.47-.18-.22-.236-.111-.71-.054-.995.052-.26.152-.609.463-.646.484-.057 1.046.148 1.526.22.577.088 1.156.159 1.737.212 2.48.226 5.002.19 7.472-.14.45-.06.899-.13 1.345-.21.399-.072.84-.206 1.08.206.166.281.188.657.162.974a.544.544 0 01-.169.364z"></path></svg>
  </a>
</div>
```

## 기술 요구사항
- Single HTML 파일 (CSS/JS 임베디드)
- 모바일 반응형 디자인
- 다크 테마 (glassmorphism 효과)
- HTML5 Canvas 게임 렌더링
- localStorage 설정 저장
- 10-60초 내 게임 완료
- 실시간 랭킹 업데이트

## 저작권
`@game-meta`의 `copyright` 필드에 `"© 2025 Euiyun Edwin Kim. Licensed under the MIT License."` 형식으로 적습니다. 화면에 표시하는 것은 선택입니다.
