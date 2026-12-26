# PLAYPICK 홈 이미지와 글꼴

홈 배너는 내장 이미지 생성 도구로 제작했습니다. 홈에는 WebP를 사용하고, 링크 공유용으로 배너의 JPEG도 함께 둡니다.

카드 그림은 게임에 실제로 나오는 캐릭터와 배경으로만 만듭니다. 이미지 생성 도구로 만든 그림은 쓰지 않습니다. 28개 중 20개의 장면은 `scripts/thumbnail_scenes.cjs`에 있고, 게임의 그리기 함수를 그대로 불러와 크게 배치합니다. 게임 그림을 바꾸면 `node scripts/build_thumbnails.cjs {id}`(Playwright, sharp 필요)로 다시 만들고, 이어서 `node scripts/build_og_images.cjs {id}`로 공유 이미지도 다시 만듭니다. 장면이 없는 게임은 눈사태 질주, 전차 경주, 황금 열차, 괴수 등반, 용암 탈출, 괴도 대작전, 고공 낙하, 토네이도 탈출입니다.

제목은 Black Han Sans, 본문은 Pretendard Variable 1.3.9에서 홈에 필요한 글자만 추려 사용합니다. 본문용 글꼴의 이름은 PortalSans로 변경했습니다. 각 글꼴의 사용 조건은 [BlackHanSans-OFL.txt](fonts/BlackHanSans-OFL.txt)와 [PortalSans-OFL.txt](fonts/PortalSans-OFL.txt)에 있습니다.

## 작은 그림

모바일에서 빨리 뜨도록 `srcset`용 작은 그림을 함께 둡니다. 원본을 바꾸거나 게임을 추가하면 같이 만듭니다. 카드의 작은 그림은 `build_thumbnails.cjs`가 함께 만듭니다.

- 카드: `assets/thumbnails/{이름}.webp` 960×640 → `assets/thumbnails/small/{이름}.webp` 640×427, WebP 품질 76
- 배너: `assets/home-race.webp` 1440×720 → `assets/home-race-960.webp` 960×480, WebP 품질 78

## 배너 생성 프롬프트

`assets/home-race.webp` · `assets/home-race.jpg`

A polished 3D illustration asset for a cheerful Korean multiplayer party game arcade web banner, very wide landscape 2.5:1 aspect ratio, full bleed, no writing. A dynamic close-up of three delightful original 3D designer toy game mascots in an exciting finish line dash flying towards the viewer, breaking through a fluttering black and white checkered race ribbon across the lower foreground. In the center a BIG sunny yellow round bean-shaped champion with little rounded feet and arms spread wide, a tiny shiny golden crown tilted on his head, big shiny black oval eyes, pink cheeks and a big joyful open laughing smile. Flanked by two slightly smaller characters: sky blue with tiny cat ears dashing with determination on the left, and a happy bubblegum pink bunny with short ears waving on the right. Bright red and white chunky rounded dice tumble in the air to the sides, a few lustrous inflated golden five-pointed stars, small multicolor confetti and graphic speed streaks. Vivid saturated violet-purple gradient background (#6233dc at perimeter, brilliant periwinkle purple glow behind the characters), no scenery, no floor, no sky. The trio forms a tight horizontal central group. Compose for a very wide crop, leave 10 percent headroom above crown, keep all faces and crown in the middle 70% of height, some ribbon can crop off the bottom edge. Side edges dissolve to rich purple with sparse floating confetti. Premium stylized 3D game key art, joyful kinetic poses, tactile glossy soft vinyl, soft studio shadows, dramatic cool rim lights, vibrant candy colors, impeccable details and clean readable shapes. No text, no typography, no logos, no numbers, no borders, no UI.
