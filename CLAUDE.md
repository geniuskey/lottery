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
    "repository": "https://github.com/geniuskey/pickplay"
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

## 홈 카드 그림
- 카드 그림에는 게임에 실제로 나오는 캐릭터, 배경, 도구만 씁니다. 이미지 생성 도구로 만든 그림은 쓰지 않습니다.
- 게임마다 `scripts/thumbnail_scenes.cjs`에 장면을 하나 두고 `node scripts/build_thumbnails.cjs {id}`(Playwright, sharp 필요)로 만듭니다. 게임의 그리기 함수를 불러와 캐릭터를 크게 배치합니다.
- 게임 그림을 바꾸면 카드 그림과 공유 이미지를 함께 다시 만듭니다.
- 홈 배너도 같은 규칙을 따릅니다. 장면은 `scripts/banner_scene.cjs`에 있고 `node scripts/build_thumbnails.cjs home`으로 만듭니다.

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

## 사이드바 규격
사이드바에는 추첨에 필요한 것만 둡니다. 아래의 역할과 순서만 지키면 색, 글꼴, 입력 방식, 배치는 게임 분위기에 맞게 자유롭게 정합니다.

1. **머리글**: 게임 아이콘, 홈 링크(`‹ PLAYPICK`)와 게임 이름, 오른쪽에 소리와 도움말 버튼
2. **참가자 명단**: 입력창과 현재 인원/정원
3. **게임 설정**: 2~3개
4. **시작과 초기화**: 시작 버튼이 사이드바에서 가장 눈에 띄어야 합니다. 문구는 "질주 시작", "룰렛 돌리기"처럼 게임에 맞는 동작으로 씁니다.
5. **순위**: 남은 높이를 모두 쓰고 목록만 스크롤합니다. 그 아래에 결과 복사 버튼을 둡니다.

참가자와 설정은 localStorage에 저장하여 유지합니다.

### 용어
- "참가자", "참가자 명단", "실시간 순위", "일시정지"로 씁니다. "지구인 명단", "생존 현황"처럼 게임 내용에 맞춘 말은 써도 됩니다.
- 사이드바의 진행 상태는 한글(대기 중 / 진행 중 / 일시정지 / 종료)로 표시합니다. 경기 화면 안의 `READY`, `K.O.` 같은 연출 문구는 그대로 둡니다.

### 모바일 시작 버튼
휴대폰에서는 시작 버튼 줄을 화면 아래에 고정합니다. 시작 버튼을 감싼 요소에 `start-bar` 클래스를 붙이고, `about.css` 다음에 아래 파일을 불러옵니다. `max-width`는 그 게임의 사이드바가 세로 배치로 바뀌는 너비입니다.

```html
<link rel="stylesheet" href="../assets/start-bar.css" media="(max-width: 800px) and (min-height: 480px)">
```

- 배경은 `--start-bar-color`로 바꿉니다. 화면 아래에 띄우는 알림은 `bottom: calc(24px + var(--start-bar, 0px))`처럼 막대 높이만큼 올립니다.
- 경기 화면 안에 시작 버튼을 하나 더 둘 때는 `#lobby` 안의 `#stageStart`로 만듭니다. 휴대폰에서는 전체 화면일 때만 보입니다.
- 시작하면 경기 화면이 화면 맨 위로 오도록 스크롤합니다.
- `node scripts/check_start_bar.cjs`(Playwright 필요)가 확인합니다.

### 공통 부품
스타일은 `assets/about.css`에 있고 색은 게임에서 물려받습니다. 홈 링크 색은 `--home`으로 바꿉니다.

```html
<header class="brand">
  <img src="../assets/icons/{id}.svg" width="42" height="42" alt="">
  <div class="brand-name">
    <a class="home-link" href="../" aria-label="PLAYPICK 홈"><span>PLAYPICK</span></a>
    <h1>{title}</h1>
  </div>
  <!-- 소리, 도움말 버튼 -->
</header>

<div class="controls start-bar">
  <button type="button" class="primary play-mark" id="start">질주 시작</button>
  <!-- 초기화 버튼 -->
</div>

<section class="ranking draw-board" aria-label="실시간 순위">
  <!-- 순위 목록 -->
  <button type="button" class="copy-result" id="copy" disabled><svg>…</svg>결과 복사</button>
</section>
```

- `copy-result`는 `disabled`인 동안 보이지 않습니다. 결과가 나오면 `disabled = false`, 새 경기를 준비하면 `disabled = true`로 바꿉니다.
- `play-mark`는 버튼 글자 앞에 재생 표시를 그립니다. `textContent`로 문구를 바꿔도 남습니다. `body`에 `playing`이 있고 `paused`가 없으면 일시정지 표시로 바뀝니다.
- 아이콘은 SVG로 그립니다. 이모지와 `▶`, `↺` 같은 글자는 기기마다 다르게 보이므로 사이드바와 버튼에 쓰지 않습니다. 메신저에 붙여 넣는 결과 문구에는 써도 됩니다.
- GitHub과 후원 링크는 사이드바에 넣지 않습니다. `scripts/build_about.cjs`가 게임 아래 소개 영역에 넣습니다.

`node --test scripts/test_panels.cjs`가 이 규격을 확인합니다.

## 참가자 입력 규격
### 입력 형식
- **구분자**: 쉼표(,) 또는 줄바꿈으로 참가자 구분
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
- **소리 고장 막기**: Safari는 가끔 샘플레이트가 0인 `AudioContext`를 줍니다. 그대로 쓰면 버퍼를 만들 때나 소리를 예약할 때 오류가 나서 추첨이 멈추므로, 그 방문에서는 소리 없이 진행하고 시계도 항상 정상 값을 주게 합니다. 샘플레이트를 지정해 다시 만들면 페이지가 통째로 멈출 수 있으므로 그렇게 고치지 않습니다. `check_play.cjs`가 같은 고장을 일부러 일으켜 확인합니다.
- 고친 뒤에는 `node scripts/check_play.cjs`(Playwright 필요)를 실행합니다. 모든 게임을 끝까지 진행해 봅니다. `BROWSER=webkit`을 앞에 붙이면 Safari 엔진으로 확인합니다.

## 느린 PC 대응 (공통)
`assets/pace.js`가 맡습니다. 프레임이 밀리면 캔버스 해상도를 단계별로 낮추고, 게임별로 결과를 사흘 동안 기억합니다. 캔버스로 그리는 게임은 `roster.js` 다음에 불러와 세 곳에 연결합니다.

```javascript
const dpr = Math.min(2, devicePixelRatio || 1) * Pace.quality; // 캔버스 크기를 정할 때
Pace.watch(() => stage.resize());                              // 단계가 바뀔 때 캔버스를 다시 맞춤
function loop(now) { Pace.tick(now); /* … */ }                 // 프레임 루프 맨 앞
```

- 그래픽 가속이 없는 PC에서는 화면을 덮는 그림과 그라데이션, 수백 개의 선과 면으로 그리는 캐릭터가 가장 느립니다. 움직이지 않는 배경은 불투명 캔버스 하나에 미리 그려 두고, 여러 명이 나오는 캐릭터는 스프라이트로 만들어 재사용합니다.
- `shadowBlur`, `ctx.filter`, 캔버스 위에 겹친 `backdrop-filter`는 매 프레임 쓰지 않습니다.
- 화질을 낮추는 동안 `<html>`에 `slow` 클래스가 붙고, `assets/about.css`가 배경 흐림과 순위 줄의 이동 애니메이션을 끕니다. 사이드바처럼 뒤에 움직이는 것이 없는 곳에는 `backdrop-filter`를 아예 쓰지 않습니다.
- 해상도가 바뀔 때 다시 그리는 그림은 해상도에 따라 달라지는 것으로 한정합니다. 나머지까지 다시 그리면 그 순간 화면이 멈칫합니다.
- `Pace.low`가 참이면 비네트나 배경 입자처럼 없어도 되는 연출을 줄입니다. 캐릭터와 이름은 줄이지 않습니다.
- `node --test scripts/test_pace.cjs`가 조절 규칙과 게임별 연결을 확인합니다.

## 자동 테스트
`main` 푸시와 PR마다 GitHub Actions(`tests.yml`)가 `scripts/test_*.cjs`와 `scripts/check_*.cjs`를 모두 실행합니다. 같은 이름 형식으로 만든 새 파일도 자동으로 포함됩니다. 실패해도 사이트 배포는 막지 않으므로 푸시한 뒤 결과를 확인합니다.

## 기술 요구사항
- Single HTML 파일 (CSS/JS 임베디드)
- 모바일 반응형 디자인
- 다크 테마 (glassmorphism 효과)
- HTML5 Canvas 게임 렌더링
- localStorage 설정 저장
- 10-60초 내 게임 완료
- 실시간 순위 업데이트

## 저작권
`@game-meta`의 `copyright` 필드에 `"© 2025 Euiyun Edwin Kim. Licensed under the MIT License."` 형식으로 적습니다. 화면에 표시하는 것은 선택입니다.
