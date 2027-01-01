// ============================================================================
// 漫威街頭格鬥 — 30 秒電影級實機動態宣傳片引擎 v2.0 (promo.js)
// 特色：
// 1. 每個角色皆為多姿態即時動態演員（待機呼吸、奔跑傾身、起跳蓄力擠壓拉伸、連段換招、受擊浮空、殘影、噴射火焰、蛛絲擺盪、護盾光罩）
// 2. 2.5D 虛擬攝影機運鏡系統（升降搖臂 Crane、推軌特寫 Dolly Zoom、甩鏡轉場 Whip-Pan、荷蘭斜角 Dutch Roll、打擊頓幀慢動作 Hitstop/Bullet-Time、震屏）
// 3. 寫實環境光影細節（多層視差背景、地面鏡面倒影、探照燈光束、雨絲／火星／碎石物理粒子、鏡頭光暈、底片暗角）
// 4. 整合遊戲真實戰鬥 BGM (bgm_battle.mp3) ＋ 角色／播報員真實語音 ＋ 電影低頻撞擊音效，支援進度條點擊跳轉
// ============================================================================
(function () {
  const DURATION = 30.0;
  const W = 1280;
  const H = 720;
  const GROUND_Y = 585;

  let overlay, canvas, ctx, barFill, barTrack, timeLabel, shotLabelEl;
  let btnPlayPause, btnMute, btnClose, btnReplay;
  let rafId = 0;
  let running = false;
  let paused = false;
  let muted = false;
  let elapsed = 0;
  let lastTs = 0;

  // Audio state
  let audioCtx = null;
  let bgmAudio = null;
  const voiceCache = {};
  const firedCues = new Set();
  let lastBeat = -1;

  // Dynamic VFX particle pools (deterministic + reactive)
  let particles = [];
  let shockwaves = [];
  let slashArcs = [];
  let debris = [];
  let lastSimTime = 0;

  // Image assets (all 20 hero poses/projectiles/portraits + 6 stages)
  const imgs = {};
  const ASSET_MANIFEST = {
    // Stages
    harbor: "assets/stage_bg.png",
    tower: "assets/stage_tower.png",
    helicarrier: "assets/stage_helicarrier.png",
    wakanda: "assets/stage_wakanda.png",
    asgard: "assets/stage_asgard.png",
    sanctum: "assets/stage_sanctum.png",
    // Spider-Man
    spidey_idle: "assets/spidey_idle.png",
    spidey_punch: "assets/spidey_punch.png",
    spidey_kick: "assets/spidey_kick.png",
    spidey_web: "assets/spidey_web.png",
    spidey_hit: "assets/spidey_hit.png",
    web_blast: "assets/web_blast.png",
    portrait_spidey: "assets/portrait_spidey.png",
    // Captain America
    cap_idle: "assets/cap_idle.png",
    cap_punch: "assets/cap_punch.png",
    cap_bash: "assets/cap_bash.png",
    cap_throw: "assets/cap_throw.png",
    cap_hit: "assets/cap_hit.png",
    cap_shield: "assets/cap_shield_spin.png",
    portrait_cap: "assets/portrait_cap.png",
    // Iron Man
    iron_idle: "assets/ironman_idle.png",
    iron_punch: "assets/ironman_punch.png",
    iron_blast: "assets/ironman_blast.png",
    iron_hit: "assets/ironman_hit.png",
    portrait_iron: "assets/portrait_ironman.png",
    // Hulk
    hulk_idle: "assets/hulk_idle.png",
    hulk_punch: "assets/hulk_punch.png",
    hulk_smash: "assets/hulk_smash.png",
    hulk_hit: "assets/hulk_hit.png",
    portrait_hulk: "assets/portrait_hulk.png",
  };

  const VOICE_MANIFEST = {
    round1: "assets/audio/announcer_round1.wav",
    ko: "assets/audio/announcer_ko.wav",
    spidey_kick: "assets/audio/spidey_kick.wav",
    spidey_web: "assets/audio/spidey_web.wav",
    spidey_super: "assets/audio/spidey_super.wav",
    cap_throw: "assets/audio/cap_throw.wav",
    cap_bash: "assets/audio/cap_bash.wav",
    cap_super: "assets/audio/cap_super.wav",
    iron_repulsor: "assets/audio/ironman_repulsor.wav",
    iron_super: "assets/audio/ironman_super.wav",
    hulk_smash: "assets/audio/hulk_smash.wav",
    hulk_super: "assets/audio/hulk_super.wav",
  };

  const HERO_STYLE = {
    spidey: { baseH: 235, idleKey: "spidey_idle", glow: "#ef4444", reflectAlpha: 0.2 },
    cap: { baseH: 232, idleKey: "cap_idle", glow: "#3b82f6", reflectAlpha: 0.2 },
    iron: { baseH: 242, idleKey: "iron_idle", glow: "#38bdf8", reflectAlpha: 0.22 },
    hulk: { baseH: 286, idleKey: "hulk_idle", glow: "#22c55e", reflectAlpha: 0.22 },
  };

  function preloadAssets() {
    for (const [k, src] of Object.entries(ASSET_MANIFEST)) {
      if (imgs[k]) continue;
      const im = new Image();
      im.src = src;
      imgs[k] = im;
    }
    for (const [k, src] of Object.entries(VOICE_MANIFEST)) {
      if (voiceCache[k]) continue;
      const a = new Audio(src);
      a.preload = "auto";
      a.volume = 0.65;
      voiceCache[k] = a;
    }
    if (!bgmAudio) {
      bgmAudio = new Audio("assets/audio/bgm_battle.mp3");
      bgmAudio.preload = "auto";
      bgmAudio.loop = true;
      bgmAudio.volume = 0.42;
    }
  }

  function getImg(key) {
    const im = imgs[key];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  // ---------------- Math & Easing Helpers ----------------
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }
  function easeOutCubic(t) { const c = clamp(t, 0, 1); return 1 - Math.pow(1 - c, 3); }
  function easeInOutCubic(t) {
    const c = clamp(t, 0, 1);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }
  function easeOutBack(t) {
    const c = clamp(t, 0, 1);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
  }
  function fmtTime(sec) {
    const s = clamp(sec, 0, DURATION);
    return `00:${String(Math.floor(s)).padStart(2, "0")}`;
  }

  // ---------------- Audio Engine (Real BGM + Voices + Cinematic Foley) ----------------
  function ensureAudioCtx() {
    if (muted) return null;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playSynth(freq, endFreq, dur, gainVal, type = "sawtooth") {
    const ac = ensureAudioCtx();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), t + dur);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch (_) {}
  }

  function playNoiseBurst(dur = 0.18, gainVal = 0.08, highpass = 600) {
    const ac = ensureAudioCtx();
    if (!ac) return;
    try {
      const bufSize = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.8);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = highpass;
      const g = ac.createGain();
      g.gain.value = gainVal;
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start();
    } catch (_) {}
  }

  function playVoice(key) {
    if (muted) return;
    const v = voiceCache[key];
    if (!v) return;
    try {
      v.currentTime = 0;
      v.volume = 0.72;
      v.play().catch(() => {});
    } catch (_) {}
  }

  function syncBgmPlayback() {
    if (!bgmAudio) return;
    if (running && !paused && !muted) {
      bgmAudio.volume = 0.4;
      if (bgmAudio.paused) bgmAudio.play().catch(() => {});
    } else {
      bgmAudio.pause();
    }
  }

  // ---------------- VFX Spawners & Simulator ----------------
  function resetVfx() {
    particles = [];
    shockwaves = [];
    slashArcs = [];
    debris = [];
  }

  function spawnHitBurst(x, y, color = "#fde047", count = 22, speed = 420) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const sp = speed * (0.45 + Math.random() * 0.75);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        size: 3 + Math.random() * 4.5,
        life: 0.28 + Math.random() * 0.26,
        maxLife: 0.52,
        color: i % 3 === 0 ? "#ffffff" : color,
        gravity: 680,
      });
    }
    shockwaves.push({ x, y, r: 16, maxR: 135, life: 0.32, maxLife: 0.32, color, width: 6 });
  }

  function spawnGroundDebris(x, y, color = "#a8a29e", count = 14) {
    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      debris.push({
        x: x + (Math.random() - 0.5) * 90,
        y: y - 4,
        vx: dir * (90 + Math.random() * 340),
        vy: -260 - Math.random() * 380,
        rot: Math.random() * 6.28,
        vrot: (Math.random() - 0.5) * 14,
        size: 6 + Math.random() * 9,
        life: 0.75 + Math.random() * 0.35,
        maxLife: 1.1,
        color,
      });
    }
  }

  function spawnSlash(x, y, facing, color = "#fde047", radius = 78, startA = -1.1, endA = 1.0) {
    slashArcs.push({ x, y, facing, color, radius, startA, endA, life: 0.2, maxLife: 0.2 });
  }

  function stepVfx(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 0) * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) shockwaves.splice(i, 1);
    }
    for (let i = slashArcs.length - 1; i >= 0; i--) {
      slashArcs[i].life -= dt;
      if (slashArcs[i].life <= 0) slashArcs.splice(i, 1);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 980 * dt;
      d.rot += d.vrot * dt;
      if (d.y > GROUND_Y + 4) {
        d.y = GROUND_Y + 4;
        d.vy *= -0.35;
        d.vx *= 0.7;
      }
      d.life -= dt;
      if (d.life <= 0) debris.splice(i, 1);
    }
  }

  function cueOnce(id, t, triggerTime, fn) {
    if (t >= triggerTime && !firedCues.has(id)) {
      firedCues.add(id);
      fn();
    }
  }

  // ---------------- 2.5D Virtual Camera & World Renderer ----------------
  function withCamera(cam, drawFn) {
    ctx.save();
    const shakeX = (cam.shake || 0) * Math.sin(elapsed * 95) * 0.8;
    const shakeY = (cam.shake || 0) * Math.cos(elapsed * 113) * 0.8;
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    if (cam.roll) ctx.rotate((cam.roll * Math.PI) / 180);
    const z = cam.zoom || 1;
    ctx.scale(z, z);
    ctx.translate(-(cam.x ?? W / 2), -(cam.y ?? H / 2));
    drawFn();
    ctx.restore();
  }

  function drawStageParallax(stageKey, cam, opts = {}) {
    const im = getImg(stageKey);
    if (!im) {
      ctx.fillStyle = "#0b0d13";
      ctx.fillRect(-300, -300, W + 600, H + 600);
      return;
    }
    //Generous overscan anchored past canvas bottom so camera zoom/pan/roll NEVER exposes a dark gap
    const overscan = 1.30;
    const baseScale = Math.max(W / im.naturalWidth, H / im.naturalHeight) * overscan;
    const dw = im.naturalWidth * baseScale;
    const dh = im.naturalHeight * baseScale;
    const parallaxX = ((cam.x ?? W / 2) - W / 2) * 0.22;
    const parallaxY = ((cam.y ?? H / 2) - H / 2) * 0.14;
    const dx = (W - dw) * 0.5 + parallaxX;
    const dy = (H + 96 - dh) + parallaxY;

    ctx.save();
    if (opts.dim) {
      ctx.drawImage(im, dx, dy, dw, dh);
      ctx.fillStyle = `rgba(6, 8, 14, ${opts.dim})`;
      ctx.fillRect(dx, dy, dw, dh);
    } else {
      ctx.drawImage(im, dx, dy, dw, dh);
    }

    // Volumetric searchlights / sunbeams depending on stage mood
    if (stageKey === "tower" || stageKey === "harbor") {
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 2; i++) {
        const bx = 340 + i * 580 + Math.sin(elapsed * 0.7 + i * 2) * 110;
        const beam = ctx.createLinearGradient(bx, dy + 40, bx + 160, GROUND_Y);
        beam.addColorStop(0, "rgba(125, 211, 252, 0.13)");
        beam.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(bx - 120, GROUND_Y);
        ctx.lineTo(bx + 45, dy + 40);
        ctx.lineTo(bx + 115, dy + 40);
        ctx.lineTo(bx + 210, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
    } else if (stageKey === "wakanda") {
      ctx.globalCompositeOperation = "screen";
      const sun = ctx.createRadialGradient(980, 110, 10, 980, 110, 560);
      sun.addColorStop(0, "rgba(254, 240, 138, 0.28)");
      sun.addColorStop(0.5, "rgba(251, 191, 36, 0.1)");
      sun.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, H);
    } else if (stageKey === "sanctum") {
      ctx.globalCompositeOperation = "screen";
      const ray = ctx.createLinearGradient(W / 2, 70, W / 2, GROUND_Y);
      ray.addColorStop(0, "rgba(251, 191, 36, 0.18)");
      ray.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 150, 80);
      ctx.lineTo(W / 2 + 150, 80);
      ctx.lineTo(W / 2 + 340, GROUND_Y);
      ctx.lineTo(W / 2 - 340, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Dynamic Animated Hero Actor Renderer (squash/stretch, breathing, stride, reflection, shadow, afterimages, thrusters, aura)
  function drawDynamicActor(actor) {
    const style = HERO_STYLE[actor.hero] || HERO_STYLE.spidey;
    const poseImg = getImg(actor.pose) || getImg(style.idleKey);
    const idleImg = getImg(style.idleKey) || poseImg;
    if (!poseImg || !idleImg) return;

    const unitScale = (actor.scale || 1) * (style.baseH / idleImg.naturalHeight);
    const drawW = poseImg.naturalWidth * unitScale;
    const drawH = poseImg.naturalHeight * unitScale;
    const x = actor.x;
    const y = actor.y;
    const facing = actor.facing || 1;

    // Live procedural motion: breathing, running bob, squash & stretch
    let bobY = 0;
    let sx = actor.squashX || 1;
    let sy = actor.squashY || 1;
    let tilt = actor.tilt || 0;

    if (actor.motion === "idle") {
      const br = Math.sin(elapsed * 6.2 + (actor.phase || 0));
      bobY = br * 3;
      sy *= 1 + br * 0.016;
      sx *= 1 - br * 0.01;
    } else if (actor.motion === "run") {
      const stride = Math.sin(elapsed * 18 + (actor.phase || 0));
      bobY = -Math.abs(stride) * 11;
      tilt += facing * 0.09 + stride * 0.03;
      sx *= 1.03;
      sy *= 0.97;
    } else if (actor.motion === "hover") {
      bobY = Math.sin(elapsed * 7.5 + (actor.phase || 0)) * 7;
    }

    // 1. Subtle wet/polished floor reflection (adds instant grounded realism!)
    if (actor.reflect !== false && y >= GROUND_Y - 190) {
      const airFade = clamp(1 - (GROUND_Y - y) / 200, 0, 1);
      ctx.save();
      ctx.globalAlpha = style.reflectAlpha * airFade;
      ctx.translate(x, GROUND_Y + (GROUND_Y - y) * 0.25 + 6);
      ctx.scale(facing * sx, -0.34 * sy);
      ctx.filter = "blur(1.5px)";
      ctx.drawImage(poseImg, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    }

    // 2. Contact ground shadow (scales realistically with altitude)
    const altitude = Math.max(0, GROUND_Y - y);
    const shadowRatio = clamp(1 - altitude / 380, 0.28, 1);
    ctx.save();
    const shGrad = ctx.createRadialGradient(x, GROUND_Y + 4, 4, x, GROUND_Y + 4, 68 * shadowRatio);
    shGrad.addColorStop(0, `rgba(0, 0, 0, ${0.58 * shadowRatio})`);
    shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 4, 68 * shadowRatio, 15 * shadowRatio, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Motion Afterimages (for dashes, supers, combos)
    if (actor.ghosts && actor.ghosts > 0) {
      const vx = actor.ghostDx || -facing * 26;
      const vy = actor.ghostDy || 0;
      for (let g = actor.ghosts; g >= 1; g--) {
        ctx.save();
        ctx.globalAlpha = (0.34 / g);
        ctx.translate(x + vx * g, y + vy * g + bobY);
        ctx.rotate(tilt);
        ctx.scale(facing * sx, sy);
        ctx.shadowColor = actor.aura || style.glow;
        ctx.shadowBlur = 14;
        ctx.drawImage(poseImg, -drawW / 2, -drawH, drawW, drawH);
        ctx.restore();
      }
    }

    // 4. Spider-Man Web-Swing Line (if swinging from ceiling/skyscraper)
    if (actor.webAnchor) {
      ctx.save();
      ctx.strokeStyle = "rgba(241, 245, 249, 0.92)";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(x + facing * 18, y - drawH * 0.72);
      ctx.lineTo(actor.webAnchor.x, actor.webAnchor.y);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Main Character Body + Rim Glow + Thrusters
    ctx.save();
    ctx.translate(x, y + bobY);
    ctx.rotate(tilt);
    ctx.scale(facing * sx, sy);

    // Iron Man dynamic flickering jet thruster flames!
    if (actor.thrusters) {
      const flameLen = 30 + Math.sin(elapsed * 55) * 10;
      for (const bx of [-26, 20]) {
        const fg = ctx.createLinearGradient(bx, -6, bx, flameLen);
        fg.addColorStop(0, "#ffffff");
        fg.addColorStop(0.35, "#38bdf8");
        fg.addColorStop(0.75, "rgba(251, 191, 36, 0.7)");
        fg.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(bx - 9, -6);
        ctx.lineTo(bx + 9, -6);
        ctx.lineTo(bx, flameLen);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (actor.aura || actor.hitFlash) {
      ctx.shadowColor = actor.hitFlash ? "#ffffff" : actor.aura;
      ctx.shadowBlur = actor.hitFlash ? 28 : 22;
    }

    if (actor.hitFlash) {
      ctx.filter = "brightness(2.1) contrast(1.15)";
    }
    ctx.drawImage(poseImg, -drawW / 2, -drawH, drawW, drawH);
    ctx.filter = "none";

    // Perfect Guard / Energy Shield Dome
    if (actor.guardDome) {
      ctx.save();
      const pulse = 0.85 + Math.sin(elapsed * 30) * 0.15;
      const sg = ctx.createRadialGradient(34, -drawH * 0.52, 12, 34, -drawH * 0.52, 102);
      sg.addColorStop(0, "rgba(255, 255, 255, 0.15)");
      sg.addColorStop(0.65, "rgba(59, 130, 246, 0.32)");
      sg.addColorStop(1, "rgba(147, 197, 253, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(30, -drawH * 0.52, 98, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.fill();

      ctx.strokeStyle = `rgba(147, 197, 253, ${pulse})`;
      ctx.lineWidth = 5;
      ctx.shadowColor = "#60a5fa";
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(30, -drawH * 0.52, 92, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawWorldVfx() {
    // Ground debris chunks
    for (const d of debris) {
      const a = clamp(d.life / d.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size * 0.72);
      ctx.restore();
    }

    // Shockwave rings
    for (const s of shockwaves) {
      const p = 1 - s.life / s.maxLife;
      const r = lerp(s.r, s.maxR, easeOutCubic(p));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.5, s.width * (1 - p));
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Kinetic attack slash arcs
    for (const sl of slashArcs) {
      const a = clamp(sl.life / sl.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(sl.x, sl.y);
      ctx.scale(sl.facing, 1);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = 8 * a;
      ctx.shadowColor = sl.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius, sl.startA, sl.endA);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3 * a;
      ctx.stroke();
      ctx.restore();
    }

    // Directional hitsparks
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.translate(p.x, p.y);
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.fillRect(-p.size * 1.6, -p.size * 0.45, p.size * 3.2, p.size * 0.9);
      ctx.restore();
    }
  }

  // Ambient weather overlay (rain streaks or embers)
  function drawAmbientWeather(kind, t) {
    ctx.save();
    if (kind === "rain") {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.24)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 55; i++) {
        const rx = ((i * 173 - t * 380) % (W + 160) + (W + 160)) % (W + 160) - 80;
        const ry = ((i * 137 + t * 960) % (H + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 12, ry + 34);
        ctx.stroke();
      }
    } else if (kind === "embers") {
      for (let i = 0; i < 36; i++) {
        const ex = ((i * 199 + Math.sin(t * 1.6 + i) * 45 + t * 65) % (W + 80)) - 40;
        const ey = H - ((i * 149 + t * (95 + (i % 4) * 35)) % (H + 60));
        const a = 0.3 + 0.55 * Math.sin(t * 5 + i);
        ctx.globalAlpha = a;
        ctx.fillStyle = i % 3 === 0 ? "#fb923c" : i % 2 === 0 ? "#fde047" : "#ffffff";
        const sz = i % 5 === 0 ? 4.2 : 2.4;
        ctx.beginPath();
        ctx.arc(ex, ey, sz * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSpeedLines(alpha = 0.35, color = "#ffffff") {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.strokeStyle = color;
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + Math.sin(elapsed * 20 + i) * 0.04;
      const r0 = 260 + (i % 4) * 45;
      const r1 = 760;
      ctx.globalAlpha = alpha * (0.35 + (i % 3) * 0.25);
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCosmicPortal(px, py, rx, ry, spinDir, t) {
    // Floor reflection
    const fg = ctx.createRadialGradient(px, GROUND_Y + 3, 4, px, GROUND_Y + 3, rx * 1.6);
    fg.addColorStop(0, "rgba(251, 146, 60, 0.5)");
    fg.addColorStop(0.55, "rgba(139, 92, 246, 0.18)");
    fg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(px, GROUND_Y + 3, rx * 1.6, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Clipped galaxy interior
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py, rx - 2, ry - 2, 0, 0, Math.PI * 2);
    ctx.clip();

    const vg = ctx.createRadialGradient(px, py, 3, px, py, ry);
    vg.addColorStop(0, "#271458");
    vg.addColorStop(0.45, "#0d1333");
    vg.addColorStop(0.78, "#050716");
    vg.addColorStop(1, "#431807");
    ctx.fillStyle = vg;
    ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);

    for (let arm = 0; arm < 3; arm++) {
      const base = t * 2.1 * spinDir + (arm * Math.PI * 2) / 3;
      ctx.strokeStyle = arm === 0 ? "rgba(167, 139, 250, 0.45)" : arm === 1 ? "rgba(56, 189, 248, 0.35)" : "rgba(251, 191, 36, 0.28)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) {
        const f = k / 16;
        const a = base + f * 3.2 * spinDir;
        const sx = px + Math.cos(a) * rx * 0.86 * f;
        const sy = py + Math.sin(a) * ry * 0.86 * f;
        if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    for (let s = 0; s < 20; s++) {
      const a = s * 2.399 + t * 0.5 * spinDir;
      const d = 0.15 + ((s * 0.19) % 0.78);
      const sx = px + Math.cos(a) * rx * d;
      const sy = py + Math.sin(a) * ry * d;
      ctx.fillStyle = s % 3 === 0 ? "#7dd3fc" : "#ffffff";
      ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    }
    ctx.restore();

    // Blazing Sling-Ring sparks
    ctx.strokeStyle = "rgba(234, 88, 12, 0.45)";
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    for (let k = 0; k < 22; k++) {
      const a = t * 4.2 * spinDir + (k * Math.PI * 2) / 22;
      const spX = px + Math.cos(a) * rx;
      const spY = py + Math.sin(a) * ry;
      const tx = -Math.sin(a) * spinDir;
      const ty = Math.cos(a) * spinDir;
      const len = 10 + (k % 3) * 8;
      ctx.strokeStyle = k % 2 === 0 ? "#fde047" : "#fb923c";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(spX, spY);
      ctx.lineTo(spX + tx * len + Math.cos(a) * 5, spY + ty * len + Math.sin(a) * 5);
      ctx.stroke();
    }
  }

  // Broadcast Cinema Caption & Title Renderer
  function drawCinematicCaption(kicker, title, x, y, align = "left", enterP = 1, accent = "#d63638") {
    const p = easeOutCubic(enterP);
    ctx.save();
    ctx.globalAlpha = p;
    const slideX = (1 - p) * (align === "right" ? 42 : align === "center" ? 0 : -42);
    ctx.translate(x + slideX, y);
    ctx.textAlign = align;

    if (kicker) {
      ctx.font = `800 14px Consolas, "Noto Sans TC", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
      ctx.strokeText(kicker, 0, -50);
      ctx.fillStyle = "#f6cf7f";
      ctx.fillText(kicker, 0, -50);
    }

    ctx.font = `900 44px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.88)";
    ctx.strokeText(title, 0, 0);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(title, 0, 0);

    // Sharp underline accent bar
    const barW = 130 * p;
    const bx = align === "center" ? -barW / 2 : align === "right" ? -barW : 0;
    ctx.fillStyle = accent;
    ctx.fillRect(bx, 12, barW, 4);
    ctx.restore();
  }

  function drawCinemaFrameOverlay(shotCode, flashAlpha = 0, letterboxH = 48) {
    // Subtle lens vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.52)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${clamp(flashAlpha, 0, 0.9)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Widescreen 2.39:1 Anamorphic Cinema Bars
    ctx.fillStyle = "#06070a";
    ctx.fillRect(0, 0, W, letterboxH);
    ctx.fillRect(0, H - letterboxH, W, letterboxH);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(0, letterboxH, W, 1);
    ctx.fillRect(0, H - letterboxH - 1, W, 1);

    // Subtle camera viewfinder telemetry inside top/bottom letterbox (zero clutter on action!)
    ctx.save();
    ctx.font = `700 11.5px Consolas, "Courier New", monospace`;
    ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
    ctx.textAlign = "left";
    // Blinking REC dot
    if (Math.floor(elapsed * 2.5) % 2 === 0) {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(34, letterboxH / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
    ctx.fillText(`REC · MARVEL STREET FIGHTER · ${shotCode}`, 46, letterboxH / 2 + 4);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
    ctx.fillText(`2.5D CINEMA CAM · 60FPS · TC ${fmtTime(elapsed)}:00`, W - 28, letterboxH / 2 + 4);
    ctx.restore();
  }

  // ==========================================================================
  // 8-SHOT DIRECTOR'S CUT CHOREOGRAPHY (00.0s -> 30.0s)
  // ==========================================================================

  // SHOT 1 (0.0 – 3.3s): Crane-Down Rainy Rooftop Standoff
  function renderShot1(t) {
    const p = t / 3.3;
    const cam = {
      x: lerp(640, 640, p),
      y: lerp(250, 465, easeInOutCubic(Math.min(1, t / 2.2))),
      zoom: lerp(1.24, 1.06, easeOutCubic(p)),
      roll: lerp(-1.2, 0, easeOutCubic(p)),
      shake: t > 2.25 && t < 2.55 ? 7 : 0,
    };

    cueOnce("s1_round", t, 0.25, () => playVoice("round1"));
    cueOnce("s1_clash", t, 2.25, () => {
      playSynth(150, 40, 0.35, 0.12, "sawtooth");
      spawnHitBurst(640, 480, "#fbbf24", 26, 460);
    });

    withCamera(cam, () => {
      drawStageParallax("tower", cam, { dim: 0.14 });
      const walkP = easeOutCubic(Math.min(1, t / 1.9));
      const clashP = t > 1.9 ? easeOutCubic((t - 1.9) / 0.38) : 0;

      // Spider-Man walks in, crouches, then lunges into punch clash!
      drawDynamicActor({
        hero: "spidey",
        pose: t < 1.85 ? "spidey_idle" : "spidey_punch",
        motion: t < 1.85 ? "run" : "attack",
        x: lerp(260, 520, walkP) + clashP * 58,
        y: GROUND_Y - (t > 1.85 && t < 2.25 ? Math.sin(((t - 1.85) / 0.4) * Math.PI) * 32 : 0),
        facing: 1,
        ghosts: t > 1.9 ? 3 : 0,
        aura: t > 1.9 ? "#ef4444" : null,
      });

      // Captain America strides in from right & meets punch with shield bash!
      drawDynamicActor({
        hero: "cap",
        pose: t < 1.85 ? "cap_idle" : "cap_bash",
        motion: t < 1.85 ? "run" : "attack",
        x: lerp(1020, 760, walkP) - clashP * 58,
        y: GROUND_Y,
        facing: -1,
        ghosts: t > 1.9 ? 3 : 0,
        aura: t > 1.9 ? "#3b82f6" : null,
      });

      drawWorldVfx();
    });

    drawAmbientWeather("rain", t);
    if (t > 2.22) drawSpeedLines(clamp(1 - (t - 2.22) / 0.5, 0, 1) * 0.42, "#fde047");

    // Heroic Opening Title Lockup
    if (t > 0.55) {
      const tp = easeOutBack(Math.min(1, (t - 0.55) / 0.45));
      ctx.save();
      ctx.translate(W / 2, 168);
      ctx.scale(tp, tp);
      ctx.textAlign = "center";
      ctx.font = `900 76px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.lineWidth = 12;
      ctx.strokeStyle = "rgba(0,0,0,0.9)";
      ctx.strokeText("漫威街頭格鬥", 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("漫威街頭格鬥", 0, 0);

      ctx.font = `800 20px "Noto Sans TC", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeText("實機動態對決 · 六大機關戰場 · 跨裝置即時連線", 0, 42);
      ctx.fillStyle = "#f3c879";
      ctx.fillText("實機動態對決 · 六大機關戰場 · 跨裝置即時連線", 0, 42);
      ctx.restore();
    }

    const flash = t < 0.25 ? (1 - t / 0.25) * 0.7 : (t > 2.24 && t < 2.42 ? 0.55 : 0);
    drawCinemaFrameOverlay("SHOT 01 / CRANE DOWN · ROOFTOP STANDOFF", flash);
  }

  // SHOT 2 (3.3 – 7.2s): Spider-Man Web-Swing Dive Kick -> Cap Slow-Mo Perfect Guard -> Spinning Shield Counter!
  function renderShot2(t) {
    const lt = t - 3.3; // 0..3.9s
    // Sub-beats:
    // 0.0 - 1.35: Spidey fires web & pendulum-swings high across the rooftop into diving kick! Camera tracks up & tilts!
    // 1.35 - 1.95: SLOW-MO PERFECT GUARD IMPACT! Camera zooms tight (1.42x) on Cap's glowing blue shield dome!
    // 1.95 - 3.90: Cap hurls spinning boomerang shield + dashes into Star Justice Bash hitting Spidey!

    cueOnce("s2_web", lt, 0.08, () => playVoice("spidey_web"));
    cueOnce("s2_kick", lt, 0.75, () => playVoice("spidey_kick"));
    cueOnce("s2_parry", lt, 1.35, () => {
      playSynth(920, 1420, 0.24, 0.12, "triangle");
      spawnHitBurst(775, 470, "#60a5fa", 32, 520);
    });
    cueOnce("s2_throw", lt, 2.05, () => playVoice("cap_throw"));
    cueOnce("s2_hit", lt, 2.85, () => {
      playVoice("cap_bash");
      playSynth(130, 42, 0.3, 0.14, "sawtooth");
      spawnHitBurst(430, 455, "#fde047", 30, 520);
      spawnSlash(455, 465, -1, "#60a5fa", 96, -1.2, 1.1);
    });

    let camX = 640, camY = 445, zoom = 1.14, roll = 0, shake = 0;
    if (lt < 1.35) {
      const p = lt / 1.35;
      camX = lerp(520, 740, easeInOutCubic(p));
      camY = lerp(420, 390, Math.sin(p * Math.PI));
      zoom = lerp(1.12, 1.28, p);
      roll = lerp(-2.4, 1.6, p);
    } else if (lt < 1.95) {
      const p = (lt - 1.35) / 0.6;
      camX = 760;
      camY = 455;
      zoom = lerp(1.46, 1.36, easeOutCubic(p));
      roll = 2.2 * (1 - p);
      shake = (1 - p) * 10;
    } else {
      const p = (lt - 1.95) / 1.95;
      camX = lerp(740, 470, easeOutCubic(Math.min(1, p * 1.4)));
      camY = 455;
      zoom = lt > 2.82 && lt < 3.25 ? 1.38 : 1.18;
      roll = lt > 2.82 ? -1.8 : 0;
      shake = lt > 2.82 && lt < 3.15 ? 13 : 0;
    }

    const cam = { x: camX, y: camY, zoom, roll, shake };

    withCamera(cam, () => {
      drawStageParallax("tower", cam);

      // Compute Spider-Man position & pose
      let spX, spY, spPose = "spidey_kick", spFacing = 1, spAnchor = null, spHit = false, spTilt = 0;
      if (lt < 0.45) {
        spPose = "spidey_web";
        spX = lerp(350, 410, lt / 0.45);
        spY = GROUND_Y - easeOutCubic(lt / 0.45) * 95;
      } else if (lt < 1.35) {
        const sp = (lt - 0.45) / 0.9;
        spPose = "spidey_kick";
        spX = lerp(410, 715, easeInOutCubic(sp));
        spY = GROUND_Y - 210 * Math.sin(sp * Math.PI * 0.85) - 45;
        spTilt = 0.28;
        spAnchor = { x: 650, y: 40 };
      } else if (lt < 2.82) {
        // Recoils back gracefully from Cap's Perfect Guard
        const rp = clamp((lt - 1.35) / 0.85, 0, 1);
        spPose = rp < 0.45 ? "spidey_kick" : "spidey_idle";
        spX = lerp(705, 430, easeOutCubic(rp));
        spY = GROUND_Y - Math.sin(rp * Math.PI) * 115;
      } else {
        // Launched by Cap's shield + bash combo!
        const hp = clamp((lt - 2.82) / 0.95, 0, 1);
        spPose = "spidey_hit";
        spX = lerp(430, 255, easeOutCubic(hp));
        spY = GROUND_Y - Math.sin(hp * Math.PI * 0.88) * 135;
        spHit = lt < 3.04;
        spTilt = -0.32 * hp;
      }

      // Web projectile flying during 0.12 - 0.75s
      if (lt > 0.12 && lt < 0.78) {
        const wp = (lt - 0.12) / 0.66;
        const wImg = getImg("web_blast");
        if (wImg) {
          ctx.save();
          ctx.translate(lerp(430, 780, wp), lerp(470, 485, wp));
          ctx.drawImage(wImg, -58, -30, 116, 60);
          ctx.restore();
        }
      }

      // Captain America position & pose
      let capX = 815, capPose = "cap_idle", capGuard = false, capGhosts = 0;
      if (lt < 1.32) {
        capPose = "cap_idle";
      } else if (lt < 1.95) {
        capPose = "cap_idle";
        capGuard = true;
      } else if (lt < 2.62) {
        capPose = "cap_throw";
        capX = 800;
      } else {
        const dp = clamp((lt - 2.62) / 0.32, 0, 1);
        capPose = "cap_bash";
        capX = lerp(800, 505, easeOutCubic(dp));
        capGhosts = 4;
      }

      // Spinning Vibranium Shield projectile (2.05s -> 3.4s boomerang!)
      if (lt > 2.05 && lt < 3.45) {
        const sp = (lt - 2.05) / 1.4;
        const shImg = getImg("cap_shield");
        const sx = sp < 0.58 ? lerp(760, 415, sp / 0.58) : lerp(415, 660, (sp - 0.58) / 0.42);
        const sy = 475 - Math.sin(sp * Math.PI) * 28;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(lt * 26);
        ctx.shadowColor = "#60a5fa";
        ctx.shadowBlur = 18;
        if (shImg) {
          ctx.drawImage(shImg, -38, -38, 76, 76);
        } else {
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 8;
          ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }

      drawDynamicActor({
        hero: "spidey",
        pose: spPose,
        motion: lt < 1.35 ? "attack" : "idle",
        x: spX,
        y: spY,
        facing: spFacing,
        tilt: spTilt,
        webAnchor: spAnchor,
        ghosts: lt > 0.45 && lt < 1.35 ? 3 : 0,
        hitFlash: spHit,
        aura: "#ef4444",
      });

      drawDynamicActor({
        hero: "cap",
        pose: capPose,
        motion: capGhosts ? "attack" : "idle",
        x: capX,
        y: GROUND_Y,
        facing: -1,
        guardDome: capGuard,
        ghosts: capGhosts,
        ghostDx: 34,
        aura: "#60a5fa",
      });

      drawWorldVfx();
    });

    drawAmbientWeather("rain", t);
    if (lt > 1.35 && lt < 1.92) drawSpeedLines(0.45, "#93c5fd");

    if (lt < 1.35) {
      drawCinematicCaption("SPIDER-MAN · 機動擺盪空襲", "蛛絲擺盪 ＋ 飛躍蜘蛛踢", 76, H - 96, "left", lt / 0.3, "#ef4444");
    } else {
      drawCinematicCaption("CAPTAIN AMERICA · 瞬防反擊系統", "完美防禦彈反 ＋ 迴旋飛盾連段", W - 76, H - 96, "right", (lt - 1.35) / 0.3, "#3b82f6");
    }

    const flash = (lt > 1.34 && lt < 1.46) ? 0.55 : (lt > 2.82 && lt < 2.94 ? 0.48 : 0);
    drawCinemaFrameOverlay("SHOT 02 / TRACKING & SLOW-MO PARRY", flash);
  }

  // SHOT 3 (7.2 – 11.4s): Wakanda Sunlit Clash — Iron Man Thruster Strafing vs Hulk Meteor Ground-Slam + Vibranium Blast!
  function renderShot3(t) {
    const lt = t - 7.2; // 0..4.2s
    // 0.0 - 1.7: Iron Man hovers with flickering boot thrusters, firing twin cyan repulsor bolts at charging Hulk!
    // 1.7 - 2.65: Hulk leaps high toward the golden Wakanda sun! Camera tilts UP following Hulk!
    // 2.65 - 4.2: METEOR SLAM + VIBRANIUM SHOCKWAVE DOME! Floor cracks, rock debris flies, Iron Man launched skyward!

    cueOnce("s3_rep", lt, 0.25, () => playVoice("iron_repulsor"));
    cueOnce("s3_rep2", lt, 0.85, () => playSynth(680, 220, 0.18, 0.09, "square"));
    cueOnce("s3_jump", lt, 1.68, () => playVoice("hulk_smash"));
    cueOnce("s3_slam", lt, 2.65, () => {
      playSynth(110, 26, 0.55, 0.18, "sawtooth");
      playNoiseBurst(0.32, 0.12, 320);
      spawnHitBurst(670, GROUND_Y - 18, "#c084fc", 38, 560);
      spawnHitBurst(670, GROUND_Y - 18, "#4ade80", 28, 480);
      spawnGroundDebris(670, GROUND_Y, "#d6b37c", 22);
    });

    let camX = 640, camY = 435, zoom = 1.12, roll = 0, shake = 0;
    if (lt < 1.68) {
      camX = lerp(580, 650, lt / 1.68);
      camY = 430;
      zoom = lerp(1.08, 1.18, lt / 1.68);
    } else if (lt < 2.65) {
      const jp = (lt - 1.68) / 0.97;
      camX = lerp(650, 670, jp);
      camY = lerp(430, 290, Math.sin(jp * Math.PI * 0.85));
      zoom = lerp(1.18, 1.28, jp);
      roll = -2.0 * Math.sin(jp * Math.PI);
    } else {
      const sp = (lt - 2.65) / 1.55;
      camX = 670;
      camY = 455;
      zoom = lerp(1.36, 1.12, easeOutCubic(sp));
      roll = (1 - easeOutCubic(sp)) * 2.6;
      shake = Math.max(0, (1 - sp * 1.4) * 20);
    }

    const cam = { x: camX, y: camY, zoom, roll, shake };

    withCamera(cam, () => {
      drawStageParallax("wakanda", cam);

      // Vibranium Shockwave Dome + Hulk Gamma Fissures on impact!
      if (lt >= 2.65) {
        const ep = clamp((lt - 2.65) / 0.95, 0, 1);
        const fade = Math.max(0, 1 - ep);
        const r = 130 + ep * 320;
        const dg = ctx.createRadialGradient(670, GROUND_Y - 16, 14, 670, GROUND_Y - 16, r);
        dg.addColorStop(0, `rgba(255,255,255,${0.88 * fade})`);
        dg.addColorStop(0.35, `rgba(192,132,252,${0.72 * fade})`);
        dg.addColorStop(0.7, `rgba(74,222,128,${0.48 * fade})`);
        dg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(670, GROUND_Y - 10, r, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        // Jagged glowing green & cyan seismic floor fissures
        ctx.strokeStyle = `rgba(74, 222, 128, ${fade})`;
        ctx.lineWidth = 5 * fade + 1;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(670, GROUND_Y);
          ctx.lineTo(670 + dir * r * 0.35, GROUND_Y - 18);
          ctx.lineTo(670 + dir * r * 0.68, GROUND_Y + 6);
          ctx.lineTo(670 + dir * r, GROUND_Y - 22);
          ctx.stroke();
        }
      } else if (lt > 1.8) {
        // Vibranium floor warning ring before Hulk lands!
        const wp = (lt - 1.8) / 0.85;
        ctx.strokeStyle = `rgba(192, 132, 252, ${0.5 + 0.45 * Math.sin(lt * 25)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(670, GROUND_Y - 2, 185 * wp, 20, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Iron Man hovering & firing repulsors, then blasted sky-high at 2.65s!
      let imX, imY, imPose = "iron_blast", imHit = false, imTilt = 0;
      if (lt < 2.65) {
        imX = lerp(940, 825, Math.sin((lt / 2.65) * Math.PI * 0.7));
        imY = GROUND_Y - 105 + Math.sin(lt * 7) * 14;
        imPose = lt % 0.7 < 0.42 ? "iron_blast" : "iron_idle";
        imTilt = 0.08;
      } else {
        const bp = clamp((lt - 2.65) / 1.3, 0, 1);
        imPose = "iron_hit";
        imX = lerp(835, 1060, easeOutCubic(bp));
        imY = GROUND_Y - 105 - Math.sin(bp * Math.PI * 0.82) * 195;
        imHit = lt < 2.92;
        imTilt = 0.42 * bp;
      }

      // Flying repulsor energy bolts (0.2s - 1.6s)
      for (const fireT of [0.22, 0.82]) {
        if (lt > fireT && lt < fireT + 0.58) {
          const bp = (lt - fireT) / 0.58;
          const bx = lerp(imX - 55, 510, bp);
          const by = lerp(imY - 135, GROUND_Y - 145, bp);
          ctx.save();
          ctx.shadowColor = "#38bdf8";
          ctx.shadowBlur = 20;
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath(); ctx.ellipse(bx, by, 34, 12, 0.12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.ellipse(bx - 6, by, 20, 6, 0.12, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      // Hulk charging through repulsors -> giant leap -> meteor smash!
      let hkX, hkY = GROUND_Y, hkPose = "hulk_punch", hkSquashX = 1, hkSquashY = 1, hkGhosts = 0;
      if (lt < 1.5) {
        hkX = lerp(310, 520, easeOutCubic(lt / 1.5));
        hkPose = lt > 0.7 ? "hulk_punch" : "hulk_idle";
      } else if (lt < 1.72) {
        // Deep crouch anticipation squash before giant leap!
        hkX = 520;
        hkPose = "hulk_idle";
        hkSquashX = 1.22;
        hkSquashY = 0.78;
      } else if (lt < 2.65) {
        const jp = (lt - 1.72) / 0.93;
        hkX = lerp(520, 670, jp);
        hkY = GROUND_Y - Math.sin(jp * Math.PI) * 310;
        hkPose = "hulk_smash";
        hkSquashX = jp > 0.6 ? 0.9 : 1.05;
        hkSquashY = jp > 0.6 ? 1.14 : 0.96;
        hkGhosts = 3;
      } else {
        const lp = clamp((lt - 2.65) / 0.35, 0, 1);
        hkX = 670;
        hkY = GROUND_Y;
        hkPose = "hulk_smash";
        // Heavy landing squash rebounding to 1.0!
        hkSquashX = lerp(1.26, 1.0, easeOutCubic(lp));
        hkSquashY = lerp(0.76, 1.0, easeOutCubic(lp));
      }

      drawDynamicActor({
        hero: "hulk",
        pose: hkPose,
        motion: lt < 1.5 ? "run" : "attack",
        x: hkX,
        y: hkY,
        facing: 1,
        squashX: hkSquashX,
        squashY: hkSquashY,
        ghosts: hkGhosts,
        ghostDx: -18,
        ghostDy: -28,
        aura: "#22c55e",
      });

      drawDynamicActor({
        hero: "iron",
        pose: imPose,
        motion: "hover",
        x: imX,
        y: imY,
        facing: -1,
        tilt: imTilt,
        thrusters: lt < 2.65,
        hitFlash: imHit,
        aura: "#38bdf8",
      });

      drawWorldVfx();
    });

    if (lt >= 2.65 && lt < 3.2) drawSpeedLines((1 - (lt - 2.65) / 0.55) * 0.48, "#e879f9");

    drawCinematicCaption(
      "WAKANDA · 瓦干達廣場專屬機關",
      lt < 2.4 ? "鋼鐵人噴射懸浮砲擊 VS 浩克狂怒躍擊" : "浩克震地重擊 × 汎合金動能震波轟飛！",
      76, H - 96, "left", Math.min(1, lt / 0.3), "#22c55e"
    );

    const flash = (lt < 0.14 ? 0.5 : 0) + (lt >= 2.65 && lt < 2.8 ? 0.72 : 0);
    drawCinemaFrameOverlay("SHOT 03 / TILT-UP & METEOR SLAM · WAKANDA", flash);
  }

  // SHOT 4 (11.4 – 15.2s): Sanctum Cosmic Portal Flanking Outplay!
  function renderShot4(t) {
    const lt = t - 11.4; // 0..3.8s
    // Spider-Man sprints left into the swirling Cosmic Sling-Ring Portal at x=230 ->
    // Whip-pan across Sanctum hall -> Spider-Man bursts out of right portal at x=1050 right behind Iron Man for a 4-HIT back-attack combo!

    cueOnce("s4_warp", lt, 1.05, () => {
      playSynth(540, 1280, 0.22, 0.11, "sine");
      spawnHitBurst(240, GROUND_Y - 75, "#fb923c", 28, 420);
      spawnHitBurst(1030, GROUND_Y - 75, "#fde047", 32, 460);
    });
    cueOnce("s4_hit1", lt, 1.55, () => {
      playVoice("spidey_kick");
      spawnHitBurst(835, GROUND_Y - 125, "#fde047", 24, 420);
      spawnSlash(845, GROUND_Y - 120, -1, "#ef4444", 82, -1.0, 1.0);
    });
    cueOnce("s4_hit2", lt, 2.15, () => {
      playSynth(180, 52, 0.26, 0.13, "sawtooth");
      spawnHitBurst(770, GROUND_Y - 135, "#fb923c", 30, 500);
      spawnSlash(780, GROUND_Y - 130, -1, "#fde047", 95, -1.2, 1.1);
    });

    // Camera whip-pans smoothly from left portal (380) to right flank combo (860)!
    let camX, zoom = 1.16, roll = 0, shake = 0;
    if (lt < 1.05) {
      camX = lerp(520, 350, easeInOutCubic(lt / 1.05));
      zoom = lerp(1.1, 1.24, lt / 1.05);
    } else if (lt < 1.5) {
      const wp = (lt - 1.05) / 0.45;
      camX = lerp(350, 880, easeInOutCubic(wp)); // Fast cinematic whip-pan!
      zoom = 1.22;
      roll = Math.sin(wp * Math.PI) * -2.8;
    } else {
      camX = lerp(880, 810, (lt - 1.5) / 2.3);
      zoom = lt > 2.12 && lt < 2.55 ? 1.36 : 1.24;
      shake = (lt > 1.55 && lt < 1.75) || (lt > 2.15 && lt < 2.4) ? 10 : 0;
    }
    const cam = { x: camX, y: 455, zoom, roll, shake };

    withCamera(cam, () => {
      drawStageParallax("sanctum", cam);

      // Twin Cosmic Galaxy Sling-Ring Portals
      drawCosmicPortal(230, GROUND_Y - 74, 44, 72, 1, t);
      drawCosmicPortal(1050, GROUND_Y - 74, 44, 72, -1, t);

      // Iron Man looking left toward left portal, caught off-guard from behind!
      const imHit1 = lt >= 1.55 && lt < 1.8;
      const imHit2 = lt >= 2.15 && lt < 2.5;
      const imRecoil = lt < 1.55 ? 0 : lt < 2.15 ? 35 : lerp(35, 165, easeOutCubic(clamp((lt - 2.15) / 0.9, 0, 1)));
      drawDynamicActor({
        hero: "iron",
        pose: lt >= 1.55 ? "iron_hit" : "iron_blast",
        motion: "idle",
        x: 830 - imRecoil,
        y: GROUND_Y - (lt >= 2.15 ? Math.sin(clamp((lt - 2.15) / 0.95, 0, 1) * Math.PI) * 120 : 0),
        facing: -1, // Facing LEFT while Spidey warps behind his back on the RIGHT!
        hitFlash: imHit1 || imHit2,
        tilt: lt >= 2.15 ? -0.28 : 0,
      });

      // Spider-Man diving into left portal, bursting out of right portal!
      if (lt < 1.06) {
        const dp = lt / 1.06;
        drawDynamicActor({
          hero: "spidey",
          pose: dp > 0.65 ? "spidey_kick" : "spidey_idle",
          motion: "run",
          x: lerp(540, 235, easeInOutCubic(dp)),
          y: GROUND_Y - (dp > 0.6 ? Math.sin(((dp - 0.6) / 0.4) * Math.PI) * 48 : 0),
          facing: -1,
          ghosts: 3,
          ghostDx: 26,
          scale: dp > 0.85 ? lerp(1, 0.35, (dp - 0.85) / 0.15) : 1,
        });
      } else {
        const ap = clamp((lt - 1.06) / 0.48, 0, 1);
        const isKick = lt >= 2.1;
        drawDynamicActor({
          hero: "spidey",
          pose: lt < 1.5 ? "spidey_idle" : isKick ? "spidey_kick" : "spidey_punch",
          motion: "attack",
          x: lt < 2.1 ? lerp(1035, 895, easeOutCubic(ap)) : lerp(895, 830, easeOutCubic(clamp((lt - 2.1) / 0.4, 0, 1))),
          y: GROUND_Y - (isKick ? Math.sin(clamp((lt - 2.1) / 0.75, 0, 1) * Math.PI) * 85 : 0),
          facing: -1,
          ghosts: 4,
          ghostDx: 28,
          aura: "#fb923c",
        });
      }

      // Floating Back-Attack Combo Callout in world space
      if (lt >= 1.58) {
        const hits = lt >= 2.15 ? "4 HITS!" : "2 HITS!";
        ctx.save();
        ctx.font = `900 34px "Chakra Petch", "Noto Sans TC", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#000";
        ctx.strokeText(hits, 810, 310);
        ctx.fillStyle = "#fde047";
        ctx.fillText(hits, 810, 310);
        ctx.font = `800 16px "Noto Sans TC", sans-serif`;
        ctx.strokeText("瞬移背面奇襲 +20% 傷害", 810, 338);
        ctx.fillStyle = "#fb923c";
        ctx.fillText("瞬移背面奇襲 +20% 傷害", 810, 338);
        ctx.restore();
      }

      drawWorldVfx();
    });

    drawAmbientWeather("embers", t);
    drawCinematicCaption("SANCTUM · 至聖所宇宙秘法傳送門", "走入左門瞬移右側 · 實戰繞背奇襲連段", W - 76, H - 96, "right", Math.min(1, lt / 0.3), "#f97316");
    drawCinemaFrameOverlay("SHOT 04 / WHIP-PAN PORTAL FLANK · SANCTUM", lt < 0.12 ? 0.45 : 0);
  }

  // SHOT 5 (15.2 – 19.4s): Rapid 3-Arena Live Action Montage (Harbor Crate Smash -> Helicarrier Gale -> Asgard Twin Lightning!)
  function renderShot5(t) {
    const lt = t - 15.2; // 0..4.2s (3 dynamic 1.4s live-combat cuts!)
    const seg = Math.min(2, Math.floor(lt / 1.4));
    const st = lt - seg * 1.4;

    if (seg === 0) {
      // 5A: Harbor — Cap smashes reinforced wooden crate while trading blows with Hulk!
      cueOnce("s5_crate", st, 0.45, () => {
        playSynth(220, 68, 0.24, 0.12, "square");
        spawnGroundDebris(640, GROUND_Y - 24, "#b45309", 16);
        spawnHitBurst(640, GROUND_Y - 30, "#fde047", 24, 400);
      });
      const cam = { x: lerp(600, 650, st / 1.4), y: 465, zoom: lerp(1.16, 1.26, st / 1.4), roll: -1.2, shake: st > 0.45 && st < 0.7 ? 9 : 0 };
      withCamera(cam, () => {
        drawStageParallax("harbor", cam);
        // Crate intact before 0.45s
        if (st < 0.46) {
          ctx.fillStyle = "#b45309";
          ctx.fillRect(612, GROUND_Y - 56, 56, 56);
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3;
          ctx.strokeRect(612, GROUND_Y - 56, 56, 56);
        }
        drawDynamicActor({
          hero: "cap",
          pose: st < 0.42 ? "cap_idle" : "cap_punch",
          motion: "run",
          x: lerp(430, 575, easeOutCubic(Math.min(1, st / 0.5))),
          y: GROUND_Y,
          facing: 1,
          ghosts: 2,
          aura: st > 0.46 ? "#4ade80" : null,
        });
        drawDynamicActor({
          hero: "hulk",
          pose: "hulk_punch",
          motion: "run",
          x: lerp(900, 770, st / 1.4),
          y: GROUND_Y,
          facing: -1,
        });
        drawWorldVfx();
      });
      drawCinematicCaption("HARBOR · 港口碼頭", "擊碎空投補給木箱 · 即時回血＋集氣", 76, H - 96, "left", st / 0.22, "#f59e0b");
    } else if (seg === 1) {
      // 5B: Helicarrier — Crosswind storm streaks + aerial clash + Infinity Stone aura!
      cueOnce("s5_wind", st, 0.05, () => playNoiseBurst(0.45, 0.09, 900));
      const cam = { x: 640, y: 395, zoom: lerp(1.12, 1.25, st / 1.4), roll: 1.8, shake: 3 };
      withCamera(cam, () => {
        drawStageParallax("helicarrier", cam);
        // High-altitude gale wind lines
        ctx.strokeStyle = "rgba(186, 230, 253, 0.52)";
        ctx.lineWidth = 2.8;
        for (let i = 0; i < 16; i++) {
          const wy = 160 + (i * 27) % 390;
          const wx = ((t * 780 + i * 190) % (W + 240)) - 120;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 120, wy); ctx.stroke();
        }
        drawDynamicActor({
          hero: "spidey",
          pose: "spidey_kick",
          motion: "hover",
          x: lerp(460, 610, st / 1.4),
          y: GROUND_Y - 145 - Math.sin((st / 1.4) * Math.PI) * 45,
          facing: 1,
          ghosts: 3,
          aura: "#d946ef", // Power Stone purple glow!
        });
        drawDynamicActor({
          hero: "iron",
          pose: "iron_punch",
          motion: "hover",
          x: lerp(830, 690, st / 1.4),
          y: GROUND_Y - 150,
          facing: -1,
          thrusters: true,
          aura: "#38bdf8",
        });
        drawWorldVfx();
      });
      drawCinematicCaption("HELICARRIER · 空天母艦 ＋ 無限寶石", "高空強風延長滯空 · 6 顆無限寶石隨機空投", 76, H - 96, "left", st / 0.22, "#38bdf8");
    } else {
      // 5C: Asgard — Twin Jagged Bifrost Lightning Bolts slamming down!
      cueOnce("s5_bolt", st, 0.35, () => {
        playSynth(960, 58, 0.38, 0.15, "sawtooth");
        spawnHitBurst(420, GROUND_Y - 10, "#7dd3fc", 26, 460);
        spawnHitBurst(860, GROUND_Y - 10, "#fde047", 26, 460);
      });
      const hit = st >= 0.35;
      const cam = { x: 640, y: 440, zoom: hit ? 1.24 : 1.14, roll: hit ? -1.6 : 0, shake: hit && st < 0.75 ? 15 : 0 };
      withCamera(cam, () => {
        drawStageParallax("asgard", cam);
        for (const bx of [420, 860]) {
          if (!hit) {
            ctx.strokeStyle = "rgba(125,211,252,0.9)";
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(bx, GROUND_Y - 2, 82, 14, 0, 0, Math.PI * 2); ctx.stroke();
          } else {
            const fade = clamp(1 - (st - 0.35) / 0.85, 0, 1);
            const g = ctx.createLinearGradient(bx - 64, 0, bx + 64, 0);
            g.addColorStop(0, "rgba(56,189,248,0)");
            g.addColorStop(0.5, `rgba(255,255,255,${0.95 * fade})`);
            g.addColorStop(1, "rgba(253,224,71,0)");
            ctx.fillStyle = g;
            ctx.fillRect(bx - 64, 0, 128, GROUND_Y);

            ctx.strokeStyle = `rgba(255,255,255,${fade})`;
            ctx.lineWidth = 8 * fade + 2;
            ctx.beginPath();
            ctx.moveTo(bx, 0);
            for (let k = 1; k <= 9; k++) {
              ctx.lineTo(bx + (k === 9 ? 0 : Math.sin(t * 90 + k * 3.1 + bx) * 28), (GROUND_Y / 9) * k);
            }
            ctx.stroke();
          }
        }
        drawDynamicActor({
          hero: "hulk",
          pose: hit ? "hulk_hit" : "hulk_punch",
          motion: "idle",
          x: 445,
          y: GROUND_Y - (hit ? Math.sin(clamp((st - 0.35) / 0.8, 0, 1) * Math.PI) * 75 : 0),
          facing: 1,
          hitFlash: hit && st < 0.55,
        });
        drawDynamicActor({
          hero: "cap",
          pose: "cap_idle",
          motion: "idle",
          x: 655,
          y: GROUND_Y,
          facing: -1,
          guardDome: hit,
        });
        drawWorldVfx();
      });
      drawCinematicCaption("ASGARD · 阿斯嘉彩虹橋", "雙道虹橋符文落雷 · 走位誘敵與防禦博弈", W - 76, H - 96, "right", st / 0.22, "#fde047");
    }

    drawCinemaFrameOverlay(`SHOT 05.${seg + 1} / 6-ARENA GIMMICK MONTAGE`, st < 0.1 ? 0.42 : 0);
  }

  // SHOT 6 (19.4 – 23.6s): Dual Super Move Cut-In Banner -> Blinding Unibeam vs Gamma Clash!
  function renderShot6(t) {
    const lt = t - 19.4; // 0..4.2s
    // 0.0 - 1.35: Authentic split diagonal Super Cut-In Portraits (Iron Man & Hulk) + real Super voice lines!
    // 1.35 - 4.2: Wide Dutch-angle beam collision on Asgard bridge — full-width blinding Arc Unibeam vs Hulk Gamma Wave colliding in the center!

    cueOnce("s6_v1", lt, 0.05, () => playVoice("iron_super"));
    cueOnce("s6_v2", lt, 0.55, () => playVoice("hulk_super"));
    cueOnce("s6_beam", lt, 1.35, () => {
      playSynth(220, 65, 0.7, 0.16, "sawtooth");
      playNoiseBurst(0.6, 0.12, 480);
      spawnHitBurst(640, 445, "#38bdf8", 36, 560);
      spawnHitBurst(640, 445, "#4ade80", 36, 560);
    });

    const isCutin = lt < 1.35;
    const cam = {
      x: 640,
      y: 445,
      zoom: isCutin ? 1.08 : lerp(1.26, 1.06, (lt - 1.35) / 2.85),
      roll: isCutin ? 0 : Math.sin(lt * 4) * 1.4,
      shake: isCutin ? 0 : 12,
    };

    withCamera(cam, () => {
      drawStageParallax("asgard", cam, { dim: isCutin ? 0.55 : 0.25 });

      drawDynamicActor({
        hero: "iron",
        pose: "iron_blast",
        motion: "hover",
        x: 250,
        y: GROUND_Y - 12,
        facing: 1,
        thrusters: true,
        aura: "#38bdf8",
      });

      drawDynamicActor({
        hero: "hulk",
        pose: "hulk_smash",
        motion: "idle",
        x: 1030,
        y: GROUND_Y,
        facing: -1,
        aura: "#22c55e",
      });

      if (!isCutin) {
        const pulse = 1 + Math.sin(t * 45) * 0.14;
        const clashX = 640 + Math.sin(t * 16) * 22;
        const beamY = 442;

        // Iron Man Blinding Arc Unibeam (Left -> Center)
        ctx.save();
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 32;
        ctx.fillStyle = "rgba(56, 189, 248, 0.42)";
        ctx.fillRect(305, beamY - 46 * pulse, clashX - 305, 92 * pulse);
        ctx.fillStyle = "rgba(125, 211, 252, 0.85)";
        ctx.fillRect(305, beamY - 26 * pulse, clashX - 305, 52 * pulse);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(305, beamY - 12 * pulse, clashX - 305, 24 * pulse);

        // Hulk Gamma Shockwave Beam (Right -> Center)
        ctx.shadowColor = "#22c55e";
        ctx.fillStyle = "rgba(34, 197, 94, 0.42)";
        ctx.fillRect(clashX, beamY - 50 * pulse, 965 - clashX, 100 * pulse);
        ctx.fillStyle = "rgba(134, 239, 172, 0.85)";
        ctx.fillRect(clashX, beamY - 28 * pulse, 965 - clashX, 56 * pulse);
        ctx.fillStyle = "#f0fdf4";
        ctx.fillRect(clashX, beamY - 12 * pulse, 965 - clashX, 24 * pulse);

        // Central Energy Singularity Sphere!
        const sg = ctx.createRadialGradient(clashX, beamY, 8, clashX, beamY, 135 * pulse);
        sg.addColorStop(0, "#ffffff");
        sg.addColorStop(0.35, "rgba(253, 224, 71, 0.92)");
        sg.addColorStop(0.65, "rgba(56, 189, 248, 0.55)");
        sg.addColorStop(1, "rgba(34, 197, 94, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(clashX, beamY, 135 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawWorldVfx();
    });

    // Authentic Split Super Cut-In Overlay during 0.0 - 1.35s!
    if (isCutin) {
      const s1 = easeOutCubic(lt / 0.22);
      const s2 = easeOutCubic(Math.max(0, (lt - 0.35) / 0.22));

      // Top Band: Iron Man
      ctx.save();
      ctx.translate((1 - s1) * -480, 0);
      const g1 = ctx.createLinearGradient(0, 170, W, 300);
      g1.addColorStop(0, "rgba(185, 28, 28, 0.95)");
      g1.addColorStop(0.65, "rgba(15, 23, 42, 0.92)");
      g1.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 170, W, 128);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(0, 170, W * 0.78, 3);
      ctx.fillRect(0, 295, W * 0.78, 3);
      const pIron = getImg("portrait_iron");
      if (pIron) ctx.drawImage(pIron, 78, 178, 112, 112);
      ctx.font = `900 44px "Noto Sans TC", sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("超必殺 · 方舟集束光砲", 215, 250);
      ctx.restore();

      // Bottom Band: Hulk
      if (lt > 0.35) {
        ctx.save();
        ctx.translate((1 - s2) * 480, 0);
        const g2 = ctx.createLinearGradient(0, 405, W, 535);
        g2.addColorStop(0, "rgba(15, 23, 42, 0)");
        g2.addColorStop(0.35, "rgba(15, 23, 42, 0.92)");
        g2.addColorStop(1, "rgba(21, 128, 61, 0.95)");
        ctx.fillStyle = g2;
        ctx.fillRect(0, 405, W, 128);
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(W * 0.22, 405, W * 0.78, 3);
        ctx.fillRect(W * 0.22, 530, W * 0.78, 3);
        const pHulk = getImg("portrait_hulk");
        if (pHulk) ctx.drawImage(pHulk, W - 190, 413, 112, 112);
        ctx.textAlign = "right";
        ctx.font = `900 44px "Noto Sans TC", sans-serif`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText("超必殺 · 伽瑪毀滅震地", W - 215, 485);
        ctx.restore();
      }
    } else {
      drawSpeedLines(0.36, "#7dd3fc");
      drawCinematicCaption("SUPER MOVE CUT-IN · 滿氣超必殺對轟", "全角色專屬超必殺動畫特寫 × 極限火力對決", W / 2, H - 96, "center", (lt - 1.35) / 0.28, "#e2a238");
    }

    drawCinemaFrameOverlay("SHOT 06 / DUAL SUPER CUT-IN & BEAM CLASH", (lt > 1.33 && lt < 1.5) ? 0.8 : 0);
  }

  // SHOT 7 (23.6 – 26.4s): Extreme Bullet-Time Slow-Mo Aerial Cross-Counter K.O.!
  function renderShot7(t) {
    const lt = t - 23.6; // 0..2.8s
    // Extreme 1.52x close-up in bullet-time slow-motion as Spider-Man & Captain America cross-counter in mid-air -> K.O.!

    cueOnce("s7_super", lt, 0.1, () => playVoice("spidey_super"));
    cueOnce("s7_ko", lt, 1.05, () => {
      playVoice("ko");
      playSynth(160, 28, 0.6, 0.18, "sawtooth");
      spawnHitBurst(640, 420, "#ef4444", 42, 620);
      spawnHitBurst(640, 420, "#fde047", 28, 460);
    });

    const hit = lt >= 1.05;
    // Slow-mo drift after 1.05s!
    const slowP = !hit ? lt / 1.05 : 1 + (lt - 1.05) * 0.18;
    const cam = {
      x: 640,
      y: 425,
      zoom: !hit ? lerp(1.22, 1.52, lt / 1.05) : lerp(1.56, 1.38, (lt - 1.05) / 1.75),
      roll: hit ? -2.8 : 1.4,
      shake: hit && lt < 1.45 ? 16 : 0,
    };

    withCamera(cam, () => {
      drawStageParallax("tower", cam, { dim: hit ? 0.45 : 0.18 });

      // Dramatic diagonal impact light slash across screen on K.O.
      if (hit) {
        ctx.save();
        ctx.strokeStyle = "rgba(254, 240, 138, 0.85)";
        ctx.lineWidth = Math.max(2, 18 * (1 - (lt - 1.05) / 1.4));
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 28;
        ctx.beginPath();
        ctx.moveTo(220, 560);
        ctx.lineTo(1060, 260);
        ctx.stroke();
        ctx.restore();
      }

      drawDynamicActor({
        hero: "spidey",
        pose: "spidey_kick",
        motion: "attack",
        x: lerp(420, 615, Math.min(1.25, slowP)),
        y: GROUND_Y - 125 - Math.sin(Math.min(1, slowP) * Math.PI * 0.65) * 55,
        facing: 1,
        tilt: 0.22,
        ghosts: 4,
        aura: "#ef4444",
      });

      drawDynamicActor({
        hero: "cap",
        pose: hit ? "cap_hit" : "cap_bash",
        motion: "attack",
        x: !hit ? lerp(860, 675, slowP) : lerp(675, 765, (lt - 1.05) / 1.75),
        y: GROUND_Y - 115,
        facing: -1,
        hitFlash: hit && lt < 1.28,
        tilt: hit ? 0.35 : -0.15,
        aura: "#3b82f6",
      });

      drawWorldVfx();
    });

    if (hit) {
      drawSpeedLines(0.5, "#fca5a5");
      const kp = easeOutBack(Math.min(1, (lt - 1.05) / 0.32));
      ctx.save();
      ctx.translate(W / 2, H / 2 - 10);
      ctx.scale(kp, kp);
      ctx.rotate(-0.06);
      ctx.textAlign = "center";
      ctx.font = `900 132px "Chakra Petch", Impact, sans-serif`;
      ctx.lineWidth = 18;
      ctx.strokeStyle = "#000000";
      ctx.strokeText("K.O.!", 0, 0);
      ctx.fillStyle = "#ef4444";
      ctx.fillText("K.O.!", 0, 0);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#fde047";
      ctx.strokeText("K.O.!", 0, 0);
      ctx.restore();
    }

    drawCinemaFrameOverlay("SHOT 07 / BULLET-TIME ZOOM · K.O. FINISHER", (lt > 1.04 && lt < 1.2) ? 0.85 : 0);
  }

  // SHOT 8 (26.4 – 30.0s): 4-Hero Dynamic Superhero Landing Assemble Finale!
  function renderShot8(t) {
    const lt = t - 26.4; // 0..3.6s
    // Heroes drop from the sky one-by-one with heavy superhero landing squash, dust shockwaves & living breathing stances!
    const landings = [
      { id: "s8_l1", hero: "spidey", pose: "spidey_idle", x: 475, landT: 0.18, flip: 1, aura: "#ef4444" },
      { id: "s8_l2", hero: "cap", pose: "cap_idle", x: 805, landT: 0.36, flip: -1, aura: "#3b82f6" },
      { id: "s8_l3", hero: "hulk", pose: "hulk_idle", x: 245, landT: 0.56, flip: 1, aura: "#22c55e" },
      { id: "s8_l4", hero: "iron", pose: "iron_idle", x: 1035, landT: 0.74, flip: -1, aura: "#38bdf8" },
    ];

    let shake = 0;
    for (const L of landings) {
      cueOnce(L.id, lt, L.landT, () => {
        playSynth(L.hero === "hulk" ? 95 : 150, 36, 0.25, 0.1, "sawtooth");
        spawnHitBurst(L.x, GROUND_Y - 6, L.aura, 16, 300);
      });
      if (lt >= L.landT && lt < L.landT + 0.18) shake = Math.max(shake, L.hero === "hulk" ? 11 : 6);
    }

    const cam = {
      x: 640,
      y: lerp(430, 455, easeOutCubic(lt / 3.6)),
      zoom: lerp(1.14, 1.0, easeOutCubic(lt / 3.2)),
      roll: 0,
      shake,
    };

    withCamera(cam, () => {
      drawStageParallax("tower", cam, { dim: 0.28 });

      for (let i = 0; i < landings.length; i++) {
        const L = landings[i];
        if (lt < L.landT - 0.24) continue;
        let y = GROUND_Y;
        let sx = 1, sy = 1;
        if (lt < L.landT) {
          const fp = (lt - (L.landT - 0.24)) / 0.24;
          y = lerp(GROUND_Y - 420, GROUND_Y, fp * fp);
          sx = 0.88;
          sy = 1.15;
        } else if (lt < L.landT + 0.26) {
          const rp = (lt - L.landT) / 0.26;
          sx = lerp(1.24, 1.0, easeOutCubic(rp));
          sy = lerp(0.78, 1.0, easeOutCubic(rp));
        }

        drawDynamicActor({
          hero: L.hero,
          pose: L.pose,
          motion: lt >= L.landT + 0.26 ? (L.hero === "iron" ? "hover" : "idle") : "attack",
          x: L.x,
          y: L.hero === "iron" && lt >= L.landT + 0.26 ? GROUND_Y - 16 : y,
          facing: L.flip,
          squashX: sx,
          squashY: sy,
          phase: i * 1.4,
          thrusters: L.hero === "iron" && lt >= L.landT,
          aura: L.aura,
        });
      }

      drawWorldVfx();
    });

    drawAmbientWeather("embers", t);

    // Final Call-To-Action Title Card
    if (lt > 0.65) {
      const p = easeOutCubic(Math.min(1, (lt - 0.65) / 0.45));
      ctx.save();
      ctx.globalAlpha = p;
      ctx.translate(W / 2, 148 - (1 - p) * 20);
      ctx.textAlign = "center";

      ctx.font = `800 15px Consolas, "Noto Sans TC", sans-serif`;
      ctx.fillStyle = "#e2a238";
      ctx.fillText("MARVEL STREET FIGHTER · EDITION 1.8", 0, -56);

      ctx.font = `900 78px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.lineWidth = 12;
      ctx.strokeStyle = "rgba(0,0,0,0.92)";
      ctx.strokeText("漫威街頭格鬥", 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("漫威街頭格鬥", 0, 0);

      ctx.font = `800 22px "Noto Sans TC", sans-serif`;
      ctx.lineWidth = 6;
      ctx.strokeText("1P 電腦難度挑戰  ·  2P 同機雙人  ·  4 碼房號跨裝置連線", 0, 44);
      ctx.fillStyle = "#fde68a";
      ctx.fillText("1P 電腦難度挑戰  ·  2P 同機雙人  ·  4 碼房號跨裝置連線", 0, 44);
      ctx.restore();
    }

    drawCinemaFrameOverlay("SHOT 08 / HEROES ASSEMBLE · READY TO FIGHT", lt < 0.14 ? 0.5 : 0);
  }

  // ---------------- Master Timeline Dispatcher ----------------
  function getShotTitle(t) {
    if (t < 3.3) return "鏡頭 1/8 · 頂樓俯衝開場";
    if (t < 7.2) return "鏡頭 2/8 · 蛛絲擺盪 vs 完美防禦";
    if (t < 11.4) return "鏡頭 3/8 · 瓦干達震地轟飛";
    if (t < 15.2) return "鏡頭 4/8 · 至聖所傳送門繞背";
    if (t < 19.4) return "鏡頭 5/8 · 六大戰場機關混戰";
    if (t < 23.6) return "鏡頭 6/8 · 雙超必殺特寫對轟";
    if (t < 26.4) return "鏡頭 7/8 · 慢動作決勝 K.O.";
    return "鏡頭 8/8 · 四大英雄集結";
  }

  function renderAtTime(t) {
    ctx.clearRect(0, 0, W, H);
    if (t < 3.3) renderShot1(t);
    else if (t < 7.2) renderShot2(t);
    else if (t < 11.4) renderShot3(t);
    else if (t < 15.2) renderShot4(t);
    else if (t < 19.4) renderShot5(t);
    else if (t < 23.6) renderShot6(t);
    else if (t < 26.4) renderShot7(t);
    else renderShot8(t);

    // Subtle trailer pulse beat fallback when BGM hasn't started yet
    const beat = Math.floor(t * 2.5);
    if (beat !== lastBeat && !paused && (!bgmAudio || bgmAudio.paused)) {
      lastBeat = beat;
      playSynth(beat % 2 === 0 ? 85 : 128, 36, 0.08, 0.035, "triangle");
    }

    if (barFill) barFill.style.width = `${clamp((t / DURATION) * 100, 0, 100)}%`;
    if (timeLabel) timeLabel.textContent = `${fmtTime(t)} / 00:30`;
    if (shotLabelEl) shotLabelEl.textContent = getShotTitle(t);
  }

  function seekTo(targetSec) {
    elapsed = clamp(targetSec, 0, DURATION);
    lastSimTime = elapsed;
    resetVfx();
    firedCues.clear();
    // Mark earlier cues as already fired so seeking doesn't blast 10 old voices at once
    const cueTimes = {
      s1_round: 0.25, s1_clash: 2.25,
      s2_web: 3.38, s2_kick: 4.05, s2_parry: 4.65, s2_throw: 5.35, s2_hit: 6.15,
      s3_rep: 7.45, s3_rep2: 8.05, s3_jump: 8.88, s3_slam: 9.85,
      s4_warp: 12.45, s4_hit1: 12.95, s4_hit2: 13.55,
      s5_crate: 15.65, s5_wind: 16.65, s5_bolt: 18.35,
      s6_v1: 19.45, s6_v2: 19.95, s6_beam: 20.75,
      s7_super: 23.7, s7_ko: 24.65,
      s8_l1: 26.58, s8_l2: 26.76, s8_l3: 26.96, s8_l4: 27.14,
    };
    for (const [id, ct] of Object.entries(cueTimes)) {
      if (ct < elapsed - 0.05) firedCues.add(id);
    }
    if (bgmAudio && !bgmAudio.paused) {
      try { bgmAudio.currentTime = elapsed % (bgmAudio.duration || 30); } catch (_) {}
    }
    renderAtTime(elapsed);
  }

  function tick(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    let rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!paused) {
      // Genuine bullet-time slow-motion windows during Perfect Guard & K.O. climax!
      let timeScale = 1.0;
      if ((elapsed > 4.65 && elapsed < 5.1) || (elapsed > 24.55 && elapsed < 25.15)) {
        timeScale = 0.58;
      }
      const dt = rawDt * timeScale;
      elapsed += rawDt; // Keep total trailer wall-clock accurate to 30.0s!
      stepVfx(dt);

      if (elapsed >= DURATION) {
        elapsed = DURATION;
        renderAtTime(elapsed);
        paused = true;
        syncBgmPlayback();
        if (btnPlayPause) btnPlayPause.textContent = "已播完 · 重播";
        return;
      }
    }

    renderAtTime(elapsed);
    rafId = requestAnimationFrame(tick);
  }

  function openPromo() {
    if (!overlay) return;
    preloadAssets();
    overlay.classList.remove("hidden");
    resetVfx();
    firedCues.clear();
    elapsed = 0;
    lastTs = 0;
    lastSimTime = 0;
    lastBeat = -1;
    paused = false;
    running = true;
    if (btnPlayPause) btnPlayPause.textContent = "暫停";
    if (bgmAudio) {
      try { bgmAudio.currentTime = 0; } catch (_) {}
    }
    syncBgmPlayback();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function closePromo(enterMode = true) {
    running = false;
    paused = true;
    cancelAnimationFrame(rafId);
    syncBgmPlayback();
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
    barTrack = document.querySelector(".promo-track");
    timeLabel = document.getElementById("promo-time-label");
    shotLabelEl = document.getElementById("promo-shot-label");
    btnPlayPause = document.getElementById("btn-promo-toggle");
    btnMute = document.getElementById("btn-promo-mute");
    btnClose = document.getElementById("btn-promo-close");
    btnReplay = document.getElementById("btn-promo-replay");

    document.querySelectorAll("[data-open-promo]").forEach((b) => {
      b.addEventListener("click", openPromo);
    });

    if (barTrack) {
      barTrack.style.cursor = "pointer";
      barTrack.title = "點擊跳轉宣傳片時間";
      barTrack.addEventListener("click", (e) => {
        const rect = barTrack.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const wasFinished = elapsed >= DURATION;
        seekTo(ratio * DURATION);
        if (wasFinished) {
          paused = false;
          running = true;
          lastTs = 0;
          if (btnPlayPause) btnPlayPause.textContent = "暫停";
          syncBgmPlayback();
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(tick);
        }
      });
    }

    if (btnPlayPause) {
      btnPlayPause.addEventListener("click", () => {
        if (elapsed >= DURATION) {
          openPromo();
          return;
        }
        paused = !paused;
        btnPlayPause.textContent = paused ? "繼續" : "暫停";
        lastTs = 0;
        syncBgmPlayback();
      });
    }

    if (btnReplay) {
      btnReplay.addEventListener("click", openPromo);
    }

    if (btnMute) {
      btnMute.addEventListener("click", () => {
        muted = !muted;
        btnMute.textContent = muted ? "靜音" : "音效：開";
        syncBgmPlayback();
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

  // Expose API for testing & external seeking
  window.openPromoTrailer = openPromo;
  window.seekPromoTrailer = seekTo;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
