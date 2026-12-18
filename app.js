/* سواق مترو القاهرة — الخط الأول
   أسماء المحطات وترتيبها من مصادر موثوقة (ويكيبيديا العربية/الإنجليزية + الموقع الرسمي للمترو).
   المسافات تقريبية لعبّة (الخط 44.3 كم / 35 محطة). */
'use strict';

const AR_DIGITS = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
const ar = n => String(Math.round(n)).replace(/\d/g, d => AR_DIGITS[+d]);
const fmt = n => ar(Math.abs(n));

// حلوان ← المرج الجديدة (٣٥ محطة عاملة، "الشيخ منصور" لسه تحت الإنشاء فمش موجودة)
const STATIONS_L1 = [
  ['حلوان', 'Helwan', 0],
  ['عين حلوان', 'Ain Helwan', 0],
  ['جامعة العاصمة', 'Helwan University', 0],
  ['وادي حوف', 'Wadi Hof', 0],
  ['حدائق حلوان', 'Hadayek Helwan', 0],
  ['المعصرة', 'Elmasraa', 0],
  ['طرة الأسمنت', 'Tura El-Esmant', 0],
  ['كوتسكا', 'Kozzika', 0],
  ['طرة البلد', 'Tora El-Balad', 0],
  ['ثكنات المعادي', 'Sakanat El-Maadi', 0],
  ['المعادي', 'Maadi', 0],
  ['حدائق المعادي', 'Hadayek El-Maadi', 0],
  ['دار السلام', 'Dar El-Salam', 0],
  ['الزهراء', 'El-Zahraa', 0],
  ['مار جرجس', 'Mar Girgis', 0],
  ['الملك الصالح', 'El-Malek El-Saleh', 0],
  ['السيدة زينب', 'Al-Sayeda Zeinab', 0],
  ['سعد زغلول', 'Saad Zaghloul', 0],
  ['أنور السادات', 'Sadat', 0],
  ['جمال عبد الناصر', 'Nasser', 0],
  ['أحمد عرابي', 'Orabi', 0],
  ['الشهداء', 'Al-Shohadaa', 0],
  ['غمرة', 'Ghamra', 0],
  ['الدمرداش', 'El-Demerdash', 0],
  ['منشية الصدر', 'Manshiet El-Sadr', 0],
  ['كوبري القبة', 'Kobri El-Qobba', 0],
  ['حمامات القبة', 'Hammamat El-Qobba', 0],
  ['سراي القبة', 'Saray El-Qobba', 0],
  ['حدائق الزيتون', 'Hadayeq El-Zaitoun', 0],
  ['حلمية الزيتون', 'Helmeyet El-Zaitoun', 0],
  ['المطرية', 'El-Matareyya', 0],
  ['عين شمس', 'Ain Shams', 0],
  ['عزبة النخل', 'Ezbet El-Nakhl', 0],
  ['المرج', 'El-Marg', 0],
  ['المرج الجديدة', 'New El Marg', 0]
];
// محطات تحت الأرض: الشهداء، أحمد عرابي، جمال عبد الناصر، أنور السادات، سعد زغلول
// النفق بيغطي أغلب الخط (زي ما حمودي طلب): من كوتسكا لحدائق الزيتون،
// والطرفين (حلوان والمرج) محطات سطحية زي الواقع.
const UNDERGROUND = new Set(STATIONS_L1.slice(7, 29).map(x => x[0]));
// تبادلية
const INTERCHANGE = {
  'الشهداء': 'الخط الثاني', 'أنور السادات': 'الخط الثاني', 'جمال عبد الناصر': 'الخط الثالث',
  'الملك الصالح': 'الخط الرابع (مستقبلًا)', 'طرة البلد': 'الخط السادس (مستقبلًا)', 'الدمرداش': 'الخط السادس (مستقبلًا)'
};

const TOTAL_KM = 44.3;
const TOTAL_M = TOTAL_KM * 1000;
(function buildPositions(){
  const n = STATIONS_L1.length - 1;
  // توزيع بسيط بفرق بسيط بين المحطات + تطبيع للمسافة الكلية
  const weights = [];
  for (let i = 0; i < n; i++) {
    const w = 1 + 0.28 * Math.sin(i * 1.7) + (i > 28 ? 0.12 : 0);
    weights.push(Math.max(0.62, w));
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  STATIONS_L1[0][2] = 0;
  for (let i = 0; i < n; i++) {
    acc += weights[i] / sum * TOTAL_M;
    STATIONS_L1[i + 1][2] = acc;
  }
})();

const STATIONS = STATIONS_L1.map(([name, en, pos]) => ({
  name, en, pos,
  underground: UNDERGROUND.has(name),
  interchange: INTERCHANGE[name] || null
}));

// ====== حالة اللعبة ======
const G = {
  running: false,
  pos: 0, v: 0,
  throttle: false, brake: false, reverse: false,
  doors: 'closed', doorT: 0,
  nextIdx: 1,
  arrivedIdx: null,
  lastStop: null,
  stops: [],
  score: 0,
  pax: [],
  paxStation: -1,
  doorOpen: 0,
  boarded: 0, alighted: 0,
  t: 0,
  overshoot: false,
  soundOn: true,
  cam: 'side',
  walk: null,
  flash: 0,
  oncoming: { active: false, pos: 0, speed: 16, next: 14 },
  announcement: '',
  announceT: 0,
  startedAt: 0,
  doorHintShown: false
};

const V_MAX = 21.5;        // ≈ ٧٧ كم/س
const ACCEL = 1.35;
const BRAKE = 2.0;
const DRAG = 0.055;
const STOP_TOL = 30;       // متر: نافذة الوقوف عند المحطة
const PLATFORM_LEN = 118;  // متر

// ====== الصوت ======
let AC = null, hum = null, humGain = null, wheelGain = null, noiseBuf = null;
function initAudio(){
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    hum = AC.createOscillator();
    const hg = AC.createGain();
    hum.type = 'sawtooth';
    hum.frequency.value = 46;
    hg.gain.value = 0;
    hum.connect(hg); hg.connect(AC.destination);
    hum.start();
    humGain = hg;
    // ضوضاء العجل
    const len = AC.sampleRate * 2;
    noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const lp = AC.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900;
    const wg = AC.createGain(); wg.gain.value = 0;
    src.connect(lp); lp.connect(wg); wg.connect(AC.destination);
    src.start();
    wheelGain = wg;
  } catch(e){ AC = null; }
}
function humUpdate(v){
  if (!AC || !humGain) return;
  const on = G.soundOn && G.running && v > 0.2;
  humGain.gain.setTargetAtTime(on ? Math.min(0.055, 0.02 + v / 400) : 0, AC.currentTime, 0.15);
  hum.frequency.setTargetAtTime(38 + v * 3.1, AC.currentTime, 0.2);
  if (wheelGain) wheelGain.gain.setTargetAtTime(on ? Math.min(0.05, v / 520) : 0, AC.currentTime, 0.2);
}

function whoosh(peakAt, dur){
  if (!AC || !G.soundOn || !noiseBuf) return;
  const src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
  const g = AC.createGain(); g.gain.value = 0.0001;
  src.connect(bp); bp.connect(g); g.connect(AC.destination);
  const t0 = AC.currentTime;
  g.gain.exponentialRampToValueAtTime(0.20, t0 + Math.max(0.8, peakAt));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(1.2, dur));
  bp.frequency.setValueAtTime(320, t0);
  bp.frequency.linearRampToValueAtTime(1300, t0 + Math.max(0.8, peakAt));
  bp.frequency.linearRampToValueAtTime(280, t0 + Math.max(1.2, dur));
  src.start(t0); src.stop(t0 + dur + 0.2);
}
function chime(kind){
  if (!AC || !G.soundOn) return;
  const now = AC.currentTime;
  const seq = kind === 'arrive' ? [880, 660] : [660, 880];
  seq.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, now + i * 0.22);
    g.gain.linearRampToValueAtTime(0.12, now + i * 0.22 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.22 + 0.5);
    o.connect(g); g.connect(AC.destination);
    o.start(now + i * 0.22); o.stop(now + i * 0.22 + 0.55);
  });
}

// ====== إعلان المحطات بالصوت ======
let arVoice = null, voicesReady = false;
function loadVoices(){
  if (!('speechSynthesis' in window)) return;
  const list = speechSynthesis.getVoices() || [];
  if (!list.length) return;
  arVoice = list.find(v => /^ar[-_]EG/i.test(v.lang))
         || list.find(v => /^ar/i.test(v.lang))
         || null;
  voicesReady = true;
}
if ('speechSynthesis' in window){
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}
function say(text){
  showAnnounce(text);
  chime('arrive');
  if (!('speechSynthesis' in window) || !G.soundOn) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-EG';
    if (arVoice) u.voice = arVoice;
    u.rate = 0.92; u.pitch = 1.0;
    speechSynthesis.speak(u);
  } catch(e){}
}

// ====== الكانفس والكاميرا ======
const cv = document.getElementById('scene');
const ctx = cv.getContext('2d');
let W = 390, H = 844, DPR = 1;
let camLeft = 0, scale = 16, groundY = 500;

function resize(){
  DPR = Math.min(window.devicePixelRatio || 1, 3);
  W = cv.clientWidth || window.innerWidth;
  H = cv.clientHeight || window.innerHeight;
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  groundY = Math.round(H * 0.655);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sx = xw => (xw - camLeft) * scale;

function targetScale(){
  if (!G.running) return 22;
  const d = Math.abs(STATIONS[G.nextIdx].pos - G.pos);
  const t = clamp(d / 420, 0, 1);
  return lerp(27, 13, Math.pow(t, 0.8));
}

// ====== خلفيات ======
function drawSky(){
  const hz = groundY - 2;
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, '#070e17');
  g.addColorStop(0.32, '#152538');
  g.addColorStop(0.62, '#37505f');
  g.addColorStop(0.85, '#8a7a5e');
  g.addColorStop(1, '#c9a878');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 2);

  // نجوم
  const base0 = camLeft * 0.05;
  for (let i = 0; i < 40; i++){
    const sxr = ((i * 137 + base0 * 3) % (W + 40) + W + 40) % (W + 40) - 20;
    const sy = ((i * 79) % (hz * 0.42));
    const a = 0.12 + ((i * 31) % 10) / 40;
    ctx.fillStyle = `rgba(220,235,255,${a})`;
    ctx.fillRect(sxr, sy, 1.4, 1.4);
  }

  // قرص الشمس
  const sunX = W * 0.76 - (camLeft * 0.04) % W;
  const sunY = hz - 44;
  const sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 130);
  sg.addColorStop(0, 'rgba(255,214,150,.55)');
  sg.addColorStop(0.35, 'rgba(255,170,110,.18)');
  sg.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,228,180,.85)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 15, 0, 7); ctx.fill();

  // أفق بعيد
  const far = camLeft * 0.09;
  ctx.fillStyle = 'rgba(26,38,52,.75)';
  for (let i = -1; i < 24; i++){
    const seed = ((i * 7919) % 100) / 100;
    const bw = 34 + seed * 46, bh = 40 + ((i * 41) % 11) * 11 + seed * 40;
    const bx = ((i * 68 - far) % (W + 340) + W + 340) % (W + 340) - 170;
    ctx.fillRect(bx, hz - bh, bw, bh);
    if (i % 4 === 0){
      ctx.fillRect(bx + bw / 2 - 3, hz - bh - 34, 6, 34);
      ctx.beginPath();
      ctx.moveTo(bx + bw / 2 - 6, hz - bh - 34);
      ctx.lineTo(bx + bw / 2, hz - bh - 48);
      ctx.lineTo(bx + bw / 2 + 6, hz - bh - 34);
      ctx.closePath(); ctx.fill();
    }
  }
  // أفق قريب بنوافذ مولعة
  const near = camLeft * 0.18;
  for (let i = -1; i < 22; i++){
    const seed = ((i * 5471) % 100) / 100;
    const bw = 44 + seed * 54, bh = 54 + ((i * 29) % 9) * 13 + seed * 30;
    const bx = ((i * 84 - near) % (W + 420) + W + 420) % (W + 420) - 210;
    ctx.fillStyle = 'rgba(15,23,33,.95)';
    ctx.fillRect(bx, hz - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,208,130,.55)';
    for (let wy = hz - bh + 10; wy < hz - 8; wy += 14){
      for (let wx = bx + 7; wx < bx + bw - 9; wx += 13){
        if (((wx * 7 + wy * 13) | 0) % 5 < 2) ctx.fillRect(wx, wy, 5, 7);
      }
    }
    if (i % 3 === 1){
      const px = bx + bw + 12;
      ctx.fillStyle = 'rgba(15,23,33,.95)';
      ctx.fillRect(px - 2, hz - 34, 4, 34);
      ctx.beginPath();
      for (let a = 0; a < 7; a++){
        const ang = -Math.PI / 2 + (a - 3) * 0.38;
        ctx.moveTo(px, hz - 34);
        ctx.quadraticCurveTo(px + Math.cos(ang) * 11, hz - 40 + Math.sin(ang) * 7,
                             px + Math.cos(ang) * 17, hz - 34 + Math.sin(ang) * 10);
      }
      ctx.strokeStyle = 'rgba(15,23,33,.95)'; ctx.lineWidth = 2.4; ctx.stroke();
    }
  }
  // ضباب عند الأفق
  const hg = ctx.createLinearGradient(0, hz - 90, 0, hz + 6);
  hg.addColorStop(0, 'rgba(201,168,120,0)');
  hg.addColorStop(1, 'rgba(201,168,120,.30)');
  ctx.fillStyle = hg; ctx.fillRect(0, hz - 90, W, 96);
}

function drawTunnel(){
  const S = scale;
  const wallBot = groundY - 54;
  const wallTop = groundY - 250;

  // خلفية
  const bg = ctx.createLinearGradient(0, 0, 0, groundY);
  bg.addColorStop(0, '#03060a');
  bg.addColorStop(0.55, '#070c11');
  bg.addColorStop(1, '#0b1116');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, groundY + 60);

  // قوس السقف
  ctx.fillStyle = 'rgba(6,10,14,.9)';
  ctx.beginPath();
  ctx.moveTo(0, wallTop);
  ctx.quadraticCurveTo(W / 2, wallTop - 90, W, wallTop);
  ctx.lineTo(W, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();

  // حائط النفق الخلفي
  const wg = ctx.createLinearGradient(0, wallTop, 0, wallBot);
  wg.addColorStop(0, '#101820');
  wg.addColorStop(0.45, '#1b2530');
  wg.addColorStop(1, '#232f3a');
  ctx.fillStyle = wg;
  ctx.fillRect(0, wallTop, W, wallBot - wallTop);

  // بلاط الحائط
  const tileW = 1.1, tileH = 0.5 * S;
  const t0 = Math.floor(camLeft / tileW) * tileW;
  ctx.strokeStyle = 'rgba(150,185,215,.13)'; ctx.lineWidth = 1;
  for (let xw = t0; xw < camLeft + W / S + tileW; xw += tileW){
    const x = sx(xw);
    ctx.beginPath(); ctx.moveTo(x, wallTop); ctx.lineTo(x, wallBot); ctx.stroke();
  }
  for (let y = wallTop; y < wallBot; y += tileH){
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // شريط لون على الحائط
  ctx.fillStyle = 'rgba(216,50,47,.35)';
  ctx.fillRect(0, wallBot - 46, W, 10);
  ctx.fillStyle = 'rgba(90,150,190,.30)';
  ctx.fillRect(0, wallTop + 18, W, 6);

  // كابلات
  [wallTop + 34, wallTop + 42, wallTop + 50].forEach((cy, i) => {
    ctx.strokeStyle = ['rgba(200,110,70,.55)', 'rgba(90,150,190,.5)', 'rgba(210,200,130,.35)'][i];
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24){
      const y = cy + Math.sin((x + camLeft * S) * 0.02 + i * 1.7) * 2.2;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });

  // كشافات على الحائط
  const lampStep = 22;
  const l0 = Math.floor(camLeft / lampStep) * lampStep;
  for (let xw = l0; xw < camLeft + W / S + lampStep; xw += lampStep){
    const x = sx(xw);
    if (x < -70 || x > W + 70) continue;
    const ly = wallTop + 26;
    const gg = ctx.createRadialGradient(x, ly, 2, x, ly, 120);
    gg.addColorStop(0, 'rgba(210,235,255,.30)');
    gg.addColorStop(0.4, 'rgba(190,220,245,.10)');
    gg.addColorStop(1, 'rgba(190,220,245,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(x, ly, 120, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(235,248,255,.9)';
    ctx.fillRect(x - 16, ly - 2, 32, 4);
  }

  // لوحات على الحائط (مسافات)
  const plateStep = 90;
  const p0 = Math.floor(camLeft / plateStep) * plateStep;
  for (let xw = p0; xw < camLeft + W / S + plateStep; xw += plateStep){
    const x = sx(xw);
    if (x < -80 || x > W + 80) continue;
    const py2 = wallBot - 120;
    ctx.fillStyle = 'rgba(12,20,28,.92)';
    roundRect(x, py2, 74, 34, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(120,170,205,.35)'; ctx.lineWidth = 1;
    roundRect(x, py2, 74, 34, 4); ctx.stroke();
    ctx.fillStyle = 'rgba(175,210,235,.9)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 11px -apple-system,Tahoma,sans-serif';
    ctx.fillText(fmt(Math.round(xw / 100) * 100), x + 37, py2 + 13);
    ctx.font = '600 8px -apple-system,Tahoma,sans-serif';
    ctx.fillStyle = 'rgba(140,175,200,.7)';
    ctx.fillText('متر', x + 37, py2 + 25);
  }

  // خطوط سرعة
  const sp = clamp(Math.abs(G.v) / V_MAX, 0, 1);
  if (sp > 0.15){
    ctx.strokeStyle = `rgba(190,220,255,${0.04 + sp * 0.10})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++){
      const yy = wallTop + ((i * 53 + (G.t * 700 * sp)) % (wallBot - wallTop));
      const len = 50 + (i % 6) * 40;
      const xx = W - ((G.t * 1600 * sp + i * 170) % (W + 240));
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy); ctx.stroke();
    }
  }
}

function drawTrack(){
  const y = groundY;
  // رصيف/حصى
  const bg = ctx.createLinearGradient(0, y, 0, y + 30);
  bg.addColorStop(0, '#2a3038'); bg.addColorStop(1, '#171c22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, y, W, 34);

  // عوارض
  const step = 0.85; // متر
  const first = Math.floor(camLeft / step) * step;
  ctx.fillStyle = 'rgba(70,60,52,.9)';
  for (let xw = first; xw < camLeft + W / scale + step; xw += step){
    const x = sx(xw);
    ctx.fillRect(x, y + 8, Math.max(2, 0.26 * scale), 12);
  }
  // قضبان
  ctx.strokeStyle = '#b9c6d2'; ctx.lineWidth = Math.max(2, 0.11 * scale);
  ctx.beginPath(); ctx.moveTo(0, y + 6); ctx.lineTo(W, y + 6); ctx.stroke();
  ctx.strokeStyle = '#8b98a5'; ctx.lineWidth = Math.max(1.5, 0.07 * scale);
  ctx.beginPath(); ctx.moveTo(0, y + 12); ctx.lineTo(W, y + 12); ctx.stroke();
  // لمعة القضيب
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, y + 4.5); ctx.lineTo(W, y + 4.5); ctx.stroke();

  // السكة التانية (الاتجاه المعاكس)
  const oy = groundY - 56;
  ctx.fillStyle = '#1b2127';
  ctx.fillRect(0, oy, W, 26);
  const first2 = Math.floor(camLeft / step) * step;
  ctx.fillStyle = 'rgba(62,54,48,.85)';
  for (let xw = first2; xw < camLeft + W / scale + step; xw += step){
    const x = sx(xw);
    ctx.fillRect(x, oy + 6, Math.max(2, 0.26 * scale), 10);
  }
  ctx.strokeStyle = '#8b98a5'; ctx.lineWidth = Math.max(1.5, 0.09 * scale);
  ctx.beginPath(); ctx.moveTo(0, oy + 4); ctx.lineTo(W, oy + 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, oy + 3); ctx.lineTo(W, oy + 3); ctx.stroke();

  // أعمدة الكهرباء
  const poleStep = 42;
  const p0 = Math.floor(camLeft / poleStep) * poleStep;
  ctx.strokeStyle = 'rgba(150,165,180,.55)'; ctx.lineWidth = 2;
  for (let xw = p0; xw < camLeft + W / scale + poleStep; xw += poleStep){
    const x = sx(xw);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 150); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 150); ctx.lineTo(x + 14, y - 150); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(200,220,240,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, y - 148); ctx.lineTo(W, y - 148); ctx.stroke();
}

// ====== الرصيف ======
function stationNear(){
  const cands = [];
  if (G.arrivedIdx != null) cands.push(G.arrivedIdx);
  cands.push(G.nextIdx, G.nextIdx - 1);
  let best = null, bd = 1e9;
  for (const i of cands){
    if (i < 0 || i >= STATIONS.length) continue;
    const d = Math.abs(STATIONS[i].pos - G.pos);
    if (d < 230 && d < bd){ bd = d; best = i; }
  }
  return best;
}

function drawPlatformBack(st){
  const S = scale;
  const x0 = sx(st.pos - PLATFORM_LEN / 2), x1 = sx(st.pos + PLATFORM_LEN / 2);
  if (x1 < -60 || x0 > W + 60) return;
  const roofY = groundY - 176;

  if (st.underground){
    // حائط المحطة المبلط
    const wg = ctx.createLinearGradient(0, roofY - 60, 0, groundY);
    wg.addColorStop(0, '#0a1016'); wg.addColorStop(0.55, '#1d2a36'); wg.addColorStop(1, '#141d26');
    ctx.fillStyle = wg;
    ctx.fillRect(x0, roofY - 60, x1 - x0, groundY - roofY + 60);
    // بلاط
    ctx.strokeStyle = 'rgba(130,170,205,.14)'; ctx.lineWidth = 1;
    for (let xw = st.pos - PLATFORM_LEN / 2; xw < st.pos + PLATFORM_LEN / 2; xw += 0.62){
      const x = sx(xw);
      ctx.beginPath(); ctx.moveTo(x, roofY - 26); ctx.lineTo(x, groundY); ctx.stroke();
    }
    for (let yy = roofY - 26; yy < groundY; yy += 0.30 * S){
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
    }
    // شريط لون + اسم المحطة على الحائط
    const bandY = groundY - 1.15 * S;
    ctx.fillStyle = 'rgba(226,59,59,.55)';
    ctx.fillRect(x0, bandY, x1 - x0, 0.16 * S);
    ctx.fillStyle = 'rgba(10,16,22,.85)';
    for (let xw = st.pos - 40; xw <= st.pos + 40; xw += 8){
      const bxw = sx(xw) - 26;
      roundRect(bxw, bandY - 0.9 * S, 52, 0.62 * S, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(150,185,215,.35)'; ctx.lineWidth = 1;
      roundRect(bxw, bandY - 0.9 * S, 52, 0.62 * S, 4); ctx.stroke();
      ctx.fillStyle = 'rgba(226,238,248,.9)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.max(7, Math.round(0.20 * S))}px -apple-system,"SF Arabic",Tahoma,sans-serif`;
      ctx.fillText(st.name, sx(xw), bandY - 0.9 * S + 0.31 * S);
      ctx.fillStyle = 'rgba(10,16,22,.85)';
    }
    // سقف مقوس
    const cg2 = ctx.createLinearGradient(0, roofY - 120, 0, roofY - 20);
    cg2.addColorStop(0, 'rgba(4,8,12,.95)'); cg2.addColorStop(1, 'rgba(4,8,12,0)');
    ctx.fillStyle = cg2;
    ctx.fillRect(x0, roofY - 130, x1 - x0, 110);
  } else {
    // مظلة المحطة
    const cg = ctx.createLinearGradient(0, roofY - 12, 0, roofY + 10);
    cg.addColorStop(0, '#5d6b78'); cg.addColorStop(0.5, '#39434e'); cg.addColorStop(1, '#20272e');
    ctx.fillStyle = cg;
    ctx.fillRect(x0, roofY - 12, x1 - x0, 16);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fillRect(x0, roofY - 12, x1 - x0, 2);
    // هيكل المظلة
    ctx.strokeStyle = 'rgba(140,160,180,.35)'; ctx.lineWidth = 2;
    for (let xw = st.pos - PLATFORM_LEN / 2 + 4; xw < st.pos + PLATFORM_LEN / 2; xw += 12){
      const x = sx(xw);
      ctx.beginPath(); ctx.moveTo(x, roofY + 4); ctx.lineTo(x, groundY - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, roofY + 4); ctx.lineTo(x + 0.9 * S, roofY + 18); ctx.stroke();
    }
  }

  // مصابيح معلقة
  for (let xw = st.pos - PLATFORM_LEN / 2 + 8; xw < st.pos + PLATFORM_LEN / 2; xw += 22){
    const x = sx(xw);
    ctx.strokeStyle = 'rgba(200,215,230,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, roofY + 6); ctx.lineTo(x, roofY + 26); ctx.stroke();
    const lg = ctx.createRadialGradient(x, roofY + 30, 1, x, roofY + 30, 26);
    lg.addColorStop(0, 'rgba(255,236,190,.85)');
    lg.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(x, roofY + 30, 26, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,248,225,.95)';
    ctx.fillRect(x - 5, roofY + 26, 10, 3);
  }

  // لوحة اسم المحطة (ستايل مترو القاهرة: أبيض + شريط أحمر)
  const cx = sx(st.pos);
  const bw = Math.min(236, Math.max(172, 8.6 * S)), bh = 66;
  const bx = cx - bw / 2, by = groundY - 226;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#f6f9fb';
  roundRect(bx, by, bw, bh, 6); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d8322f';
  roundRect(bx, by, bw, 22, 6); ctx.fill();
  ctx.fillRect(bx, by + 14, bw, 8);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 11px -apple-system,"SF Arabic",Tahoma,sans-serif';
  ctx.fillText('الخط الأول', bx + bw * 0.26, by + 11);
  ctx.font = '600 9px -apple-system,Tahoma,sans-serif';
  ctx.fillText('LINE 1', bx + bw * 0.74, by + 11);
  ctx.fillStyle = '#0d1620';
  ctx.font = `800 ${Math.round(Math.min(24, bw / 8.6))}px -apple-system,"SF Arabic",Tahoma,sans-serif`;
  ctx.fillText(st.name, cx, by + 42);
  ctx.fillStyle = '#63717e';
  ctx.font = `600 ${Math.round(Math.min(11, bw / 15))}px -apple-system,sans-serif`;
  ctx.fillText(st.en, cx, by + 58);
  ctx.strokeStyle = 'rgba(10,18,26,.35)'; ctx.lineWidth = 1.5;
  roundRect(bx, by, bw, bh, 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,180,200,.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx + 16, by); ctx.lineTo(bx + 16, by - 14);
  ctx.moveTo(bx + bw - 16, by); ctx.lineTo(bx + bw - 16, by - 14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,215,230,.8)';
  ctx.font = '600 11px -apple-system,Tahoma,sans-serif';
  ctx.fillText('→ المرج الجديدة', bx + bw - 62, by - 20);
}

function roundRect(x, y, w, h, r){
  ctx.beginPath();
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// ====== القطر ======
const CAR_LEN = 19.2, CAR_GAP = 0.55, CAR_COUNT = 3;
const TRAIN_LEN = CAR_COUNT * CAR_LEN + (CAR_COUNT - 1) * CAR_GAP;
const DOOR_OFF = [3.1, 9.0, 14.9];   // من بداية العربية
const DOOR_W = 1.35;

function doorWorldXs(carFront){
  return DOOR_OFF.map(o => carFront - o - DOOR_W / 2);
}

function drawTrain(){
  const S = scale;
  const topY = groundY - 3.62 * S;
  const botY = groundY - 0.62 * S;
  const bodyH = botY - topY;
  const openF = G.doorOpen || 0;

  for (let c = CAR_COUNT - 1; c >= 0; c--){
    const xFront = G.pos - c * (CAR_LEN + CAR_GAP);
    const xBack = xFront - CAR_LEN;
    const xa = sx(xBack), xb = sx(xFront);
    if (xb < -60 || xa > W + 60) continue;

    // ظل
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(xa + 4, botY, xb - xa - 8, 10);

    // جسم العربية
    const g = ctx.createLinearGradient(0, topY, 0, botY);
    g.addColorStop(0, '#f4f7f9');
    g.addColorStop(0.35, '#dde4ea');
    g.addColorStop(0.62, '#b9c4ce');
    g.addColorStop(1, '#8b97a3');
    ctx.fillStyle = g;
    roundRect(xa, topY, xb - xa, bodyH, 10); ctx.fill();

    // خط أحمر
    ctx.fillStyle = '#d8322f';
    ctx.fillRect(xa + 2, topY + bodyH * 0.60, xb - xa - 4, Math.max(4, 0.30 * S));
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(xa + 2, topY + bodyH * 0.60 - 1.5, xb - xa - 4, 1.5);

    // سقف
    ctx.fillStyle = '#9aa6b2';
    roundRect(xa + 3, topY - 0.10 * S, xb - xa - 6, 0.14 * S, 3); ctx.fill();
    // مكيفات
    for (let k = 0; k < 2; k++){
      const ax = xa + (xb - xa) * (0.30 + k * 0.42);
      ctx.fillStyle = '#8d99a5';
      roundRect(ax, topY - 0.24 * S, 0.9 * S, 0.16 * S, 3); ctx.fill();
    }

    // شبابيك
    const winTop = topY + 0.42 * S, winH = 0.86 * S;
    const winW = 1.42 * S;
    for (let i = 0; i < 6; i++){
      const wx = xa + 0.55 * S + i * ((xb - xa - 1.1 * S) / 6);
      const wg = ctx.createLinearGradient(0, winTop, 0, winTop + winH);
      wg.addColorStop(0, '#1b2a38'); wg.addColorStop(0.5, '#0e1a26'); wg.addColorStop(1, '#243444');
      ctx.fillStyle = wg;
      roundRect(wx, winTop, winW * 0.86, winH, 4); ctx.fill();
      ctx.fillStyle = 'rgba(180,215,245,.10)';
      roundRect(wx + 2, winTop + 2, winW * 0.86 * 0.45, winH * 0.45, 3); ctx.fill();
    }

    // أبواب
    DOOR_OFF.forEach((o, di) => {
      const dxa = sx(xFront - o - DOOR_W);
      const dw = DOOR_W * S;
      const dy = topY + 0.30 * S, dh = bodyH - 0.42 * S;
      // إطار
      ctx.fillStyle = '#cfd8e0';
      roundRect(dxa - 1.5, dy - 1.5, dw + 3, dh + 3, 4); ctx.fill();
      // الداخل
      const ig = ctx.createLinearGradient(0, dy, 0, dy + dh);
      ig.addColorStop(0, '#101a22'); ig.addColorStop(1, '#1c2a34');
      ctx.fillStyle = ig;
      ctx.fillRect(dxa, dy, dw, dh);
      if (openF > 0.02){
        // ضوء الكابينة
        const lg = ctx.createLinearGradient(dxa, dy, dxa, dy + dh);
        lg.addColorStop(0, 'rgba(255,236,196,.55)');
        lg.addColorStop(1, 'rgba(255,220,160,.18)');
        ctx.fillStyle = lg;
        ctx.fillRect(dxa + dw * (1 - openF) / 2, dy, dw * openF, dh);
      }
      // الدفتين
      const leafW = dw / 2;
      const slide = leafW * openF;
      ctx.fillStyle = '#c3ced8';
      roundRect(dxa - slide, dy, leafW - 0.5, dh, 2); ctx.fill();
      roundRect(dxa + dw / 2 + slide, dy, leafW - 0.5, dh, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,105,120,.5)'; ctx.lineWidth = 1;
      ctx.strokeRect(dxa - slide + 1, dy + 1, leafW - 2.5, dh - 2);
      ctx.strokeRect(dxa + dw / 2 + slide + 1, dy + 1, leafW - 2.5, dh - 2);
      // شباك صغير في الباب
      ctx.fillStyle = 'rgba(20,32,44,.85)';
      ctx.fillRect(dxa - slide + 3, dy + 6, leafW - 6, dh * 0.30);
      ctx.fillRect(dxa + dw / 2 + slide + 3, dy + 6, leafW - 6, dh * 0.30);
    });

    // شعار الخط
    ctx.fillStyle = '#d8322f';
    ctx.beginPath(); ctx.arc(xa + (xb - xa) * 0.5, topY + bodyH * 0.86, 0.30 * S, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(0.36 * S)}px -apple-system,Tahoma,sans-serif`;
    ctx.fillText('١', xa + (xb - xa) * 0.5, topY + bodyH * 0.87);

    // عجلات
    for (let b = 0; b < 2; b++){
      const bxw = xFront - 3.4 - b * 10.4;
      const bx = sx(bxw);
      ctx.fillStyle = '#2b3138';
      roundRect(bx - 1.5 * S, botY - 2, 3.0 * S, 0.42 * S, 4); ctx.fill();
      for (let w = 0; w < 2; w++){
        const wx = bx - 0.75 * S + w * 1.5 * S;
        ctx.fillStyle = '#161a1f';
        ctx.beginPath(); ctx.arc(wx, groundY - 0.16 * S, 0.34 * S, 0, 7); ctx.fill();
        ctx.fillStyle = '#3c454f';
        ctx.beginPath(); ctx.arc(wx, groundY - 0.16 * S, 0.14 * S, 0, 7); ctx.fill();
      }
    }

    // بانتوغراف على العربية الوسطى
    if (c === 1){
      const px = sx(xFront - 9.2);
      ctx.strokeStyle = '#93a1ae'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 14, topY - 0.10 * S);
      ctx.lineTo(px - 4, topY - 0.75 * S);
      ctx.lineTo(px + 8, topY - 0.10 * S);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px - 10, topY - 0.72 * S); ctx.lineTo(px + 12, topY - 0.72 * S); ctx.stroke();
    }
  }

  // مقدمة القطر (الكابينة)
  const fx = sx(G.pos);
  const noseW = 1.5 * S;
  ctx.fillStyle = '#dfe6ec';
  ctx.beginPath();
  ctx.moveTo(fx - noseW, topY);
  ctx.lineTo(fx, topY + 0.55 * S);
  ctx.lineTo(fx, botY - 0.35 * S);
  ctx.lineTo(fx - noseW, botY);
  ctx.closePath(); ctx.fill();
  // زجاج الكابينة
  ctx.fillStyle = '#0d1a24';
  roundRect(fx - noseW + 0.2 * S, topY + 0.5 * S, noseW * 0.62, 0.95 * S, 5); ctx.fill();
  // كشافات
  const glow = G.undergroundNow ? 0.9 : 0.35;
  [[0.16, 0.16], [0.16, 1.62]].forEach(([dx, dy]) => {
    const hx = fx - dx * S, hy = topY + dy * S;
    const hg = ctx.createRadialGradient(hx, hy, 1, hx, hy, 0.9 * S);
    hg.addColorStop(0, `rgba(255,247,214,${glow})`);
    hg.addColorStop(1, 'rgba(255,247,214,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(hx, hy, 0.9 * S, 0, 7); ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.arc(hx, hy, 0.10 * S, 0, 7); ctx.fill();
  });
}

// ====== الركاب ======
const PAX_COLORS = ['#e05a5a','#4a8fe0','#43b581','#e0b04a','#9a6be0','#e07ab0','#5ac8d8','#c8c8c8','#8a6b4a'];

function personScreen(p){
  const x = sx(p.x);
  const S = scale;
  const k = 0.40 + p.depth * 0.50;
  const h = 1.72 * S * (0.62 + k * 0.86);
  const feetY = platformY(p.depth);
  return { x, h, feetY, w: h * 0.30 };
}

function drawPerson(p){
  const { x, h, feetY, w } = personScreen(p);
  if (x < -60 || x > W + 60) return;
  if (p.state === 'gone') return;
  const alpha = p.fade == null ? 1 : p.fade;
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, feetY + 2, w * 0.9, h * 0.045, 0, 0, 7); ctx.fill();

  const bob = p.walking ? Math.sin(p.phase * 9) * h * 0.012 : Math.sin(p.phase * 1.6) * h * 0.004;
  const headR = h * 0.115;
  const headY = feetY - h + headR + bob;
  const bodyTop = headY + headR * 0.9;
  const bodyBot = feetY - h * 0.42 + bob;
  const col = p.color;

  const swing = p.walking ? Math.sin(p.phase * 9) * h * 0.10 : 0;
  ctx.strokeStyle = '#26313d'; ctx.lineWidth = Math.max(2, w * 0.22); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, bodyBot); ctx.lineTo(x - swing, feetY);
  ctx.moveTo(x, bodyBot); ctx.lineTo(x + swing, feetY);
  ctx.stroke();

  ctx.fillStyle = col;
  roundRect(x - w * 0.5, bodyTop, w, bodyBot - bodyTop, w * 0.35); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, w * 0.20);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.45, bodyTop + h * 0.05);
  ctx.lineTo(x - w * 0.62 - (p.walking ? swing * 0.4 : 0), bodyTop + h * 0.30);
  ctx.moveTo(x + w * 0.45, bodyTop + h * 0.05);
  ctx.lineTo(x + w * 0.62 + (p.walking ? swing * 0.4 : 0), bodyTop + h * 0.30);
  ctx.stroke();
  ctx.fillStyle = p.skin || '#c99a6e';
  ctx.beginPath(); ctx.arc(x, headY, headR, 0, 7); ctx.fill();
  ctx.fillStyle = p.hair || '#221a14';
  ctx.beginPath(); ctx.arc(x, headY - headR * 0.25, headR * 0.98, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.restore();
}

function makePlatformPeople(idx){
  const st = STATIONS[idx];
  const n = 11 + Math.floor(Math.random() * 7);
  const list = [];
  for (let i = 0; i < n; i++){
    list.push({
      x: st.pos + (Math.random() - 0.5) * (PLATFORM_LEN - 14),
      depth: 0.08 + Math.random() * 1.02,
      color: PAX_COLORS[Math.floor(Math.random() * PAX_COLORS.length)],
      skin: ['#c99a6e','#a87448','#e0b48a','#8a5c36'][Math.floor(Math.random() * 4)],
      phase: Math.random() * 6,
      state: 'wait', walking: false, fade: 1, target: null
    });
  }
  G.pax = list;
  G.paxStation = idx;
}

function spawnAlighting(idx, count){
  const st = STATIONS[idx];
  const front = G.pos;
  for (let i = 0; i < count; i++){
    const carIdx = Math.floor(Math.random() * CAR_COUNT);
    const carFront = front - carIdx * (CAR_LEN + CAR_GAP);
    const dx = doorWorldXs(carFront)[Math.floor(Math.random() * 3)];
    G.pax.push({
      x: dx, depth: 0.05, color: PAX_COLORS[Math.floor(Math.random() * PAX_COLORS.length)],
      skin: ['#c99a6e','#a87448','#e0b48a','#8a5c36'][Math.floor(Math.random() * 4)],
      phase: Math.random() * 6, state: 'leave',
      walking: true, fade: 1,
      target: st.pos + (Math.random() - 0.5) * (PLATFORM_LEN - 20),
      depthTarget: 0.45 + Math.random() * 0.5
    });
  }
}

function updatePax(dt){
  const open = G.doorOpen || 0;
  const doorsOpen = G.doors === 'open' || open > 0.85;
  const front = G.pos;
  for (const p of G.pax){
    p.phase += dt * (p.walking ? 1.9 : 0.7);
    if (p.state === 'gone') continue;

    if (p.state === 'wait' && doorsOpen){
      if (p.target == null){
        let best = null, bd = 1e9;
        for (let c = 0; c < CAR_COUNT; c++){
          const carFront = front - c * (CAR_LEN + CAR_GAP);
          for (const dx of doorWorldXs(carFront)){
            const d = Math.abs(dx - p.x);
            if (d < bd){ bd = d; best = dx; }
          }
        }
        p.target = best;
      }
      const d = p.target - p.x;
      if (Math.abs(d) > 0.7){
        p.x += Math.sign(d) * Math.min(Math.abs(d), 1.35 * dt);
        p.walking = true;
        p.depth = Math.max(0.02, p.depth - dt * 0.55);
      } else {
        p.state = 'board';
        p.boardT = 0;
      }
    } else if (p.state === 'board'){
      p.boardT += dt;
      p.walking = false;
      p.fade = Math.max(0, 1 - p.boardT / 0.55);
      p.depth = Math.max(0, p.depth - dt * 1.2);
      if (p.boardT > 0.6){
        p.state = 'gone'; p.fade = 0; G.boarded++;
      }
    } else if (p.state === 'leave'){
      if (p.target == null) p.target = p.x + (Math.random() - 0.5) * 40;
      const d = p.target - p.x;
      if (Math.abs(d) > 1.0){
        p.x += Math.sign(d) * 1.1 * dt;
      } else {
        p.walking = false;
      }
      p.depth = Math.min(p.depthTarget, p.depth + dt * 0.5);
    }
  }
  if (G.pax.length > 90) G.pax = G.pax.filter(p => p.state !== 'gone');
}

// ====== واجهة اللعب ======
const $ = id => document.getElementById(id);
const hud = $('hud'), menu = $('menu'), summary = $('summary');
let annTimer = null;
function showAnnounce(text){
  const box = $('announce');
  box.innerHTML = '<b></b>';
  box.firstChild.textContent = text;
  box.classList.add('show');
  clearTimeout(annTimer);
  annTimer = setTimeout(() => box.classList.remove('show'), 3800);
}
function toast(text){ showAnnounce(text); }

function updateHUD(){
  const st = STATIONS[Math.min(G.nextIdx, STATIONS.length - 1)];
  const cur = G.arrivedIdx != null ? STATIONS[G.arrivedIdx] : null;
  $('speedVal').textContent = fmt(G.v * 3.6);
  $('nextName').textContent = cur ? cur.name : st.name;
  let d;
  if (cur) d = 0;
  else d = Math.max(0, st.pos - G.pos);
  const overshoot = G.overshoot && !cur;
  $('distVal').textContent = cur ? 'واقف' : (overshoot ? 'فاتت' : fmt(d));
  $('distUnit').textContent = cur ? 'على الرصيف' : (overshoot ? 'ارجع لورا' : 'متر');
  const pct = clamp(1 - d / 500, 0, 1) * 100;
  $('distBar').style.width = pct + '%';
  const prog = clamp(G.pos / TOTAL_M, 0, 1) * 100;
  $('progFill').style.width = prog + '%';
  $('progDot').style.right = prog + '%';
  $('stationCount').textContent = 'محطة ' + ar(Math.min(G.nextIdx + 1, 35)) + ' من ٣٥';
  const ds = { closed: 'مقفولة', opening: 'بتفتح', open: 'مفتوحة', closing: 'بتتقفل' }[G.doors];
  $('doorState').textContent = ds;
  $('btnDoors').classList.toggle('open', G.doors === 'open');
  const showRev = G.overshoot && G.arrivedIdx == null;
  $('btnReverse').classList.toggle('hidden', !showRev);
}

// ====== رسم الرصيف الأمامي (فوق القطر) ======
function drawPlatformFront(st){
  const S = scale;
  const x0 = sx(st.pos - PLATFORM_LEN / 2), x1 = sx(st.pos + PLATFORM_LEN / 2);
  if (x1 < -60 || x0 > W + 60) return;
  const edgeY = groundY + 2;
  const hgt = H - edgeY;

  // أرضية بمنظور
  const g = ctx.createLinearGradient(0, edgeY, 0, H);
  g.addColorStop(0, st.underground ? '#39434d' : '#4a5259');
  g.addColorStop(0.18, st.underground ? '#2b343d' : '#3a4147');
  g.addColorStop(0.6, st.underground ? '#1e252c' : '#282e33');
  g.addColorStop(1, st.underground ? '#0d1116' : '#151a1e');
  ctx.fillStyle = g;
  ctx.fillRect(x0, edgeY, x1 - x0, hgt);

  // شبكة بلاط بمنظور
  const rows = 12, cx = W / 2;
  ctx.strokeStyle = 'rgba(255,255,255,.055)'; ctx.lineWidth = 1;
  for (let r = 1; r <= rows; r++){
    const t = r / rows;
    const y = edgeY + hgt * Math.pow(t, 1.75);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  }
  for (let i = -16; i <= 16; i++){
    const xTop = cx + i * (W / 13);
    const xBot = cx + (xTop - cx) * 2.9;
    ctx.beginPath(); ctx.moveTo(xTop, edgeY); ctx.lineTo(xBot, H); ctx.stroke();
  }
  // لمعة ضوء على الأرض
  const rg = ctx.createRadialGradient(W * 0.55, edgeY + hgt * 0.18, 10, W * 0.55, edgeY + hgt * 0.18, W * 0.9);
  rg.addColorStop(0, 'rgba(255,235,190,.10)');
  rg.addColorStop(1, 'rgba(255,235,190,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(x0, edgeY, x1 - x0, hgt);

  // شريط التحذير الأصفر + نتوءات
  ctx.fillStyle = '#e8c22a';
  ctx.fillRect(x0, edgeY, x1 - x0, 7);
  ctx.fillStyle = 'rgba(20,20,20,.42)';
  for (let xw = st.pos - PLATFORM_LEN / 2; xw < st.pos + PLATFORM_LEN / 2; xw += 1.2){
    ctx.fillRect(sx(xw), edgeY, 0.55 * S, 7);
  }
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(x0, edgeY + 7, x1 - x0, 5);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.fillRect(x0, edgeY + 12, x1 - x0, 1.5);

  // أعمدة المحطة (قدام القطر لإحساس العمق)
  for (let xw = st.pos - 48; xw <= st.pos + 48; xw += 20){
    drawColumn(xw, 0.24);
  }
  // شريط نيون على حرف السقف
  const neonY = groundY - 172;
  const ng = ctx.createLinearGradient(0, neonY - 6, 0, neonY + 8);
  ng.addColorStop(0, 'rgba(180,225,255,0)');
  ng.addColorStop(0.5, 'rgba(190,230,255,.55)');
  ng.addColorStop(1, 'rgba(180,225,255,0)');
  ctx.fillStyle = ng;
  ctx.fillRect(x0, neonY - 6, x1 - x0, 14);

  // أثاث موزع على طول المنصة
  let k = 0;
  for (let xw = st.pos - 48; xw <= st.pos + 48; xw += 11){
    const depth = 0.72 + ((k % 3) * 0.10);
    if (k % 3 === 0) drawBench(xw, depth);
    else if (k % 3 === 1) drawBin(xw, depth - 0.1);
    else drawMapBoard(xw, depth - 0.08);
    k++;
  }
  // ظل أمامي يجمّع الصورة
  const fg = ctx.createLinearGradient(0, H * 0.82, 0, H);
  fg.addColorStop(0, 'rgba(0,0,0,0)');
  fg.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = fg;
  ctx.fillRect(x0, H * 0.82, x1 - x0, H * 0.18);
}

function drawColumn(worldX, depth){
  const x = sx(worldX);
  if (x < -60 || x > W + 60) return;
  const k = platformScale(depth) / scale;
  const y = platformY(depth);
  const topY = groundY - 168;
  const w = 17 * k;
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#3d4650'); g.addColorStop(0.4, '#5c6874'); g.addColorStop(1, '#2e363e');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, topY, w, y - topY);
  // بلاط العمود
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1;
  for (let yy = topY + 8; yy < y; yy += 14){
    ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); ctx.stroke();
  }
  // شريط أحمر على العمود
  ctx.fillStyle = 'rgba(216,50,47,.75)';
  ctx.fillRect(x - w / 2, topY + 26, w, 6);
  // ظل
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(x + w / 2, topY, 5, y - topY);
}

function platformY(depth){ return groundY + 8 + depth * (H - groundY) * 0.62; }
function platformScale(depth){ return scale * (0.55 + depth * 0.95); }

function drawBench(worldX, depth){
  const x = sx(worldX);
  if (x < -80 || x > W + 80) return;
  const k = platformScale(depth) / scale;
  const y = platformY(depth);
  const w = 42 * k, h = 6 * k;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, w * 0.6, h * 0.9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  roundRect(x - w / 2, y - h * 3.2, w, h * 1.3, 2 * k); ctx.fill();
  ctx.fillStyle = '#7d5836';
  roundRect(x - w / 2, y - h * 2.0, w, h * 1.2, 2 * k); ctx.fill();
  ctx.fillStyle = '#3a3f45';
  ctx.fillRect(x - w * 0.42, y - h * 1.0, 2.5 * k, h * 1.6);
  ctx.fillRect(x + w * 0.40, y - h * 1.0, 2.5 * k, h * 1.6);
  ctx.restore();
}

function drawBin(worldX, depth){
  const x = sx(worldX);
  if (x < -60 || x > W + 60) return;
  const k = platformScale(depth) / scale;
  const y = platformY(depth);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 9 * k, 3 * k, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2f6b4a';
  roundRect(x - 6 * k, y - 18 * k, 12 * k, 18 * k, 2 * k); ctx.fill();
  ctx.fillStyle = '#1d4631';
  roundRect(x - 7 * k, y - 21 * k, 14 * k, 4 * k, 2 * k); ctx.fill();
}

function drawMapBoard(worldX, depth){
  const x = sx(worldX);
  if (x < -80 || x > W + 80) return;
  const k = platformScale(depth) / scale;
  const y = platformY(depth);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(x - 1.5 * k, y - 46 * k, 3 * k, 46 * k);
  ctx.fillStyle = '#12212e';
  roundRect(x - 24 * k, y - 62 * k, 48 * k, 26 * k, 2 * k); ctx.fill();
  ctx.strokeStyle = 'rgba(226,59,59,.7)'; ctx.lineWidth = 1 * k;
  roundRect(x - 24 * k, y - 62 * k, 48 * k, 26 * k, 2 * k); ctx.stroke();
  ctx.strokeStyle = 'rgba(226,59,59,.85)'; ctx.lineWidth = 1.6 * k;
  ctx.beginPath(); ctx.moveTo(x - 18 * k, y - 50 * k); ctx.lineTo(x + 18 * k, y - 50 * k); ctx.stroke();
  ctx.fillStyle = '#e8f1f8';
  for (let i = 0; i < 6; i++){
    ctx.beginPath(); ctx.arc(x - 18 * k + i * 7.2 * k, y - 50 * k, 1.6 * k, 0, 7); ctx.fill();
  }
}

// ====== منطق اللعب ======
function idxOfStop(){ return G.arrivedIdx != null ? G.arrivedIdx : G.nextIdx; }

function arrive(){
  const st = STATIONS[G.nextIdx];
  G.arrivedIdx = G.nextIdx;
  G.overshoot = false;
  G.reverse = false;
  const acc = Math.abs(G.pos - st.pos);
  G.lastStop = { idx: G.nextIdx, acc };
  say('محطة ' + st.name);

}

function depart(){
  const idx = G.arrivedIdx;
  const acc = Math.abs(G.pos - STATIONS[idx].pos);
  let pts = acc <= 3 ? 100 : acc <= 10 ? 70 : acc <= 20 ? 40 : acc <= 30 ? 15 : 0;
  G.stops.push({ idx, acc, pts });
  G.score += pts;
  G.arrivedIdx = null;
  G.nextIdx = idx + 1;
  if (G.nextIdx >= STATIONS.length){ endGame(); return; }
  makePlatformPeople(G.nextIdx);
  G.doors = 'closed'; G.doorOpen = 0;
  say('المحطة القادمة: ' + STATIONS[G.nextIdx].name);
}

function toggleDoors(){
  if (!G.running) return;
  if (G.doors === 'closed' || G.doors === 'closing'){
    if (Math.abs(G.v) > 0.25){ toast('القطر لازم يقف قبل فتح الأبواب'); return; }
    if (G.arrivedIdx == null){ toast('لسه مش على رصيف محطة'); return; }
    G.doors = 'opening'; G.doorT = 0;
    const stopAcc = Math.abs(G.pos - STATIONS[G.arrivedIdx].pos);
    G.lastStop = { idx: G.arrivedIdx, acc: stopAcc };
    const t2 = stopAcc <= 3 ? 'وقفة مثالية' : stopAcc <= 10 ? 'وقفة كويسة' : stopAcc <= 20 ? 'وقفة مقبولة' : 'بعيد شوية عن العلامة';
    setTimeout(() => toast(t2 + ' · ' + fmt(stopAcc) + ' متر'), 500);
  } else if (G.doors === 'open' || G.doors === 'opening'){
    G.doors = 'closing'; G.doorT = 0;
  }
}

function update(dt){
  const st = STATIONS[Math.min(G.nextIdx, STATIONS.length - 1)];

  // الأبواب
  if (G.doors === 'opening'){
    G.doorT += dt;
    G.doorOpen = clamp(G.doorT / 0.85, 0, 1);
    if (G.doorOpen >= 1){
      G.doors = 'open';
      const n = 3 + Math.floor(Math.random() * 4);
      spawnAlighting(G.arrivedIdx, n);
    }
  } else if (G.doors === 'closing'){
    G.doorT += dt;
    G.doorOpen = clamp(1 - G.doorT / 0.85, 0, 1);
    if (G.doorOpen <= 0){ G.doors = 'closed'; G.doorOpen = 0; }
  }

  const doorsLocked = G.doors !== 'closed';

  // فيزياء
  if (G.throttle && !doorsLocked){
    if (G.v < 0) G.v = Math.min(0, G.v + BRAKE * dt);
    else G.v = Math.min(V_MAX, G.v + ACCEL * dt);
  } else if (G.brake && !doorsLocked){
    if (G.v > 0) G.v = Math.max(0, G.v - BRAKE * dt);
    else G.v = 0;
  } else if (G.reverse && !doorsLocked){
    G.v = Math.max(-2.5, G.v - 1.1 * dt);
  } else {
    // مقاومة الهواء
    const drag = DRAG * dt * 1.6;
    if (G.v > 0) G.v = Math.max(0, G.v - drag);
    else if (G.v < 0) G.v = Math.min(0, G.v + drag);
  }
  if (doorsLocked && G.v !== 0) G.v = Math.sign(G.v) * Math.max(0, Math.abs(G.v) - BRAKE * dt);
  if (doorsLocked && Math.abs(G.v) < 0.05) G.v = 0;

  G.pos += G.v * dt;
  if (G.pos < 0){ G.pos = 0; G.v = Math.max(0, G.v); }

  // الوصول
  if (G.arrivedIdx == null){
    if (Math.abs(G.v) < 0.3 && Math.abs(G.pos - st.pos) <= STOP_TOL && G.pos <= st.pos + STOP_TOL){
      arrive();
    } else if (G.pos > st.pos + STOP_TOL && G.v > 0.1 && !G.overshoot){
      G.overshoot = true;
      toast('فاتت المحطة! دوس فرامل وارجع لورا');
    }
  }

  // القيام
  if (G.arrivedIdx != null && G.doors === 'closed' && G.v > 0.9){
    depart();
  }

  updatePax(dt);
  updateOncoming(dt);
  humUpdate(G.v);
}

// ====== القطر المقابل ======
function updateOncoming(dt){
  const o = G.oncoming;
  if (o.active){
    o.pos -= o.speed * dt;
    const dz = o.pos - G.pos;
    if (dz < -TRAIN_LEN - 60){
      o.active = false;
      o.next = 16 + Math.random() * 22;
    }
    return;
  }
  o.next -= dt;
  const stopped = G.arrivedIdx != null || Math.abs(G.v) < 1.6;
  if (o.next <= 0 && !stopped && G.running){
    o.active = true;
    o.pos = G.pos + 250 + Math.random() * 90;
    o.speed = 15 + Math.random() * 6;
    const peak = Math.max(1.5, (o.pos - G.pos) / o.speed);
    whoosh(peak, peak + 5);
  }
}

// ====== الرسم ======
function render(dt){
  ctx.clearRect(0, 0, W, H);
  if (window.PHOTO && PHOTO.ready && PHOTO.render(dt)) return;
  if (G.cam === 'cabin') renderCabin(dt);
  else if (G.cam === 'top') renderTop(dt);
  else renderSide(dt);
  if (G.flash > 0){
    ctx.fillStyle = `rgba(0,0,0,${G.flash * 0.8})`;
    ctx.fillRect(0, 0, W, H);
    G.flash = Math.max(0, G.flash - dt * 3.4);
  }
}

function renderSide(dt){
  const stIdx = G.arrivedIdx != null ? G.arrivedIdx : G.nextIdx;
  const st = STATIONS[Math.min(stIdx, STATIONS.length - 1)];
  const prev = STATIONS[Math.max(0, Math.min(stIdx - 1, STATIONS.length - 1))];
  G.undergroundNow = !!(st.underground && (G.arrivedIdx != null || Math.abs(G.pos - st.pos) < 320)) ||
                     (prev.underground && Math.abs(G.pos - prev.pos) < 260);

  if (G.undergroundNow) drawTunnel(); else drawSky();
  drawTrack();

  const shown = stationNear();
  if (shown != null) drawPlatformBack(STATIONS[shown]);
  drawOncomingSide();
  drawTrain();
  if (shown != null){
    drawPlatformFront(STATIONS[shown]);
    for (const p of G.pax) drawPerson(p);
  }
  drawVignette();
}

function drawVignette(){
  const g = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, H * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// ====== الحلقة ======
let lastT = performance.now();
function frame(now){
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  G.t += dt;
  if (G.running) update(dt);
  if (G.walk){
    G.walk.x = clamp(G.walk.x + G.walk.dir * 3.1 * dt, -48, 48);
    G.walk.t += dt;
  }
  const ts = targetScale();
  scale = lerp(scale, ts, 1 - Math.pow(0.0009, dt));
  camLeft = G.pos - (W * 0.56) / scale;
  render(dt);
  if (G.running) { updateHUD(); if (window.updateWalkUI) updateWalkUI(); }
  requestAnimationFrame(frame);
}

// ====== الشاشات ======
function startGame(){
  initAudio();
  resize();
  G.pos = STATIONS[0].pos; G.v = 0; G.throttle = false; G.brake = false; G.reverse = false;
  G.doors = 'closed'; G.doorOpen = 0; G.doorT = 0;
  G.nextIdx = 1; G.arrivedIdx = 0;
  G.stops = []; G.score = 0; G.boarded = 0; G.alighted = 0;
  G.overshoot = false; G.running = true;
  G.pax = [];
  makePlatformPeople(0);
  scale = 25; camLeft = G.pos - (W * 0.56) / scale;
  menu.classList.add('hidden');
  summary.classList.add('hidden');
  hud.classList.remove('hidden');
  updateHUD();
  keepAwake();
  setTimeout(() => say('القطر واقف في محطة ' + STATIONS[0].name + '. افتح الأبواب وابدأ الرحلة'), 350);
}

function endGame(){
  G.running = false;
  hud.classList.add('hidden');
  summary.classList.remove('hidden');
  const total = G.stops.reduce((a, s) => a + s.pts, 0);
  const avg = G.stops.length ? G.stops.reduce((a, s) => a + s.acc, 0) / G.stops.length : 0;
  $('sumScore').textContent = fmt(total);
  $('sumTitle').textContent = 'وصلت المرج الجديدة';
  const rows = $('sumRows');
  rows.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'sumrow';
  const hb1 = document.createElement('span'); hb1.textContent = 'متوسط دقة الوقوف';
  const hb2 = document.createElement('b'); hb2.textContent = fmt(avg) + ' متر';
  head.appendChild(hb1); head.appendChild(hb2);
  rows.appendChild(head);
  const last = G.stops.slice(-6);
  for (const s of last){
    const r = document.createElement('div');
    r.className = 'sumrow';
    const a = document.createElement('span'); a.textContent = STATIONS[s.idx].name;
    const b = document.createElement('b');
    b.textContent = fmt(s.acc) + ' م';
    b.className = s.acc <= 3 ? 'ok' : s.acc <= 15 ? 'mid' : 'bad';
    r.appendChild(a); r.appendChild(b);
    rows.appendChild(r);
  }
  say('وصلنا المرج الجديدة. نهاية الخط الأول');
}

// ====== كاميرا الكابينة (منظور السواق) ======
const CAB = { hw: 2.55, h: 4.55, eye: 2.45 };
function cf(){ return W * 0.92; }
function px(x, z){ return W / 2 + (x * cf()) / z; }
function py(y, z){ return H * 0.40 + ((CAB.eye - y) * cf()) / z; }

function quad(x1, y1, x2, y2, x3, y3, x4, y4){
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawTunnelShell(){
  const zNear = 1.5, zFar = 240;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#04070a'); g.addColorStop(0.45, '#080d12'); g.addColorStop(1, '#0b1116');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#020406';
  ctx.beginPath();
  ctx.rect(px(-CAB.hw, zFar), py(CAB.h, zFar), px(CAB.hw, zFar) - px(-CAB.hw, zFar), py(0, zFar) - py(CAB.h, zFar));
  ctx.fill();

  const segs = 24;
  for (let i = segs; i >= 1; i--){
    const z1 = zNear + (zFar - zNear) * Math.pow(i / segs, 2.1);
    const z2 = zNear + (zFar - zNear) * Math.pow((i - 1) / segs, 2.1);
    const fog = Math.min(1, 1 - Math.log(z1 / zNear) / Math.log(zFar / zNear));
    const shade = 8 + fog * 26;
    ctx.fillStyle = `rgb(${shade * 0.8},${shade * 0.95},${shade * 1.15})`;
    quad(px(-CAB.hw, z1), py(CAB.h, z1), px(CAB.hw, z1), py(CAB.h, z1), px(CAB.hw, z2), py(CAB.h, z2), px(-CAB.hw, z2), py(CAB.h, z2));
    ctx.fillStyle = `rgb(${shade * 0.75},${shade * 0.9},${shade * 1.1})`;
    quad(px(-CAB.hw, z1), py(CAB.h, z1), px(-CAB.hw, z1), py(0, z1), px(-CAB.hw, z2), py(0, z2), px(-CAB.hw, z2), py(CAB.h, z2));
    ctx.fillStyle = `rgb(${shade * 0.7},${shade * 0.85},${shade * 1.05})`;
    quad(px(CAB.hw, z1), py(CAB.h, z1), px(CAB.hw, z1), py(0, z1), px(CAB.hw, z2), py(0, z2), px(CAB.hw, z2), py(CAB.h, z2));
    ctx.fillStyle = `rgb(${shade * 0.5},${shade * 0.55},${shade * 0.62})`;
    quad(px(-CAB.hw, z1), py(0, z1), px(CAB.hw, z1), py(0, z1), px(CAB.hw, z2), py(0, z2), px(-CAB.hw, z2), py(0, z2));
  }
}

function drawCabinTrack(){
  const zNear = 1.4, zFar = 200;
  [-0.72, 0.72].forEach(xr => {
    ctx.strokeStyle = '#9fb0bd';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px(xr, zNear), py(0.02, zNear));
    ctx.lineTo(px(xr, zFar), py(0.02, zFar));
    ctx.stroke();
  });
  const step = 1.4;
  const off = G.pos % step;
  ctx.strokeStyle = 'rgba(120,110,95,.55)';
  for (let z = zNear + (step - off); z < 90; z += step){
    ctx.lineWidth = Math.max(0.8, 1.6 * (30 / z));
    ctx.beginPath();
    ctx.moveTo(px(-1.35, z), py(0.01, z));
    ctx.lineTo(px(1.35, z), py(0.01, z));
    ctx.stroke();
  }
  const wallStep = 1.6;
  const woff = G.pos % wallStep;
  ctx.strokeStyle = 'rgba(120,160,195,.16)';
  ctx.lineWidth = 1;
  for (let z = zNear + (wallStep - woff); z < 70; z += wallStep){
    [-1, 1].forEach(s => {
      ctx.beginPath();
      ctx.moveTo(px(s * CAB.hw, z), py(0, z));
      ctx.lineTo(px(s * CAB.hw, z), py(CAB.h, z));
      ctx.stroke();
    });
  }
  [3.05, 3.35, 3.6].forEach((cy, i) => {
    ctx.strokeStyle = ['rgba(180,90,60,.55)', 'rgba(80,140,180,.5)', 'rgba(200,190,120,.35)'][i];
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let first = true;
    for (let z = zNear; z < 120; z *= 1.22){
      const X = px(-CAB.hw + 0.06, z), Y = py(cy + Math.sin(z * 0.6 + i) * 0.03, z);
      if (first){ ctx.moveTo(X, Y); first = false; } else ctx.lineTo(X, Y);
    }
    ctx.stroke();
  });
  const lampStep = 9;
  const loff = G.pos % lampStep;
  for (let z = zNear + (lampStep - loff); z < 150; z += lampStep){
    const x1 = px(-0.65, z), x2 = px(0.65, z), y1 = py(CAB.h - 0.12, z), y2 = py(CAB.h - 0.34, z);
    const glow = Math.max(0, 1 - z / 130);
    const rr = Math.max(12, 900 / z);
    const gg = ctx.createRadialGradient((x1 + x2) / 2, (y1 + y2) / 2, 1, (x1 + x2) / 2, (y1 + y2) / 2, rr);
    gg.addColorStop(0, `rgba(210,235,255,${0.45 * glow + 0.1})`);
    gg.addColorStop(1, 'rgba(210,235,255,0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, rr, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(235,248,255,${0.5 + 0.5 * glow})`;
    ctx.fillRect(x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1));
  }
  const sigZ = 60 - (G.pos % 220);
  if (sigZ > 4 && sigZ < 200){
    const X = px(-CAB.hw + 0.1, sigZ), Y = py(2.2, sigZ);
    const rr = Math.max(2, 60 / sigZ);
    const on = (G.pos % 220) < 150;
    const cg = ctx.createRadialGradient(X, Y, 0.5, X, Y, rr * 4);
    cg.addColorStop(0, on ? 'rgba(255,60,60,.9)' : 'rgba(60,255,120,.9)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(X, Y, rr * 4, 0, 7); ctx.fill();
  }
}

function drawCabinPlatform(st){
  const zc = st.pos - G.pos;
  const half = PLATFORM_LEN / 2;
  let z1 = Math.max(zc - half, 1.7), z2 = Math.min(zc + half, 190);
  if (z2 <= z1) return;
  const platY = 1.02, edgeX = 1.45, farX = 6;

  ctx.fillStyle = st.underground ? '#2b343d' : '#3a4249';
  quad(px(edgeX, z1), py(0, z1), px(edgeX, z1), py(platY, z1), px(edgeX, z2), py(platY, z2), px(edgeX, z2), py(0, z2));
  const pg = ctx.createLinearGradient(0, py(platY, z1), 0, py(platY, z2));
  pg.addColorStop(0, '#4a545d'); pg.addColorStop(1, '#2f373e');
  ctx.fillStyle = pg;
  quad(px(edgeX, z1), py(platY, z1), px(farX, z1), py(platY, z1), px(farX, z2), py(platY, z2), px(edgeX, z2), py(platY, z2));
  ctx.fillStyle = '#e8c22a';
  quad(px(edgeX, z1), py(platY, z1), px(edgeX + 0.35, z1), py(platY, z1), px(edgeX + 0.35, z2), py(platY, z2), px(edgeX, z2), py(platY, z2));

  const bz = Math.max(z1 + 2, Math.min(z2 - 2, zc));
  const bx1 = px(2.0, bz), bx2 = px(5.2, bz), by1 = py(3.5, bz), by2 = py(2.55, bz);
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(bx1, by1, bx2 - bx1, by2 - by1);
  ctx.fillStyle = '#d8322f';
  ctx.fillRect(bx1, by1, bx2 - bx1, (by2 - by1) * 0.30);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(7, (by2 - by1) * 0.22)}px -apple-system,Tahoma,sans-serif`;
  ctx.fillText('الخط الأول', (bx1 + bx2) / 2, by1 + (by2 - by1) * 0.15);
  ctx.fillStyle = '#101820';
  ctx.font = `800 ${Math.max(8, (by2 - by1) * 0.30)}px -apple-system,"SF Arabic",Tahoma,sans-serif`;
  ctx.fillText(st.name, (bx1 + bx2) / 2, by1 + (by2 - by1) * 0.58);
  ctx.fillStyle = '#5a6672';
  ctx.font = `600 ${Math.max(6, (by2 - by1) * 0.16)}px -apple-system,sans-serif`;
  ctx.fillText(st.en, (bx1 + bx2) / 2, by1 + (by2 - by1) * 0.84);

  for (const p of G.pax){
    const z = p.x - G.pos;
    if (z < 2 || z > 110) continue;
    const X = px(edgeX + 0.55 + p.depth * 1.2, z);
    const yFeet = py(platY, z);
    const hgt = (1.72 * cf()) / z;
    if (hgt < 3) continue;
    ctx.fillStyle = p.color;
    roundRect(X - hgt * 0.13, yFeet - hgt * 0.78, hgt * 0.26, hgt * 0.52, hgt * 0.08); ctx.fill();
    ctx.fillStyle = p.skin || '#c99a6e';
    ctx.beginPath(); ctx.arc(X, yFeet - hgt * 0.86, hgt * 0.11, 0, 7); ctx.fill();
    ctx.fillStyle = '#222b34';
    ctx.fillRect(X - hgt * 0.10, yFeet - hgt * 0.26, hgt * 0.07, hgt * 0.26);
    ctx.fillRect(X + hgt * 0.03, yFeet - hgt * 0.26, hgt * 0.07, hgt * 0.26);
  }
}

function drawOncomingCabin(){
  const o = G.oncoming;
  if (!o.active) return;
  const z = o.pos - G.pos;
  if (z > 150 || z < -34) return;
  const zz = Math.max(z, 1.4);
  const x1 = px(-4.35, zz), x2 = px(-1.85, zz);
  const yTop = py(3.35, zz), yBot = py(0, zz);
  if (x2 - x1 < 1) return;
  const prox = clamp(1 - Math.abs(z) / 90, 0, 1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W * 0.62, H);
  ctx.clip();

  // جسم القطر
  const g = ctx.createLinearGradient(x1, 0, x2, 0);
  g.addColorStop(0, '#8b98a4'); g.addColorStop(0.45, '#e8eef3'); g.addColorStop(1, '#aab6c0');
  ctx.fillStyle = g;
  ctx.fillRect(x1, yTop, x2 - x1, yBot - yTop);
  // سقف
  ctx.fillStyle = '#7c8894';
  ctx.fillRect(x1, yTop, x2 - x1, Math.max(2, (yBot - yTop) * 0.05));
  // شريط أحمر
  ctx.fillStyle = '#d8322f';
  ctx.fillRect(x1, yTop + (yBot - yTop) * 0.58, x2 - x1, Math.max(2, (yBot - yTop) * 0.12));
  // شبابيك
  const nWin = 6;
  const winW = (x2 - x1) / (nWin * 1.9);
  const winTop = yTop + (yBot - yTop) * 0.22;
  const winH = (yBot - yTop) * 0.26;
  ctx.fillStyle = 'rgba(18,30,42,.9)';
  for (let i = 0; i < nWin; i++){
    ctx.fillRect(x1 + winW * (0.6 + i * 1.9), winTop, Math.max(1, winW), Math.max(1, winH));
  }
  // ضوء داخلي
  ctx.fillStyle = `rgba(255,236,196,${0.12 + prox * 0.18})`;
  ctx.fillRect(x1, winTop, x2 - x1, winH);
  // كشاف
  const hy = yTop + (yBot - yTop) * 0.74;
  const rr = 18 + prox * 110;
  const lg = ctx.createRadialGradient(x2, hy, 1, x2, hy, rr);
  lg.addColorStop(0, `rgba(255,250,225,${0.45 + prox * 0.5})`);
  lg.addColorStop(1, 'rgba(255,250,225,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(x2, hy, rr, 0, 7); ctx.fill();
  ctx.restore();

  // وميض خفيف على الكابينة
  if (prox > 0.35){
    ctx.fillStyle = `rgba(255,246,214,${(prox - 0.35) * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawCabFrame(){
  const dashY = H * 0.655;
  // إطار زجاج الكابينة رفيع (بدون أعمدة سودا)
  ctx.strokeStyle = 'rgba(10,14,18,.85)'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, dashY + 16);
  ctx.quadraticCurveTo(W / 2, dashY - 16, W, dashY + 16);
  ctx.stroke();

  const g = ctx.createLinearGradient(0, dashY - 10, 0, H);
  g.addColorStop(0, '#1a232c'); g.addColorStop(0.35, '#111920'); g.addColorStop(1, '#070b0f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, dashY + 16);
  ctx.quadraticCurveTo(W / 2, dashY - 16, W, dashY + 16);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140,175,205,.25)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, dashY + 16);
  ctx.quadraticCurveTo(W / 2, dashY - 16, W, dashY + 16);
  ctx.stroke();

  const cx = W * 0.24, cy = dashY + 74, r = 36;
  ctx.fillStyle = '#0c141a';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,190,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  for (let i = 0; i <= 8; i++){
    const a = Math.PI * 0.75 + (Math.PI * 1.5) * (i / 8);
    ctx.strokeStyle = i > 6 ? 'rgba(226,59,59,.9)' : 'rgba(160,190,215,.6)';
    ctx.lineWidth = i % 2 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const spd = clamp(Math.abs(G.v) / V_MAX, 0, 1);
  const ang = Math.PI * 0.75 + Math.PI * 1.5 * spd;
  ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (r - 8), cy + Math.sin(ang) * (r - 8)); ctx.stroke();
  ctx.fillStyle = '#dff0ff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 15px -apple-system,Tahoma,sans-serif';
  ctx.fillText(fmt(G.v * 3.6), cx, cy + 12);
  ctx.font = '600 8px -apple-system,Tahoma,sans-serif';
  ctx.fillStyle = 'rgba(160,190,215,.8)';
  ctx.fillText('كم/س', cx, cy + 24);

  const dx = W * 0.60, dy = dashY + 44;
  ctx.textAlign = 'center';
  ctx.font = '700 10px -apple-system,Tahoma,sans-serif';
  ctx.fillStyle = 'rgba(160,190,215,.75)';
  ctx.fillText('الأبواب', dx, dy - 16);
  const open = G.doorOpen > 0.05;
  ctx.fillStyle = open ? '#2fbf71' : '#e23b3b';
  ctx.beginPath(); ctx.arc(dx - 16, dy, 5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.font = '700 9px -apple-system,Tahoma,sans-serif';
  ctx.fillText(open ? 'مفتوحة' : 'مقفولة', dx + 8, dy);

  drawLever(W * 0.80, dashY + 20, G.throttle, '#2fbf71');
  drawLever(W * 0.90, dashY + 20, G.brake, '#e23b3b');

  ctx.fillStyle = '#0d1a22';
  roundRect(W * 0.34, dashY + 20, W * 0.19, 42, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(90,200,220,.4)'; ctx.lineWidth = 1;
  roundRect(W * 0.34, dashY + 20, W * 0.19, 42, 6); ctx.stroke();
  ctx.fillStyle = '#7de2c3';
  ctx.font = '700 11px -apple-system,Tahoma,sans-serif';
  const st = STATIONS[G.arrivedIdx != null ? G.arrivedIdx : G.nextIdx];
  const dd = Math.max(0, st.pos - G.pos);
  ctx.fillText(G.arrivedIdx != null ? st.name : fmt(dd) + ' م', W * 0.435, dashY + 41);
}

function drawLever(x, y, active, color){
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  roundRect(x - 9, y, 18, 46, 9); ctx.fill();
  const pos = active ? y + 6 : y + 30;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, pos, 9, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.arc(x, pos, 4, 0, 7); ctx.fill();
}

function renderCabin(dt){
  drawTunnelShell();
  drawCabinTrack();
  const stIdx = G.arrivedIdx != null ? G.arrivedIdx : G.nextIdx;
  const st = STATIONS[Math.min(stIdx, STATIONS.length - 1)];
  drawCabinPlatform(st);
  drawOncomingCabin();
  const hz = H * 0.40;
  const lg = ctx.createRadialGradient(W / 2, hz, 4, W / 2, hz, W * 0.55);
  lg.addColorStop(0, 'rgba(255,246,214,.28)');
  lg.addColorStop(1, 'rgba(255,246,214,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(W / 2, hz, W * 0.55, 0, 7); ctx.fill();
  const sp = clamp(G.v / V_MAX, 0, 1);
  if (sp > 0.15){
    ctx.strokeStyle = `rgba(200,225,255,${0.05 + sp * 0.12})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++){
      const a = (i / 26) * Math.PI * 2;
      const r0 = 40 + ((i * 37) % 90);
      const r1 = r0 + 60 * sp;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0 * 1.6, hz + Math.sin(a) * r0);
      ctx.lineTo(W / 2 + Math.cos(a) * r1 * 1.6, hz + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
  drawCabFrame();
}

// ====== كاميرا علوية ======
const TOPX = 23;   // بكسل لكل متر عرضي
const TOPY = 3.6;  // بكسل لكل متر طولي

function tx(xm){ return W * 0.5 + xm * TOPX; }
function ty(posM){ return H * 0.42 - (posM - G.pos) * TOPY; }

function renderTop(dt){
  // خلفية
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#04070a'); bg.addColorStop(0.5, '#070c11'); bg.addColorStop(1, '#05080b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const halfW = 5.0;
  const x0 = tx(-halfW), x1 = tx(halfW);
  // جسم النفق
  const ng2 = ctx.createLinearGradient(x0, 0, x1, 0);
  ng2.addColorStop(0, '#1a222a'); ng2.addColorStop(0.5, '#232c35'); ng2.addColorStop(1, '#1a222a');
  ctx.fillStyle = ng2;
  ctx.fillRect(x0, 0, x1 - x0, H);
  // حوائط
  ctx.fillStyle = '#0a0e12';
  ctx.fillRect(x0 - 46, 0, 46, H);
  ctx.fillRect(x1, 0, 46, H);
  // بلاط الحائط
  ctx.strokeStyle = 'rgba(140,175,205,.10)'; ctx.lineWidth = 1;
  for (let p = Math.floor((G.pos - 20) / 2) * 2; p < G.pos + 180; p += 2){
    const y = ty(p);
    if (y < -6 || y > H + 6) continue;
    ctx.beginPath(); ctx.moveTo(x0 - 40, y); ctx.lineTo(x0, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 + 40, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,160,195,.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, H); ctx.moveTo(x1, 0); ctx.lineTo(x1, H); ctx.stroke();

  // مسار القطرين
  const ourX = 2.0, oppX = -2.0;
  [-0.72, 0.72].forEach(o => {
    [ourX + o, oppX + o].forEach(xm => {
      ctx.strokeStyle = '#9aa8b4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx(xm), 0); ctx.lineTo(tx(xm), H); ctx.stroke();
    });
  });
  // عوارض
  const step = 1.5;
  const startP = Math.floor((G.pos - 20) / step) * step;
  for (let p = startP; p < G.pos + 170; p += step){
    const y = ty(p);
    if (y < -10 || y > H + 10) continue;
    ctx.fillStyle = 'rgba(90,80,68,.55)';
    [ourX, oppX].forEach(cx => ctx.fillRect(tx(cx - 1.05), y, 2.1 * TOPX, 3));
  }
  // فاصل بين المسارين
  ctx.fillStyle = 'rgba(150,165,180,.18)';
  ctx.fillRect(tx(-0.35), 0, 0.7 * TOPX, H);

  // إضاءة السقف (بقع ضوء)
  const lampStep = 12;
  const l0 = Math.floor((G.pos - 20) / lampStep) * lampStep;
  for (let p = l0; p < G.pos + 180; p += lampStep){
    const y = ty(p);
    if (y < -40 || y > H + 40) continue;
    const g = ctx.createRadialGradient(tx(0), y, 4, tx(0), y, 90);
    g.addColorStop(0, 'rgba(200,230,255,.13)');
    g.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(tx(0), y, 90, 0, 7); ctx.fill();
  }

  // الرصيف
  const stIdx = G.arrivedIdx != null ? G.arrivedIdx : G.nextIdx;
  const st = STATIONS[Math.min(stIdx, STATIONS.length - 1)];
  const zc = st.pos;
  if (Math.abs(zc - G.pos) < 200){
    const pTop = ty(zc + PLATFORM_LEN / 2), pBot = ty(zc - PLATFORM_LEN / 2);
    const px0 = tx(ourX + 1.45), px1 = tx(halfW);
    const pg = ctx.createLinearGradient(px0, 0, px1, 0);
    pg.addColorStop(0, '#39434c'); pg.addColorStop(1, '#242c33');
    ctx.fillStyle = pg;
    ctx.fillRect(px0, pTop, px1 - px0, pBot - pTop);
    ctx.fillStyle = '#e8c22a';
    ctx.fillRect(px0, pTop, 5, pBot - pTop);
    // بلاط
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let p = zc - PLATFORM_LEN / 2; p < zc + PLATFORM_LEN / 2; p += 3){
      const y = ty(p);
      ctx.beginPath(); ctx.moveTo(px0, y); ctx.lineTo(px1, y); ctx.stroke();
    }
    // لوحة الاسم
    const by = ty(zc);
    ctx.fillStyle = '#f4f7fa';
    ctx.fillRect(tx(halfW) - 96, by - 16, 92, 32);
    ctx.fillStyle = '#d8322f';
    ctx.fillRect(tx(halfW) - 96, by - 16, 92, 9);
    ctx.fillStyle = '#101820';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 11px -apple-system,"SF Arabic",Tahoma,sans-serif';
    ctx.fillText(st.name, tx(halfW) - 50, by + 2);
    // ركاب
    for (const p of G.pax){
      const y = ty(p.x);
      if (y < pTop - 10 || y > pBot + 10) continue;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(tx(ourX + 2.4 + p.depth * 1.6), y, 3.4, 0, 7); ctx.fill();
    }
  }

  // القطر المقابل
  const o = G.oncoming;
  if (o.active){
    drawTopTrain(o.pos, oppX, true);
  }
  // قطرنا
  drawTopTrain(G.pos, ourX, false);

  // كشاف
  const hg = ctx.createRadialGradient(tx(ourX), ty(G.pos + 6), 2, tx(ourX), ty(G.pos + 6), 90);
  hg.addColorStop(0, 'rgba(255,246,214,.35)');
  hg.addColorStop(1, 'rgba(255,246,214,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(tx(ourX), ty(G.pos + 6), 90, 0, 7); ctx.fill();
}

function drawTopTrain(frontPos, trackX, isOpposite){
  const w = 2.9 * TOPX;
  const x = tx(trackX) - w / 2;
  const gap = 0.55 * TOPY;
  for (let c = 0; c < CAR_COUNT; c++){
    const f = frontPos - c * (CAR_LEN + CAR_GAP);
    const yF = ty(f), yB = ty(f - CAR_LEN);
    const top = Math.min(yF, yB), hgt = Math.abs(yB - yF) - gap;
    if (hgt < 2) continue;
    if (top > H + 40 || top + hgt < -40) continue;
    // جسم العربية
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#9fabb6'); g.addColorStop(0.35, '#eef3f7'); g.addColorStop(0.75, '#cdd7df'); g.addColorStop(1, '#8b97a3');
    ctx.fillStyle = g;
    roundRect(x, top, w, hgt, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(40,55,70,.35)'; ctx.lineWidth = 1;
    roundRect(x, top, w, hgt, 7); ctx.stroke();
    // شريط أحمر
    ctx.fillStyle = '#d8322f';
    ctx.fillRect(x + w * 0.12, top + 2, 3, hgt - 4);
    // مكيفات السقف
    ctx.fillStyle = 'rgba(140,155,170,.9)';
    for (let k = 0; k < 3; k++){
      ctx.fillRect(x + w * 0.30, top + hgt * (0.16 + k * 0.28), w * 0.36, Math.max(2, hgt * 0.09));
    }
    // أبواب على جنب الرصيف
    const doorX = isOpposite ? x : x + w - 5;
    ctx.fillStyle = 'rgba(26,38,50,.85)';
    for (let k = 0; k < 3; k++){
      ctx.fillRect(doorX, top + hgt * (0.14 + k * 0.29), 5, Math.max(4, hgt * 0.15));
    }
  }
  // مقدمة القطر
  const yF = ty(frontPos);
  const g2 = ctx.createLinearGradient(x, 0, x + w, 0);
  g2.addColorStop(0, '#c9d4dd'); g2.addColorStop(0.5, '#f4f8fb'); g2.addColorStop(1, '#a9b5bf');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(x + w / 2, yF - 2, w / 2, Math.PI, 0);
  ctx.fill();
  // كشافان
  ctx.fillStyle = 'rgba(255,250,220,.95)';
  ctx.fillRect(x + w * 0.18, yF - 6, 5, 4);
  ctx.fillRect(x + w * 0.70, yF - 6, 5, 4);
  // هالة الكشاف
  const hg = ctx.createRadialGradient(x + w / 2, yF - 10, 2, x + w / 2, yF - 10, 60);
  hg.addColorStop(0, 'rgba(255,246,214,.30)');
  hg.addColorStop(1, 'rgba(255,246,214,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(x + w / 2, yF - 10, 60, 0, 7); ctx.fill();
}

// ====== قطر مقابل في الكاميرا الجانبية ======
function drawOncomingSide(){
  const o = G.oncoming;
  if (!o.active) return;
  const z = o.pos - G.pos;
  if (Math.abs(z) > 260) return;
  const S = scale * 0.72;
  const baseY = groundY - 52;
  const topY = baseY - 3.5 * S;
  const xFront = sx(o.pos), xBack = sx(o.pos - TRAIN_LEN);
  if (xFront < -400 || xBack > W + 400) return;
  // ظل
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(xBack, baseY - 4, xFront - xBack, 8);
  const g = ctx.createLinearGradient(0, topY, 0, baseY);
  g.addColorStop(0, '#e7edf2'); g.addColorStop(0.45, '#c3ced8'); g.addColorStop(1, '#7f8b97');
  ctx.fillStyle = g;
  roundRect(xBack, topY, xFront - xBack, baseY - topY, 8); ctx.fill();
  ctx.fillStyle = '#d8322f';
  ctx.fillRect(xBack + 3, topY + (baseY - topY) * 0.58, xFront - xBack - 6, Math.max(3, 0.22 * S));
  // شبابيك
  ctx.fillStyle = 'rgba(16,26,36,.85)';
  const n = Math.max(4, Math.floor((xFront - xBack) / (1.6 * S)));
  for (let i = 0; i < n; i++){
    const wx = xBack + 6 + i * ((xFront - xBack - 12) / n);
    ctx.fillRect(wx, topY + 0.35 * S, Math.max(3, 1.0 * S), 0.7 * S);
  }
  // كشاف
  const hx = xFront, hy = topY + 0.9 * S;
  const prox = clamp(1 - Math.abs(z) / 160, 0, 1);
  const lg = ctx.createRadialGradient(hx, hy, 1, hx, hy, 60 + prox * 220);
  lg.addColorStop(0, `rgba(255,250,225,${0.35 + prox * 0.6})`);
  lg.addColorStop(1, 'rgba(255,250,225,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(hx, hy, 60 + prox * 220, 0, 7); ctx.fill();
  // وميض على قطرنا
  if (prox > 0.3){
    ctx.fillStyle = `rgba(255,246,214,${(prox - 0.3) * 0.30})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ====== التحكم ======
function holdButton(el, onDown, onUp){
  const down = e => {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch(_){}
    el.classList.add('pressed');
    onDown();
  };
  const up = e => {
    el.classList.remove('pressed');
    onUp();
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
}

holdButton($('btnThrottle'), () => { G.throttle = true; }, () => { G.throttle = false; });
holdButton($('btnBrake'), () => { G.brake = true; }, () => { G.brake = false; });
holdButton($('btnReverse'), () => { G.reverse = true; }, () => { G.reverse = false; });
$('btnDoors').addEventListener('click', e => { e.preventDefault(); toggleDoors(); });
$('btnStart').addEventListener('click', startGame);
$('btnAgain').addEventListener('click', startGame);
$('btnBack').addEventListener('click', () => {
  summary.classList.add('hidden');
  menu.classList.remove('hidden');
  G.running = false;
});
$('btnQuit').addEventListener('click', () => {
  G.running = false; G.throttle = false; G.brake = false;
  try { speechSynthesis.cancel(); } catch(_){}
  hud.classList.add('hidden');
  menu.classList.remove('hidden');
});
// ===== المشي على الرصيف =====
function canWalk(){
  return G.arrivedIdx != null && (G.doorOpen || 0) > 0.6 && Math.abs(G.v) < 0.3;
}
function toggleWalk(){
  if (G.walk){ G.walk = null; G.cam = 'cabin'; G.flash = 1; }
  else if (canWalk()){
    G.walk = { x: 0, dir: 0, t: 0 };
    G.flash = 1;
  }
  updateWalkUI();
}
function updateWalkUI(){
  const bw = document.getElementById('btnWalk');
  const pad = document.getElementById('walkPad');
  if (!bw || !pad) return;
  const inWalk = !!G.walk;
  const canGo = canWalk();
  bw.classList.toggle('hidden', !inWalk && !canGo);
  bw.querySelector('.txt').textContent = inWalk ? 'اركب القطر' : 'انزل وامشي';
  pad.classList.toggle('hidden', !inWalk);
  document.body.classList.toggle('walking', inWalk);
  if (inWalk){
    document.querySelector('.controls').classList.add('hidden');
  } else {
    document.querySelector('.controls').classList.remove('hidden');
  }
}
(function(){
  const bw = document.getElementById('btnWalk');
  if (bw) bw.addEventListener('click', toggleWalk);
  const l = document.getElementById('walkL'), r = document.getElementById('walkR');
  const setDir = d => () => { if (G.walk) G.walk.dir = d; };
  if (l) l.addEventListener('pointerdown', setDir(-1));
  if (r) r.addEventListener('pointerdown', setDir(1));
  if (l) l.addEventListener('pointerup', setDir(0));
  if (r) r.addEventListener('pointerup', setDir(0));
  if (l) l.addEventListener('pointercancel', setDir(0));
  if (r) r.addEventListener('pointercancel', setDir(0));
  if (l) l.addEventListener('pointerleave', setDir(0));
  if (r) r.addEventListener('pointerleave', setDir(0));
})();

const CAM_ORDER = ['side', 'cabin'];
const CAM_LABEL = { side: 'جنب', cabin: 'كابينة', top: 'فوق' };
function switchCam(){
  const i = (CAM_ORDER.indexOf(G.cam) + 1) % CAM_ORDER.length;
  G.cam = CAM_ORDER[i];
  G.flash = 1;
  const b = document.getElementById('btnCam');
  if (b) b.querySelector('.txt').textContent = CAM_LABEL[G.cam];
}
$('btnCam').addEventListener('click', switchCam);

$('btnSound').addEventListener('click', () => {
  G.soundOn = !G.soundOn;
  $('btnSound').textContent = G.soundOn ? '🔊' : '🔇';
  if (!G.soundOn) { try { speechSynthesis.cancel(); } catch(_){} }
  humUpdate(G.v);
});

// كيبورد للتجربة على الكمبيوتر
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.key === 'ArrowUp' || e.key === 'w') G.throttle = true;
  if (e.key === 'ArrowDown' || e.key === 's') G.brake = true;
  if (e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); if (!G.running) startGame(); else toggleDoors(); }
});
window.addEventListener('keyup', e => {
  if (e.key === 'ArrowUp' || e.key === 'w') G.throttle = false;
  if (e.key === 'ArrowDown' || e.key === 's') G.brake = false;
});

// منع الزوم بالدبل تاب والاسكرول
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });

// ====== التشغيل ======
resize();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && !/[?&]nosw/.test(location.search)){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
// شاشة الأيفون: إخفاء تلميح التثبيت لو متثبتة
if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone){
  const el = document.getElementById('installHint');
  if (el) el.style.display = 'none';
}
// إبقاء الشاشة شغالة أثناء اللعب (لو المتصفح يدعم)
let wl = null;
async function keepAwake(){
  try {
    if ('wakeLock' in navigator && G.running && !wl){ wl = await navigator.wakeLock.request('screen'); }
  } catch(_){}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible'){ keepAwake(); }
  else { wl = null; }
});

