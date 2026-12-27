const hills = (a, b, c) => `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><circle cx="610" cy="120" r="62" fill="#fff3c4"/><path d="M0 250c120-70 240-60 380-10s280 20 420-50v410H0z" fill="${a}"/><path d="M0 330c160-60 300-10 440 10s250-20 360-60v320H0z" fill="${b}"/><path d="M0 430c200-50 420 40 800-30v200H0z" fill="${c}"/></svg>`;
const arches = `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${i * 150 - 40} 600V210c0-60 30-100 62-100s62 40 62 100v390z" fill="#3a2550"/><path d="M${i * 150 - 14} 600V220c0-44 18-74 36-74s36 30 36 74v380z" fill="#4c3368"/>`).join('')}<path d="M0 0h800v70c-140 30-260-20-400 0S120 90 0 60z" fill="#7b2838"/></svg>`;
const woods = `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><circle cx="180" cy="110" r="52" fill="#d9efc9"/>${[[20, 60], [140, 34], [270, 54], [420, 38], [560, 60], [700, 44]].map(([x, w], i) => `<path d="M${x} 600V0h${w}v600z" fill="${i % 2 ? '#174a4e' : '#103a42'}"/>`).join('')}<path d="M0 0h800v90c-60 50-120-10-180 30s-140-20-210 20-130-30-200 10S60 120 0 150z" fill="#0c2c35"/></svg>`;
const court = `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><path d="M300 330V170l30-40 30 40v40h80v-40l30-40 30 40v160z" fill="#e2828a"/><path d="M330 130V96l34 10-34 10M470 130V96l34 10-34 10" fill="#c43c3c"/><path d="M0 330c30-40 70-40 100 0 30-40 70-40 100 0 30-40 70-40 100 0 30-40 70-40 100 0 30-40 70-40 100 0 30-40 70-40 100 0 30-40 70-40 100 0 30-40 70-40 100 0v270H0z" fill="#3f8a4d"/><path d="M0 420h800v180H0z" fill="#2f6e3e"/></svg>`;
const chk = (a, b) => (x, y) => ((x + y) % 2 ? a : b);

const CH = [
  ['강둑의 오후', bank], ['토끼 굴', fall], ['눈물의 방', hall], ['갈림길', forest], ['여왕의 정원', garden], ['꿈에서 깨어', wake]
];

async function bank() {
  scene({ title: '강둑의 오후', music: 'bank', sky: 'linear-gradient(#ffd08a,#fff0c9 60%)', back: hills('#b9cf7a', '#93bb5a', '#79a849'), map: ['ooooo..', 'oooooo.', 'ooooooo', '.oooooo', '..ooooo'], at: { x: 1, y: 1 }, tile: chk('#a9cf62', '#9bc455'), z: 1.1 });
  prop('tree', 0, 0, { w: 150 });
  const sis = prop('sister', 1, 0, { w: 96, name: '언니', q: '?', on: async () => { await talk('언니', 'sister', '"……그리하여 정복왕은 북쪽으로 진군하였으니." 앨리스, 듣고 있니?', ['그 책엔 그림도 없고 대화도 없잖아']); await talk('언니', 'sister', '그림 없는 책도 읽다 보면 머릿속에 그림이 그려진단다.', ['하품이 난다']); sis.ask(''); S.sis = 1; } });
  await wait(1700);
  await tell('금빛 오후였다.', '언니의 책에는 그림이 하나도 없었다. "그림도 대화도 없는 책이 무슨 소용이람." 앨리스는 생각했다.');
  goal('졸음을 쫓을 거리 찾기');
  let rab = null; const hole = { x: 6, y: 4 };
  S.tick = async () => {
    if (!rab) return;
    const q = S.path.shift();
    if (q) { Snd.play('tick'); await rab.hopTo(...q, true); say(['"늦었어, 늦었어!"', '토끼가 굴속으로 쏙!'][1 - S.path.length] || ''); }
    if (!S.path.length && !rab.dead) { await rab.leave(); S.props.find((p) => p.art === 'hole').solid = false; }
  };
  const first = G.steps; await explore(() => G.steps > first || S.sis, '노란 칸을 누르면 걸어가요');
  S.play = false; floor(); Snd.play('tick');
  rab = new Sprite({ art: 'rabbit', w: 78, x: 3, y: 1, name: '흰 토끼', up: 4 }); await look(rab, 1.35);
  await talk('흰 토끼', 'rabbit', '맙소사, 맙소사! 이러다 늦겠어!', ['조끼를 입은 토끼가 시계를 보고 있다']);
  S.path = [[5, 3], [6, 4]];
  prop('hole', hole.x, hole.y, { w: 120, flat: true, solid: true, up: -5 });
  await look(S.me, 1.05); goal('흰 토끼 쫓아가기');
  await explore(() => S.me.x === hole.x && S.me.y === hole.y, '움직인 앨리스는 쉰다. 연한 칸을 누르면 턴을 넘기고 이어서 걷는다');
  goal(''); panel(false); await look(S.me, 2.2, 600); Snd.play('shrink'); await S.me.leave();
}

async function fall() {
  scene({ title: '토끼 굴', music: 'fall', sky: '#1d1226', at: { x: 0, y: 0 }, tile: () => '#000' }); S.me.e.remove();
  const F = $('fall'); F.hidden = false;
  const shelf = (o) => `<svg class="shelf" viewBox="0 0 400 1600" preserveAspectRatio="none" style="opacity:${o}">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<g transform="translate(0 ${i * 200})"><path d="M0 120h84v12H0zM316 60h84v12h-84z" fill="#a9682d"/>${[8, 22, 38, 54].map((x, k) => `<path d="M${x} ${120 - 44 - (k * 7 + (i % 4) * 5) % 22}h13V120h-13z" fill="${['#c43c3c', '#2f7f86', '#f2b632', '#7a5a8a'][(k + i % 4) % 4]}"/>`).join('')}${[322, 340, 360, 378].map((x, k) => `<path d="M${x} ${60 - 38 - (k * 9 + (i % 4) * 3) % 18}h14V60h-14z" fill="${['#6fa8a0', '#d2572f', '#f4ead5', '#5d9886'][(k + i % 4) % 4]}"/>`).join('')}</g>`).join('')}</svg>`;
  F.innerHTML = shelf(1) + `<div class="me">${draw('alice', 120)}</div>`;
  await wait(500);
  await tell(true, '아래로.', '아래로.', '또 아래로.', '벽에는 찬장과 책장이 빼곡했다. 너무 천천히 떨어져서, 손을 뻗을 시간이 넉넉했다.');
  const pick = ['마멀레이드', '지도', '촛대', '찻주전자', '후추통', '낡은 책'], pos = [[4, 46], [37, 50], [70, 45], [4, 69], [37, 73], [70, 68]];
  F.insertAdjacentHTML('beforeend', `<h2>네 가지를 붙잡아 덱을 만드세요</h2>${pick.map((k, i) => `<button type="button" class="item" data-k="${k}" style="left:${pos[i][0]}%;top:${pos[i][1]}%;animation-delay:-${i * 0.6}s">${k}${draw(CARDS[k].art, 60)}<small>${HUE[CARDS[k].col][1]} · ${stat(k)}</small></button>`).join('')}`);
  let n = 0;
  await new Promise((r) => { F.onclick = (e) => { const b = e.target.closest('.item'); if (!b || b.classList.contains('got')) return; G.deck.push(b.dataset.k, b.dataset.k); G.got.push(b.dataset.k); Snd.play('card'); b.classList.add('got'); F.querySelector('h2').textContent = ++n < 4 ? `${4 - n}개 더!` : `덱 ${G.deck.length}장 완성`; if (n === 4) { shuffle(G.deck); F.onclick = null; F.querySelectorAll('.item:not(.got)').forEach((x) => { x.style.transition = 'opacity .5s'; x.style.opacity = 0; }); setTimeout(r, 900); } }; });
  await tell(true, '"지구를 뚫고 반대편으로 나가면 어떡하지? 다이너가 오늘 밤 나를 찾을 텐데." 다이너는 고양이 이름이다.');
  Snd.play('thud'); shake(); F.hidden = true;
}

async function hall() {
  scene({ title: '눈물의 방', music: 'hall', sky: 'linear-gradient(#2b1a3f,#5b3a63)', back: arches, map: ['ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo'], at: { x: 1, y: 3 }, tile: chk('#efe0c6', '#7a4a6a'), side: ['#4a2c4a', '#38203a'], z: 1.05 });
  [[0, -1], [1, -1], [-1, 0], [-1, 3.6]].forEach(([x, y]) => prop('tall', x, y, { w: 84, solid: false }));
  prop('tall', -1, 2, { w: 84, solid: false, q: '?', on: async (p) => {
    if (await talk('잠긴 문', 'tall', '열쇠 구멍에서 달콤한 냄새가 새어 나온다.', [need('구멍을 들여다본다', 'b'), '지나친다'])) return;
    if (!(await pay('b', 1, 'tall'))) return; p.ask(''); await tell('문 너머는 부엌이었다. 손가락 끝으로 겨우 타르트 하나를 끌어냈다.'); await earn('타르트');
  } });
  const s = { key: 0 }; S.cast = {};
  const table = prop('table', 2, 2, { w: 104, q: '!', on: tableOn }), tk = table.e.querySelectorAll('.key'), door = prop('door', 4, -1, { w: 92, q: '?', on: doorOn });
  const key = (on) => tk.forEach((k) => { k.style.opacity = on ? 1 : 0; });
  await wait(1900); await tell('쿵!', '앨리스는 길고 어두운 방에 앉아 있었다. 문은 많았고, 모두 잠겨 있었다.');
  await tell('주머니를 뒤집자 떨어지며 붙잡은 것들이 쏟아졌다. 앨리스는 손에 쥘 수 있는 만큼 쥐었다.'); panel(); say('드로우! 패가 5장이 될 때까지 뽑는다'); await drawTo(); await wait(900);
  goal('나갈 문 찾기');

  async function doorOn() {
    if (G.size > 0) return talk('작은 문', 'door', '이제는 눈 하나도 들어가지 않는다.', ['한숨을 쉰다']);
    if (!s.key) return talk('작은 문', 'door', G.size < 0 ? '키는 꼭 맞는데, 잠겨 있다. 열쇠는 까마득히 높은 탁자 위에 있다.' : '커튼 뒤에 무릎만 한 문이 있다. 잠겨 있다.', ['돌아선다']);
    if (G.size === 0) { Snd.play('key'); await look(door, 1.8); await tell('찰칵. 문 너머로 세상에서 가장 아름다운 정원이 보였다.', '하지만 문은 너무 작았다. 머리 하나도 빠져나갈 수 없었다.'); s.seen = 1; goal('작아질 방법 찾기'); await look(S.me, 1.05); return; }
    s.out = 1;
  }
  async function tableOn() {
    if (G.size < 0) { await look(table, 2.1); return tell('유리 탁자의 다리가 탑처럼 솟아 있었다. 기어올라 보았지만 자꾸 미끄러졌다.'); }
    if (!s.key) { await talk('유리 탁자', 'table', '조그만 황금 열쇠가 놓여 있다. 그 옆의 병에는 "나를 마셔요"라고 적혀 있다.', [['열쇠를 집는다', '어느 문의 열쇠일까']]); s.key = 1; key(false); Snd.play('key'); goal('열쇠에 맞는 문 찾기'); return; }
    if (s.bottle) { say(G.size > 0 ? '탁자가 단추만 하다' : '병은 이미 패에 있다. 패에서 눌러 쓰자'); return wait(900); }
    const r = await talk('나를 마셔요', 'phial', '"독"이라는 표시는 없다. 체리 타르트와 구운 칠면조와 버터 토스트를 섞은 냄새가 난다.', [['병을 집는다', s.seen ? '작아질 수 있을지도 모른다' : '무슨 일이 생길까'], '아직은 참는다']);
    if (r) return;
    s.bottle = 1; table.ask(''); table.e.querySelectorAll('.bottle').forEach((b) => { b.style.opacity = 0; }); S.cast['나를 마셔요'] = drink; await earn('나를 마셔요'); goal('패에서 "나를 마셔요" 쓰기');
  }
  async function drink() {
    delete S.cast['나를 마셔요'];
    if (s.key) { await tell('앨리스는 두 손으로 병을 들려고, 열쇠를 잠깐 탁자에 내려놓았다.'); s.key = 0; key(true); }
    table.e.style.opacity = 0.6; await resize(-1, 2.3); await tell('"망원경처럼 접히는 기분이야!"', '이제 문을 지나갈 만큼 작아졌다. 그런데 열쇠는, 저 높은 탁자 위에 있었다.');
    goal('열쇠를 손에 넣을 방법 찾기'); prop('cake', 3, 3, { w: 46, q: '!', on: cakeOn }); await look({ x: 2.6, y: 2.8 }, 2);
  }
  async function cakeOn(c) {
    if (await talk('나를 먹어요', 'cake', '건포도로 "나를 먹어요"라고 쓰여 있다. 커지면 열쇠에 손이 닿고, 더 작아지면 문 밑으로 기어 나가면 된다.', ['집어 든다', '잠깐 생각한다'])) return;
    c.leave(); S.cast['나를 먹어요'] = bite; await earn('나를 먹어요'); goal('패에서 "나를 먹어요" 쓰기');
  }
  async function bite() {
    delete S.cast['나를 먹어요']; table.e.style.opacity = 1; await resize(1, 0.62); shake(); Snd.play('thud'); await tell('쿵. 머리가 천장에 부딪혔다. "잘 있어, 내 발들아!"');
    s.key = 1; key(false); Snd.play('key');
    const r = await talk('앨리스', 'alice', '열쇠는 이제 손톱만 했다. 하지만 문은 콩알만 했다. 눈가가 뜨거워진다.', ['운다', '참아 본다']);
    await tell(r ? '참아 보았지만, 눈물은 제멋대로 흘러내렸다. 한 방울이 양동이만 했다.' : '앨리스는 울었다. 한 방울이 양동이만 했다.');
    for (let i = 0; i < 6; i++) setTimeout(() => Snd.play('drip'), i * 170);
    S.tile = chk('#7cc4d6', '#4f9fbd'); S.side = ['#2f6f90', '#255a78']; floor(); $('stage').style.background = 'linear-gradient(#2b1a3f,#3f7f9a)'; await wait(900); await earn('눈물', 2, false);
    const rab = new Sprite({ art: 'rabbit', w: 78, x: 0, y: 4, name: '흰 토끼' }); Snd.play('tick'); await rab.hopTo(3, 4, true);
    await talk('흰 토끼', 'rabbit', '공작부인! 아아, 공작부인! 기다리시게 했다간 불같이 화를── 으악, 거인!', ['저, 실례합니다만']);
    if (!(await talk('흰 토끼', 'rabbit', '가, 가까이 오지 마! 난 맛이 없어!', [need('부드럽게 달랜다', 'g'), '아무 말도 하지 않는다'])) && await pay('g', 1, 'rabbit')) { await talk('흰 토끼', 'rabbit', '……어라, 울고 있었니? 이거라도 먹으렴. 난 정말 늦었단다!', ['고마워요']); await earn('타르트'); }
    rab.hopTo(4, 4, true).then(() => rab.leave()); goal('토끼가 떨어뜨린 부채 줍기');
    prop('fan', S.me.x === 3 && S.me.y === 4 ? 2 : 3, 4, { w: 60, solid: false, q: '!', on: fanOn });
    await look(S.me, 0.66);
  }
  async function fanOn(f) {
    f.leave(); S.cast.부채 = blow; await earn('부채'); goal('패에서 "부채" 쓰기');
  }
  async function blow() {
    delete S.cast.부채; table.e.style.opacity = 0.6; await tell('부채를 부칠수록 몸이 줄어들었다. 쑥, 쑥, 쑥.'); await resize(-1, 1.9); S.me.e.classList.add('idle');
    await tell('첨벙! 앨리스는 제가 흘린 눈물 속에 빠졌다. 이번에는 열쇠를 꼭 쥐고 있었다.'); goal('헤엄쳐서 작은 문으로');
  }
  await explore(() => s.out, '아래 패를 올려 장비를 필드로 끌어다 놓아 보세요. 땅도 끌어서 둘러볼 수 있어요'); goal(''); Snd.play('key'); await look(door, 2.6); await tell('찰칵. 눈물이 문틈으로 쏟아졌고, 앨리스도 함께 흘러나갔다.');
}

async function forest() {
  G.size = 0;
  scene({ title: '갈림길', music: 'forest', sky: 'linear-gradient(#123f4a,#2c6f6a)', back: woods, cast: {}, map: ['.ooooo.', 'ooooooo', 'ooooooo', 'ooooooo', '.oooooo'], at: { x: 1, y: 3 }, tile: (x, y) => (Math.abs(x - y) < 2 && x > 1 ? '#c7b07a' : (x + y) % 2 ? '#4d8f70' : '#458466'), side: ['#4a3550', '#382740'], z: 1.05 });
  prop('dark', 1, 0, { w: 150 }); prop('dark', 5, 0, { w: 160 }); prop('dark', 0, 4.6, { w: 140, solid: false }); prop('shroom', 0, 2, { w: 80 }); prop('sign', 3, 1, { w: 80 });
  await wait(1900); await tell('버섯을 한 입 베어 물자 원래 키로 돌아왔다. 숲은 고요했고, 길은 둘이었다.'); goal('길을 물어볼 누군가 찾기');
  const d = {}, n = G.steps;
  prop('tea', 0.6, 5, { w: 150, solid: false });
  const hat = prop('hatter', 2, 4, { w: 78, name: '모자 장수', q: '?', on: async (p) => {
    if (d.hat) return talk('모자 장수', 'hatter', '여긴 언제나 여섯 시, 언제나 차 마실 시간이지. 시간하고 다퉜거든.', ['안녕히 계세요']);
    if (await talk('모자 장수', 'hatter', '자리 없어, 자리 없어! ……앉았으니 묻지. 까마귀와 책상이 닮은 까닭은?', [need('재치 있게 받아친다', 'y'), '생각할 시간이 필요해요'])) { await talk('모자 장수', 'hatter', '시간? 시간하고는 다퉜다니까! 다음 턴에 다시 오게.', ['물러난다']); return; }
    if (!(await pay('y', 1, 'hatter'))) return;
    await talk('앨리스', 'alice', '둘 다 깃을 달고 있지만, 어느 쪽도 날아가진 않으니까요!', ['어때요?']);
    await talk('모자 장수', 'hatter', '훌륭해! 나도 전혀 모르거든. 상으로 이걸 주지. 멈춘 시계야. 하루에 두 번은 맞는다고.', ['회중시계를 받는다']);
    d.hat = 1; p.ask(''); await earn('회중시계');
  } });
  await explore(() => G.steps > n, '숲을 둘러보세요'); S.play = false; panel(false); floor();
  const cat = prop('cat', 5, 1, { w: 116, cls: 'gone idle', q: '?', on: catOn }); cat.ask(''); Snd.play('meow'); await look(cat, 1.6, 900);
  await tell('나뭇가지 위에 웃음이 하나 떠 있었다. 얼굴도 없이, 웃음만.'); cat.e.classList.remove('gone'); await wait(1300); cat.ask('?'); await look(S.me, 1.05); goal('체셔 고양이와 모자 장수 만나기');
  async function catOn(p) {
    let r = await talk('체셔 고양이', 'cat', '길을 잃었어? 어느 쪽으로 가야 할지는, 네가 어디로 가고 싶은지에 달렸지.', ['어디든 상관없어요', '집에 가고 싶어요']);
    await talk('체셔 고양이', 'cat', r ? '집은 왔던 길에 있지 않아. 여왕을 지나야 있지. 참, 여기 있는 이는 모두 미쳤어. 나도, 너도.' : '그럼 어느 쪽으로 가든 상관없네. 참, 여기 있는 이는 모두 미쳤어. 나도, 너도.', ['나는 미치지 않았어요']);
    r = await talk('체셔 고양이', 'cat', '미치지 않았다면 여기 왔을 리 없지. 같이 가 줄까? 카드에게 물어보자.', [need('말로 설득한다', 'g', 2), ['운에 맡긴다', '카드를 뒤집어 인물이 나오면 동료가 된다'], ['혼자 가겠다', '웃음만 받는다']]);
    let ok = false; if (r === 0) { ok = await pay('g', 2, 'cat'); if (!ok) return; }
    const deck = ['앨리스', '체셔', '체셔', '지도', '촛대']; if (r === 1) ok = await flip((k) => CARDS[k].hero, deck);
    d.cat = 1; if (ok) { await tell('"좋아, 심심하던 참이야." 고양이가 어깨 옆에 둥실 떠올랐다.'); p.leave(); await earn('체셔'); }
    else { p.e.classList.add('gone'); await wait(1300); await tell('고양이는 꼬리부터 천천히 사라졌다. 웃음은 한참 동안 남아 있었다.', '웃음 없는 고양이는 보았지만, 고양이 없는 웃음이라니!'); p.leave(); await earn('웃음'); }
  }
  await explore(() => d.cat && d.hat, '고양이와 모자 장수에게 말을 걸어 보세요');
  prop('gate', 6, 4, { w: 110, solid: false, q: '!', on: async () => { d.out = 1; } }); Snd.play('gong'); goal('붉은 장미 문으로'); await explore(() => d.out, '여왕의 정원으로 가는 문이 열렸어요'); goal('');
}

async function garden() {
  G.size = 0; G.life = 3;
  const cat = G.field.findIndex((u) => u?.k === '체셔'), all0 = [...G.deck, ...G.hand, ...G.grave]; G.field.forEach((u) => { if (u && !CARDS[u.k].hero) all0.push(u.k, ...u.under); else if (u) all0.push(...u.under); });
  const deal = () => { G.field = [make('앨리스'), null, null, null]; if (cat > 0) G.field[cat] = make('체셔'); G.deck = shuffle(all0.slice()); G.hand = []; G.grave = []; };
  const set = () => { scene({ title: '여왕의 정원', music: 'court', sky: 'linear-gradient(#ffa79c,#ffdcc0)', back: court, map: ['ooooooo', 'ooooooo', 'ooooooo', 'ooooooo', 'ooooooo', 'ooooooo'], at: { x: 3, y: 5 }, pal: { x: 4, y: 5 }, tile: chk('#f3e6c8', '#8cc06a'), side: ['#4c7a3c', '#3b6230'], z: 0.72 }); S.lock = true; look({ x: 3, y: 2.5 }, 0.72, 0); S.queen = prop('queen', 3, 0, { w: 112, name: '하트 여왕', cls: 'boss' }); S.queen.left = S.queen.max = 2; prop('rose', 0, 0, { w: 90 }); prop('rose', 6, 0, { w: 90 }); [[0, 3], [6, 3]].forEach(([x, y]) => prop('rose', x, y, { w: 80, q: '?', on: async (p) => {
    if (await talk('장미 덤불', 'rose', '덜 마른 물감 사이로 무언가 반짝인다.', [need('가지를 헤쳐 본다', 'b'), '그냥 둔다'])) return;
    if (!(await pay('b', 1, 'rose'))) return; p.ask(''); G.hand.push('타르트'); if (!G.got.includes('타르트')) G.got.push('타르트'); Snd.play('card'); say('정원사가 숨겨 둔 타르트를 찾았다');
  } })); };
  const foe = (rank, x, y) => { const f = new Sprite({ art: 's' + rank, w: 70, x, y, name: `♠${rank}`, cls: 'foe', delay: 200 }); Object.assign(f, { rank, hp: 1, left: rank > 5 ? 2 : 1, max: rank > 5 ? 2 : 1, card: `스페이드 ${rank}` }); S.foes.push(f); Snd.play('pop'); return f; };
  deal(); set(); foe(2, 1, 1); foe(5, 5, 1); await wait(1900);
  await tell('정원사들이 흰 장미에 허겁지겁 빨간 물감을 칠하고 있었다. 정원사들은, 카드였다.');
  await drawTo(); lift(false); let ally = false;
  if (!(await talk('스페이드 5', 's5', '쉿! 빨간 장미를 심어야 했는데 흰 장미를 심었어. 여왕님이 아시면 우리 목이…', [need('화분 뒤에 숨겨 준다', 'g'), '뒤를 봐요'])) && await pay('g', 1, 's5')) { ally = true; await talk('스페이드 5', 's5', '이 은혜는 잊지 않을게. 난 못 본 걸로 해 줘!', ['어서 숨어요']); S.foes.find((f) => f.rank === 5).leave(); }
  Snd.play('gong'); await look({ x: 3, y: 0 }, 1.5);
  const r = await talk('하트 여왕', 'queen', '이 아이는 누구냐! 네 이름은?', [['앨리스라고 합니다, 폐하', '무릎을 굽혀 인사한다'], ['카드한테 겁먹을 필요 없지', '작게 중얼거린다']]);
  await talk('하트 여왕', 'queen', '크로케를 할 줄 아느냐? 채는 플라밍고다!', ['버둥거리는 플라밍고를 받아 든다']); all0.push('플라밍고', '플라밍고'); await earn('플라밍고', 2, false);
  shake(); await talk('하트 여왕', 'queen', r ? '카드한테 뭐라고? 저 아이의 목을 쳐라!' : '채를 거꾸로 들었구나! 저 아이의 목을 쳐라!', ['말도 안 돼!']);
  for (;;) {
    S.fight = true; S.grow = 0; S.vanish = S.frozen = false; let lost = false; const all = (z = 0.72, ms) => look({ x: 3, y: 2.5 }, z, ms); await all();
    prop('tart', 2, 3, { w: 44, solid: false, step: eat }); prop('tart', 5, 4, { w: 44, solid: false, step: eat });
    for (let turn = 1; turn <= 4 && !lost; turn++) {
      const E = $('end'); goal(turn < 4 ? `버티기 ${turn} / 3   라이프 ${G.life}` : '외치기'); S.used = [false, false, false, false]; S.summoned = false; S.sel = 0; E.hidden = false; E.disabled = true; E.className = turn === 4 ? 'd shout' : 'd'; E.textContent = turn === 4 ? '너희는 그냥 카드 한 벌일 뿐이야!' : '턴 종료';
      panel(); S.turn = turn; mode(); if (turn === 1) await banner('병정이 덤벼든다', true); await banner('내 턴'); say('드로우! 패가 5장이 될 때까지 뽑는다'); await openTurn(); S.play = true; E.disabled = false; tags();
      say(turn === 1 ? '장비를 소환하고, 카드마다 한 번씩 행동한 뒤 턴을 넘기세요' : turn < 4 ? `앨리스가 자랐다! 공격 00${1 + S.grow}` : '이제 여왕도 병정도 장난감만 하다'); slots(); floor();
      for (;;) {
        await new Promise((ok) => { E.onclick = () => { if (busy) return; if (S.pick) { S.pick.done(-1); return; } E.onclick = null; ok(); }; });
        S.play = false; floor(); if (turn === 4 || await endPhase()) break; S.play = true; say('메인 페이즈로 돌아왔다'); panel(); floor();
      }
      E.disabled = true; if (turn === 4) break;
      const extra = [0, 1, 2, 3].every((n) => !G.field[n] || S.used[n]) && !S.freeze; if (extra) { say('세워 둔 카드가 없다. 가장 가까운 병정이 한 번 더 움직인다'); await banner('엔드 페널티', true); } else await banner('적의 턴', true);
      await foeTurn(extra); if (G.life <= 0) { lost = true; break; }
      const spots = [[2, 1], [4, 1], [1, 2], [5, 2], [3, 1]].filter(([x, y]) => open(x, y) && ![S.me, S.pal].some((u) => u && u.x === x && u.y === y)), next = [[7], [9, 2], [5, 7]][turn - 1];
      next.forEach((k, i) => spots[i] && foe(k, ...spots[i])); await wait(500);
      S.tiny = false; S.boost = 0; S.grow = turn; Snd.play('grow'); S.me.size([1, 1.35, 1.8, 2.6][turn]); await look(S.me, 1.1, 600); await all(0.7, 600);
      if (turn === 1) await tell('이상한 기분이 들었다. 앨리스는 다시 자라고 있었다.');
    }
    if (!lost) break;
    panel(false); await tell(true, '"꿈은 그렇게 쉽게 끝나지 않아." 어디선가 웃음소리가 들렸다.'); G.life = 3; await wipe(async () => { deal(); set(); foe(2, 1, 1); if (!ally) foe(5, 5, 1); }); await wait(900);
  }
  async function eat(p) { p.leave(); Snd.play('card'); G.hand.push('타르트'); if (!G.got.includes('타르트')) G.got.push('타르트'); say('여왕의 타르트가 패에 들어왔다'); hand(G.hand.length - 1); }
  panel(false); goal(''); $('end').hidden = true; S.fight = false; await tell('"누가 너희를 무서워한대?"', '"너희는 그냥 카드 한 벌일 뿐이야!"');
  Snd.play('storm'); shake(); S.foes.forEach((f) => !f.dead && f.leave('fly')); S.props.filter((p) => p.art === 'queen').forEach((p) => p.leave('fly'));
  const cx = WW() / 2, cy = HH() / 2, all = [];
  for (let i = 0; i < (calm ? 0 : 52); i++) {
    const c = document.createElement('div'); c.className = 'storm d'; const red = i % 2; c.textContent = ['♠', '♥', '♣', '♦'][i % 4]; c.style.color = red ? '#c43c3c' : '#2a1c33'; c.style.left = cx - 29 + 'px'; c.style.top = cy - 60 + 'px'; document.body.append(c); all.push(c);
    const a = i * 2.4, R = Math.max(WW(), HH()) * 0.75;
    c.animate([{ transform: 'scale(.1) rotate(0)', opacity: 0 }, { transform: `translate(${Math.cos(a) * R * 0.3}px,${Math.sin(a) * R * 0.3}px) scale(1) rotate(${a * 90}deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(${Math.cos(a + 1.2) * R}px,${Math.sin(a + 1.2) * R}px) scale(3.4) rotate(${a * 200}deg)`, opacity: 1 }], { duration: 1700, delay: i * 26, fill: 'both', easing: 'ease-in' });
  }
  await wait(calm ? 200 : 2700); setTimeout(() => all.forEach((c) => c.remove()), 700);
}

async function wake() {
  G.size = 0; G.field = [make('앨리스'), null, null, null]; G.got = [...new Set(G.got)];
  scene({ title: '꿈에서 깨어', music: 'wake', sky: 'linear-gradient(#f7a46a,#ffe2b0 65%)', back: hills('#c9b46a', '#b19b4f', '#8f8a43'), map: ['oooo.', 'ooooo', 'ooooo', '.oooo'], at: { x: 2, y: 1 }, tile: chk('#c9c062', '#bcb356'), z: 1.25 });
  prop('tree', 0, 0, { w: 150 }); prop('sister', 1, 1, { w: 96, name: '언니' }); await wait(1700);
  await tell('나뭇잎 하나가 앨리스의 얼굴 위로 내려앉았다. 카드가 아니라, 나뭇잎이었다.');
  const r = await talk('언니', 'sister', '일어나렴, 앨리스. 정말 오래도 잤구나!', [['정말 이상한 꿈을 꿨어!', '모두 들려준다'], ['……아무것도 아니야', '혼자만의 비밀로 둔다']]);
  await tell(r ? '앨리스는 말없이 웃었다. 주머니 속에서 무언가 바스락거렸다.' : '앨리스는 기억나는 대로 모두 들려주었다. 언니는 눈을 감고, 이상한 나라를 반쯤 믿어 보았다.', '손을 넣어 보니 카드가 있었다.');
}

/* ---------- 책장 넘기기 ---------- */
async function read(from = 0) {
  $('cover').hidden = true; $('fin').hidden = true;
  for (let i = from; i < CH.length; i++) { G.ch = i; window.onStory?.(i); await wipe(async () => { if (i !== from || i) {} run = CH[i][1](); }); await run; }
  finish();
}
let run;
function finish() {
  Snd.play('gong'); const mine = G.got.filter((k) => CARDS[k]), sp = G.got.filter((k) => /^스페이드/.test(k));
  $('fin').hidden = false; $('fin').innerHTML = `<div class="book"><h1>끝</h1><p>${G.steps}걸음의 꿈. 이야기에서 얻은 카드 ${mine.length + sp.length}종.</p><div class="hand">${mine.map((k) => face(k)).join('')}${sp.map((k) => `<span class="card"><b>${k}</b>${draw('s' + k.slice(-1), 38)}<small>병정</small></span>`).join('')}</div><button class="big d" type="button" id="re">다시 읽는다</button></div>`;
  $('re').onclick = () => { reset(); read(0); }; window.onStory?.(-1);
}
function reset() { Object.assign(G, { field: [make('앨리스'), null, null, null], deck: [], hand: [], grave: [], got: [], size: 0, steps: 0, life: 3 }); }
$('pop').innerHTML = [['tree', 170, 2, 0], ['queen', 120, 70, 300], ['cat', 110, 0, 500], ['rabbit', 92, 58, 650], ['alice', 118, 34, 800]].map(([k, w, l, d]) => `<div style="left:${l}%;animation-delay:${d}ms">${draw(k, w)}</div>`).join('');
$('go').onclick = () => { Snd.start(); reset(); read(0); };
$('jump').innerHTML = CH.map(([t], i) => (i ? `<button type="button" data-i="${i}">${t}</button>` : '')).join('');
$('jump').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; Snd.start(); reset(); const i = +b.dataset.i; const put = (...l) => { G.deck.push(...l); l.forEach((k) => { if (!G.got.includes(k)) G.got.push(k); }); }; if (i > 1) ['마멀레이드', '촛대', '찻주전자', '후추통'].forEach((k) => put(k, k)); if (i > 2) put('나를 마셔요', '나를 먹어요', '부채', '눈물', '눈물'); if (i > 3) { put('회중시계'); G.field[3] = make('체셔'); G.got.push('체셔'); } shuffle(G.deck); read(i); };
$('snd').onclick = () => { Snd.on = !Snd.on; $('snd').textContent = Snd.on ? '소리 끄기' : '소리 켜기'; };

// 새 판이 올라와 화면이 다시 열려도 읽던 장에서 이어 간다
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ on: $('cover').hidden && $('fin').hidden && $('lab').hidden, ch: G.ch, field: G.field, deck: G.deck, hand: G.hand, grave: G.grave, got: G.got, steps: G.steps }));
const boot = (d) => { if (d?.on && d.deck) { Object.assign(G, { field: d.field, deck: d.deck, hand: d.hand, grave: d.grave, got: d.got, steps: d.steps }); read(d.ch); } };
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
