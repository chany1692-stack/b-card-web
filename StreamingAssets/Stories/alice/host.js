// B-CARD 안에서 열렸을 때만 동작한다: 로비로 나가기, 장마다 저장, 이어 읽기.
// 주고받는 메시지는 Assets/Plugins/WebGL/BCardStory.jslib와 짝을 이룬다.
if (parent !== window && new URLSearchParams(location.search).has('bcard')) {
  const send = (type, data = '') => parent.postMessage({ source: 'bcard-story', type, data }, location.origin);
  let done = false;
  const leave = () => send('exit');
  const snap = (ch) => JSON.stringify({ v: 1, ch, title: ch < 0 ? '' : CH[ch][0], done, field: G.field, deck: G.deck, hand: G.hand, grave: G.grave, got: G.got, steps: G.steps });
  const back = (at) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'd leave'; b.textContent = '나가기'; b.onclick = leave; at.append(b); };
  window.onStory = (ch) => { if (!ch) return; // 첫 장은 저장하지 않아, 다시 시작해도 읽던 곳이 바로 지워지지 않는다
    if (ch < 0) { done = true; back($('fin').querySelector('.book')); } send('save', snap(ch)); };
  $('jump').innerHTML = ''; back($('jump'));
  const out = document.createElement('button'); out.type = 'button'; out.textContent = '나가기'; $('snd').before(out);
  out.onclick = () => {
    sheet('이야기에서 나갈까요?', '<p>지금 읽던 장의 처음부터 이어서 읽을 수 있어요.</p><button type="button" class="big d" id="out" style="margin:0 10px 10px 0">나가기</button>');
    $('out').onclick = (e) => { e.stopPropagation(); leave(); };
  };
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== parent || e.data?.source !== 'bcard-game' || e.data.type !== 'load') return;
    Snd.level = Math.max(0, Math.min(1, +e.data.volume || 0));
    let d; try { d = JSON.parse(e.data.save || 'null'); } catch { d = null; }
    if (!d || d.v !== 1) return; done = !!d.done;
    if (!(d.ch > 0 && d.ch < CH.length) || !Array.isArray(d.deck) || !Array.isArray(d.field) || [...d.deck, ...d.hand, ...d.grave].some((k) => !CARDS[k]) || d.field.some((u) => u && !CARDS[u.k])) return;
    const go = $('go'), b = go.cloneNode(); b.id = 'cont'; b.textContent = `${CH[d.ch][0]}부터 이어 읽기`; b.style.marginBottom = '12px'; go.before(b, document.createElement('br')); go.textContent = '처음부터 읽기';
    b.onclick = () => { Snd.start(); boot({ ...d, on: true }); };
  });
  send('ready');
}
