// ===== وضع الصور الحقيقية (Photo mode) =====
// بيرسم المشهد بصور حقيقية من مترو القاهرة بدل الرسم.
(function () {
  const SRC = {
    far:    'assets/far.jpg',
    near:   'assets/near.jpg',
    train:  'assets/train_tile.png',
    wall:   'assets/wall.jpg',
    full:   'assets/full.jpg',
    person: 'assets/person1.png',
    person2: 'assets/person2.png',
    person3: 'assets/person3.png',
    tunnel: 'assets/tunnel.jpg'
  };
  const IMG = {};
  let loaded = 0, ready = false;
  Object.keys(SRC).forEach(k => {
    const im = new Image();
    im.onload = () => { loaded++; if (loaded === Object.keys(SRC).length) ready = true; };
    im.onerror = () => { loaded++; if (loaded === Object.keys(SRC).length) ready = true; };
    im.src = SRC[k];
    IMG[k] = im;
  });

  // كاميرا خاصة بوضع الصور (زووم أقرب بكتير من الرسم)
  const S = 72;               // بكسل لكل متر
  let camL = 0, railY = 0;
  const px = xw => (xw - camL) * S;

  function setup(){
    camL = G.pos - (W * 0.72) / S + (G.walk ? G.walk.x : 0);
    railY = H * 0.66;
  }


  function cover(img, dim, blur) {
    if (!img.width) { ctx.fillStyle = '#0a0d11'; ctx.fillRect(0, 0, W, H); return; }
    const sc = Math.max(W / img.width, H / img.height) * 1.02;
    const dw = img.width * sc, dh = img.height * sc;
    if (blur) ctx.filter = 'blur(' + blur + 'px)';
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.filter = 'none';
    if (dim) { ctx.fillStyle = 'rgba(0,0,0,' + dim + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function band(img, x0, x1, yTop, h, tileW, mirrorAlt) {
    if (!img.width) return;
    const xa = px(x0), xb = px(x1);
    if (xb < -50 || xa > W + 50) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, yTop - 2, W, h + 4); ctx.clip();
    let i = 0;
    for (let x = xa; x < xb; x += tileW, i++) {
      const w = Math.min(tileW, xb - x);
      if (w <= 0) break;
      if (mirrorAlt && i % 2) {
        ctx.save(); ctx.translate(x + w, yTop); ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, w, h); ctx.restore();
      } else {
        ctx.drawImage(img, x, yTop, w, h);
      }
    }
    ctx.restore();
  }

  function trainPhoto() {
    if (!IMG.train.width) return;
    const topY = railY - 3.0 * S;
    const bodyH = 3.0 * S;
    const tileW = bodyH * (IMG.train.width / IMG.train.height);
    const xFront = G.pos, xBack = G.pos - TRAIN_LEN;
    const xa = px(xBack), xb = px(xFront);
    // ظل
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillRect(Math.max(-40, xa), topY + bodyH - 4, Math.min(W + 40, xb) - Math.max(-40, xa), 16);
    ctx.save();
    ctx.beginPath(); ctx.rect(Math.max(-4, xa), topY, Math.min(W + 4, xb) - Math.max(-4, xa), bodyH); ctx.clip();
    let i = 0;
    for (let x = xa; x < xb; x += tileW, i++) {
      const w = Math.min(tileW, xb - x);
      ctx.drawImage(IMG.train, x - 1, topY, w + 2, bodyH);
    }
    ctx.restore();
    if (G.doorOpen > 0.15) {
      DOOR_OFF.forEach(off => {
        const dx = px(xFront - off);
        ctx.fillStyle = `rgba(255,238,205,${0.14 * G.doorOpen})`;
        ctx.fillRect(dx - 0.7 * S, topY + bodyH * 0.2, 1.4 * S, bodyH * 0.68);
      });
    }
  }

  const PP = ['person2', 'person3'];
  function drawPersonAt(xw, scaleMul, idx) {
    const key = PP[idx % PP.length];
    const img = IMG[key];
    if (!img || !img.width) return;
    const x = px(xw);
    const h = 1.72 * S * scaleMul;
    const w = h * (img.width / img.height);
    if (x < -w || x > W + w) return;
    const y = railY + 0.30 * S - h + Math.sin(G.t * 1.1 + idx) * h * 0.006;
    ctx.save();
    if (idx % 2) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -w / 2, y, w, h); }
    else ctx.drawImage(img, x - w / 2, y, w, h);
    ctx.restore();
  }

  function people() {
    if (!IMG.person.width) return;
    // ناس ثابتة على الرصيف حوالين القطر (تظهر دايمًا في الكادر)
    const offs = [2.2];
    offs.forEach((o, i) => drawPersonAt(G.pos + o, 0.94 + (i % 3) * 0.05, i));
    for (const p of G.pax) {
      const x = px(p.x);
      if (x < -140 || x > W + 140) continue;
      const h = 1.72 * S * (p.h || 1);
      const w = h * (IMG.person.width / IMG.person.height);
      const bob = Math.sin(p.phase * 1.7) * h * 0.006;
      const y = railY + 0.30 * S - h + bob;
      ctx.globalAlpha = p.fade != null ? p.fade : 1;
      const idx = Math.abs(Math.round(p.x * 3)) % 4;
      if (idx === 1) ctx.filter = 'brightness(0.82)';
      else if (idx === 2) ctx.filter = 'brightness(1.12)';
      if (idx % 2) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(IMG.person, -w / 2, y, w, h); ctx.restore(); }
      else ctx.drawImage(IMG.person, x - w / 2, y, w, h);
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
    }
  }

  function skyPhoto() {
    const g = ctx.createLinearGradient(0, 0, 0, railY);
    g.addColorStop(0, '#0a1016'); g.addColorStop(0.6, '#16222c'); g.addColorStop(1, '#26333d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, railY + 4);
  }

  function tunnelPhoto(zoom) {
    if (!IMG.tunnel.width) { ctx.fillStyle = '#05080b'; ctx.fillRect(0, 0, W, H); return; }
    const z = 1.05 + (zoom || 0);
    const iw = IMG.tunnel.width, ih = IMG.tunnel.height;
    const sc = Math.max(W / iw, H / ih) * z;
    const dw = iw * sc, dh = ih * sc;
    ctx.drawImage(IMG.tunnel, (W - dw) / 2, (H - dh) * 0.42, dw, dh);
  }

  function side(dt) {
    setup();
    const stIdx = stationNear();
    const trainTop = railY - 3.0 * S;
    // خلفية كاملة تملأ الشاشة (مفيش سواد)
    if (G.undergroundNow) { cover(IMG.tunnel, 0.45, 6); } else { cover(IMG.full, 0.35, 8); }
    if (stIdx != null) {
      const st = STATIONS[stIdx];
      const p0 = st.pos - PLATFORM_LEN / 2, p1 = st.pos + PLATFORM_LEN / 2;
      // مباني/حيطة المحطة ورا القطر
      band(IMG.far, p0, p1, trainTop - 1.7 * S, 1.7 * S, 1.7 * S * (IMG.far.width / IMG.far.height), true);
    }
    // حيطة المحطة ورا القطر (تملأ الفراغ)
    if (IMG.wall.width) {
      const wh = railY - trainTop + 2;
      ctx.drawImage(IMG.wall, 0, trainTop, W, wh);
    }
    const wg = ctx.createLinearGradient(0, trainTop, 0, railY);
    wg.addColorStop(0, 'rgba(10,14,18,.30)'); wg.addColorStop(1, 'rgba(10,14,18,.62)');
    ctx.fillStyle = wg;
    ctx.fillRect(0, trainTop, W, railY - trainTop + 2);
    // أرضية السكة تحت القطر
    ctx.fillStyle = '#20262c';
    ctx.fillRect(0, railY + 0.9 * S, W, H - railY);
    // قطر مقابل
    if (G.oncoming.active && IMG.train.width) {
      const z = G.oncoming.pos - G.pos;
      if (Math.abs(z) < 260) {
        const S2 = S * 0.72;
        const topY = railY - 52 - 3.0 * S2;
        const xF = px(G.oncoming.pos), xB = px(G.oncoming.pos - TRAIN_LEN);
        ctx.drawImage(IMG.train, xB, topY, xF - xB, 3.0 * S2);
      }
    }
    trainPhoto();
    if (stIdx != null) {
      const st = STATIONS[stIdx];
      const p0 = st.pos - PLATFORM_LEN / 2, p1 = st.pos + PLATFORM_LEN / 2;
      band(IMG.near, p0, p1, railY + 0.95 * S, 1.75 * S, 1.75 * S * (IMG.near.width / IMG.near.height), true);
      ctx.fillStyle = 'rgba(232,194,42,.92)';
      ctx.fillRect(px(p0), railY + 0.95 * S, px(p1) - px(p0), Math.max(4, 0.10 * S));
    }
    people();
    drawVignette();
  }

  function walkHint() {
    ctx.fillStyle = 'rgba(6,10,14,.55)';
    ctx.fillRect(0, H * 0.115, W, 44);
    ctx.fillStyle = '#dfe9f3';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 14px -apple-system,"SF Arabic",Tahoma,sans-serif';
    ctx.fillText('امشي على الرصيف — وارجع اركب القطر', W / 2, H * 0.115 + 22);
  }

  function walkView(dt) {
    const img = IMG.full;
    if (img.width) {
      const sc = Math.max(W / img.width, H / img.height) * 1.12;
      const dw = img.width * sc, dh = img.height * sc;
      const span = dw * 0.5;
      const pan = -(((G.walk.x * 9) % span) + span) % span;
      for (let x = pan - dw; x < W + dw; x += dw) ctx.drawImage(img, x, (H - dh) * 0.42, dw, dh);
    } else { ctx.fillStyle = '#0a0d11'; ctx.fillRect(0, 0, W, H); }
    // ناس واقفين على الرصيف بمسافات مختلفة
    if (IMG.person.width) {
      const ppl = [[3.0, 0.14], [4.6, 0.80], [7.5, 0.26], [11, 0.86], [5.5, 0.50]];
      for (let i = 0; i < ppl.length; i++) {
        const d = ppl[i][0], f = ppl[i][1];
        const h = 430 / d;
        const w = h * (IMG.person.width / IMG.person.height);
        let x = W * f - ((G.walk.x * 7) % (W * 1.4));
        if (x < -w) x += W * 1.4;
        if (x > W + w) continue;
        const sway = Math.sin(G.walk.t * 1.3 + i) * h * 0.006;
        const y = H * 0.82 - h + sway;
        ctx.save();
        if (i % 2) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(IMG.person, -w / 2, y, w, h); }
        else ctx.drawImage(IMG.person, x - w / 2, y, w, h);
        ctx.restore();
      }
    }
    // تلميح
    ctx.fillStyle = 'rgba(6,10,14,.55)';
    ctx.fillRect(0, H * 0.115, W, 46);
    ctx.fillStyle = '#dfe9f3';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 14px -apple-system,"SF Arabic",Tahoma,sans-serif';
    ctx.fillText('امشي على الرصيف — وارجع اركب القطر', W / 2, H * 0.115 + 23);
    drawVignette();
  }

  function cabin(dt) {
    cover(IMG.tunnel, 0.18, 0);
    const hz = H * 0.44;
    const lg = ctx.createRadialGradient(W / 2, hz, 6, W / 2, hz, W * 0.6);
    lg.addColorStop(0, 'rgba(255,246,214,.22)');
    lg.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(W / 2, hz, W * 0.6, 0, 7); ctx.fill();
    drawCabFrame();
  }

  window.PHOTO = {
    get ready() { return ready; },
    render(dt) {
      if (!ready) return false;
      if (G.cam === 'top') return false;   // الكاميرا الفوقية تفضل بالرسم الحالي
      if (G.walk) { side(dt); }
      else if (G.cam === 'cabin') cabin(dt); else side(dt);
      if (G.flash > 0) {
        ctx.fillStyle = `rgba(0,0,0,${G.flash * 0.8})`;
        ctx.fillRect(0, 0, W, H);
        G.flash = Math.max(0, G.flash - dt * 3.4);
      }
      return true;
    }
  };
})();
