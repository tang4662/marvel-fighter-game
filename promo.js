// ============================================================================
// 漫威街頭格鬥 — 30 秒互動式宣傳片播放器 (promo.js)
// 參考《台中催落去！》片頭「▶ 看宣傳片 00:30」體驗，使用遊戲實機素材即時渲染 60fps 動畫
// ============================================================================
(function () {
  const DURATION = 30.0; // seconds
  const W = 1280;
  const H = 720;

  let overlay, canvas, ctx, barFill, timeLabel, btnPlayPause, btnMute, btnClose, btnReplay;
  let rafId = 0;
  let running = false;
  let paused = false;
  let muted = false;
  let elapsed = 0;
  let lastTs = 0;
  let audioCtx = null;
  let lastBeat = -1;
  let lastScene = -1;

  const imgs = {};
  const assetList = {
    harbor: "assets/stage_bg.png",
    tower: "assets/stage_tower.png",
    helicarrier: "assets/stage_helicarrier.png",
    wakanda: "assets/stage_wakanda.png",
    asgard: "assets/stage_asgard.png",
    sanctum: "assets/stage_sanctum.png",
    spideyIdle: "assets/spidey_idle.png",
    spideyAction: "assets/spidey_kick.png",
    capIdle: "assets/cap_idle.png",
    capAction: "assets/cap_throw.png",
    ironIdle: "assets/ironman_idle.png",
    ironAction: "assets/ironman_blast.png",
    hulkIdle: "assets/hulk_idle.png",
    hulkAction: "assets/hulk_smash.png",
  };

  function preloadPromoAssets() {
    for (const [k, src] of Object.entries(assetList)) {
      if (imgs[k]) continue;
      const im = new Image();
      im.src = src;
      imgs[k] = im;
    }
  }

  function readyImg(key) {
    const im = imgs[key];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function playPromoHit(freq = 120, endFreq = 45, dur = 0.22, gainVal = 0.09, type = "sawtooth") {
    if (muted) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch (_) {}
  }

  function drawCover(im, zoom = 1, panX = 0, panY = 0, alpha = 1) {
    if (!im) {
      ctx.fillStyle = "#0b0c0f";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const baseScale = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const s = baseScale * zoom;
    const dw = im.naturalWidth * s;
    const dh = im.naturalHeight * s;
    const dx = (W - dw) * 0.5 + panX;
    const dy = (H - dh) * 0.65 + panY;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, dx, dy, dw, dh);
    ctx.restore();
  }

  function easeOutCubic(x) {
    const c = Math.max(0, Math.min(1, x));
    return 1 - Math.pow(1 - c, 3);
  }

  function fmt(sec) {
    const s = Math.max(0, Math.min(DURATION, sec));
    const n = Math.floor(s);
    return `00:${String(n).padStart(2, "0")}`;
  }

  function drawLetterbox(h = 46) {
    ctx.fillStyle = "#08090c";
    ctx.fillRect(0, 0, W, h);
    ctx.fillRect(0, H - h, W, h);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(0, h, W, 1);
    ctx.fillRect(0, H - h - 1, W, 1);
  }

  function drawSparks(t, count = 26, color = "#fde047") {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const px = ((i * 197 + t * (90 + (i % 4) * 35)) % (W + 80)) - 40;
      const py = H - ((i * 131 + t * (110 + (i % 3) * 55)) % (H + 60));
      const a = 0.25 + 0.55 * Math.sin(t * 5 + i);
      ctx.globalAlpha = a;
      ctx.fillStyle = i % 3 === 0 ? "#ef4444" : i % 3 === 1 ? color : "#ffffff";
      const sz = i % 5 === 0 ? 4 : 2.5;
      ctx.fillRect(px, py, sz, sz);
    }
    ctx.restore();
  }

  function drawFlash(strength) {
    if (strength <= 0.01) return;
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, strength)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawSlamText(text, x, y, size, color, progress, subText = "", align = "center") {
    const p = easeOutCubic(progress);
    const scale = 1.45 - 0.45 * p;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, p * 1.4);
    ctx.textAlign = align;
    ctx.font = `900 ${size}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
    ctx.lineWidth = Math.max(4, size * 0.12);
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    if (subText) {
      ctx.font = `700 ${Math.round(size * 0.34)}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeText(subText, 0, size * 0.52);
      ctx.fillStyle = "#e2a238";
      ctx.fillText(subText, 0, size * 0.52);
    }
    ctx.restore();
  }

  // Scene 1: 0–5s Opening Title
  function renderScene1(t) {
    const p = t / 5;
    drawCover(readyImg("tower"), 1.08 + p * 0.12, -p * 32, 0);
    ctx.fillStyle = "rgba(8,9,13,0.48)";
    ctx.fillRect(0, 0, W, H);
    drawSparks(t, 34, "#fbbf24");

    // Crimson diagonal sweep bar
    if (t > 0.7) {
      const bp = easeOutCubic((t - 0.7) / 0.5);
      ctx.save();
      ctx.fillStyle = "rgba(214, 54, 56, 0.88)";
      ctx.fillRect(0, H * 0.5 - 78, W * bp, 5);
      ctx.fillRect(W * (1 - bp), H * 0.5 + 88, W * bp, 4);
      ctx.restore();
    }

    if (t > 0.9) {
      drawSlamText("漫威街頭格鬥", W / 2, H * 0.5 + 8, 92, "#ffffff", (t - 0.9) / 0.45);
    }
    if (t > 1.8) {
      drawSlamText("四大英雄 · 六大戰場 · 跨裝置即時連線", W / 2, H * 0.5 + 64, 28, "#f3c879", (t - 1.8) / 0.4);
    }
    drawFlash(t < 0.35 ? (1 - t / 0.35) * 0.65 : 0);
  }

  // Scene 2: 5–11s 4-Hero Spotlight (1.5s each)
  const HERO_CARDS = [
    { name: "蜘蛛人", role: "機動飛行型 · 二段跳滑翔 / 蛛絲減速", img: "spideyAction", bg: "tower", accent: "#ef4444", flip: false },
    { name: "美國隊長", role: "盾牌防禦型 · 強化盾防 / 迴旋飛盾", img: "capAction", bg: "harbor", accent: "#3b82f6", flip: true },
    { name: "鋼鐵人", role: "浮空砲擊型 · 噴射懸浮 / 集束光砲", img: "ironAction", bg: "helicarrier", accent: "#f59e0b", flip: false },
    { name: "浩克", role: "狂暴重裝型 · 伽瑪狂怒 / 震地超必殺", img: "hulkAction", bg: "wakanda", accent: "#22c55e", flip: true },
  ];

  function renderScene2(t) {
    const local = t - 5;
    const idx = Math.min(3, Math.floor(local / 1.5));
    const st = local - idx * 1.5;
    const h = HERO_CARDS[idx];
    const p = st / 1.5;

    drawCover(readyImg(h.bg), 1.15, (idx % 2 === 0 ? -1 : 1) * p * 44, 0);
    ctx.fillStyle = "rgba(8,9,13,0.62)";
    ctx.fillRect(0, 0, W, H);

    // Angled accent slash band
    ctx.save();
    ctx.fillStyle = h.accent;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    if (!h.flip) {
      ctx.moveTo(0, 0); ctx.lineTo(680, 0); ctx.lineTo(520, H); ctx.lineTo(0, H);
    } else {
      ctx.moveTo(600, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(760, H);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const im = readyImg(h.img);
    if (im) {
      const slide = easeOutCubic(st / 0.3);
      const drawH = 440;
      const drawW = (im.naturalWidth / im.naturalHeight) * drawH;
      const tx = h.flip ? 880 + (1 - slide) * 180 : 380 - (1 - slide) * 180;
      ctx.save();
      ctx.translate(tx, H * 0.54);
      if (h.flip) ctx.scale(-1, 1);
      ctx.shadowColor = h.accent;
      ctx.shadowBlur = 24;
      ctx.drawImage(im, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    const textX = h.flip ? 110 : 650;
    const align = "left";
    drawSlamText(`0${idx + 1} / ${h.name}`, textX, H * 0.48, 66, "#ffffff", st / 0.28, h.role, align);
    drawSparks(t, 18, h.accent);
    drawFlash(st < 0.14 ? (1 - st / 0.14) * 0.55 : 0);
  }

  // Scene 3: 11–18s 6-Stage Tour (~1.16s each)
  const STAGE_TOURS = [
    { key: "harbor", name: "港口碼頭", gimmick: "專屬機關：打爆補強木箱補血＋集氣" },
    { key: "tower", name: "大廈頂樓", gimmick: "專屬機關：搶佔反應爐充能區加速集氣" },
    { key: "helicarrier", name: "空天母艦", gimmick: "專屬機關：高空強風橫向推力＋延長滯空" },
    { key: "wakanda", name: "瓦干達廣場", gimmick: "專屬機關：汎合金動能震波轟飛浮空" },
    { key: "asgard", name: "阿斯嘉彩虹橋", gimmick: "專屬機關：雙道虹橋符文落雷重擊" },
    { key: "sanctum", name: "至聖所大廳", gimmick: "專屬機關：宇宙星雲雙向秘法傳送門" },
  ];

  function renderScene3(t) {
    const local = t - 11;
    const slot = 7 / STAGE_TOURS.length;
    const idx = Math.min(STAGE_TOURS.length - 1, Math.floor(local / slot));
    const st = local - idx * slot;
    const info = STAGE_TOURS[idx];
    const p = st / slot;

    drawCover(readyImg(info.key), 1.06 + p * 0.08, (idx % 2 === 0 ? 1 : -1) * (p - 0.5) * 48, 0);
    const scrim = ctx.createLinearGradient(0, H * 0.52, 0, H);
    scrim.addColorStop(0, "rgba(0,0,0,0)");
    scrim.addColorStop(1, "rgba(6,7,10,0.88)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, H * 0.52, W, H * 0.48);

    // Stage badge top-left
    ctx.save();
    ctx.fillStyle = "rgba(11,12,15,0.78)";
    ctx.fillRect(54, 72, 220, 34);
    ctx.fillStyle = "#e2a238";
    ctx.fillRect(54, 72, 4, 34);
    ctx.font = `700 16px "Noto Sans TC", sans-serif`;
    ctx.fillStyle = "#edeff3";
    ctx.fillText(`戰場 ${idx + 1} / 6`, 72, 95);
    ctx.restore();

    drawSlamText(info.name, W / 2, H - 148, 62, "#ffffff", st / 0.25, info.gimmick);
    drawFlash(st < 0.1 ? (1 - st / 0.1) * 0.45 : 0);
  }

  // Scene 4: 18–25s Hype Mechanics Showcase (Portal + Vibranium + Lightning)
  function renderScene4(t) {
    const local = t - 18;
    const sub = Math.floor(local / 2.33);
    if (sub === 0) {
      drawCover(readyImg("sanctum"), 1.05, 0, 0);
      ctx.fillStyle = "rgba(8,9,13,0.34)";
      ctx.fillRect(0, 0, W, H);
      // Animated twin cosmic Sling-Ring portals
      for (const [px, dir] of [[240, 1], [W - 240, -1]]) {
        const py = H * 0.62;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(px, py, 52, 86, 0, 0, Math.PI * 2);
        ctx.clip();
        const vg = ctx.createRadialGradient(px, py, 4, px, py, 88);
        vg.addColorStop(0, "#24124e");
        vg.addColorStop(0.6, "#080c24");
        vg.addColorStop(1, "#4a1b08");
        ctx.fillStyle = vg;
        ctx.fillRect(px - 60, py - 90, 120, 180);
        for (let a = 0; a < 3; a++) {
          ctx.strokeStyle = a === 0 ? "rgba(139,92,246,0.55)" : "rgba(56,189,248,0.4)";
          ctx.lineWidth = 10;
          ctx.beginPath();
          for (let k = 0; k <= 16; k++) {
            const f = k / 16;
            const ang = t * 2.2 * dir + a * 2.09 + f * 3.2 * dir;
            const sx = px + Math.cos(ang) * 44 * f;
            const sy = py + Math.sin(ang) * 74 * f;
            if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(px, py, 52, 86, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      drawSlamText("秘法傳送門瞬移繞背", W / 2, H * 0.24, 58, "#fde68a", (local % 2.33) / 0.25);
    } else if (sub === 1) {
      drawCover(readyImg("wakanda"), 1.08, 0, 0);
      const p = ((local - 2.33) % 2.33) / 2.33;
      const dg = ctx.createRadialGradient(W / 2, H * 0.78, 12, W / 2, H * 0.78, 180 + p * 300);
      dg.addColorStop(0, `rgba(255,255,255,${0.85 * (1 - p * 0.5)})`);
      dg.addColorStop(0.4, `rgba(192,132,252,${0.68 * (1 - p * 0.4)})`);
      dg.addColorStop(0.75, `rgba(45,212,191,${0.4 * (1 - p * 0.3)})`);
      dg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.78, 180 + p * 300, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      drawSlamText("汎合金動能震波轟飛", W / 2, H * 0.24, 58, "#e879f9", (local - 2.33) / 0.25);
    } else {
      drawCover(readyImg("asgard"), 1.06, 0, 0);
      for (const bx of [360, W - 360]) {
        const lg = ctx.createLinearGradient(bx - 60, 0, bx + 60, 0);
        lg.addColorStop(0, "rgba(56,189,248,0)");
        lg.addColorStop(0.5, "rgba(255,255,255,0.92)");
        lg.addColorStop(1, "rgba(253,224,71,0)");
        ctx.fillStyle = lg;
        ctx.fillRect(bx - 60, 0, 120, H * 0.8);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        for (let s = 1; s <= 8; s++) {
          ctx.lineTo(bx + (s === 8 ? 0 : Math.sin(t * 70 + s * 2.7 + bx) * 28), (H * 0.8 / 8) * s);
        }
        ctx.stroke();
      }
      drawSlamText("完美防禦 · 超必殺特寫 · 虹橋落雷", W / 2, H * 0.24, 50, "#7dd3fc", (local - 4.66) / 0.25);
    }
    drawSparks(t, 28, "#fde047");
  }

  // Scene 5: 25–30s 4-Hero Assemble Outro CTA
  function renderScene5(t) {
    const local = t - 25;
    drawCover(readyImg("tower"), 1.05 + (local / 5) * 0.05, 0, 0);
    ctx.fillStyle = "rgba(8,9,13,0.52)";
    ctx.fillRect(0, 0, W, H);

    const lineup = [
      { key: "hulkIdle", x: 250, h: 350, flip: false },
      { key: "spideyIdle", x: 475, h: 300, flip: false },
      { key: "capIdle", x: 805, h: 295, flip: true },
      { key: "ironIdle", x: 1030, h: 315, flip: true },
    ];
    for (const f of lineup) {
      const im = readyImg(f.key);
      if (!im) continue;
      const w = (im.naturalWidth / im.naturalHeight) * f.h;
      const slide = easeOutCubic(local / 0.55);
      ctx.save();
      ctx.globalAlpha = slide;
      ctx.translate(f.x, H - 104 - (1 - slide) * 40);
      if (f.flip) ctx.scale(-1, 1);
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 18;
      ctx.drawImage(im, -w / 2, -f.h, w, f.h);
      ctx.restore();
    }

    drawSlamText("漫威街頭格鬥", W / 2, 168, 78, "#ffffff", local / 0.35, "1P 電腦 / 2P 同機 / 4 碼房號連線");
    drawSparks(t, 36, "#fbbf24");
    drawFlash(local < 0.2 ? (1 - local / 0.2) * 0.55 : 0);
  }

  function renderFrame(t) {
    ctx.clearRect(0, 0, W, H);
    let sceneIdx = 0;
    if (t < 5) { sceneIdx = 0; renderScene1(t); }
    else if (t < 11) { sceneIdx = 1; renderScene2(t); }
    else if (t < 18) { sceneIdx = 2; renderScene3(t); }
    else if (t < 25) { sceneIdx = 3; renderScene4(t); }
    else { sceneIdx = 4; renderScene5(t); }

    if (sceneIdx !== lastScene) {
      lastScene = sceneIdx;
      playPromoHit(sceneIdx === 4 ? 220 : 140, 48, 0.28, 0.1, "sawtooth");
    }
    const beat = Math.floor(t * 2);
    if (beat !== lastBeat && !paused) {
      lastBeat = beat;
      playPromoHit(beat % 2 === 0 ? 92 : 138, 42, 0.09, 0.045, "triangle");
    }

    drawLetterbox(44);
    if (barFill) barFill.style.width = `${Math.min(100, (t / DURATION) * 100)}%`;
    if (timeLabel) timeLabel.textContent = `${fmt(t)} / 00:30`;
  }

  function tick(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (!paused) {
      elapsed += dt;
      if (elapsed >= DURATION) {
        elapsed = DURATION;
        renderFrame(elapsed);
        paused = true;
        if (btnPlayPause) btnPlayPause.textContent = "已播完 · 重播";
        return;
      }
    }
    renderFrame(elapsed);
    rafId = requestAnimationFrame(tick);
  }

  function openPromo() {
    if (!overlay) return;
    preloadPromoAssets();
    overlay.classList.remove("hidden");
    elapsed = 0;
    lastTs = 0;
    lastBeat = -1;
    lastScene = -1;
    paused = false;
    running = true;
    if (btnPlayPause) btnPlayPause.textContent = "暫停";
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function closePromo(enterMode = true) {
    running = false;
    cancelAnimationFrame(rafId);
    if (overlay) overlay.classList.add("hidden");
    if (enterMode && typeof window.showPregameScreen === "function") {
      window.showPregameScreen("mode");
    }
  }

  function init() {
    overlay = document.getElementById("promo-overlay");
    canvas = document.getElementById("promo-canvas");
    if (!overlay || !canvas) return;
    ctx = canvas.getContext("2d");
    barFill = document.getElementById("promo-bar-fill");
    timeLabel = document.getElementById("promo-time-label");
    btnPlayPause = document.getElementById("btn-promo-toggle");
    btnMute = document.getElementById("btn-promo-mute");
    btnClose = document.getElementById("btn-promo-close");
    btnReplay = document.getElementById("btn-promo-replay");

    const openBtns = document.querySelectorAll("[data-open-promo]");
    openBtns.forEach((b) => b.addEventListener("click", openPromo));

    if (btnPlayPause) {
      btnPlayPause.addEventListener("click", () => {
        if (elapsed >= DURATION) {
          openPromo();
          return;
        }
        paused = !paused;
        btnPlayPause.textContent = paused ? "繼續" : "暫停";
        lastTs = 0;
      });
    }
    if (btnReplay) {
      btnReplay.addEventListener("click", openPromo);
    }
    if (btnMute) {
      btnMute.addEventListener("click", () => {
        muted = !muted;
        btnMute.textContent = muted ? "靜音" : "音效：開";
      });
    }
    if (btnClose) {
      btnClose.addEventListener("click", () => closePromo(true));
    }

    const enterBtn = document.getElementById("btn-enter-game");
    if (enterBtn) {
      enterBtn.addEventListener("click", () => {
        if (typeof window.showPregameScreen === "function") {
          window.showPregameScreen("mode");
        }
      });
    }
  }

  window.openPromoTrailer = openPromo;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
