# PLAYPICK 홈 이미지와 글꼴

홈 배너는 여러 게임의 캐릭터를 한자리에 모은 그림입니다. `scripts/banner_scene.cjs`에서 각 게임의 그리기 함수로 캐릭터를 그려 배치하고, `node scripts/build_thumbnails.cjs home`으로 만듭니다. 배너를 바꾸면 `node scripts/build_og_images.cjs home`으로 홈 공유 이미지도 다시 만듭니다.

카드 그림도 게임에 실제로 나오는 캐릭터와 배경으로만 만듭니다. 이미지 생성 도구로 만든 그림은 쓰지 않습니다. 28개 중 20개의 장면은 `scripts/thumbnail_scenes.cjs`에 있고, 게임의 그리기 함수를 그대로 불러와 크게 배치합니다. 게임 그림을 바꾸면 `node scripts/build_thumbnails.cjs {id}`(Playwright, sharp 필요)로 다시 만들고, 이어서 `node scripts/build_og_images.cjs {id}`로 공유 이미지도 다시 만듭니다. 장면이 없는 게임은 눈사태 질주, 전차 경주, 황금 열차, 괴수 등반, 용암 탈출, 괴도 대작전, 고공 낙하, 토네이도 탈출입니다.

제목은 Black Han Sans, 본문은 Pretendard Variable 1.3.9에서 홈에 필요한 글자만 추려 사용합니다. 본문용 글꼴의 이름은 PortalSans로 변경했습니다. 각 글꼴의 사용 조건은 [BlackHanSans-OFL.txt](fonts/BlackHanSans-OFL.txt)와 [PortalSans-OFL.txt](fonts/PortalSans-OFL.txt)에 있습니다.

## 작은 그림

모바일에서 빨리 뜨도록 `srcset`용 작은 그림을 함께 둡니다. 원본을 바꾸거나 게임을 추가하면 같이 만듭니다. `build_thumbnails.cjs`가 카드와 배너의 작은 그림을 함께 만듭니다.

- 카드: `assets/thumbnails/{이름}.webp` 960×640 → `assets/thumbnails/small/{이름}.webp` 640×427, WebP 품질 76
- 배너: `assets/home-cast.webp` 1440×720 → `assets/home-cast-960.webp` 960×480, WebP 품질 78
