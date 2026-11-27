# 숲속 동물 합치기 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 동물을 떨어뜨려 같은 동물끼리 합쳐 백두산 호랑이까지 키우는 물리 합치기 웹게임을 만들어 새 GitHub Pages 링크로 배포한다.

**Architecture:** 게임 규칙(동물 사다리, 출현, 합체·부엉이·독버섯·호랑이 결과, 점수·연쇄, 게임 오버 판정)은 DOM·물리를 모르는 순수 모듈로 만들어 `node --test`로 검증한다. Matter.js는 `js/physics.js` 한 곳에서만 다루고, 충돌이 나면 규칙 모듈에 "무슨 일이 일어나야 하나"를 묻는다. 그리기는 캔버스(`js/render.js`), 화면 전환은 `js/main.js`.

**Tech Stack:** HTML, CSS, 순수 JS(ES modules), Matter.js 0.20.0(`vendor/matter.min.js`, 전역 `Matter`), Node 24 `node --test`, Supabase REST, GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-11-27-forest-merge-design.md`

## Global Constraints

- 빌드 단계 없음. npm 의존성 0개(Matter.js는 vendor 파일).
- 화면 텍스트 한국어. 폰 세로 우선, PC 동작.
- 진화 사다리(고정, 0~9): 무당벌레, 다람쥐, 토끼, 고슴도치, 너구리, 여우, 고라니, 멧돼지, 반달가슴곰, 백두산 호랑이.
- 같은 단계 두 마리가 닿으면 다음 단계 하나로. 호랑이 둘은 둘 다 사라지고 큰 보너스.
- 부엉이: 처음 닿은 동물을 바로 한 단계 진화(호랑이면 호랑이 규칙). 바닥·벽에 닿으면 부엉이로 남아 대기.
- 독버섯: 닿은 동물 하나를 한 단계 작게(무당벌레면 사라짐). 버섯도 사라짐.
- 흔들기 한 판 3회.
- 경계선 위에 약 2초 머물면 게임 오버(떨어지는 중인 동물 제외).
- 순위표: Supabase 테이블 `forest_scores`, 오늘(KST 자정 초기화) + 명예의 전당, 닉네임당 최고점, 점수 상한 10,000,000.
- 새 공개 저장소 `forest-merge`(설계 승인됨). 이전 게임 저장소는 건드리지 않음.

## Review Focus

1. **한 동물이 같은 프레임에 두 마리와 동시에 닿음** → 딱 한 번만 합쳐지고, 사라진 몸체가 다시 합체에 쓰이지 않는다. Task 3.
2. **떨어뜨린 직후 연타** → 이전 동물이 떨어지기 시작하기 전엔 다음 동물을 못 떨어뜨린다(쿨다운). Task 3.
3. **많이 쌓인 상태(40마리 이상)에서 폰 성능** → 프레임이 버티고, 동물이 벽 밖으로 튀어나가지 않는다. Task 3.
4. **흔들기 연타** → 횟수가 정확히 줄고 0이면 무시. 흔들기로 동물이 상자 밖으로 나가지 않는다. Task 4.
5. **방금 떨어뜨린 동물이 경계선 위를 지나가는 중** → 게임 오버로 세지 않는다. Task 2·3.

---

## File Structure

```
forest-merge/
  index.html  style.css  package.json  .gitignore
  vendor/matter.min.js          # Matter.js 0.20.0 (MIT)
  js/
    animals.js      # LADDER, 출현 규칙 (순수)
    rules.js        # 충돌 결과, 점수, 연쇄, 게임 오버 타이머, 도감 (순수)
    physics.js      # Matter 래퍼: 상자, 생성, 충돌→rules, 흔들기
    render.js       # 캔버스: 숲 배경, 상자, 동물 얼굴/표정, 말풍선, 효과
    sound.js        # (재사용) Web Audio 효과음
    storage.js      # (재사용·수정) 저장: 닉네임, 최고점, 도감, 음소거
    leaderboard.js  # (재사용·수정) 테이블 이름 인자 추가
    supabase-config.js
    ui/game.js  ui/result.js  ui/dex.js  ui/board.js
    main.js
  tests/ helpers.js animals.test.js rules.test.js storage.test.js leaderboard.test.js
  supabase/schema.sql
```

---

### Task 1: 프로젝트 시작 + 재사용 모듈 이식

**Files:**
- Create: `package.json`(`{"type":"module","scripts":{"test":"node --test tests/*.test.js"}}`), `.gitignore`(`node_modules/`, `.superpowers/`), `vendor/matter.min.js`(scratchpad에서 검증한 파일 복사)
- Copy+modify from `../ai-cheat-game`: `js/sound.js`(그대로), `js/leaderboard.js`, `tests/leaderboard.test.js`, `tests/helpers.js`
- Create: `js/storage.js`, `tests/storage.test.js`, `supabase/schema.sql`, `js/supabase-config.js`(빈 값)

**Interfaces:**
- Produces:
  - `createLeaderboard({url, anonKey, table='forest_scores', fetchFn})` — 기존과 같고 경로만 `/rest/v1/${table}`
  - `DEFAULT_SAVE = {nickname:null, best:0, discovered:[], muted:false, gamesPlayed:0}`; `loadSave(storage)`, `saveSave(save, storage)` — 키 `forest.save`, 깨진 JSON이면 기본값
  - `schema.sql`: 테이블 `forest_scores`(이전과 같은 구조, `score between 0 and 10000000`, `tool` 대신 `top_animal text` 길이 ≤ 20), anon select/insert 정책

- [ ] **Step 1:** `git init -b main`, 리포지토리 로컬 git 정체성 설정(이전 저장소와 동일한 noreply), 파일 복사.
- [ ] **Step 2: 실패하는 테스트:** leaderboard 테스트를 `forest_scores` 경로 기준으로 수정(`f.calls[0].url.includes('/rest/v1/forest_scores?')`), `submit` 바디 `{nickname, score, top_animal}`; storage 테스트(깨진 JSON → 기본값, 왕복, `discovered` 배열 보존).
- [ ] **Step 3:** `npm test` → FAIL. **Step 4:** 수정·구현. **Step 5:** PASS.
- [ ] **Step 6:** `sha256sum vendor/matter.min.js`가 scratchpad의 검증된 원본과 같은지 확인. (브라우저 로드 확인은 Task 3.)
- [ ] **Step 7:** 커밋 `chore: project setup, reused modules, matter.js`.

---

### Task 2: 게임 규칙 (순수)

**Files:**
- Create: `js/animals.js`, `js/rules.js`, `tests/animals.test.js`, `tests/rules.test.js`

**Interfaces:**
- Produces (`animals.js`):
  - `LADDER` — 10개 `{tier, id, name, radius, color, points}`. id: `ladybug, squirrel, rabbit, hedgehog, raccoon, fox, waterdeer, boar, bear, tiger`. radius는 단조 증가(기준 상자 폭 360 기준 약 16 → 92), points 단조 증가(예: 1,3,6,10,15,21,28,36,45,55)
  - `SPAWN_MAX_TIER = 4`
  - `nextPiece(rng, dropCount) -> {kind:'animal', tier} | {kind:'owl'} | {kind:'mushroom'}` — `dropCount < 8`이면 특별 친구 없음. 이후 `rng() < 0.04` 부엉이, 다음 `rng() < 0.04` 독버섯, 아니면 동물 tier `floor(rng()*(SPAWN_MAX_TIER+1))`
- Produces (`rules.js`):
  - `TIGER_BONUS = 1000`
  - `collide(a:Piece, b:Piece) -> Outcome` — `Piece = {kind:'animal',tier}|{kind:'owl'}|{kind:'mushroom'}`. 결과:
    - 같은 tier 동물(호랑이 아님) → `{type:'merge', tier: t+1}`
    - 호랑이+호랑이 → `{type:'tigerClear'}`
    - 부엉이+동물(t<9) → `{type:'owlUpgrade', tier:t+1}` / 부엉이+호랑이 → `{type:'tigerClear'}`
    - 버섯+동물 → `{type:'shrink', tier: t-1}` (t=0이면 `tier:null` = 사라짐)
    - 그 외(다른 tier, 부엉이+부엉이, 버섯+버섯, 부엉이+버섯) → `{type:'none'}`
  - `mergePoints(tier:number, chain:number) -> number` — `LADDER[tier].points * 10 * chain`
  - `createChain() -> {count:0, lastAt:-Infinity}`; `chainHit(chain, nowMs, windowMs=700) -> {chain, mult}` — 직전 합체로부터 700ms 안이면 count+1, 아니면 1. `mult = count`
  - `createOverflow() -> {aboveMs:0}`; `overflowStep(state, dtMs, anySettledAbove:boolean, limitMs=2000) -> {state, over:boolean, danger:boolean}` — 위에 있으면 누적, 아니면 0으로. `danger = aboveMs > 0`
  - `discover(discovered:string[], tier) -> {discovered, isNew:boolean}`

- [ ] **Step 1: 실패하는 테스트:**
  - LADDER 10개, id 순서 정확, radius·points 엄격 증가
  - `nextPiece(()=>0, 0)` → `{kind:'animal', tier:0}`; `nextPiece(()=>0.99, 0).tier === 4`; `dropCount 3`에선 rng 0이어도 owl 아님; `dropCount 20`, rng 0 → owl; rng 수열 `[0.5, 0.01]` → mushroom
  - `collide(animal 2, animal 2)` → merge 3; `collide(animal 2, animal 3)` → none; 호랑이 둘 → tigerClear; `collide(owl, animal 4)`와 `collide(animal 4, owl)` 둘 다 owlUpgrade 5; owl+tiger → tigerClear; mushroom+animal 0 → shrink null; mushroom+animal 5 → shrink 4; owl+mushroom → none
  - `mergePoints(0, 1) === 10`, `mergePoints(9, 3) === 1650`
  - chain: 0ms 1, 500ms 2, 1100ms 3, 2000ms(간격 900) 1
  - overflow: 위 1500ms → over false danger true; +600ms → over true; 위에 없음 → aboveMs 0
  - `discover([], 3)` isNew true, 다시 3 → isNew false
- [ ] **Step 2:** FAIL 확인. **Step 3:** 구현. **Step 4:** PASS.
- [ ] **Step 5:** 커밋 `feat: forest merge rules`.

---

### Task 3: 물리 + 그리기 = 플레이 가능

**Files:**
- Create: `index.html`, `style.css`, `js/physics.js`, `js/render.js`, `js/ui/game.js`, `js/main.js`
- Modify: 세션 루트 `.claude/launch.json`(이 폴더를 8001 포트로 서빙하는 `forest` 항목 추가)

**Interfaces:**
- Consumes: `LADDER`, `nextPiece`, `collide`, `mergePoints`, `createChain`, `chainHit`, `createOverflow`, `overflowStep`
- Produces:
  - `createWorld({width, height}) -> World` (physics.js) — 상자(바닥·좌우 벽, 두께 충분), `World.engine`, `World.bodies`(Map id→body)
  - `spawn(world, piece, x, y) -> body` — `body.plugin.piece = piece`, `body.plugin.bornAt`, 원 반지름은 LADDER(부엉이·버섯은 tier 1 크기)
  - `onOutcome(world, handler:(o:{outcome, a, b, x, y})=>void)` — `collisionStart`에서 `collide` 호출. 처리 중 표시(`plugin.removing`)로 한 몸체가 같은 스텝에 두 번 쓰이지 않게(Review Focus 1). 결과 적용: merge → 둘 제거 후 접점 중앙에 새 tier 생성; tigerClear → 둘 제거; owlUpgrade → 둘 제거 후 그 동물 위치에 tier+1; shrink → 버섯 제거, 동물 교체(또는 제거)
  - `stepWorld(world, dtMs)` — 고정 스텝(1000/60)으로 누적 진행
  - `settledAbove(world, lineY, nowMs) -> boolean` — `bornAt` 후 1000ms 지났고 윗변이 lineY보다 위인 몸체가 있는가(Review Focus 5)
  - `startGame(root, {onEnd:(result)=>void, save})` (ui/game.js), `result = {score, topTier, merges, discovered:string[]}`
- 기준 상자 360×560 논리 좌표, 캔버스는 화면 폭에 맞춰 스케일(devicePixelRatio 반영).
- 조작: pointerdown/move로 조준(상자 안으로 clamp), pointerup으로 떨어뜨림. 떨어뜨린 뒤 500ms 쿨다운(Review Focus 2). PC: ←/→ 이동, Space 떨어뜨림.
- 그리기(render.js): 숲 배경(하늘·나무 실루엣), 나무 상자(통나무 테두리, 원형 아닌 우리만의 모양), 경계선(점선, danger면 빨간 깜빡임), 조준선, 다음 동물 미리보기, 점수. 동물 = 단계별 색 원 + 귀/무늬 + 눈·입(기본 표정). 동물 그림은 `drawAnimal(ctx, piece, x, y, r, angle, mood)` 하나로.
- 앱 전환(`visibilitychange` hidden) 시 물리·게임 오버 타이머 정지, 돌아오면 이어서.
- 물리 설정: `restitution 0.15`, `friction 0.3`, `frictionAir 0.01`, Runner 대신 직접 `Engine.update`. 동물 수 많을 때 `positionIterations 8`.

- [ ] **Step 1:** 구현.
- [ ] **Step 2: 브라우저 검증(375×812):** `typeof Matter === 'object'`; 같은 동물 둘 → 합쳐짐; 다른 동물 → 안 합쳐짐; 50번 연속 떨어뜨려 쌓아도 벽 밖으로 안 나가고 콘솔 에러 0(Review Focus 3); 연타해도 0.5초에 한 마리(Review Focus 2); 떨어뜨리는 중 경계선 통과로는 게임 오버 안 됨; 쌓아서 넘치면 2초 뒤 결과로.
- [ ] **Step 3:** `npm test` PASS. 커밋 `feat: playable physics merge`.

---

### Task 4: 살아있는 동물 + 흔들기 + 특별한 친구 + 소리

**Files:**
- Modify: `js/render.js`, `js/physics.js`, `js/ui/game.js`, `style.css`
- Uses: `js/sound.js`

**Interfaces:**
- `mood` 계산(game.js): 기본 `'idle'`; 위에 다른 몸체가 닿아 있고 자기보다 큰 몸체가 위에 있으면 `'squished'`(눌린 얼굴 >_<, 몸 세로로 살짝 찌그러짐); 합체 직후 600ms `'happy'`(^▽^); 떨어지는 중 `'falling'`(놀란 눈).
- 말풍선: squished 상태가 된 동물 중 가끔(동물당 쿨다운 3초) "아야!", "숨 막혀…", "무거워!" 1초; 합체 시 "끼얏호!"; 연쇄 2 이상 화면 중앙 "연쇄 x{n}!!".
- `shake(world)` (physics.js): 모든 동물에 위쪽+랜덤 좌우 속도(`Body.setVelocity`) 주고 상자 그림 흔들림. 남은 횟수 3→0, 0이면 버튼 비활성(Review Focus 4).
- 부엉이·버섯 그림: 부엉이(갈색, 큰 눈), 버섯(빨간 갓 흰 점). 미리보기에도 표시. 부엉이가 바닥·벽에 있을 땐 두리번 애니메이션.
- 호랑이 탄생: 화면 금빛 + "🐯 백두산 호랑이 등장!!" / tigerClear: "숲이 평화로워졌다! +1000".
- 소리: drop, merge(단계 높을수록 음 높게), chain, shake, owl, mushroom, tiger, gameover. 음소거 버튼 유지.

- [ ] **Step 1:** 구현.
- [ ] **Step 2: 브라우저 검증:** 큰 동물 아래 작은 동물이 squished 얼굴; 흔들기 3번 후 비활성, 4번째 무시, 흔들어도 상자 밖 안 나감; 부엉이를 다람쥐에 떨어뜨리면 토끼; 부엉이를 바닥에 떨어뜨리면 대기 후 동물이 닿을 때 발동; 버섯 → 한 단계 작아짐; 연쇄 문구; 콘솔 에러 0.
- [ ] **Step 3:** 커밋 `feat: living animals, shake, owl and mushroom, sound`.

---

### Task 5: 결과·도감·공유 + 배포

**Files:**
- Create: `js/ui/result.js`, `js/ui/dex.js`
- Modify: `js/main.js`, `index.html`, `style.css`

**Interfaces:**
- `showResult(root, result, {save, onRetry, onDex, onBoard, boardEnabled})` — 점수, 최고 동물 그림, 이번 판 새로 발견한 동물, 최고 기록 갱신 표시, "내 점수 깨봐" 공유(`navigator.share` 또는 클립보드: `"🌲 숲속 동물 합치기 ${score}점 (최고: ${동물이름}) 깨봐 👉 ${url}"`), 다시 하기.
- `showDex(root, {save, onBack})` — 10칸, 발견한 동물은 그림+이름, 못 찾은 건 실루엣 "???". 호랑이 첫 발견 시 결과 화면에서 전체 축하.
- 인트로: 제목, "같은 동물끼리 합쳐서 🐯 백두산 호랑이를 만들어라!" 한 줄, 사다리 미리보기 한 줄, 시작 버튼.

- [ ] **Step 1:** 구현. **Step 2: 브라우저 검증:** 게임 오버 → 결과 → 다시 하기 0.5초 안, 도감 저장·새로고침 유지, 공유 문구.
- [ ] **Step 3:** 커밋 `feat: result, dex, share`.
- [ ] **Step 4:** `gh repo create forest-merge --public --source . --push`, Pages 켜기(`gh api repos/oldpopkwon04-glitch/forest-merge/pages -X POST -f "source[branch]=main" -f "source[path]=/"`), `built` 될 때까지 대기, 배포 링크에서 한 판.

---

### Task 6: 순위표 연결

**Files:**
- Copy+modify: `js/ui/board.js`(도구 대신 최고 동물 표시), `style.css`(순위표 스타일)
- Modify: `js/main.js`, `js/ui/result.js`

- [ ] **Step 1:** 사용자가 Supabase 프로젝트에서 `supabase/schema.sql` 실행 후 URL·anon key 전달 → `js/supabase-config.js`.
- [ ] **Step 2:** 결과 화면 순위 등록(첫 판 닉네임 입력, 이후 자동), 순위표 화면(오늘/명예의 전당), 실패 시 "순위표 연결 실패" 문구만.
- [ ] **Step 3: 브라우저 검증:** 등록 → 표시, 같은 닉네임 낮은 점수는 순위 변화 없음, 잘못된 URL이어도 게임 정상.
- [ ] **Step 4:** 키가 오기 전엔 순위표 버튼 숨김 상태로 배포(이미 코드 경로 있음). 키가 오면 커밋 `feat: leaderboard`, push.
