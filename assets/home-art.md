# PLAYPICK 홈 이미지와 글꼴

홈 배너와 악마 게임의 카드는 내장 이미지 생성 도구로 제작했습니다. 홈에는 WebP를 사용하고, 링크 공유용으로 배너의 JPEG도 함께 둡니다. 의자 앉기 카드는 기존 일러스트 `thumbnails/chair.webp`를 사용합니다.

제목은 Black Han Sans, 본문은 Pretendard Variable 1.3.9에서 홈에 필요한 글자만 추려 사용합니다. 본문용 글꼴의 이름은 PortalSans로 변경했습니다. 각 글꼴의 사용 조건은 [BlackHanSans-OFL.txt](fonts/BlackHanSans-OFL.txt)와 [PortalSans-OFL.txt](fonts/PortalSans-OFL.txt)에 있습니다.

## 작은 그림

모바일에서 빨리 뜨도록 `srcset`용 작은 그림을 함께 둡니다. 원본을 바꾸거나 게임을 추가하면 같이 만듭니다.

- 카드: `assets/thumbnails/{이름}.webp` 960×640 → `assets/thumbnails/small/{이름}.webp` 640×427, WebP 품질 76
- 배너: `assets/home-race.webp` 1440×720 → `assets/home-race-960.webp` 960×480, WebP 품질 78

## 배너 생성 프롬프트

`assets/home-race.webp` · `assets/home-race.jpg`

A polished 3D illustration asset for a cheerful Korean multiplayer party game arcade web banner, very wide landscape 2.5:1 aspect ratio, full bleed, no writing. A dynamic close-up of three delightful original 3D designer toy game mascots in an exciting finish line dash flying towards the viewer, breaking through a fluttering black and white checkered race ribbon across the lower foreground. In the center a BIG sunny yellow round bean-shaped champion with little rounded feet and arms spread wide, a tiny shiny golden crown tilted on his head, big shiny black oval eyes, pink cheeks and a big joyful open laughing smile. Flanked by two slightly smaller characters: sky blue with tiny cat ears dashing with determination on the left, and a happy bubblegum pink bunny with short ears waving on the right. Bright red and white chunky rounded dice tumble in the air to the sides, a few lustrous inflated golden five-pointed stars, small multicolor confetti and graphic speed streaks. Vivid saturated violet-purple gradient background (#6233dc at perimeter, brilliant periwinkle purple glow behind the characters), no scenery, no floor, no sky. The trio forms a tight horizontal central group. Compose for a very wide crop, leave 10 percent headroom above crown, keep all faces and crown in the middle 70% of height, some ribbon can crop off the bottom edge. Side edges dissolve to rich purple with sparse floating confetti. Premium stylized 3D game key art, joyful kinetic poses, tactile glossy soft vinyl, soft studio shadows, dramatic cool rim lights, vibrant candy colors, impeccable details and clean readable shapes. No text, no typography, no logos, no numbers, no borders, no UI.

## 악마로부터 살아남기 생성 프롬프트

`assets/thumbnails/devil-chase.webp`

Landscape 3:2, full bleed premium 3D game thumbnail. A dynamic close-up of a cute fiendish little round red devil with two curved golden horns, mischievous glowing eyes, a toothy grin, tiny bat wings and a pointed tail leaping towards us, chasing two tiny adorable terrified hooded wizards, one in a blue pointy hat with gold stars, one in a purple pointy hat, across a dark stone platform in a lava castle arena. The devil, in the center, is the large central subject. One wizard in each lower corner, faces visible. Dark navy and indigo fantasy gothic castle silhouettes and a couple of glowing orange falling meteors in the distance. Dramatic warm orange fire rim lighting from below contrasting with cool blue rim lighting, candy-like bright colors, polished vinyl figurines, smooth glossy 3D cartoon shapes, rich saturated dramatic lighting, strong silhouettes readable small. Keep the faces within the central 70% of height to allow a 16:9 crop. No text, no typography, no numbers, no watermark, no game UI, no borders.
