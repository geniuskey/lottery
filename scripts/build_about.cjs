// Writes the introduction, related-game links and structured data of every game.
// Names, one-line summaries and player limits come from the home cards.
// Run node scripts/build_about.cjs after editing the text here or a home card.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const about = {
  'ladder-game': {
    heading: '발판이 생겼다 사라지는 온라인 사다리 타기 추첨',
    text: [
      '참가자는 양동이를 탄 채소가 되어 배고픈 염소를 피해 사다리를 내려갑니다. 두 줄 사이에 발판이 있으면 양쪽이 자리를 바꾸고, 빛나는 줄 끝의 탈출구에 도착하면 당첨입니다. 물음표로 가린 곳은 가까이 가야 발판이 있는지 알 수 있습니다. 두더지가 발판을 박거나 자르고 줄이 통째로 뒤집히기도 해서 마지막 발판까지 결과를 알 수 없습니다.',
      '당첨 인원은 1명부터 5명까지 고르고, 사다리 길이와 방해꾼이 나오는 횟수도 바꿀 수 있습니다. 11명부터는 바구니에 나눠 타고 관문을 먼저 통과하므로 100명이 함께해도 1분 안에 끝납니다. 출발하는 줄은 매번 무작위로 섞습니다. 커피 내기, 발표 순서, 당번이나 경품 당첨자를 정할 때 써 보세요.'
    ],
    winners: '1~5명', related: ['roulette', 'pinball', 'night-heist', 'pirate-roulette']
  },
  'mugunghwa': {
    heading: '무궁화 꽃이 피었습니다: 도깨비 몰래 나무를 만지는 추첨',
    text: [
      '나무에 기댄 도깨비가 ‘무궁화 꽃이 피었습니다’를 외는 동안 모두 살금살금 다가갑니다. 도깨비가 돌아볼 때 흔들리면 붙잡히고, 누군가 도깨비를 치면 다시 풀려납니다. 장소가 바뀔 때 붙잡혀 있던 사람은 탈락합니다. 마지막 장소인 도깨비 문에서 무궁화나무를 먼저 만진 순서대로 당첨됩니다.',
      '당첨 인원은 1명, 2명, 3명, 5명 가운데 고르고, 도깨비 성격과 놀이 길이도 바꿀 수 있습니다. 모두 아는 놀이라 설명 없이 바로 시작할 수 있습니다. 명절 모임, 학급 발표 순서, 회식 자리의 추첨에 잘 어울립니다.'
    ],
    winners: '1~5명', related: ['school-dance', 'chaser-survival', 'chair', 'yutnori']
  },
  'yutnori': {
    heading: '말이 직접 달리는 온라인 윷놀이 추첨',
    text: [
      '참가자마다 한복을 입은 동물 말이 하나씩 있고, 윷판을 돌아 대문을 먼저 빠져나가면 당첨입니다. 다른 말이 있는 자리에 서면 잡아서 출발점으로 돌려보내고, 같은 윷이 나온 말끼리 만나면 업고 함께 달립니다. 봄 마당에서 달밤 궁궐까지 옮겨 다니는 동안 회오리바람과 얼음판이 순서를 흔들고, 도깨비는 선두의 자리를 바꿔 놓습니다. 문 앞에서는 한 명씩 윷을 던지고, 호랑이가 거꾸로 달려와 앞선 말을 물어 가기도 합니다.',
      '2명부터 100명까지 참가할 수 있고 당첨 인원은 1명에서 5명까지 고릅니다. 빽도를 빼거나 진행 속도를 빠르게 바꿀 수도 있습니다. 업힌 말이 함께 들어왔는데 당첨 자리가 모자라면 윷을 한 번 더 던져 높은 쪽이 이깁니다. 설날 가족 모임의 내기, 회식 자리의 선물 추첨, 발표 순서 정하기에 잘 어울립니다.'
    ],
    winners: '1~5명', related: ['roulette', 'bingo', 'marble-olympics', 'mugunghwa']
  },
  'tug-of-war': {
    heading: '청팀 백팀으로 나눠 마지막까지 겨루는 줄다리기 추첨',
    text: [
      '제비뽑기로 청팀과 백팀을 가르고 줄 하나를 당깁니다. 진 팀은 진흙, 젤리, 얼음물 같은 웅덩이에 풍덩 빠지고, 이긴 사람끼리 다시 팀을 뽑아 겨룹니다. 인원이 홀수면 깍두기가 적은 팀을 도와 수를 맞추고, 자리가 남으면 진 팀에서 끝까지 줄에 매달린 사람이 그 자리를 얻습니다. 재채기나 벗겨진 신발, 할머니와 코끼리의 도움은 미리 알려 준 뒤에 일어납니다.',
      '2명부터 100명까지 참가할 수 있고 당첨 인원은 1명에서 5명까지 고릅니다. 한 판 길이는 짧게, 보통, 길게 중에서 정합니다. 17명 이상이면 이긴 팀 뒤에도 웅덩이가 있어 큰 모임도 1분 안팎에 끝납니다. 체육대회 경품, 회식 자리 벌칙, 반에서 발표자를 정할 때 다 같이 응원하며 보기 좋습니다.'
    ],
    winners: '1~5명', related: ['punch-survival', 'group-rps', 'marble-olympics', 'mugunghwa']
  },
  'claw-machine': {
    heading: '이름으로 하는 인형뽑기 추첨',
    text: [
      '참가자마다 이름표를 단 봉제 인형이 하나씩 있고, 왼쪽 구멍으로 떨어진 인형이 당첨됩니다. 집게가 인형 하나를 집으면 다른 인형도 뛰어올라 매달리고, 서로 걷어차며 자리를 빼앗습니다. 구멍 턱에 걸렸다가 바깥으로 넘어지거나 둘이 함께 끼는 일도 있어서 마지막 판까지 결과를 알 수 없습니다. 판이 바뀌면 고양이 앞발, 라면 젓가락, 문어 다리가 집게를 대신하고, 마지막 당첨자는 늘 황금 집게 판에서 나옵니다.',
      '2명부터 100명까지 참가할 수 있고, 당첨 인원은 1명에서 5명까지 고릅니다. 집게 힘을 약하게 하면 놓치는 일이 잦아 경기가 길어지고, 강하게 하면 빨리 끝납니다. 당첨되지 않은 사람의 순위는 구멍에 가장 가까이 갔던 거리로 정하므로 발표 순서나 벌칙을 정할 때도 쓸 수 있습니다. 회식 자리의 내기, 교실의 발표자 뽑기, 모임의 선물 추첨에 잘 어울립니다.'
    ],
    winners: '1~5명', related: ['ufo-abduction', 'roulette', 'gold-train', 'ladder-game']
  },
  'duck-race': {
    heading: '고무 오리들이 강을 따라 겨루는 오리 경주 추첨',
    text: [
      '참가자마다 모자를 쓴 고무 오리가 되어 넘친 욕조에서 바다까지 떠내려갑니다. 소용돌이는 오리를 빙글빙글 돌리다 앞으로 튕겨 내고, 하마는 입에 문 오리를 재채기로 날려 보냅니다. 폭포에서는 모두 물속에 잠겼다가 순서가 뒤섞여 떠오르고, 항구에서는 엄마 오리의 물장구가 앞선 오리를 덮칩니다.',
      '결승선에 먼저 닿은 순서대로 1명부터 10명까지 뽑고, 마지막은 사진 판독으로 확인합니다. 강 길이는 짧은 강, 보통 강, 긴 강 가운데 고를 수 있습니다. 출발 자리는 매번 섞이고 나머지 참가자의 순위도 모두 나옵니다. 간식 내기나 모임의 순서 정하기에 잘 어울립니다.'
    ],
    winners: '1명, 2명, 3명, 5명, 10명', related: ['space-race', 'chariot-race', 'marble-olympics', 'fishing-derby']
  },
  'fishing-derby': {
    heading: '가장 무거운 한 마리로 당첨자를 정하는 낚시 대회 추첨',
    text: [
      '참가자마다 작은 배를 타고 새벽 호수에서 폭풍 바다까지 낚시터를 돌며 자동으로 낚시합니다. 여러 마리의 무게를 더하지 않고, 대회가 끝났을 때 배에 남은 가장 무거운 한 마리로 순위를 정합니다. 낚싯줄이 엉키고 갈매기와 바다 괴물이 큰 고기를 노리므로 선두가 자주 바뀝니다. 종료 종이 울리면 아직 줄에 고기가 걸린 두 사람이 저울 앞에서 마지막 당첨 자리를 가립니다.',
      '2명부터 100명까지 참가할 수 있고 당첨 인원은 1명, 2명, 3명, 5명, 10명 중에서 고릅니다. 대회 길이는 낚시터 3곳, 4곳, 5곳 중에서 정하며 약 40초에서 60초가 걸립니다. 커피 내기, 회식 자리 경품 추첨, 모임의 순서 정하기에 어울립니다. 자리는 시작할 때마다 무작위로 섞이고, 같은 대회를 다시 볼 수 있습니다.'
    ],
    winners: '1~10명', related: ['gold-train', 'marble-olympics', 'kaiju-climb', 'duck-race']
  },
  'pirate-roulette': {
    heading: '통에 칼 꽂기로 당첨자를 뽑는 해적 룰렛 추첨',
    text: [
      '문어 선장이 숨은 통에 차례로 칼을 꽂습니다. 함정 구멍을 찌르면 선장이 튀어나와 한 사람을 안고 바다로 날아가고, 끝까지 남은 사람이 당첨됩니다. 사람이 많으면 여러 통에 한꺼번에 칼을 던지고, 몇 명만 남으면 통 하나에 한 자루씩 찌릅니다. 함정 위치는 통마다 첫 칼을 들기 전에 무작위로 정해지고, 남은 구멍 수와 위험 확률이 화면에 표시됩니다.',
      '당첨 인원은 1명, 2명, 3명, 5명 중에서 고르고 돌발 상황의 빈도와 진행 속도도 바꿀 수 있습니다. 돌발 상황이 나오면 차례를 넘기거나 자리를 바꾸고, 칼 두 자루를 한꺼번에 찌르기도 합니다. 회식 자리의 벌칙 면제자나 모임의 경품 당첨자를 뽑을 때 잘 어울립니다.'
    ],
    winners: '1~5명', related: ['roulette', 'balloon-survival', 'ufo-abduction', 'ladder-game']
  },
  pinball: {
    heading: '핀볼로 하는 추첨',
    text: [
      '이름을 넣으면 한 사람이 공 하나가 되어 핀볼대로 쏘아 올려집니다. 핀과 범퍼, 가속 레일을 돌며 점수를 쌓고, 배수구에 빠지면 탈락합니다. 목표 인원만 남을 때까지 버틴 공의 주인이 당첨됩니다.',
      '경기 중에 판이 화산, 공장, 바다, 서커스로 바뀌며 플리퍼가 멈추거나 쇠공이 1위를 쫓아다닙니다. 한 번 빠져도 킥백으로 되살아날 수 있고, 시간이 갈수록 배수구가 넓어져 끝까지 순위를 알 수 없습니다. 보기만 하는 자동 추첨과 플리퍼를 직접 움직이는 수동 플레이 중에서 고를 수 있습니다.'
    ],
    winners: '1명부터 여러 명까지', related: ['marble-olympics', 'roulette', 'disk-shove', 'claw-machine']
  },
  'neon-race': {
    heading: '레이싱으로 하는 추첨',
    text: [
      '참가자마다 네온 자동차 한 대를 받아 자동으로 달리고, 결승선을 가장 먼저 지난 사람이 우승합니다. 경찰과 유도탄이 선두만 노리기 때문에 앞서 있다고 안심할 수 없습니다.',
      '지름길과 끊어진 다리, 엔진이 터지는 마지막 직선까지 지나면 전체 순위가 기록으로 남습니다. 발표 순서처럼 1등부터 꼴찌까지 한꺼번에 정해야 할 때 잘 맞습니다. 트랙 길이로 경기 시간을 조절할 수 있습니다.'
    ],
    winners: '1명 (전체 순위 제공)', related: ['space-race', 'avalanche-rush', 'marble-olympics', 'duck-race']
  },
  'marble-olympics': {
    heading: '구슬 레이스로 하는 추첨',
    text: [
      '이름이 붙은 구슬들이 트랙을 굴러 내려와 커다란 그릇을 빙글빙글 돌다가 가운데 구멍으로 떨어집니다. 첫 번째로 도착한 구슬과 마지막으로 도착한 구슬 중 어느 쪽을 당첨으로 할지 미리 정합니다.',
      '회전 드럼이 있는 네온 시티, 시소가 있는 스타 필드, 용암이 솟는 라바 밸리로 맵이 나뉩니다. 1등에게 선물을 줄 때는 물론, 꼴찌가 커피를 사는 내기에도 쓰기 좋습니다.'
    ],
    winners: '1명 (첫 번째 또는 마지막 도착)', related: ['pinball', 'neon-race', 'roulette', 'duck-race']
  },
  'avalanche-rush': {
    heading: '스노보드 경주로 하는 추첨',
    text: [
      '모두가 스노보드를 타고 뒤에서 덮쳐 오는 눈사태를 피해 달립니다. 마지막 얼음 호수에서 떨어지지 않고 낭떠러지 끝에 가장 가까이 멈춘 사람이 당첨됩니다.',
      '밀치고 눈덩이를 던지며 앞서가도, 너무 빠르면 낭떠러지로 떨어집니다. 출발 자리는 매번 무작위로 섞으므로 이름을 먼저 적었다고 유리하지 않습니다. 탈출 기회와 경기 길이를 바꿔 짧게도 길게도 즐길 수 있습니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['tornado-escape', 'lava-escape', 'sky-dive', 'gold-train']
  },
  'gold-train': {
    heading: '금괴 쟁탈전으로 하는 추첨',
    text: [
      '끊어진 다리로 폭주하는 열차 지붕에서 금괴를 두고 다툽니다. 오래 쥐고 있던 사람이 아니라, 열차가 다리를 뛰어넘어 착지하는 순간 금괴를 쥔 사람이 당첨됩니다.',
      '올가미와 줄다리기, 캄캄한 터널과 급정거가 금괴의 주인을 계속 바꿉니다. 마지막 1초에 결과가 뒤집힐 수 있어 여러 사람이 함께 보는 경품 추첨에 어울립니다. 당첨 인원만큼 금괴 수를 늘릴 수 있습니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['avalanche-rush', 'lava-escape', 'tornado-escape', 'fishing-derby']
  },
  'lava-escape': {
    heading: '화산 탈출로 하는 추첨',
    text: [
      '차오르는 용암을 피해 바위를 타고 화산을 오릅니다. 정상에 온 마지막 헬기의 좌석 수가 곧 당첨 인원이고, 줄사다리를 끝까지 올라 자리를 차지한 사람이 당첨됩니다.',
      '남의 머리를 밟고 더 높이 뛰거나 사다리에 매달린 사람의 다리를 잡아당기기도 합니다. 용암은 남은 인원에 맞춰 빨라지거나 느려집니다. 목숨 수를 1개로 줄이면 초반부터 긴장감이 커집니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['tornado-escape', 'avalanche-rush', 'kaiju-climb', 'gold-train']
  },
  'tornado-escape': {
    heading: '재난 탈출로 하는 대규모 추첨',
    text: [
      '거대한 토네이도를 피해 농장과 마을을 달려 대피소로 갑니다. 대피소 앞에서는 밧줄에 매달려 서로를 끌어내리고, 끝까지 놓지 않은 사람이 당첨됩니다.',
      '한 번에 200명까지 달릴 수 있어 전 직원 행사나 방송 시청자 추첨처럼 사람이 많은 자리에 알맞습니다. 당첨 인원도 10명까지 고를 수 있습니다. 순위표에서 이름을 누르면 그 사람만 따라가며 응원할 수 있습니다.'
    ],
    winners: '1명, 2명, 3명, 5명, 10명', related: ['avalanche-rush', 'lava-escape', 'roulette', 'group-rps']
  },
  'kaiju-climb': {
    heading: '괴수 영화처럼 하는 추첨',
    text: [
      '한밤의 도시를 걷는 거대 괴수의 꼬리에 모두 함께 올라타 머리를 향해 기어오릅니다. 괴수가 바다로 들어가면 물이 몸을 타고 차오르고, 낮은 곳에 있는 사람부터 휩쓸려 나갑니다.',
      '꼬리 채찍에 맞으면 꼴찌가 단숨에 선두로 날아오르기도 합니다. 머리 위에 남은 몇 사람은 간식을 노리는 괴수의 입을 피해 뿔을 붙잡고 버티고, 끝까지 남은 사람이 당첨됩니다. 발표자나 벌칙자를 한 명만 뽑을 때도 긴장이 오래갑니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['lava-escape', 'chaser-survival', 'sky-dive', 'tornado-escape']
  },
  'sky-dive': {
    heading: '스카이다이빙으로 하는 추첨',
    text: [
      '4,000m 상공의 수송기에서 모두 뛰어내려, 까마득한 아래에 있는 작은 수영장에 가장 먼저 빠진 사람이 당첨됩니다. 낙하산이 펴지면 위로 끌려 올라가고 복귀 기회가 없으면 그대로 탈락하기 때문에, 서로 상대의 줄을 잡아당깁니다.',
      '순위는 고도로 정해져서 화면 아래쪽에 있을수록 앞선 사람입니다. 앞선 사람은 새 떼와 열기구를 먼저 만나고, 뒤처진 사람은 떨어지는 화물을 타고 앞지를 수 있습니다. 사람이 많으면 도심에 들어가기 전에 안전선이 올라와, 먼저 통과한 몇 명만 결승에 남습니다. 경기 길이를 바꾸면 뛰어내리는 높이도 달라집니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['avalanche-rush', 'balloon-survival', 'kaiju-climb', 'chariot-race']
  },
  'chariot-race': {
    heading: '고대 전차 경주로 하는 추첨',
    text: [
      '쌍두마차를 탄 참가자들이 관중으로 가득한 원형 경기장을 돕니다. 황제가 지루해할 때마다 사자와 불 항아리가 나오고, 부서진 전차는 다음 바퀴에도 그 자리에 남아 장애물이 됩니다.',
      '전차가 부서져도 말에 올라타 계속 달릴 수 있습니다. 마지막 직선에서는 모두 땅에 나뒹굴고, 남은 30미터를 걷고 기어서 결승선을 가장 먼저 넘은 사람이 당첨됩니다. 바퀴 수로 경기 시간을 조절할 수 있습니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['neon-race', 'gold-train', 'marble-olympics', 'sky-dive']
  },
  'night-heist': {
    heading: '보물 훔치기로 하는 추첨',
    text: [
      '한밤의 박물관에 숨어든 괴도들이 방마다 보물을 쓸어 담고, 셔터가 닫히기 전에 다음 방으로 빠져나갑니다. 보물을 많이 담을수록 순위는 높지만, 가방이 커져 발이 느려지고 셔터에 끼기도 합니다.',
      '가방을 통째로 바꿔치기하면 1등과 꼴찌가 뒤바뀌기도 합니다. 탈출 차량에 올라탄 몇 명만 감정 무대에 서고, 감정사가 보물을 세 점씩 확인해 가짜는 0원, 국보급은 네 배로 칩니다. 마지막 감정가가 가장 높은 사람이 당첨됩니다.'
    ],
    winners: '1명, 2명, 3명, 5명', related: ['gold-train', 'bomb', 'chariot-race', 'kaiju-climb']
  },
  'zombie-arena': {
    heading: '좀비 서바이벌로 하는 추첨',
    text: [
      '묘지에 모인 참가자들이 좀비를 피해 새벽까지 버팁니다. 물려도 바로 끝나지 않고, 시간이 다 되기 전에 해독제를 마시면 살아납니다. 늦으면 좀비가 되어 옛 친구들을 쫓습니다.',
      '정한 인원만 남으면 추첨이 끝나고, 마지막 자리는 함께 물린 두 사람이 하나뿐인 해독제를 두고 다툽니다. 처음에 나오는 좀비 수를 늘리면 더 치열해집니다. 화면 언어는 한국어, 영어, 중국어를 지원합니다.'
    ],
    winners: '1~5명', related: ['chaser-survival', 'devil-survival', 'ufo-abduction', 'bomb']
  },
  'school-dance': {
    heading: '선생님 몰래 춤추는 추첨',
    text: [
      '선생님이 칠판을 볼 때는 춤추고, 돌아보면 그대로 멈춰야 합니다. 움직이다 걸리면 옐로카드, 두 번째에는 퇴장입니다. 정한 인원만 남을 때까지 버틴 학생이 당첨됩니다.',
      '‘무궁화 꽃이 피었습니다’를 교실로 옮긴 듯한 규칙이라 설명 없이도 바로 이해할 수 있습니다. 발표자나 당번을 뽑는 수업 시간에 특히 잘 어울립니다. 급할 때는 결과만 바로 볼 수도 있습니다.'
    ],
    winners: '1~10명', related: ['chair', 'group-rps', 'chaser-survival', 'mugunghwa']
  },
  'group-rps': {
    heading: '최대 600명이 함께하는 가위바위보',
    text: [
      '모두가 하트 두 개를 갖고 심판과 가위바위보를 합니다. 지면 하트를 잃고, 혼자만 이기면 하트가 가장 많은 사람의 하트를 빼앗습니다. 마지막은 1:1 결승으로 가립니다.',
      'PLAYPICK에서 가장 많은 인원이 참가할 수 있는 게임입니다. 사람이 많으면 먼저 예선을 치르고, 하나 빼기와 서든데스, 패자부활전도 나옵니다. 강당이나 행사장에서 손을 들고 하던 가위바위보를 화면으로 옮겨 진행해 보세요.'
    ],
    winners: '1~10명', related: ['roulette', 'tornado-escape', 'bingo', 'tug-of-war']
  },
  bingo: {
    heading: '번호를 자동으로 찍어 주는 빙고 추첨',
    text: [
      '이름을 입력하면 사람마다 빙고 카드가 만들어지고, 뽑힌 번호는 공이 되어 카드로 날아가 저절로 찍힙니다. 가로, 세로, 대각선 중 정한 줄 수를 먼저 채운 카드가 당첨됩니다. 중간에 해적이 1위의 칸을 훔치거나 별고래가 꼴찌에게 한 칸을 선물해 순위가 뒤집힙니다.',
      '번호 범위는 1~25부터 1~100까지, 승리 조건은 1줄부터 4줄까지 고를 수 있습니다. 한 칸만 남은 카드가 생기면 다음 번호를 한 자리씩 공개해 긴장감을 높입니다. 종이와 펜을 준비하기 어려운 온라인 모임에서도 바로 할 수 있습니다.'
    ],
    winners: '1~5명', related: ['roulette', 'group-rps', 'pinball', 'yutnori']
  },
  bomb: {
    heading: '폭탄 돌리기로 정하는 최후의 1인',
    text: [
      '언제 터질지 모르는 폭탄을 서로에게 던집니다. 터지는 순간 가장 가까이 있던 사람이 날아가고, 목표 인원만 남으면 살아남은 사람이 모두 우승합니다.',
      '던지는 척 속이거나 되받아치고, 옆 사람을 방패로 삼기도 합니다. 첫 폭탄에는 아무도 탈락하지 않아 시작하자마자 끝나는 일이 없습니다. 벌칙이나 심부름할 사람을 정하는 소규모 모임에 어울립니다.'
    ],
    winners: '1~5명', related: ['punch-survival', 'chair', 'night-heist', 'pirate-roulette']
  },
  roulette: {
    heading: '이름을 넣고 돌리는 온라인 돌림판',
    text: [
      '참가자 이름을 적고 돌림판을 돌리면 포인터가 가리킨 사람이 당첨됩니다. 모든 추첨권의 당첨 확률은 똑같습니다. ‘지민*3’처럼 적으면 한 사람에게 추첨권을 세 장 줄 수 있습니다.',
      '바퀴는 마지막 핀에 걸려 흔들리다가 다음 이름으로 넘어가거나 되돌아옵니다. 여러 명을 뽑을 때는 당첨된 추첨권이 다음 회전에서 빠집니다. 회전 시간이 3초, 5초, 7초라 빨리 결과를 내야 할 때 가장 간단합니다.'
    ],
    winners: '1~5명', related: ['ladder-game', 'pinball', 'dart-tournament', 'bingo']
  },
  'disk-shove': {
    heading: '밀어내기로 하는 추첨',
    text: [
      '참가자를 태운 원판들이 힘을 모아 서로에게 돌진합니다. 경기장 밖으로 떨어지면 탈락하고, 정한 인원만 남으면 끝납니다.',
      '밀려나도 테두리에 매달렸다가 다시 올라올 수 있습니다. 바닥 붕괴와 압력파, 기울어지는 경기장이 매번 다른 순서로 찾아옵니다. 마지막에는 작은 원판 위에서 둘씩 정면충돌해 승부를 냅니다.'
    ],
    winners: '1~5명', related: ['punch-survival', 'gravity-orbit', 'pinball', 'balloon-survival']
  },
  'chaser-survival': {
    heading: '술래잡기로 하는 추첨',
    text: [
      '화난 술래의 주먹을 피해 옥상에서 끝까지 살아남으면 당첨됩니다. 참가자들은 옆으로 뛰고, 주먹 밑으로 미끄러지고, 상자 뒤에 숨으며 스스로 움직입니다.',
      '술래는 자기를 자주 피한 사람과 체력이 많은 사람을 특히 싫어해서 앞서는 사람도 위험합니다. 옥상 끝에 한 번은 매달려 버틸 수 있습니다. 시작 HP를 높이면 주먹이 더 많이 오가는 긴 경기가 됩니다.'
    ],
    winners: '1~10명', related: ['devil-survival', 'zombie-arena', 'school-dance', 'kaiju-climb']
  },
  'devil-survival': {
    heading: '악마를 피해 버티는 추첨',
    text: [
      '용암이 끓는 성에서 마법사가 된 참가자들이 악마의 돌진과 운석, 번개를 피합니다. 맞을 때마다 HP가 줄고, 정한 인원만 남을 때까지 버틴 사람이 당첨됩니다.',
      '옆 사람과 자리를 바꿔치기하거나 저주받은 해골을 떠넘길 수 있어 서로가 가장 위험합니다. 한 자리를 두고 두 사람이 남으면 마법 대결로 정합니다. 시작 HP를 1로 두면 한 방에 끝나는 짧은 추첨이 됩니다.'
    ],
    winners: '1~5명', related: ['chaser-survival', 'zombie-arena', 'lava-escape', 'ufo-abduction']
  },
  'ufo-abduction': {
    heading: 'UFO에 잡혀가지 않으면 이기는 추첨',
    text: [
      'UFO의 빔을 피해 끝까지 땅에 남은 지구인이 당첨됩니다. 빔에 잡혀도 가로등을 붙들거나 옆 사람의 다리를 잡고 버틸 수 있습니다.',
      '마지막에는 모선이 남은 사람을 모두 끌어 올립니다. 이때는 반대로 몸싸움 끝에 땅으로 떨어지는 쪽이 이깁니다. UFO 속도를 빠르게 하면 경기가 짧아져 가벼운 내기나 쉬는 시간에 하기 좋습니다.'
    ],
    winners: '1~5명', related: ['zombie-arena', 'space-race', 'balloon-survival', 'claw-machine']
  },
  'space-race': {
    heading: '로켓 경주로 하는 추첨',
    text: [
      '참가자마다 동물 조종사가 모는 로켓을 타고 16.8km를 솟구쳐, 가장 먼저 결승 게이트를 통과한 사람이 우승합니다. 출발 자리는 매번 추첨하고 순위는 통과 시각으로 정합니다.',
      '발사장을 떠나 소행성대와 블랙홀, 전쟁터의 방어 요새를 지나면 마지막 2.9km는 연료 없이 관성으로만 날아갑니다. 앞 로켓에 갈고리를 걸거나 빈 연료통을 던져 순위를 뒤집습니다. 등수가 모두 나오므로 순서를 정할 때도 쓸 수 있습니다.'
    ],
    winners: '1명 (전체 순위 제공)', related: ['neon-race', 'gravity-orbit', 'ufo-abduction', 'marble-olympics']
  },
  'balloon-survival': {
    heading: '열기구로 하는 추첨',
    text: [
      '참가자가 저마다 열기구를 타고 떠오릅니다. 지붕에 닿으면 탈락하고, 가장 늦게까지 하늘에 남은 사람이 이깁니다.',
      '다트에 맞아도 구멍을 고치고 모래주머니를 던져 다시 떠오를 수 있습니다. 번개는 가장 높은 열기구에 떨어지니 높이 난다고 유리하지만은 않습니다. 바람을 강풍으로 바꾸면 비행이 짧아지고, 재생 속도를 바꿔도 결과는 같습니다.'
    ],
    winners: '1~5명', related: ['ufo-abduction', 'disk-shove', 'chestnut-survival', 'sky-dive']
  },
  'dart-tournament': {
    heading: '다트 점수로 겨루는 추첨',
    text: [
      '라운드마다 다트를 세 발씩 던지고 점수가 낮은 선수부터 탈락합니다. 마지막 두 명은 한 발씩 주고받는 1:1 결승으로 우승자를 가립니다.',
      '정중앙 50점, 트리플 3배처럼 실제 다트와 비슷한 점수를 쓰고, 상대 다트를 맞혀 점수를 빼앗기도 합니다. 라운드마다 동네 펍, 해적선, 눈꽃 축제처럼 경기장이 바뀝니다. 라운드 수로 경기 길이를 조절할 수 있어 짧은 추첨부터 토너먼트 같은 이벤트까지 진행할 수 있습니다.'
    ],
    winners: '1명', related: ['roulette', 'punch-survival', 'bingo', 'fishing-derby']
  },
  'punch-survival': {
    heading: '복싱 난타전으로 하는 추첨',
    text: [
      '링에 오른 선수들이 자동으로 주먹을 주고받습니다. 쓰러져도 열을 세기 전에 일어나면 계속 싸우고, 일어나지 못하면 탈락합니다. 정한 인원만 남으면 끝납니다.',
      '1위가 되면 협공의 표적이 되고, 2라운드 공이 울리면 모두 체력을 되찾아 초반 결과가 쉽게 뒤집힙니다. 난타 강도는 테크니컬, 보통, 메이헴 중에서 고릅니다. 팀 대표나 내기 승자를 정할 때 응원하며 보기 좋습니다.'
    ],
    winners: '1~5명', related: ['disk-shove', 'bomb', 'chaser-survival', 'tug-of-war']
  },
  chair: {
    heading: '온라인으로 하는 의자 뺏기',
    text: [
      '음악이 멈추면 빈 의자로 달려가 앉는 의자 뺏기를 추첨으로 옮겼습니다. 호루라기가 울릴 때 서 있으면 탈락하고, 의자는 라운드마다 줄어듭니다.',
      '음악이 잠깐 끊겼다가 다시 나오는 속임수에 걸리면 넘어져 늦게 출발합니다. 한 의자에 둘이 앉으면 엉덩이로 밀어 한 명만 남습니다. 넓은 공간이나 의자가 없어도 레크리에이션 분위기를 낼 수 있습니다.'
    ],
    winners: '1~10명', related: ['school-dance', 'bomb', 'group-rps', 'mugunghwa']
  },
  'gravity-orbit': {
    heading: '블랙홀에서 살아남는 추첨',
    text: [
      '우주비행사들이 블랙홀 둘레를 돌며 점점 낮아지는 궤도에서 버팁니다. 삼켜지지 않고 끝까지 남은 사람이 구조되어 당첨됩니다.',
      '연료가 떨어지면 다른 사람에게 줄을 걸어 대신 끌어내릴 수 있습니다. 마지막에는 손을 잡고 돌다가 놓는 순간 블랙홀 쪽에 있던 한 명만 삼켜집니다. 출발 궤도와 마지막 회전이 매번 무작위라 이름을 적은 순서는 상관없습니다.'
    ],
    winners: '1~10명', related: ['space-race', 'lava-escape', 'disk-shove', 'ufo-abduction']
  },
  'chestnut-survival': {
    heading: '다람쥐들이 대신 뛰는 추첨',
    text: [
      '다람쥐가 된 참가자들이 가을 숲에서 떨어지는 밤송이를 피합니다. 한 번 맞으면 다치고, 다친 채로 또 맞으면 탈락합니다. 알밤을 먹으면 낫고 도토리 모자는 한 대를 막아 줍니다.',
      '마지막에는 모두 통나무 속으로 숨는데 구멍은 언제나 하나 모자랍니다. 귀여운 그림과 쉬운 규칙 덕분에 아이들과 함께하는 자리에서도 쓰기 좋습니다. 관전 속도를 바꿔도 결과는 달라지지 않습니다.'
    ],
    winners: '1~5명', related: ['balloon-survival', 'chair', 'zombie-arena', 'bomb']
  }
};

const cards = new Map([...read('index.html').matchAll(
  /href="\.\/([\w-]+)\/" data-category[\s\S]*?<h2>(.*?)<\/h2>[\s\S]*?최대 <span>(\d+)<\/span>[\s\S]*?<p>(.*?)<\/p>/g
)].map(([, id, name, limit, line]) => [id, { name, limit, line }]));
assert.deepEqual(Object.keys(about).sort(), [...cards.keys()].sort(), 'Every home card needs an introduction');

const site = 'https://playpick.euiyun.com/';

function structuredData(id, { name, limit }, html) {
  const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1];
  assert.ok(description, `${id}: description`);
  const url = `${site}${id}/`;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['VideoGame', 'WebApplication'],
        '@id': `${url}#game`,
        name, url, description,
        image: html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/)[1],
        inLanguage: 'ko-KR',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        gamePlatform: 'Web browser',
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 2, maxValue: Number(limit) },
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' },
        author: { '@type': 'Person', name: 'Euiyun Edwin Kim' },
        isPartOf: { '@type': 'WebSite', name: 'PLAYPICK', url: site }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'PLAYPICK', item: site },
          { '@type': 'ListItem', position: 2, name, item: url }
        ]
      }
    ]
  };
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

const start = '<!-- about:start (scripts/build_about.cjs) -->';
const end = '<!-- about:end -->';
const assets = ['<link rel="stylesheet" href="../assets/about.css">', '<script defer src="../assets/about.js"></script>',
  '<script defer src="../assets/play.js"></script>'];

for (const [id, { heading, text, winners, related }] of Object.entries(about)) {
  assert.ok(new Set(related).size === 4 && !related.includes(id) && related.every(other => cards.has(other)), `${id}: related games`);
  const card = cards.get(id);
  const links = related.map(other => `        <li><a href="../${other}/"><img src="../assets/icons/${other}.svg" width="52" height="52" alt="" loading="lazy"><span><strong>${cards.get(other).name}</strong><span>${cards.get(other).line}</span></span></a></li>`);
  const file = `${id}/index.html`;
  let html = read(file);
  const block = `${start}
  <script type="application/ld+json">${structuredData(id, card, html)}</script>
  <section class="about" lang="ko" aria-labelledby="aboutTitle">
    <div class="about-copy">
      <h2 id="aboutTitle">${card.name}: ${heading}</h2>
${text.map(paragraph => `      <p>${paragraph}</p>`).join('\n')}
      <dl>
        <div><dt>참가 인원</dt><dd>2~${card.limit}명</dd></div>
        <div><dt>당첨 인원</dt><dd>${winners}</dd></div>
        <div><dt>이용 방법</dt><dd>무료, 설치와 가입 없음</dd></div>
      </dl>
    </div>
    <nav class="about-more" aria-labelledby="aboutMore">
      <h2 id="aboutMore">비슷한 추첨 게임</h2>
      <ul>
${links.join('\n')}
      </ul>
      <a class="about-all" href="../">추첨 게임 ${cards.size}가지 모두 보기</a>
    </nav>
    <p class="about-site">
      <span>PLAYPICK은 무료 오픈소스 추첨 게임입니다.</span>
      <a href="https://buymeacoffee.com/euiyun" target="_blank" rel="noopener noreferrer">커피 한 잔 후원하기</a>
      <a href="https://github.com/geniuskey/pickplay" target="_blank" rel="noopener noreferrer">GitHub에서 코드 보기</a>
    </p>
  </section>
  ${end}`;
  const from = html.indexOf(start);
  if (from >= 0) {
    html = html.slice(0, from) + block + html.slice(html.indexOf(end, from) + end.length);
  } else {
    const body = html.lastIndexOf('</body>');
    assert.ok(body > 0, file);
    html = `${html.slice(0, body).trimEnd()}\n  ${block}\n${html.slice(body)}`;
  }
  for (const tag of assets) {
    if (!html.includes(tag)) html = html.replace('</head>', () => `${tag}\n</head>`);
  }
  fs.writeFileSync(path.join(root, file), html);
}
console.log(`Wrote ${cards.size} introductions`);
