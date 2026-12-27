// 녹음 파일 없이 브라우저가 바로 만드는 소리. 노래는 장면마다 음계와 빠르기만 바뀐다
const Snd = {
  ctx: null, on: true, mood: null, step: 0,
  start() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.out = this.ctx.createGain(); this.out.gain.value = 0.5 * (this.level ?? 1); this.out.connect(this.ctx.destination);
    setInterval(() => this.beat(), 60);
  },
  tone(f, t = 0, len = 0.3, vol = 0.15, type = 'sine', to) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(this.out); o.start(at); o.stop(at + len + 0.05);
  },
  noise(len = 0.2, vol = 0.2, freq = 1800, t = 0) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.out); s.start(c.currentTime + t);
  },
  play(k) {
    const T = (...a) => this.tone(...a), N = (...a) => this.noise(...a);
    ({ hop: () => { T(300, 0, 0.08, 0.08, 'triangle', 420); }, page: () => { N(0.35, 0.35, 2600); N(0.2, 0.2, 1200, 0.12); }, pop: () => T(260, 0, 0.12, 0.1, 'triangle', 620),
      tick: () => { T(1900, 0, 0.03, 0.1, 'square'); T(1500, 0.25, 0.03, 0.08, 'square'); }, card: () => { N(0.1, 0.4, 3200); T(660, 0.05, 0.25, 0.1); T(990, 0.13, 0.3, 0.09); },
      grow: () => T(110, 0, 1.1, 0.2, 'sawtooth', 440), shrink: () => T(900, 0, 1, 0.14, 'triangle', 170), thud: () => { T(90, 0, 0.35, 0.4, 'sine', 40); N(0.2, 0.4, 300); },
      hit: () => { N(0.14, 0.5, 900); T(180, 0, 0.15, 0.2, 'square', 90); }, draw: () => { N(0.09, 0.3, 3600); T(740, 0.02, 0.12, 0.05, 'triangle'); }, summon: () => { N(0.12, 0.4, 700); T(330, 0.02, 0.3, 0.1, 'triangle', 660); T(880, 0.12, 0.35, 0.07); }, spell: () => [0, 1, 2, 3].forEach((i) => T(660 * 1.26 ** i, i * 0.06, 0.4, 0.07)), drip: () => T(900, 0, 0.12, 0.1, 'sine', 1400), key: () => { T(1318, 0, 0.3, 0.1); T(1760, 0.1, 0.4, 0.1); },
      meow: () => { T(520, 0, 0.5, 0.12, 'sawtooth', 780); T(780, 0.3, 0.5, 0.08, 'sawtooth', 380); }, storm: () => { for (let i = 0; i < 16; i++) N(0.25, 0.35, 1500 + i * 150, i * 0.07); T(200, 0, 1.6, 0.15, 'triangle', 1200); },
      gong: () => { T(130, 0, 1.6, 0.3); T(196, 0, 1.4, 0.18); T(262, 0.02, 1.2, 0.12); } })[k]?.();
  },
  // 또잉. 물건마다 높이가 조금씩 다르다
  boing(vol = 0.09, pitch = 1) {
    this.tone(190 * pitch, 0, 0.15, vol, 'triangle', 600 * pitch); this.tone(600 * pitch, 0.13, 0.13, vol * 0.8, 'triangle', 360 * pitch); this.tone(380 * pitch, 0.25, 0.16, vol * 0.45, 'triangle', 500 * pitch);
  },
  // 글자마다 홀소리에 맞는 소리를 아주 짧게 낸다. 높낮이는 인물마다 다르다
  VOICE: { 앨리스: [390, 1], 언니: [285, 0.9], '흰 토끼': [520, 1.15], '체셔 고양이': [205, 0.8], '모자 장수': [250, 1.1], '하트 여왕': [330, 1.25], '스페이드 5': [300, 1] },
  FORM: [[850, 1300], [700, 1900], [850, 1350], [700, 1950], [600, 1000], [520, 1900], [600, 1050], [520, 1950], [450, 850], [600, 1200], [560, 1700], [500, 1700], [450, 900], [370, 850], [450, 1000], [450, 1800], [350, 1900], [380, 950], [400, 1400], [380, 1700], [300, 2300]],
  speak(ch, who, end) {
    if (!this.ctx || !this.on) return;
    const n = ch.charCodeAt(0) - 44032; if (n < 0 || n > 11171) return;
    const v = this.VOICE[who] || [270, 0.9], c = this.ctx, t = c.currentTime + 0.01, cho = Math.floor(n / 588), jung = Math.floor((n % 588) / 28), len = 0.085;
    const f0 = v[0] * (1 + (((n * 7) % 13) - 6) / 60) * (end === '?' ? 1.28 : end === '!' ? 1.12 : 1), o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 1.06, t); o.frequency.linearRampToValueAtTime(f0 * (end === '?' ? 1.2 : 0.95), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((end === '!' ? 0.3 : 0.22), t + 0.014); g.gain.setValueAtTime((end === '!' ? 0.3 : 0.22), t + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.03);
    this.FORM[jung].forEach((f, i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * v[1]; b.Q.value = i ? 7 : 4; o.connect(b); b.connect(g); });
    g.connect(this.out); o.start(t); o.stop(t + len + 0.05);
    if ([9, 10, 12, 13, 14, 15, 16, 17, 18].includes(cho)) this.noise(0.035, 0.09, cho < 11 ? 5200 : 3000);
  },
  music(mood) { this.mood = mood; this.step = 0; this.next = this.ctx ? this.ctx.currentTime + 0.2 : 0; },
  beat() {
    const M = { bank: [262, [0, 2, 4, 7, 9], 0.3], fall: [196, [0, 3, 5, 7, 10], 0.42], hall: [220, [0, 2, 3, 7, 8], 0.36], forest: [185, [0, 1, 5, 7, 8], 0.44], court: [220, [0, 2, 3, 5, 7, 8, 11], 0.2], wake: [294, [0, 2, 4, 7, 9], 0.4] }[this.mood];
    if (!M || !this.ctx || !this.on) return;
    if (this.next < this.ctx.currentTime - 1) this.next = this.ctx.currentTime;
    while (this.next < this.ctx.currentTime + 0.15) {
      const [root, sc, sp] = M, t = Math.max(0, this.next - this.ctx.currentTime), i = this.step++, bar = Math.floor(i / 6);
      const deg = [0, 3, 1, 4, 2, 3][bar % 6], n = (k) => root * 2 ** ((sc[((k % sc.length) + sc.length) % sc.length] + 12 * Math.floor(k / sc.length)) / 12);
      if (i % 6 === 0) this.tone(n(deg) / 2, t, sp * 5, 0.07, 'triangle');
      if (i % 6 === 2 || i % 6 === 4) this.tone(n(deg + 2), t, sp * 2, 0.025, 'triangle');
      if (Math.sin(i * 12.9898 + bar * 3.1) > -0.25) this.tone(n(deg + [0, 2, 4, 5, 4, 2][i % 6] + (bar % 4 === 3 ? 2 : 0)) * 2, t, sp * 3, 0.045, 'sine');
      this.next += sp;
    }
  }
};
