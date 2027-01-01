// 漫威街頭格鬥：蜘蛛人 VS 美國隊長
// Local 2-Player Fighting Game Engine (HTML5 Canvas + Web Audio Retro SFX)

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;   // 1240
const H = canvas.height;  // 690
const GROUND_Y = H - 64;
const GRAVITY = 1750;
const STAGE_LEFT = 55;
const STAGE_RIGHT = W - 55;

// ============================================================================
// Combat Balance & Feel Config (集中參數設定區，方便隨時微調)
// ============================================================================
const COMBAT_CONFIG = {
  // 命中停頓時間（秒）：輕攻擊 50ms、重攻擊與大招 120ms
  hitstop: {
    light: 0.05,
    heavy: 0.12,
    super: 0.12,
    superFreeze: 0.10,
    block: 0.04,
    ko: 0.16,
  },
  // 命中畫面震動強度（px）：僅重攻擊、大招與 KO 震動
  shake: {
    light: 0,
    heavy: 12,
    super: 18,
    ko: 18,
    decayRate: 42,
  },
  // 連段系統：2 連以上顯示連段數與連段總傷害，中斷後歸零
  combo: {
    timeout: 1.45,
    minDisplay: 2,
    popDuration: 0.18,
  },
  // 破防投技系統：近距離發動、破防、揮空硬直、短時間按投技掙脫、不可投空中／倒地
  throw: {
    range: 125,          // 近距離判定範圍（px）
    damage: 18,          // 投技傷害（無視防禦）
    cooldown: 0.95,      // 投技冷卻（秒）
    techWindow: 0.20,    // 被投方按投技鍵掙脫的反應視窗（秒，200ms）
    whiffRecovery: 0.56, // 揮空硬直時間（秒），讓對手能反擊
    postRecovery: 0.16,  // 投技完成後收招時間（秒）
    techRecovery: 0.22,  // 掙脫彈開硬直（秒）
    techPushVx: 260,     // 掙脫彈開速度
    knockbackX: 350,     // 摔飛水平速度
    knockbackY: -410,    // 摔飛垂直速度
    meterGain: 12,       // 投技命中獲得氣力
    aiChance: {
      easy:   { base: 0.08, vsBlock: 0.18, tech: 0.15 },
      normal: { base: 0.18, vsBlock: 0.44, tech: 0.35 },
      hard:   { base: 0.28, vsBlock: 0.70, tech: 0.58 },
    },
  },
  // 完美防禦（Just Guard / Parry）：命中前瞬間舉防觸發金光反彈、零傷、+25%氣力
  parry: {
    window: 0.13,       // 舉防後判定為完美防禦的時間窗（秒，130ms）
    meterGain: 25,      // 完美防禦立即獲得氣力
    hitstop: 0.10,      // 完美防禦頓幀（秒）
    attackerStun: 0.24, // 近戰被完美彈開時攻擊方硬直（秒）
  },
  // 大招特寫演出（Super Cut-In）
  superCutin: {
    duration: 1.05, // 特寫橫幅總顯示時間（秒，清楚看清大招名稱）
    freeze: 0.62,   // 發動大招瞬間暗場停頓時間（秒）
  },
  // 雙擊方向衝刺／後撤閃避（AA / DD 或 ←← / →→）
  dash: {
    doubleTapWindow: 0.26, // 雙擊判定時間窗（秒）
    duration: 0.16,        // 衝刺持續時間（秒）
    cooldown: 0.48,        // 衝刺冷卻（秒）
    forwardVx: 720,        // 前衝速度
    backVx: 660,           // 後撤速度
  },
  // 六顆無限寶石參數（力量／時間／空間／靈魂／現實／心靈）
  stones: {
    soulDuration: 7.0,     // 靈魂寶石：攻擊吸血持續秒數
    soulLifesteal: 0.40,   // 靈魂寶石：吸血比例（40%）
    realityDuration: 6.5,  // 現實寶石：幻影增傷持續秒數
    realityDamageMult: 1.20, // 現實寶石：攻擊 +20%
    mindDuration: 3.5,     // 心靈寶石：對手方向反轉秒數
    mindMeterGain: 15,     // 心靈寶石：拾取者額外獲得氣力
  },
  // 六張地圖專屬機關參數
  stageGimmicks: {
    harborCrateInterval: 11.0, // 港口碼頭：補強木箱空投間隔（秒）
    harborCrateHeal: 22,       // 打爆木箱回血
    harborCrateMeter: 25,      // 打爆木箱回氣力
    towerZoneInterval: 12.5,   // 大廈頂樓：充能區出現間隔（秒）
    towerZoneDuration: 6.5,    // 充能區持續時間（秒）
    towerZoneRadius: 88,       // 充能區半徑（px）
    towerMeterPerSec: 18,      // 站在充能區每秒回氣力
    heliWindInterval: 12.0,    // 空天母艦：強風間隔（秒）
    heliWindWarn: 1.5,         // 強風預警時間（秒）
    heliWindDuration: 4.5,     // 強風持續時間（秒）
    heliWindGroundPush: 72,    // 地面推力（px/s）
    heliWindAirPush: 155,      // 空中推力（px/s）
    wakandaPulseInterval: 10.5,// 瓦干達廣場：汎合金動能震波間隔（秒）
    wakandaPulseWarn: 1.35,    // 震波蓄能預警時間（秒）
    wakandaPulseRadius: 185,   // 震波彈飛半徑（px）
    wakandaLaunchVy: -860,     // 動能彈飛初速（px/s）
    wakandaPushVx: 390,        // 向外震開擊退力道（px/s）
    wakandaChipDmg: 8,         // 未防禦時微幅震波傷害
    asgardBoltInterval: 11.0,  // 阿斯嘉彩虹橋：虹橋落雷間隔（秒）
    asgardBoltWarn: 1.55,      // 落雷預警時間（秒）
    asgardBoltRadius: 82,      // 單道落雷判定半徑（px）
    asgardBoltDmg: 12,         // 落雷傷害（可舉防減傷 80%）
    sanctumPortalInterval: 12.0,// 至聖所大廳：秘法傳送門間隔（秒）
    sanctumPortalDuration: 9.0,// 傳送門開啟時間（秒）
    sanctumPortalCooldown: 1.3,// 傳送冷卻時間（秒，避免無限循環）
  },
};

// UI Buttons & Pre-Game Modals
const btnMenu = document.getElementById("btn-menu");
const btnPause = document.getElementById("btn-pause");
const btnTouch = document.getElementById("btn-touch");
const btnBgm = document.getElementById("btn-bgm");
const btnSound = document.getElementById("btn-sound");
const touchControlsEl = document.getElementById("touch-controls");
const pauseOverlay = document.getElementById("pause-overlay");
const btnPauseResume = document.getElementById("btn-pause-resume");
const btnPauseRestart = document.getElementById("btn-pause-restart");
const btnPauseMenu = document.getElementById("btn-pause-menu");
const resultOverlay = document.getElementById("result-overlay");
const resultWinnerTitle = document.getElementById("result-winner-title");
const resultScorePill = document.getElementById("result-score-pill");
const resultTimePill = document.getElementById("result-time-pill");
const resultStagePill = document.getElementById("result-stage-pill");
const resultCardP1 = document.getElementById("result-card-p1");
const resultCardP2 = document.getElementById("result-card-p2");
const resultP1Portrait = document.getElementById("result-p1-portrait");
const resultP2Portrait = document.getElementById("result-p2-portrait");
const resultP1Name = document.getElementById("result-p1-name");
const resultP2Name = document.getElementById("result-p2-name");
const resultP2Tag = document.getElementById("result-p2-tag");
const resultP1MaxCombo = document.getElementById("result-p1-max-combo");
const resultP2MaxCombo = document.getElementById("result-p2-max-combo");
const resultP1TotalDmg = document.getElementById("result-p1-total-dmg");
const resultP2TotalDmg = document.getElementById("result-p2-total-dmg");
const resultRematchStatus = document.getElementById("result-rematch-status");
const btnResultRematch = document.getElementById("btn-result-rematch");
const btnResultMenu = document.getElementById("btn-result-menu");
const movelistP1Tag = document.getElementById("movelist-p1-tag");
const movelistP1Title = document.getElementById("movelist-p1-title");
const movelistP1List = document.getElementById("movelist-p1-list");
const movelistP2Tag = document.getElementById("movelist-p2-tag");
const movelistP2Title = document.getElementById("movelist-p2-title");
const movelistP2List = document.getElementById("movelist-p2-list");
const movelistTip = document.getElementById("movelist-tip");
const deviceBadgeEl = document.getElementById("device-badge");
const headerStageTitleEl = document.getElementById("header-stage-title");
const btnToggleItemsLocal = document.getElementById("btn-toggle-items-local");
const btnToggleItemsOnline = document.getElementById("btn-toggle-items-online");
const onlineOptNoteEl = document.getElementById("online-opt-note");
const aiDifficultyBarEl = document.getElementById("ai-difficulty-bar");

const pregameModal = document.getElementById("pregame-modal");
const screenLoading = document.getElementById("screen-loading");
const loadingBarFill = document.getElementById("loading-bar-fill");
const loadingStatusText = document.getElementById("loading-status-text");
const loadingPctBadge = document.getElementById("loading-pct-badge");

const screenMode = document.getElementById("screen-mode");
const mode1pAiBtn = document.getElementById("mode-1p-ai");
const mode2pLocalBtn = document.getElementById("mode-2p-local");
const modeOnlineBtn = document.getElementById("mode-online");

const screenLocalSelect = document.getElementById("screen-local-select");
const localSelectTitle = document.getElementById("local-select-title");
const p2ColHead = document.getElementById("p2-col-head");
const btnBackFromLocal = document.getElementById("btn-back-from-local");
const mirrorHintEl = document.getElementById("mirror-hint");
const localMatchupPreview = document.getElementById("local-matchup-preview");
const btnStartLocalFight = document.getElementById("btn-start-local-fight");

const screenOnlineRoom = document.getElementById("screen-online-room");
const btnBackFromRoom = document.getElementById("btn-back-from-room");
const screenOnlineSelect = document.getElementById("screen-online-select");
const roomCodeInput = document.getElementById("room-code-input");
const btnRandomRoom = document.getElementById("btn-random-room");
const btnEnterRoom = document.getElementById("btn-enter-room");
const roomStatusEl = document.getElementById("room-status");
const activeRoomCodeEl = document.getElementById("active-room-code");
const myRoleBadgeEl = document.getElementById("my-role-badge");
const peerConnBadgeEl = document.getElementById("peer-conn-badge");
const HERO_ORDER = ["spidey", "cap", "hulk", "ironman"];
const HERO_META = {
  spidey: {
    id: "spidey",
    name: "SPIDER-MAN",
    zhName: "蜘蛛人",
    archetype: "機動飛行型",
    accent: "#f87171",
    softAccent: "#fca5a5",
    flashColor: "#ef4444",
    mirrorFilter: "hue-rotate(-26deg) saturate(1.18)",
    maxHp: 180,
    speed: 345,
    jumpForce: -880,
    maxAirJumps: 1,
    canHover: true,
    blockReduction: 0.79,
    displayH: 192,
    winVoice: "announcer_spidey_win",
    portraitKey: "portrait_spidey",
    idleKey: "spidey_idle",
    hitKey: "spidey_hit",
    maxKoAngle: 0.65,
  },
  cap: {
    id: "cap",
    name: "CAPTAIN AMERICA",
    zhName: "美國隊長",
    archetype: "盾牌防禦型",
    accent: "#60a5fa",
    softAccent: "#93c5fd",
    flashColor: "#3b82f6",
    mirrorFilter: "hue-rotate(28deg) saturate(1.1)",
    maxHp: 180,
    speed: 285,
    jumpForce: -830,
    maxAirJumps: 0,
    canHover: false,
    blockReduction: 0.85,
    displayH: 192,
    winVoice: "announcer_cap_win",
    portraitKey: "portrait_cap",
    idleKey: "cap_idle",
    hitKey: "cap_hit",
    maxKoAngle: 1.05,
  },
  hulk: {
    id: "hulk",
    name: "HULK",
    zhName: "浩克",
    archetype: "狂暴重裝型",
    accent: "#4ade80",
    softAccent: "#86efac",
    flashColor: "#22c55e",
    mirrorFilter: "hue-rotate(48deg) saturate(1.18)",
    maxHp: 210,
    speed: 256,
    jumpForce: -805,
    maxAirJumps: 0,
    canHover: false,
    blockReduction: 0.78,
    displayH: 212,
    winVoice: "announcer_hulk_win",
    portraitKey: "portrait_hulk",
    idleKey: "hulk_idle",
    hitKey: "hulk_hit",
    maxKoAngle: 1.05,
  },
  ironman: {
    id: "ironman",
    name: "IRON MAN",
    zhName: "鋼鐵人",
    archetype: "浮空砲擊型",
    accent: "#fbbf24",
    softAccent: "#fde047",
    flashColor: "#38bdf8",
    mirrorFilter: "hue-rotate(192deg) saturate(1.18)",
    maxHp: 181,
    speed: 316,
    jumpForce: -855,
    maxAirJumps: 1,
    canHover: true,
    blockReduction: 0.80,
    displayH: 194,
    winVoice: "announcer_ironman_win",
    portraitKey: "portrait_ironman",
    idleKey: "ironman_idle",
    hitKey: "ironman_hit",
    maxKoAngle: 0.90,
  },
};

function sanitizeHero(id, fallback = "spidey") {
  return HERO_META[id] ? id : fallback;
}

const pickHeroBtns = {};
const heroTagsEls = {};
for (const hid of HERO_ORDER) {
  pickHeroBtns[hid] = document.getElementById(`pick-${hid}`);
  heroTagsEls[hid] = document.getElementById(`tags-${hid}`);
}
const p1ReadyStatusEl = document.getElementById("p1-ready-status");
const p2ReadyStatusEl = document.getElementById("p2-ready-status");
const btnLeaveRoom = document.getElementById("btn-leave-room");
const btnReadyFight = document.getElementById("btn-ready-fight");

let aiEnabled = false;
let aiDifficulty = "normal"; // "easy" | "normal" | "hard"
const AI_DIFF_META = {
  easy: {
    id: "easy",
    short: "簡單",
    label: "🌱 簡單",
    reactWindow: 0.96,
    blockMult: 0.36,
    evadeJumpMult: 0.35,
    cdScale: 1.85,
    superRoll: 0.28,
    lightRoll: 0.44,
    heavyRoll: 0.30,
    specialRoll: 0.28,
    itemRange: 140,
    hesitateDist: 165,
  },
  normal: {
    id: "normal",
    short: "普通",
    label: "普通",
    reactWindow: 0.52,
    blockMult: 1.0,
    evadeJumpMult: 1.0,
    cdScale: 1.0,
    superRoll: 0.55,
    lightRoll: 0.65,
    heavyRoll: 0.50,
    specialRoll: 0.48,
    itemRange: 310,
    hesitateDist: 130,
  },
  hard: {
    id: "hard",
    short: "困難",
    label: "🔥 困難",
    reactWindow: 0.28,
    blockMult: 1.55,
    evadeJumpMult: 1.45,
    cdScale: 0.58,
    superRoll: 0.90,
    lightRoll: 0.84,
    heavyRoll: 0.72,
    specialRoll: 0.68,
    itemRange: 460,
    hesitateDist: 108,
  },
};

function sanitizeAiDiff(d) {
  return AI_DIFF_META[d] ? d : "normal";
}

let p1Hero = "spidey";
let p2HeroOverride = "cap";

const STAGE_ORDER = ["harbor", "tower", "helicarrier", "wakanda", "asgard", "sanctum"];
const STAGE_META = {
  harbor: {
    id: "harbor",
    zhName: "港口碼頭",
    headerTitle: "漫威超級英雄：港口決戰",
    assetKey: "stageBg",
  },
  tower: {
    id: "tower",
    zhName: "大廈頂樓",
    headerTitle: "漫威超級英雄：大廈頂樓決戰",
    assetKey: "stageTower",
  },
  helicarrier: {
    id: "helicarrier",
    zhName: "空天母艦",
    headerTitle: "漫威超級英雄：空天母艦決戰",
    assetKey: "stageHelicarrier",
  },
  wakanda: {
    id: "wakanda",
    zhName: "瓦干達廣場",
    headerTitle: "漫威超級英雄：瓦干達決戰",
    assetKey: "stageWakanda",
  },
  asgard: {
    id: "asgard",
    zhName: "阿斯嘉彩虹橋",
    headerTitle: "漫威超級英雄：阿斯嘉決戰",
    assetKey: "stageAsgard",
  },
  sanctum: {
    id: "sanctum",
    zhName: "至聖所大廳",
    headerTitle: "漫威超級英雄：至聖所決戰",
    assetKey: "stageSanctum",
  },
};

let selectedStageChoice = "harbor"; // "harbor" | "tower" | "helicarrier" | "random"
let activeStageId = "harbor";
let itemsEnabled = true; // Freely toggleable Infinity Stones & Supply Drops

function sanitizeStageChoice(st) {
  return st === "random" || STAGE_META[st] ? st : "harbor";
}

function resolveStageId(choice) {
  if (choice === "random") {
    return STAGE_ORDER[Math.floor(Math.random() * STAGE_ORDER.length)];
  }
  return STAGE_META[choice] ? choice : "harbor";
}

function applyStageHeader() {
  const meta = STAGE_META[activeStageId] || STAGE_META.harbor;
  if (headerStageTitleEl) {
    headerStageTitleEl.textContent = meta.headerTitle;
  }
}
let touchMode = "auto"; // "auto" | "on" | "off"
let bgmEnabled = true;
let soundEnabled = true;

function showPregameScreen(name) {
  if (!pregameModal) return;
  const screens = {
    loading: screenLoading,
    mode: screenMode,
    "local-select": screenLocalSelect,
    "online-room": screenOnlineRoom,
    "online-select": screenOnlineSelect,
  };
  if (name === "none") {
    pregameModal.classList.add("hidden");
    if (typeof syncPauseUI === "function") syncPauseUI();
    if (typeof syncResultOverlayUI === "function") syncResultOverlayUI();
    return;
  }
  pregameModal.classList.remove("hidden");
  for (const [k, el] of Object.entries(screens)) {
    if (el) el.classList.toggle("hidden", k !== name);
  }
  if (typeof syncPauseUI === "function") syncPauseUI();
  if (typeof syncResultOverlayUI === "function") syncResultOverlayUI();
}

// ============================================================================
// Asset Loading (Images + Audio with Progress Bar)
// ============================================================================
const ASSET_PATHS = {
  stageBg: "assets/stage_bg.png",
  stageTower: "assets/stage_tower.png",
  stageHelicarrier: "assets/stage_helicarrier.png",
  stageWakanda: "assets/stage_wakanda.png",
  stageAsgard: "assets/stage_asgard.png",
  stageSanctum: "assets/stage_sanctum.png",
  keyVisual: "assets/battle_key_visual.png?v=20261224_2",
  portrait_spidey: "assets/portrait_spidey.png",
  portrait_cap: "assets/portrait_cap.png",
  portrait_hulk: "assets/portrait_hulk.png",
  portrait_ironman: "assets/portrait_ironman.png",
  spidey_idle: "assets/spidey_idle.png",
  spidey_punch: "assets/spidey_punch.png",
  spidey_kick: "assets/spidey_kick.png",
  spidey_web: "assets/spidey_web.png",
  spidey_hit: "assets/spidey_hit.png",
  web_blast: "assets/web_blast.png",
  cap_idle: "assets/cap_idle.png",
  cap_punch: "assets/cap_punch.png",
  cap_bash: "assets/cap_bash.png",
  cap_throw: "assets/cap_throw.png",
  cap_hit: "assets/cap_hit.png",
  cap_shield_spin: "assets/cap_shield_spin.png",
  hulk_idle: "assets/hulk_idle.png",
  hulk_punch: "assets/hulk_punch.png",
  hulk_smash: "assets/hulk_smash.png",
  hulk_hit: "assets/hulk_hit.png",
  ironman_idle: "assets/ironman_idle.png",
  ironman_punch: "assets/ironman_punch.png",
  ironman_blast: "assets/ironman_blast.png",
  ironman_hit: "assets/ironman_hit.png",
};

const VOICE_PATHS = {
  announcer_round1: "assets/audio/announcer_round1.wav",
  announcer_round2: "assets/audio/announcer_round2.wav",
  announcer_final: "assets/audio/announcer_final.wav",
  announcer_ko: "assets/audio/announcer_ko.wav",
  announcer_timeover: "assets/audio/announcer_timeover.wav",
  announcer_spidey_win: "assets/audio/announcer_spidey_win.wav",
  announcer_cap_win: "assets/audio/announcer_cap_win.wav",
  announcer_hulk_win: "assets/audio/announcer_hulk_win.wav",
  announcer_ironman_win: "assets/audio/announcer_ironman_win.wav",
  spidey_web: "assets/audio/spidey_web.wav",
  spidey_kick: "assets/audio/spidey_kick.wav",
  spidey_super: "assets/audio/spidey_super.wav",
  cap_bash: "assets/audio/cap_bash.wav",
  cap_throw: "assets/audio/cap_throw.wav",
  cap_super: "assets/audio/cap_super.wav",
  hulk_smash: "assets/audio/hulk_smash.wav",
  hulk_clap: "assets/audio/hulk_clap.wav",
  hulk_super: "assets/audio/hulk_super.wav",
  ironman_heavy: "assets/audio/ironman_heavy.wav",
  ironman_repulsor: "assets/audio/ironman_repulsor.wav",
  ironman_super: "assets/audio/ironman_super.wav",
};

const assets = {};
const bgmAudio = new Audio("assets/audio/bgm_battle.mp3");
bgmAudio.loop = true;
bgmAudio.volume = 0.34;
bgmAudio.preload = "auto";

const voiceBank = {};

function loadAssets(onReady) {
  const imgEntries = Object.entries(ASSET_PATHS);
  const voiceEntries = Object.entries(VOICE_PATHS);
  const totalItems = imgEntries.length + voiceEntries.length + 1; // +1 for BGM
  let loadedItems = 0;
  let finished = false;

  const updateProgress = (label) => {
    loadedItems++;
    const pct = Math.min(100, Math.round((loadedItems / totalItems) * 100));
    if (loadingBarFill) loadingBarFill.style.width = `${pct}%`;
    if (loadingPctBadge) loadingPctBadge.textContent = `${pct}%`;
    if (loadingStatusText) loadingStatusText.textContent = `${label} (${loadedItems}/${totalItems} · ${pct}%)`;
    if (loadedItems >= totalItems && !finished) {
      finished = true;
      setTimeout(onReady, 250);
    }
  };

  for (const [key, src] of imgEntries) {
    const img = new Image();
    img.onload = () => updateProgress("正在載入角色與舞台圖像...");
    img.onerror = () => {
      console.warn("Failed to load asset:", src);
      updateProgress("正在載入角色與舞台圖像...");
    };
    img.src = src;
    assets[key] = img;
  }

  const preloadAudioWithTimeout = (audioEl, label) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      updateProgress(label);
    };
    audioEl.addEventListener("canplaythrough", done, { once: true });
    audioEl.addEventListener("loadeddata", done, { once: true });
    audioEl.addEventListener("error", done, { once: true });
    setTimeout(done, 1400); // Safe fallback on browsers that defer audio preload before gesture
  };

  preloadAudioWithTimeout(bgmAudio, "正在載入對戰音樂與語音...");
  for (const [key, src] of voiceEntries) {
    const a = new Audio(src);
    a.preload = "auto";
    voiceBank[key] = a;
    preloadAudioWithTimeout(a, "正在載入對戰音樂與語音...");
  }
}

const lastVoiceAt = { announcer: 0, p1: 0, p2: 0, spidey: 0, cap: 0, hulk: 0, ironman: 0 };

function startBgm() {
  if (!bgmEnabled) return;
  bgmAudio.volume = 0.34;
  if (bgmAudio.paused) {
    bgmAudio.play().catch(() => {});
  }
}

function duckBgm(low = true) {
  bgmAudio.volume = low ? 0.14 : 0.34;
}

function playVoice(key, channel = "announcer", volume = 0.92, cooldownMs = 350, fromNet = false) {
  if (!fromNet) {
    queueNetEvent({ k: "voice", v: key, ch: channel, vol: volume });
  }
  if (!soundEnabled) return;
  const now = performance.now();
  if (now - (lastVoiceAt[channel] || 0) < cooldownMs) return;
  lastVoiceAt[channel] = now;

  const src = VOICE_PATHS[key];
  if (!src) return;
  const clip = new Audio(src);
  clip.volume = volume;
  clip.play().catch(() => {});
}

let audioCtx = null;
function ensureAudio() {
  if (!soundEnabled) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq = 220, endFreq = 80, duration = 0.12, type = "square", gain = 0.16 }) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(now);
  osc.stop(now + duration);
}

const sfx = {
  punch: (fromNet = false) => {
    playTone({ freq: 260, endFreq: 75, duration: 0.09, type: "sawtooth", gain: 0.15 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "punch" });
  },
  heavyHit: (fromNet = false) => {
    playTone({ freq: 180, endFreq: 42, duration: 0.18, type: "square", gain: 0.2 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "heavyHit" });
  },
  block: (fromNet = false) => {
    playTone({ freq: 620, endFreq: 340, duration: 0.08, type: "triangle", gain: 0.14 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "block" });
  },
  webShoot: (fromNet = false) => {
    playTone({ freq: 760, endFreq: 240, duration: 0.14, type: "sine", gain: 0.13 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "webShoot" });
  },
  shieldThrow: (fromNet = false) => {
    playTone({ freq: 520, endFreq: 880, duration: 0.15, type: "triangle", gain: 0.14 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "shieldThrow" });
  },
  hulkSmash: (fromNet = false) => {
    playTone({ freq: 145, endFreq: 34, duration: 0.24, type: "sawtooth", gain: 0.22 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "hulkSmash" });
  },
  thunderclap: (fromNet = false) => {
    playTone({ freq: 210, endFreq: 48, duration: 0.22, type: "square", gain: 0.2 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "thunderclap" });
  },
  repulsor: (fromNet = false) => {
    playTone({ freq: 920, endFreq: 310, duration: 0.14, type: "sawtooth", gain: 0.14 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "repulsor" });
  },
  unibeam: (fromNet = false) => {
    playTone({ freq: 420, endFreq: 1380, duration: 0.34, type: "sawtooth", gain: 0.18 });
    setTimeout(() => playTone({ freq: 860, endFreq: 260, duration: 0.25, type: "triangle", gain: 0.15 }), 90);
    if (!fromNet) queueNetEvent({ k: "sfx", v: "unibeam" });
  },
  itemSpawn: (fromNet = false) => {
    playTone({ freq: 540, endFreq: 980, duration: 0.16, type: "sine", gain: 0.12 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "itemSpawn" });
  },
  itemPickup: (fromNet = false) => {
    playTone({ freq: 520, endFreq: 1040, duration: 0.12, type: "triangle", gain: 0.16 });
    setTimeout(() => playTone({ freq: 780, endFreq: 1320, duration: 0.14, type: "sine", gain: 0.14 }), 70);
    if (!fromNet) queueNetEvent({ k: "sfx", v: "itemPickup" });
  },
  jump: (fromNet = false) => {
    playTone({ freq: 220, endFreq: 480, duration: 0.1, type: "square", gain: 0.08 });
    if (!fromNet) queueNetEvent({ k: "sfx", v: "jump" });
  },
  superMove: (fromNet = false) => {
    playTone({ freq: 300, endFreq: 960, duration: 0.28, type: "sawtooth", gain: 0.18 });
    setTimeout(() => playTone({ freq: 640, endFreq: 1280, duration: 0.22, type: "square", gain: 0.14 }), 90);
    if (!fromNet) queueNetEvent({ k: "sfx", v: "superMove" });
  },
  ko: (fromNet = false) => {
    playTone({ freq: 190, endFreq: 32, duration: 0.45, type: "sawtooth", gain: 0.22 });
    setTimeout(() => playTone({ freq: 130, endFreq: 28, duration: 0.45, type: "square", gain: 0.18 }), 110);
    if (!fromNet) queueNetEvent({ k: "sfx", v: "ko" });
  },
  roundStart: (fromNet = false) => {
    playTone({ freq: 440, endFreq: 440, duration: 0.12, type: "square", gain: 0.12 });
    setTimeout(() => playTone({ freq: 660, endFreq: 660, duration: 0.22, type: "square", gain: 0.15 }), 140);
    if (!fromNet) queueNetEvent({ k: "sfx", v: "roundStart" });
  },
};

// ============================================================================
// Online 4-Digit Room Multiplayer (WebRTC P2P via PeerJS)
// ============================================================================
const net = {
  active: false,
  role: null, // "host" (1P) | "guest" (2P)
  roomCode: "",
  peer: null,
  conn: null,
  peerJoined: false,
  myHero: "spidey",
  peerHero: "cap",
  myReady: false,
  peerReady: false,
  snapTick: 0,
  pendingEvents: [],
  remoteHeld: { left: false, right: false, jumpHeld: false, block: false },
  remoteLatch: { jump: false, light: false, heavy: false, special: false, superMove: false, throwMove: false, dashDir: 0 },
  guestLatch: { jump: false, light: false, heavy: false, special: false, superMove: false, throwMove: false, dashDir: 0 },
  lastSentHeld: { left: false, right: false, jumpHeld: false, block: false },
  connectTimeout: null,
};

function queueNetEvent(ev) {
  if (net.active && net.role === "host" && net.conn && net.conn.open) {
    if (net.pendingEvents.length < 40) net.pendingEvents.push(ev);
  }
}

function setRoomStatus(msg, color = "#93c5fd") {
  if (!roomStatusEl) return;
  roomStatusEl.textContent = msg;
  roomStatusEl.style.color = color;
}

function updateLobbyUI() {
  if (!screenOnlineRoom || !screenOnlineSelect) return;
  if (!net.active) {
    showPregameScreen("online-room");
    return;
  }
  showPregameScreen("online-select");

  activeRoomCodeEl.textContent = net.roomCode;
  myRoleBadgeEl.textContent = net.role === "host" ? "你是 1P（房主）" : "你是 2P（挑戰者）";
  myRoleBadgeEl.classList.toggle("is-p2", net.role === "guest");
  peerConnBadgeEl.textContent = net.peerJoined ? "好友已連線 ✓" : "等待好友輸入房號加入...";
  peerConnBadgeEl.style.color = net.peerJoined ? "#4ade80" : "#fbbf24";

  const p1Choice = net.role === "host" ? net.myHero : net.peerHero;
  const p2Choice = net.role === "host" ? net.peerHero : net.myHero;
  const p1Rdy = net.role === "host" ? net.myReady : net.peerReady;
  const p2Rdy = net.role === "host" ? net.peerReady : net.myReady;

  const mkChip = (txt, cls) => {
    const s = document.createElement("span");
    s.className = `pick-chip ${cls}`;
    s.textContent = txt;
    return s;
  };
  for (const hid of HERO_ORDER) {
    if (pickHeroBtns[hid]) pickHeroBtns[hid].classList.toggle("selected-mine", net.myHero === hid);
    if (heroTagsEls[hid]) {
      heroTagsEls[hid].innerHTML = "";
      if (p1Choice === hid) heroTagsEls[hid].appendChild(mkChip("1P 已選", "p1"));
      if (net.peerJoined && p2Choice === hid) heroTagsEls[hid].appendChild(mkChip("2P 已選", "p2"));
    }
  }

  p1ReadyStatusEl.textContent = `1P：${p1Rdy ? "已準備 ✓" : "選角中"}`;
  p1ReadyStatusEl.style.color = p1Rdy ? "#4ade80" : "#e2e8f0";
  p2ReadyStatusEl.textContent = !net.peerJoined
    ? "2P：等待加入"
    : `2P：${p2Rdy ? "已準備 ✓" : "選角中"}`;
  p2ReadyStatusEl.style.color = p2Rdy ? "#4ade80" : "#fbbf24";

  btnReadyFight.disabled = !net.peerJoined;
  btnReadyFight.textContent = net.myReady ? "取消準備" : "準備開戰！";
  syncBattleOptionsUI();
  if (typeof updateMovelistUI === "function") updateMovelistUI();
}

function getNetBufferedAmount() {
  try {
    return net.conn && net.conn.dataChannel ? net.conn.dataChannel.bufferedAmount || 0 : 0;
  } catch {
    return 0;
  }
}

function sendNet(obj, isRealtime = false) {
  if (net.conn && net.conn.open) {
    if (isRealtime && getNetBufferedAmount() > 24576) return;
    try { net.conn.send(obj); } catch {}
  }
}

function leaveOnlineRoom(silent = false) {
  if (net.connectTimeout) {
    clearTimeout(net.connectTimeout);
    net.connectTimeout = null;
  }
  try { if (net.conn) net.conn.close(); } catch {}
  try { if (net.peer) net.peer.destroy(); } catch {}
  net.active = false;
  net.role = null;
  net.roomCode = "";
  net.peer = null;
  net.conn = null;
  net.peerJoined = false;
  net.myReady = false;
  net.peerReady = false;
  if (!silent) {
    setRoomStatus("尚未連線 · 請輸入 4 碼房號", "#93c5fd");
    updateLobbyUI();
  }
}

function wireConnection(conn, beforeOpen = null) {
  net.conn = conn;
  let didOpen = false;
  const handleOpen = () => {
    if (didOpen || net.conn !== conn) return;
    if (beforeOpen && beforeOpen() === false) return;
    didOpen = true;
    if (net.connectTimeout) {
      clearTimeout(net.connectTimeout);
      net.connectTimeout = null;
    }
    net.peerJoined = true;
    net.myReady = false;
    net.peerReady = false;
    sendNet({
      type: "select",
      hero: net.myHero,
      ready: net.myReady,
      ...(net.role === "host" ? { stage: selectedStageChoice, items: itemsEnabled } : {}),
    });
    updateLobbyUI();
    updateTouchSkillLabels();
  };

  if (conn.open) {
    handleOpen();
  } else {
    conn.on("open", handleOpen);
  }

  conn.on("data", (msg) => {
    if (net.conn !== conn || !msg || typeof msg !== "object") return;
    if (!net.peerJoined && net.active) {
      net.peerJoined = true;
    }
    if (msg.type === "select") {
      net.peerHero = sanitizeHero(msg.hero, "spidey");
      net.peerReady = !!msg.ready;
      if (net.role === "guest") {
        if (msg.stage) selectedStageChoice = sanitizeStageChoice(msg.stage);
        if (typeof msg.items === "boolean") itemsEnabled = msg.items;
      }
      updateLobbyUI();
      checkBothReadyToStart();
    } else if (msg.type === "settings" && net.role === "guest") {
      if (msg.stage) selectedStageChoice = sanitizeStageChoice(msg.stage);
      if (typeof msg.items === "boolean") itemsEnabled = msg.items;
      updateLobbyUI();
    } else if (msg.type === "start_match") {
      p1Hero = msg.p1Hero;
      p2HeroOverride = msg.p2Hero;
      if (msg.stageChoice) selectedStageChoice = sanitizeStageChoice(msg.stageChoice);
      if (msg.activeStageId && STAGE_META[msg.activeStageId]) activeStageId = msg.activeStageId;
      if (typeof msg.itemsEnabled === "boolean") itemsEnabled = msg.itemsEnabled;
      applyStageHeader();
      showPregameScreen("none");
      resetRound(false, true);
      updateTouchSkillLabels();
    } else if (msg.type === "input" && net.role === "host") {
      const s = msg.state;
      if (!s) return;
      net.remoteHeld.left = !!s.left;
      net.remoteHeld.right = !!s.right;
      net.remoteHeld.jumpHeld = !!s.jumpHeld;
      net.remoteHeld.block = !!s.block;
      if (s.jump) net.remoteLatch.jump = true;
      if (s.light) net.remoteLatch.light = true;
      if (s.heavy) net.remoteLatch.heavy = true;
      if (s.special) net.remoteLatch.special = true;
      if (s.superMove) net.remoteLatch.superMove = true;
      if (s.throwMove) net.remoteLatch.throwMove = true;
      if (s.dashDir) net.remoteLatch.dashDir = s.dashDir;
    } else if (msg.type === "snap" && net.role === "guest") {
      applySnapshotFromHost(msg);
    } else if ((msg.type === "rematch" || msg.type === "rematch_vote") && net.role === "host") {
      if (gameState.phase === "match_over") {
        gameState.rematchVotes.p2 = msg.type === "rematch" ? true : msg.agreed !== false;
        syncResultOverlayUI();
        if (gameState.rematchVotes.p1 && gameState.rematchVotes.p2) {
          resetRound(false, true);
        }
        sendNet(buildSnapshot());
      }
    } else if (msg.type === "pause" && net.role === "host") {
      if (canPauseNow() || !msg.paused) {
        setPaused(!!msg.paused, false);
      }
    } else if (msg.type === "back_to_select") {
      net.myReady = false;
      net.peerReady = false;
      updateLobbyUI();
    }
  });

  conn.on("close", () => {
    if (net.conn !== conn) return;
    setPaused(false, true);
    net.peerJoined = false;
    net.peerReady = false;
    net.myReady = false;
    setRoomStatus("對方已斷線離開房間", "#f87171");
    if (pregameModal && !pregameModal.classList.contains("hidden")) {
      updateLobbyUI();
    } else {
      gameState.bannerText = "對方已斷線";
      gameState.winnerText = "連線中斷，可按「模式／選角」重新開房";
      gameState.phase = "match_over";
    }
  });
}

function checkBothReadyToStart() {
  if (net.active && net.role === "host" && net.peerJoined && net.myReady && net.peerReady) {
    p1Hero = net.myHero;
    p2HeroOverride = net.peerHero;
    activeStageId = resolveStageId(selectedStageChoice);
    applyStageHeader();
    sendNet({
      type: "start_match",
      p1Hero,
      p2Hero: p2HeroOverride,
      stageChoice: selectedStageChoice,
      activeStageId,
      itemsEnabled,
    });
    showPregameScreen("none");
    resetRound(false, true);
    updateTouchSkillLabels();
  }
}

function enterOnlineRoom(code) {
  if (typeof Peer === "undefined") {
    setRoomStatus("PeerJS 尚未載入，請檢查網路連線", "#f87171");
    return;
  }
  leaveOnlineRoom(true);
  net.roomCode = code;
  const roomPeerId = `mgf-2026-room-${code}`;
  setRoomStatus(`正在搜尋房間 ${code}...`, "#fde047");

  const startAsHost = () => {
    if (net.connectTimeout) { clearTimeout(net.connectTimeout); net.connectTimeout = null; }
    try { if (net.peer) net.peer.destroy(); } catch {}
    setRoomStatus(`正在建立房間 ${code}...`, "#fde047");
    const hostPeer = new Peer(roomPeerId, { debug: 0 });
    net.peer = hostPeer;

    hostPeer.on("open", () => {
      net.active = true;
      net.role = "host";
      net.myHero = "spidey";
      net.peerHero = "cap";
      net.peerJoined = false;
      net.myReady = false;
      net.peerReady = false;
      aiEnabled = false;
      updateLobbyUI();
      updateTouchSkillLabels();
    });

    hostPeer.on("connection", (conn) => {
      if (net.conn && net.conn.open) {
        conn.close();
        return;
      }
      wireConnection(conn);
    });

    hostPeer.on("error", (err) => {
      if (err && err.type === "unavailable-id") {
        joinAsGuest();
      } else {
        setRoomStatus(`連線錯誤 (${err ? err.type : "unknown"})，請重試`, "#f87171");
      }
    });
  };

  const joinAsGuest = () => {
    try { if (net.peer) net.peer.destroy(); } catch {}
    const guestPeer = new Peer({ debug: 0 });
    net.peer = guestPeer;
    let switchedToHost = false;

    guestPeer.on("open", () => {
      const conn = guestPeer.connect(roomPeerId, { reliable: true });
      net.connectTimeout = setTimeout(() => {
        if (!conn.open && !switchedToHost) {
          switchedToHost = true;
          startAsHost();
        }
      }, 4500);

      wireConnection(conn, () => {
        if (switchedToHost || net.peer !== guestPeer) return false;
        net.active = true;
        net.role = "guest";
        net.myHero = "cap";
        net.peerHero = "spidey";
        aiEnabled = false;
        return true;
      });
    });

    guestPeer.on("error", (err) => {
      if (err && err.type === "peer-unavailable" && !switchedToHost) {
        switchedToHost = true;
        startAsHost();
      } else if (!switchedToHost) {
        setRoomStatus(`連線失敗 (${err ? err.type : "error"})，請再試一次`, "#f87171");
      }
    });
  };

  joinAsGuest();
}

function buildSnapshot() {
  const packFighter = (f) => ({
    id: f.id,
    x: Math.round(f.x * 10) / 10,
    y: Math.round(f.y * 10) / 10,
    vx: Math.round(f.vx),
    vy: Math.round(f.vy),
    facing: f.facing,
    hp: Math.round(f.hp * 10) / 10,
    trailHp: Math.round(f.trailHp * 10) / 10,
    meter: Math.round(f.meter * 10) / 10,
    state: f.state,
    moveKey: f.currentMoveKey,
    moveEmpowered: !!(f.currentMove && f.currentMove.empowered),
    moveElapsed: Math.round(f.moveElapsed * 1000) / 1000,
    hasShield: f.hasShield,
    shieldChargedTimer: Math.round(f.shieldChargedTimer * 100) / 100,
    spiderSenseTimer: Math.round((f.spiderSenseTimer || 0) * 100) / 100,
    rageTimer: Math.round((f.rageTimer || 0) * 100) / 100,
    arcChargeTimer: Math.round((f.arcChargeTimer || 0) * 100) / 100,
    slamWaveTimer: Math.round((f.slamWaveTimer || 0) * 100) / 100,
    slamWaveX: Math.round(f.slamWaveX || f.x),
    powerBuffTimer: Math.round((f.powerBuffTimer || 0) * 100) / 100,
    timeBuffTimer: Math.round((f.timeBuffTimer || 0) * 100) / 100,
    spaceBuffTimer: Math.round((f.spaceBuffTimer || 0) * 100) / 100,
    soulBuffTimer: Math.round((f.soulBuffTimer || 0) * 100) / 100,
    realityBuffTimer: Math.round((f.realityBuffTimer || 0) * 100) / 100,
    mindConfuseTimer: Math.round((f.mindConfuseTimer || 0) * 100) / 100,
    slowTimer: Math.round(f.slowTimer * 100) / 100,
    isRegening: f.isRegening,
    isGliding: f.isGliding,
    airJumpsLeft: f.airJumpsLeft,
    alive: f.alive,
    koRotation: Math.round(f.koRotation * 1000) / 1000,
    comboCount: f.comboCount || 0,
    comboDamage: Math.round(f.comboDamage || 0),
    comboTimer: Math.round((f.comboTimer || 0) * 100) / 100,
    cooldowns: {
      light: Math.round(f.cooldowns.light * 100) / 100,
      heavy: Math.round(f.cooldowns.heavy * 100) / 100,
      special: Math.round(f.cooldowns.special * 100) / 100,
      super: Math.round(f.cooldowns.super * 100) / 100,
      throw: Math.round((f.cooldowns.throw || 0) * 100) / 100,
    },
  });

  const events = net.pendingEvents.splice(0, net.pendingEvents.length);
  return {
    type: "snap",
    phase: gameState.phase,
    paused: !!gameState.paused,
    hitstop: Math.round(gameState.hitstop * 1000) / 1000,
    round: gameState.round,
    timer: Math.round(gameState.timer * 10) / 10,
    p1Wins: gameState.p1Wins,
    p2Wins: gameState.p2Wins,
    bannerText: gameState.bannerText,
    winnerText: gameState.winnerText,
    matchStats: {
      p1MaxCombo: gameState.matchStats.p1MaxCombo,
      p2MaxCombo: gameState.matchStats.p2MaxCombo,
      p1TotalDamage: Math.round(gameState.matchStats.p1TotalDamage),
      p2TotalDamage: Math.round(gameState.matchStats.p2TotalDamage),
      elapsedSec: Math.round(gameState.matchStats.elapsedSec * 10) / 10,
    },
    rematchVotes: {
      p1: !!gameState.rematchVotes.p1,
      p2: !!gameState.rematchVotes.p2,
    },
    activeStageId,
    itemsEnabled,
    p1: packFighter(gameState.p1),
    p2: packFighter(gameState.p2),
    projectiles: gameState.projectiles.map((p) => ({
      type: p.type,
      x: Math.round(p.x),
      y: Math.round(p.y),
      vx: Math.round(p.vx),
      spin: Math.round(p.spin * 100) / 100,
    })),
    items: (gameState.items || []).map((it) => ({
      kind: it.kind,
      x: Math.round(it.x),
      y: Math.round(it.y),
      landed: !!it.landed,
      life: Math.round(it.life * 10) / 10,
    })),
    stageGimmick: gameState.stageGimmick
      ? {
          kind: gameState.stageGimmick.kind,
          x: Math.round(gameState.stageGimmick.x || 0),
          x1: Math.round(gameState.stageGimmick.x1 || 0),
          x2: Math.round(gameState.stageGimmick.x2 || 0),
          y: Math.round(gameState.stageGimmick.y || 0),
          hp: gameState.stageGimmick.hp || 0,
          landed: !!gameState.stageGimmick.landed,
          active: !!gameState.stageGimmick.active,
          warning: !!gameState.stageGimmick.warning,
          dir: gameState.stageGimmick.dir || 1,
          timer: Math.round((gameState.stageGimmick.timer || 0) * 10) / 10,
          radius: gameState.stageGimmick.radius || 88,
        }
      : null,
    events,
  };
}

function applySnapshotFromHost(snap) {
  const applyF = (target, src) => {
    const fresh = !target || target.id !== src.id;
    if (fresh) {
      target = createFighter(src.id, src.x, src.facing);
    }
    const bigJump = fresh || snap.phase !== "fighting" || Math.abs(target.x - src.x) > 95 || Math.abs(target.y - src.y) > 95;
    if (bigJump) {
      target.x = src.x;
      target.y = src.y;
    } else {
      target.x += (src.x - target.x) * 0.45;
      target.y += (src.y - target.y) * 0.45;
    }
    target._netTargetX = src.x;
    target._netTargetY = src.y;
    target.vx = src.vx;
    target.vy = src.vy;
    target.facing = src.facing;
    target.hp = src.hp;
    target.trailHp = src.trailHp;
    target.meter = src.meter;
    target.state = src.state;
    target.currentMoveKey = src.moveKey;
    target.currentMove = src.moveKey ? { ...MOVE_DATA[src.id][src.moveKey], empowered: src.moveEmpowered } : null;
    target.moveElapsed = src.moveElapsed;
    target.hasShield = src.hasShield;
    target.shieldChargedTimer = src.shieldChargedTimer;
    target.spiderSenseTimer = src.spiderSenseTimer || 0;
    target.rageTimer = src.rageTimer || 0;
    target.arcChargeTimer = src.arcChargeTimer || 0;
    target.slamWaveTimer = src.slamWaveTimer || 0;
    target.slamWaveX = src.slamWaveX ?? target.x;
    target.powerBuffTimer = src.powerBuffTimer || 0;
    target.timeBuffTimer = src.timeBuffTimer || 0;
    target.spaceBuffTimer = src.spaceBuffTimer || 0;
    target.soulBuffTimer = src.soulBuffTimer || 0;
    target.realityBuffTimer = src.realityBuffTimer || 0;
    target.mindConfuseTimer = src.mindConfuseTimer || 0;
    target.slowTimer = src.slowTimer;
    target.isRegening = src.isRegening;
    target.isGliding = src.isGliding;
    target.airJumpsLeft = src.airJumpsLeft;
    target.alive = src.alive;
    target.koRotation = src.koRotation;
    if ((src.comboCount || 0) > (target.comboCount || 0)) {
      target.comboPopTimer = COMBAT_CONFIG.combo.popDuration;
    }
    target.comboCount = src.comboCount || 0;
    target.comboDamage = src.comboDamage || 0;
    target.comboTimer = src.comboTimer || 0;
    target.cooldowns = src.cooldowns;
    return target;
  };

  if (snap.phase === "intro" && gameState.phase !== "intro") {
    startBgm();
    duckBgm(false);
  }
  if (snap.phase === "round_over" && gameState.phase !== "round_over") {
    duckBgm(true);
  }

  if (snap.activeStageId && STAGE_META[snap.activeStageId] && snap.activeStageId !== activeStageId) {
    activeStageId = snap.activeStageId;
    applyStageHeader();
  }
  if (typeof snap.itemsEnabled === "boolean") {
    itemsEnabled = snap.itemsEnabled;
  }
  gameState.phase = snap.phase;
  gameState.hitstop = snap.hitstop || 0;
  gameState.round = snap.round;
  gameState.timer = snap.timer;
  gameState.p1Wins = snap.p1Wins;
  gameState.p2Wins = snap.p2Wins;
  gameState.bannerText = snap.bannerText;
  gameState.winnerText = snap.winnerText;
  if (snap.matchStats) {
    gameState.matchStats = {
      p1MaxCombo: snap.matchStats.p1MaxCombo || 0,
      p2MaxCombo: snap.matchStats.p2MaxCombo || 0,
      p1TotalDamage: snap.matchStats.p1TotalDamage || 0,
      p2TotalDamage: snap.matchStats.p2TotalDamage || 0,
      elapsedSec: snap.matchStats.elapsedSec || 0,
    };
  }
  if (snap.rematchVotes) {
    gameState.rematchVotes = {
      p1: !!snap.rematchVotes.p1,
      p2: !!snap.rematchVotes.p2,
    };
  }
  gameState.p1 = applyF(gameState.p1, snap.p1);
  gameState.p2 = applyF(gameState.p2, snap.p2);
  gameState.projectiles = snap.projectiles || [];
  gameState.items = snap.items || [];
  gameState.stageGimmick = snap.stageGimmick || null;
  if (typeof snap.paused === "boolean" && snap.paused !== gameState.paused) {
    setPaused(snap.paused, true);
  } else {
    syncPauseUI();
  }
  syncResultOverlayUI();

  if (Array.isArray(snap.events)) {
    for (const ev of snap.events) {
      if (ev.k === "sfx" && sfx[ev.v]) sfx[ev.v](true);
      else if (ev.k === "voice") playVoice(ev.v, ev.ch, ev.vol, 50, true);
      else if (ev.k === "spark") spawnSparks(ev.x, ev.y, ev.c, ev.n, ev.s, true);
      else if (ev.k === "call") spawnCallout(ev.t, ev.x, ev.y, ev.c, ev.sc, true);
      else if (ev.k === "flash") {
        gameState.flashAlpha = ev.a;
        gameState.flashColor = ev.c;
        gameState.shake = Math.max(gameState.shake, ev.sh || 0);
      } else if (ev.k === "shake") {
        gameState.shake = Math.max(gameState.shake, ev.sh || 0);
      } else if (ev.k === "cutin") {
        triggerSuperCutin(ev.h, ev.sd, ev.nm, true);
      }
    }
  }
}

// ============================================================================
// Input Handling (Keyboard + Multi-Touch Virtual Gamepad)
// ============================================================================
const keysDown = new Set();
const keysJustPressed = new Set();

const touchState = {
  left: false, right: false, jump: false, block: false,
  light: false, heavy: false, special: false, superMove: false, throwMove: false,
};
const touchJustPressed = {
  jump: false, light: false, heavy: false, special: false, superMove: false, throwMove: false,
};
const activeTouchPointers = new Map();

function syncTouchButtonsFromPointers() {
  const counts = { left: 0, right: 0, jump: 0, block: 0, light: 0, heavy: 0, special: 0, superMove: 0, throwMove: 0 };
  for (const act of activeTouchPointers.values()) {
    if (act in counts) counts[act]++;
  }
  for (const act of Object.keys(counts)) {
    touchState[act] = counts[act] > 0;
  }
  document.querySelectorAll(".tbtn[data-action]").forEach((btn) => {
    btn.classList.toggle("active", !!touchState[btn.dataset.action]);
  });
}

if (touchControlsEl) {
  touchControlsEl.querySelectorAll(".tbtn[data-action]").forEach((btn) => {
    const action = btn.dataset.action;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      ensureAudio();
      try { btn.setPointerCapture(e.pointerId); } catch {}
      activeTouchPointers.set(e.pointerId, action);
      if (action in touchJustPressed) touchJustPressed[action] = true;
      syncTouchButtonsFromPointers();
    });
    const release = (e) => {
      if (activeTouchPointers.has(e.pointerId)) {
        activeTouchPointers.delete(e.pointerId);
        syncTouchButtonsFromPointers();
      }
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
    btn.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  });

  touchControlsEl.addEventListener("contextmenu", (e) => e.preventDefault());
}

// Device Detection (Phone / Tablet / Desktop) + Adaptive Layout
function detectDeviceType() {
  const ua = navigator.userAgent || "";
  const hasCoarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  const anyFine = !!(window.matchMedia && window.matchMedia("(any-pointer: fine)").matches);
  const maxTouch = navigator.maxTouchPoints || 0;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);

  const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1);
  const isAndroidTablet = /Android/i.test(ua) && !/Mobile/i.test(ua);
  const isPhoneUA = !isIpad && !isAndroidTablet && /iPhone|iPod|Android.*Mobile|Windows Phone|Mobile/i.test(ua);

  if (isIpad || isAndroidTablet) {
    return "tablet";
  }
  if (isPhoneUA || (hasCoarse && !anyFine && minDim < 600)) {
    return "phone";
  }
  if (hasCoarse && !anyFine && minDim >= 600) {
    return "tablet";
  }
  if (hasCoarse && maxTouch > 0) {
    return minDim < 600 ? "phone" : maxDim <= 1366 ? "tablet" : "desktop";
  }
  return "desktop";
}

function applyDeviceLayout() {
  const dev = detectDeviceType();
  const isLandscape = window.innerWidth > window.innerHeight;
  document.body.dataset.device = dev;
  document.body.classList.toggle("device-phone", dev === "phone");
  document.body.classList.toggle("device-tablet", dev === "tablet");
  document.body.classList.toggle("device-desktop", dev === "desktop");
  document.body.classList.toggle("is-landscape", isLandscape);
  if (deviceBadgeEl) {
    deviceBadgeEl.textContent = dev === "phone"
      ? "手機觸控版"
      : dev === "tablet"
        ? "平板觸控版"
        : "電腦鍵盤版";
  }
  return dev;
}

applyDeviceLayout();
window.addEventListener("resize", applyDeviceLayout);
window.addEventListener("orientationchange", () => setTimeout(applyDeviceLayout, 100));

// Global iOS/Android pinch-zoom & double-tap zoom guards (while keeping 1-finger vertical page scroll smooth!)
["gesturestart", "gesturechange", "gestureend"].forEach((evName) => {
  document.addEventListener(evName, (e) => e.preventDefault(), { passive: false });
});
let touchStartY = 0;
let touchDidScroll = false;
document.addEventListener("touchstart", (e) => {
  if (e.touches.length > 1) {
    e.preventDefault();
    return;
  }
  touchDidScroll = false;
  touchStartY = e.touches[0] ? e.touches[0].clientY : 0;
}, { passive: false });
document.addEventListener("touchmove", (e) => {
  if (e.touches.length > 1) {
    e.preventDefault();
    return;
  }
  if (e.touches[0] && Math.abs(e.touches[0].clientY - touchStartY) > 6) {
    touchDidScroll = true;
  }
}, { passive: false });
let lastEdgeTouchEnd = 0;
document.addEventListener("touchend", (e) => {
  if (!touchDidScroll && e.target && !e.target.closest("button, a, summary, input, textarea")) {
    const now = Date.now();
    if (now - lastEdgeTouchEnd <= 380) {
      e.preventDefault();
    }
    lastEdgeTouchEnd = now;
  }
}, { passive: false });

const stageFrameEl = document.querySelector(".stage-frame");
if (stageFrameEl) {
  stageFrameEl.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  stageFrameEl.addEventListener("contextmenu", (e) => e.preventDefault());
}
canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

function updateTouchSkillLabels() {
  if (!touchControlsEl) return;
  const heroId = sanitizeHero(net.active ? net.myHero : p1Hero);
  const m = MOVE_DATA[heroId];
  const subMap = {
    spidey: { heavy: "空中可用", special: "遠程減速" },
    cap: { heavy: "蓄能+20%", special: "迴旋飛盾" },
    hulk: { heavy: "高傷重擊", special: "雷霆震波" },
    ironman: { heavy: "空中可用", special: "遠程砲擊" },
  }[heroId];
  const map = {
    light: [m.light.shortName, "普攻"],
    heavy: [m.heavy.shortName, subMap.heavy],
    special: [m.special.shortName, subMap.special],
    superMove: [m.super.shortName, "100%氣力"],
  };
  for (const [act, [title, sub]] of Object.entries(map)) {
    const btn = touchControlsEl.querySelector(`.tbtn[data-action="${act}"]`);
    if (btn) btn.innerHTML = `${title}<span>${sub}</span>`;
  }
  updateMovelistUI();
}

const MOVELIST_SPECS = {
  spidey: {
    passive: [
      '<li class="mv-passive"><strong>特性：</strong>二段跳滑翔 · 空中 +15% · 感應防禦反擊</li>',
      '<li class="mv-passive"><strong>招式：</strong>連拳 · 飛踢 · 蛛絲減速 · 超必殺</li>',
    ],
    jump: "二段跳 / 滑翔",
    block: "感應防禦(反擊)",
    light: "蜘蛛連擊拳",
    heavy: "飛踢(空中+)",
    special: "蛛絲(減速)",
    super: "超必殺(滿氣)",
  },
  cap: {
    passive: [
      '<li class="mv-passive"><strong>特性：</strong>85% 強化盾防 · 擋招蓄能 +20%</li>',
      '<li class="mv-passive"><strong>招式：</strong>直拳 · 盾擊 · 迴旋飛盾 · 超必殺</li>',
    ],
    jump: "高跳 / 跳背",
    block: "舉盾防禦(蓄能)",
    light: "美隊直拳",
    heavy: "盾牌猛擊",
    special: "迴旋飛盾",
    super: "超必殺(滿氣)",
  },
  hulk: {
    passive: [
      '<li class="mv-passive"><strong>特性：</strong>210 高血量 · 擋招／低血觸發伽瑪狂怒</li>',
      '<li class="mv-passive"><strong>招式：</strong>重拳 · 浩克猛砸 · 雷霆衝擊波 · 震地超必殺</li>',
    ],
    jump: "高跳 / 跳背",
    block: "剛體防禦(狂怒)",
    light: "伽瑪重拳",
    heavy: "浩克猛砸",
    special: "雷霆衝擊波",
    super: "超必殺(滿氣)",
  },
  ironman: {
    passive: [
      '<li class="mv-passive"><strong>特性：</strong>噴射二段跳懸浮 · 反應爐防禦超載 +18%</li>',
      '<li class="mv-passive"><strong>招式：</strong>直拳 · 噴射衝撞 · 掌心衝擊砲 · 集束砲</li>',
    ],
    jump: "噴射二段跳/懸浮",
    block: "力場防禦(超載)",
    light: "動力直拳",
    heavy: "噴射衝撞(空中)",
    special: "掌心衝擊砲",
    super: "集束砲(滿氣)",
  },
};

function renderHeroMovelistItems(heroId, keys) {
  const spec = MOVELIST_SPECS[sanitizeHero(heroId)];
  if (!keys) return spec.passive;
  const row = (k, d) => `<li><span class="mv-keys">${k}</span><span class="mv-desc">${d}</span></li>`;
  return [
    row(keys.move, "左右移動"),
    row(keys.jump, spec.jump),
    row(keys.block, spec.block),
    row(keys.light, spec.light),
    row(keys.heavy, spec.heavy),
    row(keys.special, spec.special),
    row(keys.throwMove, "破防投技(掙脫)"),
    row(keys.super, spec.super),
  ];
}

function updateMovelistUI() {
  if (!movelistP1List || !movelistP2List) return;
  const heroLabel = Object.fromEntries(HERO_ORDER.map((id) => [id, HERO_META[id].zhName]));

  const p1Id = net.active ? (net.role === "host" ? net.myHero : net.peerHero) : p1Hero;
  const p2Id = net.active ? (net.role === "host" ? net.peerHero : net.myHero) : p2HeroOverride;

  const p1Keys = {
    move: "<kbd>A</kbd><kbd>D</kbd>",
    jump: "<kbd>W</kbd>",
    block: "<kbd>S</kbd>",
    light: "<kbd>F</kbd>",
    heavy: "<kbd>G</kbd>",
    special: "<kbd>H</kbd>",
    throwMove: "<kbd>T</kbd>",
    super: "<kbd>R</kbd>",
  };
  const p2Keys = {
    move: "<kbd>←</kbd><kbd>→</kbd>",
    jump: "<kbd>↑</kbd>",
    block: "<kbd>↓</kbd>",
    light: "<kbd>J</kbd>/<kbd>1</kbd>",
    heavy: "<kbd>K</kbd>/<kbd>2</kbd>",
    special: "<kbd>L</kbd>/<kbd>3</kbd>",
    throwMove: "<kbd>I</kbd>/<kbd>4</kbd>",
    super: "<kbd>U</kbd>/<kbd>0</kbd>",
  };
  const guestKeys = {
    move: "<kbd>A</kbd><kbd>D</kbd>/<kbd>←</kbd><kbd>→</kbd>",
    jump: "<kbd>W</kbd>/<kbd>↑</kbd>",
    block: "<kbd>S</kbd>/<kbd>↓</kbd>",
    light: "<kbd>F</kbd>/<kbd>J</kbd>",
    heavy: "<kbd>G</kbd>/<kbd>K</kbd>",
    special: "<kbd>H</kbd>/<kbd>L</kbd>",
    throwMove: "<kbd>T</kbd>/<kbd>I</kbd>",
    super: "<kbd>R</kbd>/<kbd>U</kbd>",
  };

  // Left card: 1P
  const isGuest = net.active && net.role === "guest";
  if (movelistP1Tag) {
    movelistP1Tag.textContent = isGuest ? "1P 房主" : "1P 操控";
  }
  if (movelistP1Title) {
    movelistP1Title.textContent = heroLabel[p1Id];
  }
  movelistP1List.innerHTML = renderHeroMovelistItems(p1Id, isGuest ? null : p1Keys).join("");

  // Right card: 2P or AI
  let rightKeys = p2Keys;
  if (net.active) {
    if (net.role === "guest") {
      if (movelistP2Tag) movelistP2Tag.textContent = "2P 你";
      rightKeys = guestKeys;
    } else {
      if (movelistP2Tag) movelistP2Tag.textContent = "2P 好友";
      rightKeys = null;
    }
  } else if (aiEnabled) {
    const diffShort = AI_DIFF_META[aiDifficulty].short;
    if (movelistP2Tag) movelistP2Tag.textContent = `電腦 AI・${diffShort}`;
    rightKeys = null;
  } else {
    if (movelistP2Tag) movelistP2Tag.textContent = "2P 操控";
    rightKeys = p2Keys;
  }
  if (movelistP2Title) {
    movelistP2Title.textContent = heroLabel[p2Id];
  }
  movelistP2List.innerHTML = renderHeroMovelistItems(p2Id, rightKeys).join("");

  if (movelistTip) {
    const p2Who = net.active ? "2P" : (aiEnabled ? `電腦(${AI_DIFF_META[aiDifficulty].short})` : "2P");
    const mirrorNote = p1Id === p2Id ? " · 鏡像異色區分" : "";
    const stName = (STAGE_META[activeStageId] || STAGE_META.harbor).zhName;
    const itemNote = itemsEnabled ? "寶石空投：開啟" : "寶石空投：關閉";
    movelistTip.innerHTML = `<span class="tip-primary"><strong>1P ${heroLabel[p1Id]} VS ${p2Who} ${heroLabel[p2Id]}</strong>${mirrorNote} · ${stName} · ${itemNote}</span><span class="tip-secondary">雙擊方向衝刺 · 瞬間舉防完美防禦 · 按 <kbd>P</kbd>/<kbd>Esc</kbd> 暫停</span>`;
  }
}

const PREVENT_SCROLL_CODES = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"
]);

const lastDirTapMs = {};

window.addEventListener("keydown", (e) => {
  if (pregameModal && !pregameModal.classList.contains("hidden")) return;
  if (PREVENT_SCROLL_CODES.has(e.code)) e.preventDefault();
  ensureAudio();

  if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
    if (canPauseNow() || gameState.paused) {
      e.preventDefault();
      togglePause();
      return;
    }
  }
  if (gameState.paused) return;

  if (!keysDown.has(e.code)) {
    keysJustPressed.add(e.code);
    // 雙擊方向鍵觸發衝刺／後撤閃避（AA / DD / ←← / →→）
    if (e.code === "KeyA" || e.code === "KeyD" || e.code === "ArrowLeft" || e.code === "ArrowRight") {
      const now = performance.now();
      const prev = lastDirTapMs[e.code] || 0;
      if (now - prev <= COMBAT_CONFIG.dash.doubleTapWindow * 1000) {
        keysJustPressed.add(`Dash_${e.code}`);
        lastDirTapMs[e.code] = 0;
      } else {
        lastDirTapMs[e.code] = now;
      }
    }
  }
  keysDown.add(e.code);

  if (gameState.phase === "title" && (e.code === "Space" || e.code === "Enter")) {
    if (!net.active) startNewMatch();
  } else if (gameState.phase === "match_over" && (e.code === "Space" || e.code === "Enter")) {
    triggerRematch();
  }
});

window.addEventListener("keyup", (e) => {
  keysDown.delete(e.code);
});

canvas.addEventListener("click", () => {
  ensureAudio();
  if (gameState.phase === "title") {
    showPregameScreen("mode");
  }
});

function formatMatchTime(sec) {
  const total = Math.max(0, Math.floor(sec || 0));
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function syncResultOverlayUI() {
  if (!resultOverlay) return;
  const show = gameState.phase === "match_over" && (!pregameModal || pregameModal.classList.contains("hidden"));
  resultOverlay.classList.toggle("hidden", !show);
  if (!show) return;

  const p1 = gameState.p1;
  const p2 = gameState.p2;
  const p1Meta = HERO_META[p1.id] || HERO_META.spidey;
  const p2Meta = HERO_META[p2.id] || HERO_META.cap;
  const p2SideLabel = net.active ? "2P" : aiEnabled ? `電腦(${AI_DIFF_META[aiDifficulty].short})` : "2P";
  const p1Won = gameState.p1Wins > gameState.p2Wins;
  const p2Won = gameState.p2Wins > gameState.p1Wins;

  if (resultWinnerTitle) {
    resultWinnerTitle.textContent = p1Won
      ? `1P ${p1Meta.zhName} 獲勝`
      : p2Won
        ? `${p2SideLabel} ${p2Meta.zhName} 獲勝`
        : "雙方平手";
  }
  if (resultScorePill) resultScorePill.textContent = `比數 ${gameState.p1Wins} : ${gameState.p2Wins}`;
  if (resultTimePill) resultTimePill.textContent = `比賽時間 ${formatMatchTime(gameState.matchStats.elapsedSec)}`;
  if (resultStagePill) {
    const stName = (STAGE_META[activeStageId] || STAGE_META.harbor).zhName;
    resultStagePill.textContent = stName;
  }

  if (resultCardP1) resultCardP1.classList.toggle("is-winner", p1Won);
  if (resultCardP2) resultCardP2.classList.toggle("is-winner", p2Won);
  if (resultP1Portrait) resultP1Portrait.src = `assets/${p1Meta.portraitKey}.png`;
  if (resultP2Portrait) {
    resultP2Portrait.src = `assets/${p2Meta.portraitKey}.png`;
    resultP2Portrait.style.filter = p1.id === p2.id ? p2Meta.mirrorFilter : "";
  }
  if (resultP1Name) resultP1Name.textContent = p1Meta.zhName;
  if (resultP2Name) resultP2Name.textContent = p2Meta.zhName;
  if (resultP2Tag) resultP2Tag.textContent = p2SideLabel;

  if (resultP1MaxCombo) resultP1MaxCombo.textContent = `${gameState.matchStats.p1MaxCombo} HITS`;
  if (resultP2MaxCombo) resultP2MaxCombo.textContent = `${gameState.matchStats.p2MaxCombo} HITS`;
  if (resultP1TotalDmg) resultP1TotalDmg.textContent = `${Math.round(gameState.matchStats.p1TotalDamage)}`;
  if (resultP2TotalDmg) resultP2TotalDmg.textContent = `${Math.round(gameState.matchStats.p2TotalDamage)}`;

  if (net.active) {
    const v1 = !!gameState.rematchVotes.p1;
    const v2 = !!gameState.rematchVotes.p2;
    const myVoted = net.role === "host" ? v1 : v2;
    if (resultRematchStatus) {
      resultRematchStatus.classList.remove("hidden");
      resultRematchStatus.textContent = `連線再戰確認：1P ${v1 ? "已同意" : "等待中"} · 2P ${v2 ? "已同意" : "等待中"}`;
    }
    if (btnResultRematch) {
      btnResultRematch.disabled = myVoted;
      btnResultRematch.textContent = myVoted ? "已同意，等待對手…" : "同意再戰一場";
    }
  } else {
    if (resultRematchStatus) resultRematchStatus.classList.add("hidden");
    if (btnResultRematch) {
      btnResultRematch.disabled = false;
      btnResultRematch.textContent = "再戰一場";
    }
  }
}

function triggerRematch() {
  if (net.active) {
    if (gameState.phase !== "match_over") return;
    if (net.role === "host") {
      gameState.rematchVotes.p1 = true;
      syncResultOverlayUI();
      if (gameState.rematchVotes.p1 && gameState.rematchVotes.p2) {
        resetRound(false, true);
      }
      sendNet(buildSnapshot());
    } else {
      gameState.rematchVotes.p2 = true;
      syncResultOverlayUI();
      sendNet({ type: "rematch_vote", agreed: true });
    }
  } else {
    // 保留目前雙方角色與已選場地直接再戰
    resetRound(false, true);
  }
}

if (btnResultRematch) {
  btnResultRematch.addEventListener("click", () => {
    ensureAudio();
    triggerRematch();
    btnResultRematch.blur();
  });
}

if (btnResultMenu) {
  btnResultMenu.addEventListener("click", () => {
    ensureAudio();
    gameState.rematchVotes = { p1: false, p2: false };
    if (resultOverlay) resultOverlay.classList.add("hidden");
    if (net.active) {
      net.myReady = false;
      net.peerReady = false;
      sendNet({ type: "back_to_select" });
      updateLobbyUI();
    } else {
      showPregameScreen("mode");
    }
    btnResultMenu.blur();
  });
}

function updateLocalSelectUI() {
  if (!screenLocalSelect) return;
  const diffShort = AI_DIFF_META[aiDifficulty].short;
  localSelectTitle.textContent = aiEnabled ? "1P 電腦對打：選擇英雄與場地" : "2P 雙人對打：選擇雙方英雄與場地";
  p2ColHead.textContent = aiEnabled ? `電腦 AI 角色（${diffShort}）` : "2P 玩家角色";
  screenLocalSelect.classList.toggle("is-ai-mode", aiEnabled);

  // 同步上方即時 VS 對決預覽條
  const p1Meta = HERO_META[p1Hero] || HERO_META.spidey;
  const p2Meta = HERO_META[p2HeroOverride] || HERO_META.cap;
  const vsP1Portrait = document.getElementById("vs-p1-portrait");
  const vsP2Portrait = document.getElementById("vs-p2-portrait");
  const vsP1Name = document.getElementById("vs-p1-name");
  const vsP2Name = document.getElementById("vs-p2-name");
  const vsP1Type = document.getElementById("vs-p1-type");
  const vsP2Type = document.getElementById("vs-p2-type");
  const vsP2Tag = document.getElementById("vs-p2-tag");
  if (vsP1Portrait) vsP1Portrait.src = `assets/${p1Meta.portraitKey}.png`;
  if (vsP2Portrait) {
    vsP2Portrait.src = `assets/${p2Meta.portraitKey}.png`;
    vsP2Portrait.style.filter = p1Hero === p2HeroOverride ? p2Meta.mirrorFilter : "";
  }
  if (vsP1Name) vsP1Name.textContent = p1Meta.zhName;
  if (vsP2Name) vsP2Name.textContent = p2Meta.zhName;
  if (vsP1Type) vsP1Type.textContent = p1Meta.archetype;
  if (vsP2Type) vsP2Type.textContent = p2Meta.archetype;
  if (vsP2Tag) vsP2Tag.textContent = aiEnabled ? `CPU・${diffShort}` : "2P";

  screenLocalSelect.querySelectorAll(".hero-card-sm[data-slot='p1']").forEach((btn) => {
    btn.classList.toggle("selected-mine", btn.dataset.hero === p1Hero);
  });
  screenLocalSelect.querySelectorAll(".hero-card-sm[data-slot='p2']").forEach((btn) => {
    btn.classList.toggle("selected-p2", btn.dataset.hero === p2HeroOverride);
  });

  const nameMap = Object.fromEntries(HERO_ORDER.map((id) => [id, HERO_META[id].zhName]));
  const p2Label = aiEnabled ? `電腦(${diffShort})` : "2P";
  const stageTxt = selectedStageChoice === "random" ? "隨機地圖" : STAGE_META[selectedStageChoice].zhName;
  const itemTxt = itemsEnabled ? "寶石空投開" : "無道具";
  localMatchupPreview.textContent = `1P ${nameMap[p1Hero]} VS ${p2Label} ${nameMap[p2HeroOverride]} · ${stageTxt} · ${itemTxt}`;
  if (mirrorHintEl) {
    mirrorHintEl.classList.toggle("hidden", p1Hero !== p2HeroOverride);
  }
  syncBattleOptionsUI();
  updateMovelistUI();
}

function syncBattleOptionsUI() {
  const isOnlineGuest = net.active && net.role === "guest";
  document.querySelectorAll(".stage-pill[data-stage]").forEach((btn) => {
    const inOnline = !!btn.closest("[data-stage-picker='online']");
    btn.classList.toggle("active", btn.dataset.stage === selectedStageChoice);
    if (inOnline) {
      btn.disabled = isOnlineGuest;
    }
  });
  for (const [btn, isOnlineBtn] of [
    [btnToggleItemsLocal, false],
    [btnToggleItemsOnline, true],
  ]) {
    if (!btn) continue;
    btn.classList.toggle("is-on", itemsEnabled);
    btn.setAttribute("aria-pressed", String(itemsEnabled));
    btn.textContent = itemsEnabled ? "隨機空投：開啟" : "隨機空投：關閉";
    if (isOnlineBtn) btn.disabled = isOnlineGuest;
  }
  if (onlineOptNoteEl) {
    onlineOptNoteEl.textContent = isOnlineGuest ? "（由 1P 房主設定）" : "（你是房主可切換）";
  }
  if (aiDifficultyBarEl) {
    aiDifficultyBarEl.classList.toggle("hidden", !aiEnabled);
    aiDifficultyBarEl.querySelectorAll(".diff-pill[data-diff]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.diff === aiDifficulty);
    });
  }
}

document.querySelectorAll(".diff-pill[data-diff]").forEach((btn) => {
  btn.addEventListener("click", () => {
    aiDifficulty = sanitizeAiDiff(btn.dataset.diff);
    updateLocalSelectUI();
  });
});

document.querySelectorAll(".stage-pill[data-stage]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const inOnline = !!btn.closest("[data-stage-picker='online']");
    if (inOnline && net.active && net.role !== "host") return;
    selectedStageChoice = sanitizeStageChoice(btn.dataset.stage);
    if (selectedStageChoice !== "random") {
      activeStageId = selectedStageChoice;
      applyStageHeader();
    }
    if (net.active && net.role === "host") {
      sendNet({ type: "settings", stage: selectedStageChoice, items: itemsEnabled });
      updateLobbyUI();
    } else {
      updateLocalSelectUI();
    }
  });
});

for (const btn of [btnToggleItemsLocal, btnToggleItemsOnline]) {
  if (!btn) continue;
  btn.addEventListener("click", () => {
    const isOnlineBtn = btn === btnToggleItemsOnline;
    if (isOnlineBtn && net.active && net.role !== "host") return;
    itemsEnabled = !itemsEnabled;
    if (net.active && net.role === "host") {
      sendNet({ type: "settings", stage: selectedStageChoice, items: itemsEnabled });
      updateLobbyUI();
    } else {
      updateLocalSelectUI();
    }
  });
}

if (screenLocalSelect) {
  screenLocalSelect.querySelectorAll(".hero-card-sm[data-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slot = btn.dataset.slot;
      const hero = sanitizeHero(btn.dataset.hero, "spidey");
      if (slot === "p1") p1Hero = hero;
      else p2HeroOverride = hero;
      updateLocalSelectUI();
      updateTouchSkillLabels();
    });
  });
}

if (btnMenu) {
  btnMenu.addEventListener("click", () => {
    if (net.active) {
      updateLobbyUI();
    } else {
      showPregameScreen("mode");
    }
    btnMenu.blur();
  });
}

if (mode1pAiBtn) {
  mode1pAiBtn.addEventListener("click", () => {
    if (net.active) leaveOnlineRoom(true);
    aiEnabled = true;
    updateLocalSelectUI();
    showPregameScreen("local-select");
  });
}

if (mode2pLocalBtn) {
  mode2pLocalBtn.addEventListener("click", () => {
    if (net.active) leaveOnlineRoom(true);
    aiEnabled = false;
    updateLocalSelectUI();
    showPregameScreen("local-select");
  });
}

if (modeOnlineBtn) {
  modeOnlineBtn.addEventListener("click", () => {
    updateLobbyUI();
    if (!net.active && roomCodeInput) {
      setTimeout(() => roomCodeInput.focus(), 50);
    }
  });
}

if (btnBackFromLocal) {
  btnBackFromLocal.addEventListener("click", () => {
    showPregameScreen("mode");
  });
}

if (btnBackFromRoom) {
  btnBackFromRoom.addEventListener("click", () => {
    leaveOnlineRoom(true);
    showPregameScreen("mode");
  });
}

if (btnStartLocalFight) {
  btnStartLocalFight.addEventListener("click", () => {
    ensureAudio();
    showPregameScreen("none");
    updateTouchSkillLabels();
    startNewMatch();
  });
}

if (btnRandomRoom) {
  btnRandomRoom.addEventListener("click", () => {
    roomCodeInput.value = String(Math.floor(1000 + Math.random() * 9000));
  });
}

if (btnEnterRoom) {
  btnEnterRoom.addEventListener("click", () => {
    const code = (roomCodeInput.value || "").replace(/\D/g, "").slice(0, 4);
    roomCodeInput.value = code;
    if (code.length !== 4) {
      setRoomStatus("請輸入完整的 4 位數字房號（例如 4829）", "#f87171");
      return;
    }
    enterOnlineRoom(code);
  });
}

if (roomCodeInput) {
  roomCodeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") btnEnterRoom.click();
  });
}

for (const hid of HERO_ORDER) {
  const btn = pickHeroBtns[hid];
  if (btn) {
    btn.addEventListener("click", () => {
      if (!net.active) return;
      net.myHero = hid;
      net.myReady = false;
      sendNet({ type: "select", hero: net.myHero, ready: net.myReady });
      updateLobbyUI();
      updateTouchSkillLabels();
    });
  }
}

if (btnReadyFight) {
  btnReadyFight.addEventListener("click", () => {
    if (!net.active || !net.peerJoined) return;
    net.myReady = !net.myReady;
    sendNet({ type: "select", hero: net.myHero, ready: net.myReady });
    updateLobbyUI();
    checkBothReadyToStart();
  });
}

if (btnLeaveRoom) {
  btnLeaveRoom.addEventListener("click", () => {
    leaveOnlineRoom(false);
    showPregameScreen("mode");
    updateTouchSkillLabels();
  });
}

btnTouch.addEventListener("click", () => {
  touchMode = touchMode === "auto" ? "on" : touchMode === "on" ? "off" : "auto";
  btnTouch.textContent = touchMode === "auto" ? "手把：自動" : touchMode === "on" ? "手把：顯示" : "手把：隱藏";
  touchControlsEl.classList.toggle("visible", touchMode === "on");
  touchControlsEl.classList.toggle("force-hidden", touchMode === "off");
  btnTouch.blur();
});

btnBgm.addEventListener("click", () => {
  bgmEnabled = !bgmEnabled;
  btnBgm.textContent = bgmEnabled ? "音樂：開" : "音樂：關";
  if (bgmEnabled && !gameState.paused) {
    startBgm();
  } else {
    bgmAudio.pause();
  }
  btnBgm.blur();
});

btnSound.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  btnSound.textContent = soundEnabled ? "音效：開" : "音效：關";
  btnSound.blur();
});

if (btnPause) {
  btnPause.addEventListener("click", () => {
    ensureAudio();
    togglePause();
    btnPause.blur();
  });
}

if (btnPauseResume) {
  btnPauseResume.addEventListener("click", () => {
    ensureAudio();
    if (gameState.paused) togglePause();
    btnPauseResume.blur();
  });
}

if (btnPauseRestart) {
  btnPauseRestart.addEventListener("click", () => {
    ensureAudio();
    setPaused(false, true);
    triggerRematch();
    btnPauseRestart.blur();
  });
}

if (btnPauseMenu) {
  btnPauseMenu.addEventListener("click", () => {
    setPaused(false, true);
    if (net.active) {
      updateLobbyUI();
    } else {
      showPregameScreen("mode");
    }
    btnPauseMenu.blur();
  });
}

// ============================================================================
// Fighter Definitions & Move Data (Balanced 180 HP, Cooldowns, Passives)
// ============================================================================
const MOVE_DATA = {
  spidey: {
    light: {
      key: "F",
      shortName: "連拳",
      name: "蜘蛛連擊拳",
      cooldown: 0.45,
      startup: 0.06,
      active: 0.14,
      recovery: 0.13,
      damage: 11,
      knockbackX: 180,
      knockbackY: -90,
      range: 112,
      dashVx: 245,
      meterGain: 15,
      pose: "spidey_punch",
      heavy: false,
      allowAir: true,
    },
    heavy: {
      key: "G",
      shortName: "飛踢",
      name: "飛躍蜘蛛踢",
      cooldown: 1.30,
      startup: 0.12,
      active: 0.24,
      recovery: 0.19,
      damage: 17,
      knockbackX: 365,
      knockbackY: -220,
      range: 124,
      dashVx: 410,
      jumpVy: -360,
      meterGain: 20,
      pose: "spidey_kick",
      heavy: true,
      allowAir: true,
    },
    special: {
      key: "H",
      shortName: "蛛絲",
      name: "蜘蛛絲衝擊波",
      cooldown: 2.50,
      startup: 0.13,
      active: 0.12,
      recovery: 0.21,
      damage: 16,
      knockbackX: 245,
      knockbackY: -100,
      meterGain: 18,
      pose: "spidey_web",
      projectile: "web",
      allowAir: true,
    },
    super: {
      key: "R",
      shortName: "超必殺",
      name: "究極蜘蛛網連舞",
      cooldown: 1.00,
      startup: 0.14,
      active: 0.36,
      recovery: 0.21,
      damage: 33,
      knockbackX: 500,
      knockbackY: -340,
      range: 138,
      dashVx: 685,
      pose: "spidey_kick",
      heavy: true,
      isSuper: true,
      allowAir: true,
    },
  },
  cap: {
    light: {
      key: "J",
      shortName: "直拳",
      name: "美隊直拳",
      cooldown: 0.45,
      startup: 0.07,
      active: 0.14,
      recovery: 0.13,
      damage: 11,
      knockbackX: 200,
      knockbackY: -90,
      range: 112,
      dashVx: 225,
      meterGain: 15,
      pose: "cap_punch",
      heavy: false,
      allowAir: true,
    },
    heavy: {
      key: "K",
      shortName: "盾擊",
      name: "盾牌猛擊",
      cooldown: 1.32,
      startup: 0.12,
      active: 0.24,
      recovery: 0.20,
      damage: 17,
      knockbackX: 400,
      knockbackY: -210,
      range: 124,
      dashVx: 395,
      meterGain: 20,
      pose: "cap_bash",
      heavy: true,
      usesShieldPower: true,
      allowAir: true,
    },
    special: {
      key: "L",
      shortName: "飛盾",
      name: "汎合金飛盾",
      cooldown: 2.55,
      startup: 0.13,
      active: 0.12,
      recovery: 0.22,
      damage: 14,
      knockbackX: 280,
      knockbackY: -140,
      meterGain: 18,
      pose: "cap_throw",
      projectile: "shield",
      usesShieldPower: true,
      allowAir: true,
    },
    super: {
      key: "U",
      shortName: "超必殺",
      name: "星辰正義衝鋒",
      cooldown: 1.00,
      startup: 0.15,
      active: 0.38,
      recovery: 0.21,
      damage: 34,
      knockbackX: 540,
      knockbackY: -330,
      range: 138,
      dashVx: 670,
      pose: "cap_bash",
      heavy: true,
      isSuper: true,
      usesShieldPower: true,
      allowAir: true,
    },
  },
  hulk: {
    light: {
      key: "F",
      shortName: "重拳",
      name: "伽瑪重拳",
      cooldown: 0.55,
      startup: 0.08,
      active: 0.15,
      recovery: 0.15,
      damage: 13,
      knockbackX: 240,
      knockbackY: -105,
      range: 118,
      dashVx: 222,
      meterGain: 14,
      pose: "hulk_punch",
      heavy: false,
      allowAir: true,
    },
    heavy: {
      key: "G",
      shortName: "猛砸",
      name: "浩克猛砸",
      cooldown: 1.42,
      startup: 0.14,
      active: 0.25,
      recovery: 0.22,
      damage: 19,
      knockbackX: 415,
      knockbackY: -240,
      range: 130,
      dashVx: 365,
      jumpVy: -295,
      meterGain: 20,
      pose: "hulk_smash",
      heavy: true,
      usesRagePower: true,
      allowAir: true,
    },
    special: {
      key: "H",
      shortName: "震波",
      name: "雷霆衝擊波",
      cooldown: 2.75,
      startup: 0.15,
      active: 0.14,
      recovery: 0.23,
      damage: 16,
      knockbackX: 290,
      knockbackY: -115,
      meterGain: 18,
      pose: "hulk_smash",
      projectile: "gamma",
      usesRagePower: true,
      allowAir: false,
    },
    super: {
      key: "R",
      shortName: "超必殺",
      name: "伽瑪震地猛砸",
      cooldown: 1.00,
      startup: 0.12,
      active: 0.72,
      recovery: 0.22,
      damage: 34,
      knockbackX: 460,
      knockbackY: -430,
      range: 225,
      dashVx: 210,
      jumpVy: -720,
      groundSlam: true,
      pose: "hulk_smash",
      heavy: true,
      isSuper: true,
      usesRagePower: true,
      allowAir: true,
    },
  },
  ironman: {
    light: {
      key: "F",
      shortName: "直拳",
      name: "動力直拳",
      cooldown: 0.46,
      startup: 0.06,
      active: 0.14,
      recovery: 0.13,
      damage: 11,
      knockbackX: 195,
      knockbackY: -90,
      range: 114,
      dashVx: 240,
      meterGain: 15,
      pose: "ironman_punch",
      heavy: false,
      allowAir: true,
    },
    heavy: {
      key: "G",
      shortName: "衝撞",
      name: "噴射衝撞",
      cooldown: 1.28,
      startup: 0.11,
      active: 0.24,
      recovery: 0.19,
      damage: 17,
      knockbackX: 380,
      knockbackY: -210,
      range: 126,
      dashVx: 420,
      jumpVy: -250,
      meterGain: 20,
      pose: "ironman_punch",
      heavy: true,
      usesArcPower: true,
      allowAir: true,
    },
    special: {
      key: "H",
      shortName: "掌砲",
      name: "掌心衝擊砲",
      cooldown: 2.38,
      startup: 0.12,
      active: 0.12,
      recovery: 0.20,
      damage: 16,
      knockbackX: 265,
      knockbackY: -115,
      meterGain: 18,
      pose: "ironman_blast",
      projectile: "repulsor",
      usesArcPower: true,
      allowAir: true,
    },
    super: {
      key: "R",
      shortName: "超必殺",
      name: "胸口電弧集束砲",
      cooldown: 1.00,
      startup: 0.13,
      active: 0.39,
      recovery: 0.21,
      damage: 34,
      knockbackX: 520,
      knockbackY: -310,
      range: 400,
      beamWidth: 400,
      dashVx: 140,
      pose: "ironman_blast",
      heavy: true,
      isSuper: true,
      usesArcPower: true,
      allowAir: true,
    },
  },
};

function createFighter(id, x, facing) {
  const safeId = sanitizeHero(id);
  const meta = HERO_META[safeId];
  return {
    id: safeId,
    name: meta.name,
    zhName: meta.zhName,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    maxHp: meta.maxHp,
    hp: meta.maxHp,
    trailHp: meta.maxHp,
    meter: 0,
    maxMeter: 100,
    speed: meta.speed,
    jumpForce: meta.jumpForce,
    maxAirJumps: meta.maxAirJumps,
    airJumpsLeft: meta.maxAirJumps,
    isGliding: false,
    blockReduction: meta.blockReduction,
    state: "idle", // idle | move | jump | block | attack | hit | ko
    stateTimer: 0,
    currentMove: null,
    currentMoveKey: null,
    moveElapsed: 0,
    moveHasHit: false,
    cooldowns: { light: 0, heavy: 0, special: 0, super: 0, throw: 0, dash: 0 },
    blockHoldElapsed: 0,
    hasShield: true, // Cap temporarily loses shield while it flies
    shieldChargedTimer: 0, // Cap passive: blocking empowers next shield attack +20%
    spiderSenseTimer: 0, // Spidey passive: blocking empowers next attack +15%
    rageTimer: 0, // Hulk passive: blocking empowers next heavy/special +16%
    arcChargeTimer: 0, // Iron Man passive: blocking empowers next energy attack +18%
    slamWaveTimer: 0,
    slamWaveX: x,
    slamLanded: false,
    slamLandTime: 0,
    powerBuffTimer: 0,
    timeBuffTimer: 0,
    spaceBuffTimer: 0,
    soulBuffTimer: 0,
    realityBuffTimer: 0,
    mindConfuseTimer: 0,
    slowTimer: 0,
    combatIdleTimer: 0,
    isRegening: false,
    regenFxTimer: 0,
    turnCooldown: 0,
    alive: true,
    koRotation: 0,
    afterimages: [],
    comboCount: 0,
    comboDamage: 0,
    comboTimer: 0,
    comboPopTimer: 0,
  };
}

// ============================================================================
// Game State, Projectiles, Particles & Floating Callouts
// ============================================================================
const gameState = {
  phase: "title", // title | intro | fighting | round_over | match_over
  paused: false,
  round: 1,
  timer: 99,
  phaseTimer: 0,
  hitstop: 0,
  shake: 0,
  flashAlpha: 0,
  flashColor: "#ffffff",
  p1Wins: 0,
  p2Wins: 0,
  winnerText: "",
  bannerText: "",
  p1: createFighter("spidey", Math.round(W * 0.30), 1),
  p2: createFighter("cap", Math.round(W * 0.70), -1),
  projectiles: [],
  items: [],
  nextItemTimer: 9.0,
  stageGimmick: null,
  nextStageGimmickTimer: 7.5,
  particles: [],
  callouts: [],
  superCutin: null,
  matchStats: {
    p1MaxCombo: 0,
    p2MaxCombo: 0,
    p1TotalDamage: 0,
    p2TotalDamage: 0,
    elapsedSec: 0,
  },
  rematchVotes: { p1: false, p2: false },
};

function recordCombatStat(attacker, dmg, trackCombo = true) {
  if (!gameState.matchStats || !attacker) return;
  const isP1 = attacker === gameState.p1;
  if (dmg > 0) {
    if (isP1) gameState.matchStats.p1TotalDamage += dmg;
    else gameState.matchStats.p2TotalDamage += dmg;
  }
  if (trackCombo) {
    const c = attacker.comboCount || 0;
    if (isP1 && c > gameState.matchStats.p1MaxCombo) gameState.matchStats.p1MaxCombo = c;
    if (!isP1 && c > gameState.matchStats.p2MaxCombo) gameState.matchStats.p2MaxCombo = c;
  }
}

function canPauseNow() {
  if (pregameModal && !pregameModal.classList.contains("hidden")) return false;
  return gameState.phase === "intro" || gameState.phase === "fighting" || gameState.phase === "round_over";
}

function syncPauseUI() {
  if (pauseOverlay) {
    pauseOverlay.classList.toggle("hidden", !gameState.paused);
  }
  if (btnPause) {
    btnPause.disabled = !canPauseNow() && !gameState.paused;
    btnPause.textContent = gameState.paused ? "繼續" : "暫停";
    btnPause.classList.toggle("is-paused", !!gameState.paused);
  }
}

function clearAllInputs() {
  keysDown.clear();
  activeTouchPointers.clear();
  syncTouchButtonsFromPointers();
  clearJustPressedInputs();
}

function setPaused(nextPaused, fromNet = false) {
  const target = !!nextPaused;
  if (target && !canPauseNow()) return;
  const changed = gameState.paused !== target;
  gameState.paused = target;
  if (changed) {
    clearAllInputs();
    if (target) {
      bgmAudio.pause();
    } else if (bgmEnabled && (gameState.phase === "intro" || gameState.phase === "fighting" || gameState.phase === "round_over")) {
      startBgm();
      duckBgm(gameState.phase === "round_over");
    }
    if (net.active && net.role === "host" && net.conn && net.conn.open && !fromNet) {
      sendNet(buildSnapshot());
    }
  }
  syncPauseUI();
}

function togglePause() {
  if (!canPauseNow() && !gameState.paused) return;
  if (net.active && net.role === "guest") {
    if (net.conn && net.conn.open) {
      sendNet({ type: "pause", paused: !gameState.paused });
    }
    return;
  }
  setPaused(!gameState.paused);
}

function resetRound(keepWins = true, keepResolvedStage = false) {
  setPaused(false, true);
  if (!keepWins) {
    gameState.round = 1;
    gameState.p1Wins = 0;
    gameState.p2Wins = 0;
    gameState.matchStats = {
      p1MaxCombo: 0,
      p2MaxCombo: 0,
      p1TotalDamage: 0,
      p2TotalDamage: 0,
      elapsedSec: 0,
    };
    gameState.rematchVotes = { p1: false, p2: false };
    if (!keepResolvedStage) {
      activeStageId = resolveStageId(selectedStageChoice);
    }
  }
  applyStageHeader();
  const p2Hero = sanitizeHero(p2HeroOverride || (p1Hero === "spidey" ? "cap" : "spidey"));
  gameState.p1 = createFighter(p1Hero, Math.round(W * 0.30), 1);
  gameState.p2 = createFighter(p2Hero, Math.round(W * 0.70), -1);
  gameState.projectiles = [];
  gameState.items = [];
  gameState.nextItemTimer = 8.5 + Math.random() * 2.5;
  gameState.stageGimmick = null;
  gameState.nextStageGimmickTimer = 6.5 + Math.random() * 2.0;
  gameState.particles = [];
  gameState.callouts = [];
  gameState.timer = 99;
  gameState.hitstop = 0;
  gameState.shake = 0;
  gameState.flashAlpha = 0;
  gameState.superCutin = null;
  gameState.phase = "intro";
  gameState.phaseTimer = 1.95;
  gameState.bannerText = gameState.round === 3 ? "FINAL ROUND" : `ROUND ${gameState.round}`;
  syncPauseUI();
  syncResultOverlayUI();
  if (typeof updateMovelistUI === "function") updateMovelistUI();
  startBgm();
  duckBgm(false);
  sfx.roundStart();
  const rVoice = gameState.round === 1 ? "announcer_round1" : gameState.round === 2 ? "announcer_round2" : "announcer_final";
  playVoice(rVoice, "announcer", 0.95, 200);
}

function startNewMatch() {
  resetRound(false);
}

// ============================================================================
// Effects Helpers
// ============================================================================
function spawnSparks(x, y, color, count = 14, speed = 280, fromNet = false) {
  if (!fromNet) {
    queueNetEvent({ k: "spark", x: Math.round(x), y: Math.round(y), c: color, n: count, s: speed });
  }
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = speed * (0.45 + Math.random() * 0.8);
    gameState.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 40,
      life: 0.25 + Math.random() * 0.2,
      maxLife: 0.45,
      size: 3 + Math.random() * 5,
      color,
    });
  }
}

function spawnCallout(text, x, y, color = "#fef08a", scale = 1, fromNet = false) {
  if (!fromNet) {
    queueNetEvent({ k: "call", t: text, x: Math.round(x), y: Math.round(y), c: color, sc: scale });
  }
  gameState.callouts.push({
    text,
    x,
    y,
    vy: -55,
    life: 0.85,
    maxLife: 0.85,
    color,
    scale,
  });
}

function triggerSuperCutin(heroId, side, moveName, fromNet = false) {
  if (!fromNet) {
    queueNetEvent({ k: "cutin", h: heroId, sd: side, nm: moveName });
  }
  const dur = COMBAT_CONFIG.superCutin.duration;
  gameState.superCutin = {
    heroId: sanitizeHero(heroId),
    side,
    moveName,
    timer: dur,
    duration: dur,
  };
}

// ============================================================================
// Combat & Damage Resolution
// ============================================================================
function applyDamage(
  attacker,
  defender,
  rawDamage,
  kbX,
  kbY,
  hitX,
  hitY,
  isHeavy = false,
  extraEffect = null,
  moveKey = null,
  isProjectile = false
) {
  if (!defender.alive || gameState.phase !== "fighting") return false;

  // Reset out-of-combat idle regen timer for both combatants
  attacker.combatIdleTimer = 0;
  defender.combatIdleTimer = 0;

  let dmg = rawDamage;
  // Power Stone buff: +25% attack damage!
  if (attacker.powerBuffTimer > 0) {
    dmg = Math.round(dmg * 1.25);
  }
  // Reality Stone buff: +20% reality echo damage!
  if (attacker.realityBuffTimer > 0) {
    dmg = Math.round(dmg * COMBAT_CONFIG.stones.realityDamageMult);
  }
  // Spider-Man passive: +15% aerial strike bonus!
  if (attacker.id === "spidey" && attacker.y < GROUND_Y - 18 && !isProjectile) {
    dmg = Math.round(dmg * 1.15);
  }
  // Hulk passive: low-HP (<38%) Gamma Rampage +10% melee/special power!
  if (attacker.id === "hulk" && attacker.hp <= attacker.maxHp * 0.38 && !isProjectile) {
    dmg = Math.round(dmg * 1.10);
  }

  // Check if attacker hit from behind defender's back (cross-up!)
  const fromBack =
    (hitX < defender.x && defender.facing === 1) ||
    (hitX > defender.x && defender.facing === -1);

  if (defender.state === "block" && defender.y >= GROUND_Y - 2 && !fromBack) {
    const capShieldActive = defender.id === "cap" && defender.hasShield;
    const spideySenseBlock = defender.id === "spidey";
    const hulkGuard = defender.id === "hulk";
    const ironGuard = defender.id === "ironman";
    const isPerfectGuard = (defender.blockHoldElapsed || 0) <= COMBAT_CONFIG.parry.window;

    if (isPerfectGuard) {
      // 完美防禦（Just Guard / Parry）：零扣血、零擊退、+25% 氣力、金光反彈！
      defender.vx = 0;
      defender.meter = Math.min(defender.maxMeter, defender.meter + COMBAT_CONFIG.parry.meterGain);
      if (capShieldActive) defender.shieldChargedTimer = 2.5;
      else if (spideySenseBlock) defender.spiderSenseTimer = 2.1;
      else if (hulkGuard) defender.rageTimer = 2.5;
      else if (ironGuard) defender.arcChargeTimer = 2.6;

      if (!isProjectile && attacker.alive) {
        attacker.state = "hit";
        attacker.stateTimer = COMBAT_CONFIG.parry.attackerStun;
        attacker.currentMove = null;
        attacker.currentMoveKey = null;
        attacker.vx = -Math.sign(defender.x - attacker.x || attacker.facing) * 190;
      }

      gameState.hitstop = Math.max(gameState.hitstop, COMBAT_CONFIG.parry.hitstop);
      gameState.flashAlpha = 0.28;
      gameState.flashColor = "#fde047";
      queueNetEvent({ k: "flash", a: 0.28, c: "#fde047", sh: 6 });
      playTone({ freq: 880, endFreq: 1420, duration: 0.16, type: "triangle", gain: 0.22 });
      playTone({ freq: 520, endFreq: 1040, duration: 0.12, type: "sine", gain: 0.16 });
      spawnSparks(hitX, hitY, "#fde047", 24, 360);
      spawnSparks(hitX, hitY, "#ffffff", 10, 260);
      spawnCallout("★ 完美防禦！+25%氣力", defender.x, defender.y - 196, "#fde047", 1.15);
      return true;
    }

    const red = capShieldActive ? 0.85 : defender.id === "cap" ? 0.62 : defender.blockReduction;

    const zeroChip =
      (capShieldActive && (moveKey === "light" || isProjectile)) ||
      (ironGuard && (moveKey === "light" || isProjectile)) ||
      ((spideySenseBlock || hulkGuard) && moveKey === "light");
    const chip = zeroChip ? 0 : Math.max(1, Math.round(dmg * (1 - red)));

    if (chip > 0) {
      defender.hp = Math.max(1, defender.hp - chip);
      recordCombatStat(attacker, chip, false);
    }
    const kbScale = capShieldActive ? 0 : hulkGuard ? 0.18 : spideySenseBlock ? 0.25 : ironGuard ? 0.28 : 0.42;
    defender.vx = Math.sign(defender.x - attacker.x || attacker.facing) * kbX * kbScale;
    attacker.meter = Math.min(attacker.maxMeter, attacker.meter + 7);
    defender.meter = Math.min(defender.maxMeter, defender.meter + (capShieldActive ? 12 : spideySenseBlock || ironGuard ? 11 : 10));

    let sparkColor = "#93c5fd";
    if (capShieldActive) {
      defender.shieldChargedTimer = 2.5;
      sparkColor = "#60a5fa";
      spawnCallout("盾牌格擋！蓄能 +20%", defender.x, defender.y - 180, "#60a5fa", 0.92);
    } else if (spideySenseBlock) {
      defender.spiderSenseTimer = 2.1;
      sparkColor = "#f87171";
      spawnCallout("蜘蛛感應！反擊 +15%", defender.x, defender.y - 180, "#f87171", 0.92);
    } else if (hulkGuard) {
      defender.rageTimer = 2.5;
      sparkColor = "#4ade80";
      spawnCallout("伽瑪狂怒！反擊 +16%", defender.x, defender.y - 180, "#4ade80", 0.92);
    } else if (ironGuard) {
      defender.arcChargeTimer = 2.6;
      sparkColor = "#38bdf8";
      spawnCallout("反應爐超載 +16%", defender.x, defender.y - 180, "#38bdf8", 0.92);
    } else {
      spawnCallout("GUARD!", defender.x, defender.y - 165, "#93c5fd", 0.9);
    }

    sfx.block();
    spawnSparks(hitX, hitY, sparkColor, capShieldActive ? 14 : 11, 240);
    gameState.hitstop = COMBAT_CONFIG.hitstop.block;
    return true;
  }

  // Cross-Up Back Attack Bonus (+20% & bypasses frontal guard!)
  if (fromBack) {
    dmg = Math.round(dmg * 1.2);
    spawnCallout("背面奇襲 +20%!", defender.x, defender.y - 208, "#f472b6", 1.05);
  }

  // Clean Hit!
  defender.hp = Math.max(0, defender.hp - dmg);
  attacker.meter = Math.min(attacker.maxMeter, attacker.meter + (isHeavy ? 14 : 10) + (attacker.realityBuffTimer > 0 ? 6 : 0));
  defender.meter = Math.min(defender.maxMeter, defender.meter + 12);

  // Soul Stone lifesteal (+40% of damage dealt)
  if (attacker.soulBuffTimer > 0 && attacker.alive && attacker.hp < attacker.maxHp) {
    const heal = Math.max(2, Math.round(dmg * COMBAT_CONFIG.stones.soulLifesteal));
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    attacker.trailHp = Math.max(attacker.trailHp, attacker.hp);
    spawnSparks(attacker.x, attacker.y - 105, "#fb923c", 7, 170);
    spawnCallout(`+${heal} 靈魂吸血`, attacker.x, attacker.y - 210, "#fdba74", 0.88);
  }

  // Update attacker combo & break defender's active combo
  attacker.comboCount++;
  attacker.comboDamage += dmg;
  attacker.comboTimer = COMBAT_CONFIG.combo.timeout;
  attacker.comboPopTimer = COMBAT_CONFIG.combo.popDuration;
  recordCombatStat(attacker, dmg, true);
  defender.comboCount = 0;
  defender.comboDamage = 0;
  defender.comboTimer = 0;

  const dir = attacker.x <= defender.x ? 1 : -1;
  defender.vx = dir * kbX;
  defender.vy = kbY;

  if (extraEffect === "slow") {
    defender.slowTimer = 1.8;
  }

  const isSuperHit = moveKey === "super";
  const hitstopSec = isSuperHit
    ? COMBAT_CONFIG.hitstop.super
    : isHeavy
      ? COMBAT_CONFIG.hitstop.heavy
      : COMBAT_CONFIG.hitstop.light;
  const hitShake = isSuperHit
    ? COMBAT_CONFIG.shake.super
    : isHeavy
      ? COMBAT_CONFIG.shake.heavy
      : COMBAT_CONFIG.shake.light;

  gameState.hitstop = Math.max(gameState.hitstop, hitstopSec);
  if (hitShake > 0) {
    gameState.shake = Math.max(gameState.shake, hitShake);
    queueNetEvent({ k: "shake", sh: hitShake });
  }
  spawnSparks(hitX, hitY, isHeavy || isSuperHit ? "#fde047" : "#fb923c", isHeavy || isSuperHit ? 22 : 12, isHeavy || isSuperHit ? 380 : 260);
  spawnCallout(`-${dmg}`, defender.x, defender.y - 170, isHeavy || isSuperHit ? "#ff4d6d" : "#fde047", isHeavy || isSuperHit ? 1.25 : 1);

  if (defender.hp <= 0) {
    // DEATH / KO STATE!
    defender.hp = 0;
    defender.alive = false;
    defender.state = "ko";
    defender.currentMove = null;
    defender.vx = dir * 320;
    defender.vy = -340;
    gameState.hitstop = COMBAT_CONFIG.hitstop.ko;
    gameState.shake = Math.max(gameState.shake, COMBAT_CONFIG.shake.ko);
    gameState.flashAlpha = 0.75;
    gameState.flashColor = "#ffffff";
    queueNetEvent({ k: "flash", a: 0.75, c: "#ffffff", sh: COMBAT_CONFIG.shake.ko });
    sfx.ko();
    spawnSparks(hitX, hitY, "#ef4444", 32, 460);
    endRound(attacker === gameState.p1 ? "p1" : "p2");
  } else if (defender.state === "attack" && defender.currentMove && defender.currentMove.groundSlam && defender.moveElapsed < 0.22) {
    // Brief startup leap armor (can still be anti-aired during descent!)
    if (isHeavy) sfx.heavyHit();
    else sfx.punch();
  } else {
    defender.state = "hit";
    defender.stateTimer = isHeavy ? 0.32 : 0.21;
    defender.currentMove = null;
    if (isHeavy) sfx.heavyHit();
    else sfx.punch();
  }
  return true;
}

function endRound(winnerKey) {
  gameState.phase = "round_over";
  gameState.phaseTimer = 2.6;
  duckBgm(true);

  const p1Label = `${gameState.p1.zhName} ${gameState.p1.name}`;
  const p2Label = `${gameState.p2.zhName} ${gameState.p2.name}`;
  const p1Voice = HERO_META[gameState.p1.id].winVoice;
  const p2Voice = HERO_META[gameState.p2.id].winVoice;

  if (winnerKey === "p1") {
    gameState.p1Wins++;
    gameState.bannerText = "K.O.!";
    gameState.winnerText = `${p1Label} 獲勝！`;
    playVoice("announcer_ko", "announcer", 0.98, 100);
    setTimeout(() => playVoice(p1Voice, "announcer", 0.95, 100), 850);
  } else if (winnerKey === "p2") {
    gameState.p2Wins++;
    gameState.bannerText = "K.O.!";
    gameState.winnerText = `${p2Label} 獲勝！`;
    playVoice("announcer_ko", "announcer", 0.98, 100);
    setTimeout(() => playVoice(p2Voice, "announcer", 0.95, 100), 850);
  } else {
    gameState.bannerText = "TIME OVER";
    playVoice("announcer_timeover", "announcer", 0.95, 100);
    if (gameState.p1.hp > gameState.p2.hp) {
      gameState.p1Wins++;
      gameState.winnerText = `${gameState.p1.zhName} 血量領先獲勝！`;
      setTimeout(() => playVoice(p1Voice, "announcer", 0.95, 100), 950);
    } else if (gameState.p2.hp > gameState.p1.hp) {
      gameState.p2Wins++;
      gameState.winnerText = `${gameState.p2.zhName} 血量領先獲勝！`;
      setTimeout(() => playVoice(p2Voice, "announcer", 0.95, 100), 950);
    } else {
      gameState.winnerText = "平手 DRAW GAME！";
    }
  }
}

// ============================================================================
// Fighter Actions & AI
// ============================================================================
function startMove(fighter, moveKey) {
  const move = MOVE_DATA[fighter.id][moveKey];
  if (!move) return;
  if (fighter.cooldowns[moveKey] > 0) return;
  if (move.isSuper && fighter.meter < fighter.maxMeter) return;
  if (move.projectile === "shield" && !fighter.hasShield) return;

  fighter.cooldowns[moveKey] = move.cooldown;
  fighter.combatIdleTimer = 0;

  // Apply passive counter buffs
  let empowered = false;
  let empoweredMult = 1;
  if (fighter.id === "cap" && move.usesShieldPower && fighter.shieldChargedTimer > 0) {
    empowered = true;
    empoweredMult = 1.2;
    fighter.shieldChargedTimer = 0;
  } else if (fighter.id === "spidey" && fighter.spiderSenseTimer > 0) {
    empowered = true;
    empoweredMult = 1.15;
    fighter.spiderSenseTimer = 0;
  } else if (fighter.id === "hulk" && move.usesRagePower && fighter.rageTimer > 0) {
    empowered = true;
    empoweredMult = 1.16;
    fighter.rageTimer = 0;
  } else if (fighter.id === "ironman" && move.usesArcPower && fighter.arcChargeTimer > 0) {
    empowered = true;
    empoweredMult = 1.16;
    fighter.arcChargeTimer = 0;
  }

  const voiceCh = fighter === gameState.p1 ? "p1" : "p2";
  if (move.isSuper) {
    fighter.meter = 0;
    gameState.flashAlpha = 0.65;
    gameState.flashColor = HERO_META[fighter.id].flashColor;
    gameState.hitstop = COMBAT_CONFIG.superCutin.freeze;
    triggerSuperCutin(fighter.id, voiceCh, move.name);
    if (fighter.id === "ironman") sfx.unibeam();
    else if (fighter.id === "hulk") sfx.hulkSmash();
    else sfx.superMove();
    spawnCallout(move.name + "!!", fighter.x, fighter.y - 210, "#facc15", 1.2);
    const superVoice = { spidey: "spidey_super", cap: "cap_super", hulk: "hulk_super", ironman: "ironman_super" }[fighter.id];
    playVoice(superVoice, voiceCh, 0.95, 400);
  } else if (move.projectile === "web") {
    sfx.webShoot();
    playVoice("spidey_web", voiceCh, 0.86, 700);
  } else if (move.projectile === "shield") {
    sfx.shieldThrow();
    playVoice("cap_throw", voiceCh, 0.88, 700);
  } else if (move.projectile === "gamma") {
    sfx.thunderclap();
    playVoice("hulk_clap", voiceCh, 0.90, 700);
  } else if (move.projectile === "repulsor") {
    sfx.repulsor();
    playVoice("ironman_repulsor", voiceCh, 0.88, 700);
  } else if (moveKey === "heavy") {
    if (fighter.id === "hulk") sfx.hulkSmash();
    const heavyVoice = { spidey: "spidey_kick", cap: "cap_bash", hulk: "hulk_smash", ironman: "ironman_heavy" }[fighter.id];
    playVoice(heavyVoice, voiceCh, 0.86, 750);
  }

  fighter.state = "attack";
  fighter.currentMove = { ...move, empowered, empoweredMult };
  fighter.currentMoveKey = moveKey;
  fighter.moveElapsed = 0;
  fighter.moveHasHit = false;
  fighter.isGliding = false;
  fighter.slamLanded = false;
  fighter.slamLandTime = 0;

  if (move.groundSlam) {
    fighter.vy = fighter.y >= GROUND_Y - 2 ? (move.jumpVy || -760) : Math.min(fighter.vy, -460);
  } else if (move.jumpVy && fighter.y >= GROUND_Y - 2) {
    fighter.vy = move.jumpVy;
  }
}

function clearJustPressedInputs() {
  keysJustPressed.clear();
  for (const k of Object.keys(touchJustPressed)) {
    touchJustPressed[k] = false;
  }
}

function getLocalTouchAndWasdInput(alsoArrows = false) {
  return {
    left: keysDown.has("KeyA") || touchState.left || (alsoArrows && keysDown.has("ArrowLeft")),
    right: keysDown.has("KeyD") || touchState.right || (alsoArrows && keysDown.has("ArrowRight")),
    jump: keysJustPressed.has("KeyW") || touchJustPressed.jump || (alsoArrows && keysJustPressed.has("ArrowUp")),
    jumpHeld: keysDown.has("KeyW") || touchState.jump || (alsoArrows && keysDown.has("ArrowUp")),
    block: keysDown.has("KeyS") || touchState.block || (alsoArrows && keysDown.has("ArrowDown")),
    light: keysJustPressed.has("KeyF") || touchJustPressed.light || (alsoArrows && (keysJustPressed.has("KeyJ") || keysJustPressed.has("Numpad1"))),
    heavy: keysJustPressed.has("KeyG") || touchJustPressed.heavy || (alsoArrows && (keysJustPressed.has("KeyK") || keysJustPressed.has("Numpad2"))),
    special: keysJustPressed.has("KeyH") || touchJustPressed.special || (alsoArrows && (keysJustPressed.has("KeyL") || keysJustPressed.has("Numpad3"))),
    superMove: keysJustPressed.has("KeyR") || touchJustPressed.superMove || (alsoArrows && (keysJustPressed.has("KeyU") || keysJustPressed.has("Numpad0"))),
    throwMove: keysJustPressed.has("KeyT") || touchJustPressed.throwMove || (alsoArrows && (keysJustPressed.has("KeyI") || keysJustPressed.has("Numpad4"))),
    dashDir:
      (keysJustPressed.has("Dash_KeyA") || (alsoArrows && keysJustPressed.has("Dash_ArrowLeft")))
        ? -1
        : (keysJustPressed.has("Dash_KeyD") || (alsoArrows && keysJustPressed.has("Dash_ArrowRight")))
          ? 1
          : 0,
  };
}

function getPlayerInput(playerKey) {
  if (playerKey === "p1") {
    return getLocalTouchAndWasdInput(false);
  }
  if (net.active && net.role === "host") {
    const out = {
      left: net.remoteHeld.left,
      right: net.remoteHeld.right,
      jump: net.remoteLatch.jump,
      jumpHeld: net.remoteHeld.jumpHeld,
      block: net.remoteHeld.block,
      light: net.remoteLatch.light,
      heavy: net.remoteLatch.heavy,
      special: net.remoteLatch.special,
      superMove: net.remoteLatch.superMove,
      throwMove: net.remoteLatch.throwMove,
      dashDir: net.remoteLatch.dashDir || 0,
    };
    net.remoteLatch.jump = false;
    net.remoteLatch.light = false;
    net.remoteLatch.heavy = false;
    net.remoteLatch.special = false;
    net.remoteLatch.superMove = false;
    net.remoteLatch.throwMove = false;
    net.remoteLatch.dashDir = 0;
    return out;
  }
  if (aiEnabled) {
    return computeAiInput(gameState.p2, gameState.p1, 1 / 60);
  }
  return {
    left: keysDown.has("ArrowLeft"),
    right: keysDown.has("ArrowRight"),
    jump: keysJustPressed.has("ArrowUp"),
    jumpHeld: keysDown.has("ArrowUp"),
    block: keysDown.has("ArrowDown"),
    light: keysJustPressed.has("KeyJ") || keysJustPressed.has("Numpad1"),
    heavy: keysJustPressed.has("KeyK") || keysJustPressed.has("Numpad2"),
    special: keysJustPressed.has("KeyL") || keysJustPressed.has("Numpad3"),
    superMove: keysJustPressed.has("KeyU") || keysJustPressed.has("Numpad0"),
    throwMove: keysJustPressed.has("KeyI") || keysJustPressed.has("Numpad4"),
    dashDir: keysJustPressed.has("Dash_ArrowLeft") ? -1 : keysJustPressed.has("Dash_ArrowRight") ? 1 : 0,
  };
}

function getAiMemory(fighter) {
  if (!fighter._ai) {
    fighter._ai = {
      actionCooldown: 0.25,
      reactCooldown: 0,
      blockHoldTimer: 0,
      glideTimer: 0,
      strafeTimer: 0,
      strafeDir: 0,
    };
  }
  return fighter._ai;
}

function computeAiInput(ai = gameState.p2, foe = gameState.p1, dt = 1 / 60, diffOverride = null) {
  const diff = AI_DIFF_META[diffOverride] || AI_DIFF_META[aiDifficulty] || AI_DIFF_META.normal;
  const isEasy = diff.id === "easy";
  const isHard = diff.id === "hard";
  const mem = getAiMemory(ai);
  const dist = Math.abs(ai.x - foe.x);
  const towardDir = foe.x > ai.x ? 1 : -1;

  const res = {
    left: false,
    right: false,
    jump: false,
    jumpHeld: false,
    block: false,
    light: false,
    heavy: false,
    special: false,
    superMove: false,
    throwMove: false,
    dashDir: 0,
  };

  if (gameState.phase !== "fighting" || !ai.alive) return res;

  // 被投時依難度嘗試掙脫（每次被抓僅判定一次）
  if (ai.state === "thrown") {
    if (!ai._throwTechRolled) {
      ai._throwTechRolled = true;
      const aiThrowCfg = COMBAT_CONFIG.throw.aiChance[diff.id] || COMBAT_CONFIG.throw.aiChance.normal;
      if (Math.random() < aiThrowCfg.tech) {
        res.throwMove = true;
      }
    }
    return res;
  }

  mem.actionCooldown = Math.max(0, mem.actionCooldown - dt);
  mem.reactCooldown = Math.max(0, mem.reactCooldown - dt);
  mem.blockHoldTimer = Math.max(0, mem.blockHoldTimer - dt);
  mem.glideTimer = Math.max(0, mem.glideTimer - dt);
  mem.strafeTimer = Math.max(0, mem.strafeTimer - dt);

  // Hold block if currently committed to a block window
  if (mem.blockHoldTimer > 0 && ai.y >= GROUND_Y - 2) {
    res.block = true;
    return res;
  }

  // Threat reaction: roll ONCE per reactCooldown window (scaled by AI difficulty!)
  const projDetectRange = isHard ? 210 : isEasy ? 130 : 165;
  const incomingProj = gameState.projectiles.some((p) => p.owner !== ai && Math.abs(p.x - ai.x) < projDetectRange);
  const meleeThreat = foe.state === "attack" && dist < (isHard ? 150 : 135);
  const isAerialHero = !!HERO_META[ai.id].canHover;
  if ((incomingProj || meleeThreat) && mem.reactCooldown <= 0) {
    mem.reactCooldown = diff.reactWindow;
    const baseBlock = ai.id === "cap" ? 0.34 : ai.id === "hulk" ? 0.28 : 0.25;
    const blockChance = Math.min(0.62, baseBlock * diff.blockMult);
    const evadeSpan = (isAerialHero ? 0.28 : 0.14) * diff.evadeJumpMult;
    const r = Math.random();
    if (r < blockChance && ai.y >= GROUND_Y - 2) {
      mem.blockHoldTimer = (isHard ? 0.22 : 0.28) + Math.random() * 0.14;
      res.block = true;
      return res;
    }
    if (r < Math.min(0.88, blockChance + evadeSpan) && ai.y >= GROUND_Y - 2) {
      // Jump over incoming threat / cross-up!
      res.jump = true;
      if (towardDir < 0) res.left = true;
      else res.right = true;
      if (isAerialHero) mem.glideTimer = 0.45;
      return res;
    }
  }

  // Air movement & aerial hero flight/double-jump
  if (ai.y < GROUND_Y - 2) {
    if (towardDir < 0) res.left = true;
    else res.right = true;
    if (isAerialHero && mem.glideTimer > 0) {
      res.jumpHeld = true;
    }
    const airJumpChance = isEasy ? 0.02 : isHard ? 0.13 : 0.08;
    if (isAerialHero && ai.airJumpsLeft > 0 && ai.vy > 80 && dist < 160 && Math.random() < airJumpChance) {
      res.jump = true;
    }
    if (ai.id === "ironman" && dist > 160 && ai.cooldowns.special <= 0 && mem.actionCooldown <= 0 && Math.random() < (isEasy ? 0.22 : isHard ? 0.65 : 0.45)) {
      res.special = true;
      mem.actionCooldown = 0.65 * diff.cdScale;
      return res;
    }
    if (dist < 115 && ai.cooldowns.heavy <= 0 && mem.actionCooldown <= 0 && (!isEasy || Math.random() < 0.45)) {
      res.heavy = true;
      mem.actionCooldown = 0.52 * diff.cdScale;
      return res;
    }
  } else {
    // Ground spacing (also contest nearby Infinity Stone / Supply Drop!)
    const dropMinY = isHard ? 155 : 220;
    const dropTarget =
      itemsEnabled && gameState.items && gameState.items.length > 0 && gameState.items[0].y > dropMinY
        ? gameState.items[0]
        : null;
    if (dropTarget && Math.abs(dropTarget.x - ai.x) < diff.itemRange && (dist > 95 || isHard)) {
      if (dropTarget.x < ai.x - 14) res.left = true;
      else if (dropTarget.x > ai.x + 14) res.right = true;
      if (dropTarget.y < GROUND_Y - 75 && Math.abs(dropTarget.x - ai.x) < 56) {
        res.jump = true;
      }
    } else if (dist > diff.hesitateDist) {
      // Easy AI occasionally pauses approach so beginners have breathing room
      if (!isEasy || Math.sin(gameState.timer * 3.1) > -0.35) {
        if (towardDir < 0) res.left = true;
        else res.right = true;
      }
    } else if (dist < 68 && mem.strafeTimer <= 0 && !isEasy) {
      mem.strafeTimer = isHard ? 0.24 : 0.35;
      mem.strafeDir = -towardDir;
    }
    if (!dropTarget && mem.strafeTimer > 0) {
      if (mem.strafeDir < 0) res.left = true;
      else res.right = true;
    }
  }

  // Hard AI whiff/recovery punish detection: step in & strike immediately when foe whiffs into recovery!
  const foeRecovering =
    isHard &&
    foe.state === "attack" &&
    foe.currentMove &&
    foe.moveElapsed > foe.currentMove.startup + foe.currentMove.active;
  if (foeRecovering && mem.actionCooldown > 0.08) {
    mem.actionCooldown = 0.04;
  }

  if (mem.actionCooldown <= 0) {
    const canSpecial = ai.cooldowns.special <= 0 && (ai.id !== "cap" || ai.hasShield);
    const superRange = ai.id === "ironman" ? 410 : ai.id === "hulk" ? 310 : 300;
    const smartSuperReady = ai.meter >= ai.maxMeter && ai.cooldowns.super <= 0 && dist < superRange && (!isHard || foe.state !== "block" || Math.random() < 0.25);
    const aiThrowCfg = COMBAT_CONFIG.throw.aiChance[diff.id] || COMBAT_CONFIG.throw.aiChance.normal;
    const canThrowNow =
      ai.y >= GROUND_Y - 2 &&
      foe.alive &&
      foe.y >= GROUND_Y - 2 &&
      foe.state !== "ko" &&
      foe.state !== "thrown" &&
      foe.state !== "throw_hold" &&
      foe.state !== "throw_tech" &&
      dist <= COMBAT_CONFIG.throw.range - 6 &&
      (ai.cooldowns.throw || 0) <= 0;
    const throwChance = foe.state === "block" ? aiThrowCfg.vsBlock : aiThrowCfg.base;

    if (canThrowNow && Math.random() < throwChance) {
      res.throwMove = true;
      mem.actionCooldown = 0.55 * diff.cdScale;
    } else if (smartSuperReady && Math.random() < diff.superRoll) {
      res.superMove = true;
      mem.actionCooldown = 0.75 * diff.cdScale;
    } else if (!isEasy && isAerialHero && ai.y >= GROUND_Y - 2 && dist < 165 && foe.state === "block" && Math.random() < (isHard ? 0.68 : 0.45)) {
      res.jump = true;
      mem.glideTimer = 0.55;
      mem.actionCooldown = 0.45 * diff.cdScale;
    } else if (dist < 118 && ai.cooldowns.light <= 0 && Math.random() < diff.lightRoll) {
      res.light = true;
      mem.actionCooldown = 0.44 * diff.cdScale;
    } else if (dist < 155 && ai.cooldowns.heavy <= 0 && Math.random() < diff.heavyRoll) {
      res.heavy = true;
      mem.actionCooldown = 0.62 * diff.cdScale;
    } else if (dist > 175 && canSpecial && Math.random() < diff.specialRoll) {
      res.special = true;
      mem.actionCooldown = 0.78 * diff.cdScale;
    } else {
      mem.actionCooldown = 0.24 * diff.cdScale;
    }
  }
  return res;
}

// ============================================================================
// Guard-Breaking Throw System (破防投技：近距離抓投、揮空硬直、掙脫)
// ============================================================================
function attemptThrow(attacker, defender) {
  if (!attacker.alive || gameState.phase !== "fighting") return;
  if (attacker.y < GROUND_Y - 2) return;
  if ((attacker.cooldowns.throw || 0) > 0) return;

  const cfg = COMBAT_CONFIG.throw;
  attacker.cooldowns.throw = cfg.cooldown;
  attacker.combatIdleTimer = 0;
  attacker.currentMove = null;
  attacker.currentMoveKey = null;
  attacker.vx = 0;
  attacker.isGliding = false;

  const dist = Math.abs(defender.x - attacker.x);
  const targetGrounded = defender.y >= GROUND_Y - 2;
  const targetGrabbable =
    defender.alive &&
    targetGrounded &&
    defender.state !== "ko" &&
    defender.state !== "thrown" &&
    defender.state !== "throw_hold" &&
    defender.state !== "throw_tech";

  if (dist <= cfg.range && targetGrabbable) {
    // 抓取成功（可破防！）
    const wasBlocking = defender.state === "block";
    attacker.facing = defender.x >= attacker.x ? 1 : -1;
    defender.facing = -attacker.facing;

    attacker.state = "throw_hold";
    attacker.stateTimer = cfg.techWindow;
    defender.state = "thrown";
    defender.stateTimer = cfg.techWindow;
    defender.currentMove = null;
    defender.currentMoveKey = null;
    defender.vx = 0;
    defender.vy = 0;
    defender.y = GROUND_Y;
    defender.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, attacker.x + attacker.facing * 64));
    defender.combatIdleTimer = 0;
    defender._throwTechRolled = false;

    sfx.block();
    spawnSparks(defender.x, defender.y - 105, wasBlocking ? "#f472b6" : "#fde047", 12, 220);
    spawnCallout(wasBlocking ? "破防抓住！" : "抓住！", defender.x, defender.y - 190, wasBlocking ? "#f472b6" : "#fde047", 1.05);
  } else {
    // 揮空硬直（對手可趁機反擊）
    attacker.state = "throw_whiff";
    attacker.stateTimer = cfg.whiffRecovery;
    playTone({ freq: 240, endFreq: 130, duration: 0.14, type: "triangle", gain: 0.12 });
    spawnCallout("抓空！", attacker.x, attacker.y - 185, "#94a3b8", 0.95);
  }
}

function resolveThrowTech(thrower, defender) {
  const cfg = COMBAT_CONFIG.throw;
  const dir = thrower.x <= defender.x ? 1 : -1;
  thrower.state = "throw_tech";
  thrower.stateTimer = cfg.techRecovery;
  thrower.vx = -dir * cfg.techPushVx;
  defender.state = "throw_tech";
  defender.stateTimer = cfg.techRecovery;
  defender.vx = dir * cfg.techPushVx;
  defender.vy = 0;
  gameState.hitstop = Math.max(gameState.hitstop, 0.06);
  sfx.block();
  const midX = (thrower.x + defender.x) / 2;
  spawnSparks(midX, GROUND_Y - 105, "#38bdf8", 18, 320);
  spawnCallout("TECH! 掙脫！", midX, GROUND_Y - 205, "#38bdf8", 1.15);
}

function completeThrow(thrower, defender) {
  const cfg = COMBAT_CONFIG.throw;
  let dmg = cfg.damage;
  if (thrower.powerBuffTimer > 0) {
    dmg = Math.round(dmg * 1.25);
  }

  defender.hp = Math.max(0, defender.hp - dmg);
  thrower.meter = Math.min(thrower.maxMeter, thrower.meter + cfg.meterGain);
  defender.meter = Math.min(defender.maxMeter, defender.meter + 10);

  thrower.comboCount++;
  thrower.comboDamage += dmg;
  thrower.comboTimer = COMBAT_CONFIG.combo.timeout;
  thrower.comboPopTimer = COMBAT_CONFIG.combo.popDuration;
  recordCombatStat(thrower, dmg, true);
  defender.comboCount = 0;
  defender.comboDamage = 0;
  defender.comboTimer = 0;

  const dir = thrower.facing || (thrower.x <= defender.x ? 1 : -1);
  defender.vx = dir * cfg.knockbackX;
  defender.vy = cfg.knockbackY;

  thrower.state = "throw_tech";
  thrower.stateTimer = cfg.postRecovery;
  thrower.vx = 0;

  gameState.hitstop = Math.max(gameState.hitstop, COMBAT_CONFIG.hitstop.heavy);
  gameState.shake = Math.max(gameState.shake, COMBAT_CONFIG.shake.heavy);
  queueNetEvent({ k: "shake", sh: COMBAT_CONFIG.shake.heavy });

  spawnSparks(defender.x, defender.y - 100, "#f472b6", 24, 390);
  spawnCallout(`投技！-${dmg}`, defender.x, defender.y - 180, "#f472b6", 1.25);

  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    defender.state = "ko";
    defender.currentMove = null;
    defender.vx = dir * 340;
    defender.vy = -360;
    gameState.hitstop = COMBAT_CONFIG.hitstop.ko;
    gameState.shake = Math.max(gameState.shake, COMBAT_CONFIG.shake.ko);
    gameState.flashAlpha = 0.75;
    gameState.flashColor = "#ffffff";
    queueNetEvent({ k: "flash", a: 0.75, c: "#ffffff", sh: COMBAT_CONFIG.shake.ko });
    sfx.ko();
    spawnSparks(defender.x, defender.y - 95, "#ef4444", 32, 460);
    endRound(thrower === gameState.p1 ? "p1" : "p2");
  } else {
    defender.state = "hit";
    defender.stateTimer = 0.36;
    sfx.heavyHit();
  }
}

// ============================================================================
// Update Loop
// ============================================================================
function updateFighter(f, opp, input, dt) {
  // Smooth trailing red damage bar
  if (f.trailHp > f.hp) {
    f.trailHp = Math.max(f.hp, f.trailHp - 42 * dt);
  } else if (f.trailHp < f.hp) {
    f.trailHp = f.hp;
  }

  // Cooldowns & timers (Time Stone accelerates skill cooldown recovery by 2.2x!)
  const cdRate = f.timeBuffTimer > 0 ? 2.2 : 1.0;
  for (const k of Object.keys(f.cooldowns)) {
    if (f.cooldowns[k] > 0) f.cooldowns[k] = Math.max(0, f.cooldowns[k] - dt * cdRate);
  }
  if (f.slowTimer > 0) f.slowTimer = Math.max(0, f.slowTimer - dt);
  if (f.shieldChargedTimer > 0) f.shieldChargedTimer = Math.max(0, f.shieldChargedTimer - dt);
  if (f.spiderSenseTimer > 0) f.spiderSenseTimer = Math.max(0, f.spiderSenseTimer - dt);
  if (f.rageTimer > 0) f.rageTimer = Math.max(0, f.rageTimer - dt);
  if (f.arcChargeTimer > 0) f.arcChargeTimer = Math.max(0, f.arcChargeTimer - dt);
  if (f.slamWaveTimer > 0) f.slamWaveTimer = Math.max(0, f.slamWaveTimer - dt);
  if (f.powerBuffTimer > 0) f.powerBuffTimer = Math.max(0, f.powerBuffTimer - dt);
  if (f.timeBuffTimer > 0) f.timeBuffTimer = Math.max(0, f.timeBuffTimer - dt);
  if (f.spaceBuffTimer > 0) f.spaceBuffTimer = Math.max(0, f.spaceBuffTimer - dt);
  if (f.soulBuffTimer > 0) f.soulBuffTimer = Math.max(0, f.soulBuffTimer - dt);
  if (f.realityBuffTimer > 0) {
    f.realityBuffTimer = Math.max(0, f.realityBuffTimer - dt);
    if (f.alive && Math.random() < 0.22) {
      f.afterimages.push({ x: f.x - f.facing * 12, y: f.y, facing: f.facing, pose: getFighterSpriteKey(f), alpha: 0.42 });
    }
  }
  if (f.mindConfuseTimer > 0) f.mindConfuseTimer = Math.max(0, f.mindConfuseTimer - dt);
  if (f.turnCooldown > 0) f.turnCooldown = Math.max(0, f.turnCooldown - dt);

  // Mind Stone confusion: swap left/right & dashDir!
  if (f.mindConfuseTimer > 0 && input) {
    input = {
      ...input,
      left: input.right,
      right: input.left,
      dashDir: input.dashDir ? -input.dashDir : 0,
    };
  }
  if (f.comboPopTimer > 0) {
    f.comboPopTimer = Math.max(0, f.comboPopTimer - dt);
  }
  if (f.comboTimer > 0) {
    f.comboTimer -= dt;
    if (f.comboTimer <= 0) {
      f.comboTimer = 0;
      f.comboCount = 0;
      f.comboDamage = 0;
    }
  }

  // Out-of-combat Auto-Regeneration (+6 HP/s after 2.6s without fighting)
  f.isRegening = false;
  if (gameState.phase === "fighting" && f.alive && f.state !== "attack" && f.state !== "hit") {
    f.combatIdleTimer += dt;
    if (f.combatIdleTimer >= 2.6 && f.hp < f.maxHp) {
      f.hp = Math.min(f.maxHp, f.hp + 6 * dt);
      f.trailHp = Math.max(f.trailHp, f.hp);
      f.isRegening = true;
      f.regenFxTimer -= dt;
      if (f.regenFxTimer <= 0) {
        f.regenFxTimer = 0.45;
        gameState.particles.push({
          x: f.x + (Math.random() - 0.5) * 44,
          y: f.y - 40 - Math.random() * 110,
          vx: 0,
          vy: -45,
          life: 0.5,
          maxLife: 0.5,
          size: 4,
          color: "#4ade80",
        });
      }
    }
  }

  // Update afterimages
  for (let i = f.afterimages.length - 1; i >= 0; i--) {
    f.afterimages[i].alpha -= 3.2 * dt;
    if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
  }

  const speedMult = (f.slowTimer > 0 ? 0.55 : 1) * (f.spaceBuffTimer > 0 ? 1.22 : 1);

  if (f.state === "ko") {
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.vx *= 0.8;
    }
    const maxKoAngle = HERO_META[f.id].maxKoAngle;
    f.koRotation = Math.min(maxKoAngle, f.koRotation + 4.0 * dt);
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
    return;
  }

  if (f.state === "hit") {
    f.stateTimer -= dt;
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.vx *= 0.84;
    }
    if (f.stateTimer <= 0 && f.y >= GROUND_Y - 1) {
      f.state = "idle";
      f.vx = 0;
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
    return;
  }

  // Throw states: throw_hold / thrown / throw_whiff / throw_tech
  if (f.state === "thrown") {
    f.vx = 0;
    f.vy = 0;
    f.y = GROUND_Y;
    if (opp.state !== "throw_hold") {
      f.state = "idle";
    }
    return;
  }

  if (f.state === "throw_hold") {
    f.stateTimer -= dt;
    f.vx = 0;
    f.vy = 0;
    if (opp.state !== "thrown" || !opp.alive) {
      f.state = "idle";
      return;
    }
    opp.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.facing * 64));
    opp.y = GROUND_Y;
    if (f.stateTimer <= 0) {
      completeThrow(f, opp);
    }
    return;
  }

  if (f.state === "throw_whiff" || f.state === "throw_tech") {
    f.stateTimer -= dt;
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.vx *= 0.82;
    }
    if (f.stateTimer <= 0 && f.y >= GROUND_Y - 1) {
      f.state = "idle";
      f.vx = 0;
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
    return;
  }

  if (f.state === "dash") {
    f.stateTimer -= dt;
    f.blockHoldElapsed = 0;
    f.vx *= 0.92;
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
    }
    if (Math.random() < 0.72) {
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, pose: HERO_META[f.id].idleKey, alpha: 0.48 });
    }
    if (f.stateTimer <= 0) {
      f.state = "idle";
      f.vx = 0;
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
    return;
  }

  // Facing update: do NOT auto-turn while attacking or holding block (enables jump-over cross-up attacks!)
  if (f.state !== "attack" && f.state !== "block" && f.turnCooldown <= 0 && opp.x !== f.x) {
    const desired = opp.x > f.x ? 1 : -1;
    if (desired !== f.facing) {
      f.facing = desired;
      f.turnCooldown = 0.22;
    }
  }

  if (f.state === "attack" && f.currentMove) {
    const m = f.currentMove;
    f.moveElapsed += dt;

    // Dash velocity / Leap-and-Slam motion during active frames
    if (m.groundSlam) {
      if (!f.slamLanded && f.moveElapsed < 0.36) {
        f.vx = f.facing * (m.dashVx || 290) * speedMult;
      } else if (!f.slamLanded && f.y < GROUND_Y - 2) {
        f.vx = f.facing * (m.dashVx || 290) * 0.45 * speedMult;
      } else {
        f.vx *= 0.72;
      }
      if (!f.slamLanded && f.moveElapsed >= 0.22 && f.y < GROUND_Y - 1) {
        f.vy += 3000 * dt;
      }
      if (!f.slamLanded && Math.random() < 0.7) {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, pose: m.pose, alpha: 0.55 });
      }
    } else if (m.dashVx && f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active) {
      f.vx = f.facing * m.dashVx * speedMult;
      if (m.isSuper && Math.random() < 0.7) {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, pose: m.pose, alpha: 0.55 });
      }
    } else if (f.y >= GROUND_Y - 1) {
      f.vx *= 0.82;
    }

    // Spawn projectile on exact transition into active window
    if (m.projectile && !f.moveHasHit && f.moveElapsed >= m.startup) {
      f.moveHasHit = true;
      const projDmg = m.empowered ? Math.round(m.damage * (m.empoweredMult || 1.2)) : m.damage;
      if (m.projectile === "web") {
        gameState.projectiles.push({
          type: "web",
          owner: f,
          x: f.x + f.facing * 72,
          y: f.y - 98,
          vx: f.facing * 580,
          damage: projDmg,
          kbX: m.knockbackX,
          kbY: m.knockbackY,
          radius: 26,
          spin: 0,
          returning: false,
        });
      } else if (m.projectile === "shield") {
        f.hasShield = false;
        gameState.projectiles.push({
          type: "shield",
          owner: f,
          x: f.x + f.facing * 68,
          y: f.y - 102,
          vx: f.facing * 590,
          startX: f.x,
          damage: projDmg,
          kbX: m.knockbackX,
          kbY: m.knockbackY,
          radius: 30,
          spin: 0,
          returning: false,
          hitOnReturn: false,
          hitOnOut: false,
        });
      } else if (m.projectile === "gamma") {
        gameState.projectiles.push({
          type: "gamma",
          owner: f,
          x: f.x + f.facing * 74,
          y: GROUND_Y - 34,
          vx: f.facing * 520,
          startX: f.x,
          damage: projDmg,
          kbX: m.knockbackX,
          kbY: m.knockbackY,
          radius: 34,
          spin: 0,
          returning: false,
        });
        gameState.shake = Math.max(gameState.shake, 7);
      } else if (m.projectile === "repulsor") {
        gameState.projectiles.push({
          type: "repulsor",
          owner: f,
          x: f.x + f.facing * 74,
          y: f.y - 108,
          vx: f.facing * 670,
          startX: f.x,
          damage: projDmg,
          kbX: m.knockbackX,
          kbY: m.knockbackY,
          radius: 26,
          spin: 0,
          returning: false,
        });
      }
    }

    // Melee / Unibeam hit detection during active window (skip melee-midair check for groundSlam; handled on landing)
    if (!m.projectile && !m.groundSlam && !f.moveHasHit && f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active) {
      let inRange = false;
      if (m.beamWidth) {
        const forwardDx = (opp.x - f.x) * f.facing;
        const dy = Math.abs(opp.y - f.y);
        inRange = forwardDx >= -20 && forwardDx <= m.beamWidth && dy < 135;
      } else {
        const reachX = f.x + f.facing * (m.range * 0.65);
        const dx = Math.abs(opp.x - reachX);
        const dy = Math.abs(opp.y - f.y);
        inRange = dx < m.range * 0.65 && dy < 125;
      }
      if (inRange && opp.alive) {
        f.moveHasHit = true;
        const dmg = m.empowered ? Math.round(m.damage * (m.empoweredMult || 1.2)) : m.damage;
        applyDamage(
          f,
          opp,
          dmg,
          m.knockbackX,
          m.knockbackY,
          f.x,
          opp.y - 95,
          m.heavy,
          null,
          f.currentMoveKey,
          false
        );
      }
    }

    // Gravity & movement during attack
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.airJumpsLeft = f.maxAirJumps;

      // Hulk Leap Ground-Slam Impact!
      if (m.groundSlam && !f.slamLanded && f.moveElapsed >= 0.18) {
        f.slamLanded = true;
        f.slamLandTime = f.moveElapsed;
        f.vx = 0;
        f.slamWaveTimer = 0.48;
        f.slamWaveX = f.x;
        gameState.shake = 22;
        gameState.flashAlpha = 0.42;
        gameState.flashColor = "#22c55e";
        sfx.hulkSmash();
        sfx.thunderclap();
        spawnSparks(f.x, GROUND_Y - 10, "#4ade80", 28, 430);
        spawnSparks(f.x, GROUND_Y - 6, "#fde047", 14, 340);
        if (!f.moveHasHit && opp.alive) {
          const slamRange = m.range || 205;
          if (Math.abs(opp.x - f.x) <= slamRange && opp.y >= GROUND_Y - 165) {
            f.moveHasHit = true;
            const dmg = m.empowered ? Math.round(m.damage * (m.empoweredMult || 1.2)) : m.damage;
            // Earthquake shockwave radiates from the ground in front of defender so overlapping doesn't falsely trigger back-attack
            const shockOriginX = opp.x + opp.facing * 25;
            applyDamage(
              f,
              opp,
              dmg,
              m.knockbackX,
              m.knockbackY,
              shockOriginX,
              GROUND_Y - 55,
              true,
              null,
              f.currentMoveKey,
              false
            );
          }
        }
      }
    }

    const slamDone = m.groundSlam
      ? (f.slamLanded && f.moveElapsed - f.slamLandTime >= m.recovery) || (!f.slamLanded && f.moveElapsed >= 1.5)
      : f.moveElapsed >= m.startup + m.active + m.recovery;

    if (slamDone) {
      f.state = "idle";
      f.currentMove = null;
      f.currentMoveKey = null;
      f.vx = 0;
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
    return;
  }

  // Normal control during fighting phase
  f.isGliding = false;
  if (gameState.phase === "fighting" && f.alive) {
    if (input.dashDir && f.y >= GROUND_Y - 2 && (f.cooldowns.dash || 0) <= 0) {
      const cfg = COMBAT_CONFIG.dash;
      const isForward = input.dashDir === f.facing;
      f.state = "dash";
      f.stateTimer = cfg.duration;
      f.cooldowns.dash = cfg.cooldown;
      f.blockHoldElapsed = 0;
      f.vx = input.dashDir * (isForward ? cfg.forwardVx : cfg.backVx) * speedMult;
      f.vy = 0;
      playTone({ freq: isForward ? 260 : 320, endFreq: isForward ? 520 : 180, duration: 0.1, type: "triangle", gain: 0.11 });
      spawnSparks(f.x, GROUND_Y - 18, isForward ? "#38bdf8" : "#e2e8f0", 8, 210);
      spawnCallout(isForward ? "衝刺!" : "後撤!", f.x, f.y - 175, isForward ? "#38bdf8" : "#e2e8f0", 0.85);
      return;
    }
    if (input.throwMove && f.y >= GROUND_Y - 2 && (f.cooldowns.throw || 0) <= 0) {
      f.blockHoldElapsed = 0;
      attemptThrow(f, opp);
      return;
    }
    if (input.superMove && f.meter >= f.maxMeter && f.cooldowns.super <= 0) {
      f.blockHoldElapsed = 0;
      startMove(f, "super");
      return;
    }
    if (input.special && f.cooldowns.special <= 0 && !(f.id === "cap" && !f.hasShield)) {
      f.blockHoldElapsed = 0;
      startMove(f, "special");
      return;
    }
    if (input.heavy && f.cooldowns.heavy <= 0) {
      f.blockHoldElapsed = 0;
      startMove(f, "heavy");
      return;
    }
    if (input.light && f.cooldowns.light <= 0) {
      f.blockHoldElapsed = 0;
      startMove(f, "light");
      return;
    }

    if (input.block && f.y >= GROUND_Y - 1) {
      if (f.state !== "block") {
        f.blockHoldElapsed = 0;
      } else {
        f.blockHoldElapsed += dt;
      }
      f.state = "block";
      f.vx = 0;
    } else {
      f.blockHoldElapsed = 0;
      let moveX = 0;
      if (input.left) moveX -= 1;
      if (input.right) moveX += 1;

      const airborne = f.y < GROUND_Y - 1;
      const canHover = !!HERO_META[f.id].canHover;
      const airBoost = airborne && canHover ? (f.id === "spidey" ? 1.22 : 1.15) : 1.0;
      f.vx = moveX * f.speed * speedMult * airBoost;

      // Ground Jump
      if (input.jump && !airborne) {
        f.vy = f.jumpForce;
        sfx.jump();
      } else if (input.jump && airborne && f.airJumpsLeft > 0) {
        // Air Double-Jump (Spider-Man web swing / Iron Man rocket thruster boost!)
        f.airJumpsLeft--;
        f.vy = f.id === "ironman" ? -710 : -730;
        sfx.jump();
        spawnSparks(f.x, f.y - 40, f.id === "ironman" ? "#fde047" : "#bae6fd", 9, 190);
        spawnCallout(f.id === "ironman" ? "噴射躍升!" : "空中飛躍!", f.x, f.y - 165, f.id === "ironman" ? "#fde047" : "#7dd3fc", 0.85);
      }

      // Midair Hover / Glide (hold jump while descending)
      if (airborne && canHover && input.jumpHeld && f.vy > 140) {
        f.vy = f.id === "ironman" ? 155 : 165;
        f.isGliding = true;
      }

      f.state = airborne ? "jump" : moveX !== 0 ? "move" : "idle";
    }
  } else {
    f.vx = 0;
    if (f.y >= GROUND_Y - 1) f.state = "idle";
  }

  f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    f.airJumpsLeft = f.maxAirJumps;
    f.isGliding = false;
  }
  f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
}

function updateProjectiles(dt) {
  for (let i = gameState.projectiles.length - 1; i >= 0; i--) {
    const p = gameState.projectiles[i];
    const opp = p.owner === gameState.p1 ? gameState.p2 : gameState.p1;
    p.x += p.vx * dt;
    p.spin += 14 * dt;

    if (p.type === "shield") {
      // Boomerang return after traveling 390px or hitting stage wall
      if (!p.returning && (Math.abs(p.x - p.startX) > 390 || p.x < 40 || p.x > W - 40)) {
        p.returning = true;
      }
      if (p.returning) {
        const dx = p.owner.x - p.x;
        const dy = (p.owner.y - 102) - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 42 || !p.owner.alive) {
          p.owner.hasShield = true;
          gameState.projectiles.splice(i, 1);
          continue;
        }
        const spd = 640;
        p.vx = (dx / dist) * spd;
        p.y += (dy / dist) * spd * dt;
      }

      // Hit opponent
      if (opp.alive && Math.abs(p.x - opp.x) < 48 && Math.abs(p.y - (opp.y - 95)) < 85) {
        if (!p.returning && !p.hitOnOut) {
          p.hitOnOut = true;
          applyDamage(p.owner, opp, p.damage, p.kbX, p.kbY, p.x, p.y, true, null, "special", true);
          p.returning = true;
        } else if (p.returning && !p.hitOnReturn) {
          p.hitOnReturn = true;
          applyDamage(p.owner, opp, 4, 160, -80, p.x, p.y, false, null, "special", true);
        }
      }
    } else if (p.type === "web") {
      // Trail web sparkles
      if (Math.random() < 0.6) {
        gameState.particles.push({
          x: p.x - Math.sign(p.vx) * 20,
          y: p.y + (Math.random() - 0.5) * 14,
          vx: -Math.sign(p.vx) * 40,
          vy: (Math.random() - 0.5) * 30,
          life: 0.2,
          maxLife: 0.2,
          size: 3,
          color: "#bae6fd",
        });
      }
      if (opp.alive && Math.abs(p.x - opp.x) < 46 && Math.abs(p.y - (opp.y - 95)) < 85) {
        applyDamage(p.owner, opp, p.damage, p.kbX, p.kbY, p.x, p.y, false, "slow", "special", true);
        spawnSparks(p.x, p.y, "#e0f2fe", 16, 260);
        gameState.projectiles.splice(i, 1);
        continue;
      }
      if (p.x < -80 || p.x > W + 80) {
        gameState.projectiles.splice(i, 1);
      }
    } else if (p.type === "gamma") {
      if (Math.random() < 0.65) {
        gameState.particles.push({
          x: p.x - Math.sign(p.vx) * 18,
          y: GROUND_Y - 6 - Math.random() * 24,
          vx: -Math.sign(p.vx) * 50,
          vy: -20 - Math.random() * 45,
          life: 0.22,
          maxLife: 0.22,
          size: 4,
          color: "#4ade80",
        });
      }
      if (opp.alive && Math.abs(p.x - opp.x) < 52 && Math.abs(p.y - (opp.y - 65)) < 85) {
        applyDamage(p.owner, opp, p.damage, p.kbX, p.kbY, p.x, p.y, true, null, "special", true);
        spawnSparks(p.x, p.y, "#4ade80", 18, 300);
        gameState.projectiles.splice(i, 1);
        continue;
      }
      if (Math.abs(p.x - p.startX) > 480 || p.x < -80 || p.x > W + 80) {
        gameState.projectiles.splice(i, 1);
      }
    } else if (p.type === "repulsor") {
      if (Math.random() < 0.7) {
        gameState.particles.push({
          x: p.x - Math.sign(p.vx) * 16,
          y: p.y + (Math.random() - 0.5) * 12,
          vx: -Math.sign(p.vx) * 55,
          vy: (Math.random() - 0.5) * 25,
          life: 0.18,
          maxLife: 0.18,
          size: 3.5,
          color: "#38bdf8",
        });
      }
      if (opp.alive && Math.abs(p.x - opp.x) < 46 && Math.abs(p.y - (opp.y - 95)) < 85) {
        applyDamage(p.owner, opp, p.damage, p.kbX, p.kbY, p.x, p.y, false, null, "special", true);
        spawnSparks(p.x, p.y, "#38bdf8", 16, 280);
        gameState.projectiles.splice(i, 1);
        continue;
      }
      if (p.x < -80 || p.x > W + 80) {
        gameState.projectiles.splice(i, 1);
      }
    }
  }
}

const ITEM_META = {
  power: { label: "力量寶石", sub: "攻擊+25%", color: "#c084fc", core: "#f5d0fe", glow: "#9333ea", shape: "gem" },
  time: { label: "時間寶石", sub: "急速冷卻", color: "#4ade80", core: "#dcfce7", glow: "#16a34a", shape: "gem" },
  space: { label: "空間寶石", sub: "神速+氣力", color: "#38bdf8", core: "#e0f2fe", glow: "#0284c7", shape: "gem" },
  soul: { label: "靈魂寶石", sub: "攻擊吸血", color: "#fb923c", core: "#ffedd5", glow: "#ea580c", shape: "gem" },
  reality: { label: "現實寶石", sub: "幻影+20%傷", color: "#f43f5e", core: "#ffe4e6", glow: "#e11d48", shape: "gem" },
  mind: { label: "心靈寶石", sub: "反轉對手", color: "#facc15", core: "#fef9c3", glow: "#ca8a04", shape: "gem" },
  medkit: { label: "神盾補給", sub: "+32HP補給", color: "#fb7185", core: "#ffffff", glow: "#e11d48", shape: "crate" },
};

function spawnDropItem(forcedKind = null, forcedX = null) {
  const { p1, p2 } = gameState;
  let kind = forcedKind;
  if (!kind || !ITEM_META[kind]) {
    const hurtSomeone = p1.hp < p1.maxHp * 0.82 || p2.hp < p2.maxHp * 0.82;
    const pool = hurtSomeone
      ? ["power", "time", "space", "soul", "reality", "mind", "medkit"]
      : ["power", "time", "space", "soul", "reality", "mind", "power", "soul", "medkit"];
    kind = pool[Math.floor(Math.random() * pool.length)];
  }
  let bestX = W / 2;
  if (typeof forcedX === "number") {
    bestX = Math.max(170, Math.min(W - 170, forcedX));
  } else {
    let bestScore = -1;
    for (let c = 0; c < 6; c++) {
      const cand = 190 + Math.random() * (W - 380);
      const minPlayerDist = Math.min(Math.abs(cand - p1.x), Math.abs(cand - p2.x));
      if (minPlayerDist > bestScore) {
        bestScore = minPlayerDist;
        bestX = cand;
      }
    }
  }
  gameState.items.push({
    kind,
    x: bestX,
    y: 74,
    vy: 215,
    landed: false,
    life: 11.5,
    maxLife: 11.5,
  });
  sfx.itemSpawn();
  const meta = ITEM_META[kind];
  spawnCallout(`✨ ${meta.label}空投!`, bestX, 118, meta.color, 0.92);
}

function applyItemPickup(fighter, kind) {
  const meta = ITEM_META[kind];
  sfx.itemPickup();
  spawnSparks(fighter.x, fighter.y - 84, meta.color, 20, 320);
  if (kind === "power") {
    fighter.powerBuffTimer = 6.5;
    spawnCallout("🟣 力量寶石！攻擊 +25%", fighter.x, fighter.y - 195, "#e879f9", 1.05);
  } else if (kind === "time") {
    fighter.cooldowns.light = 0;
    fighter.cooldowns.heavy = 0;
    fighter.cooldowns.special = 0;
    fighter.timeBuffTimer = 7.0;
    spawnCallout("🟢 時間寶石！急速冷卻", fighter.x, fighter.y - 195, "#4ade80", 1.05);
  } else if (kind === "space") {
    fighter.meter = Math.min(fighter.maxMeter, fighter.meter + 45);
    fighter.spaceBuffTimer = 6.0;
    spawnCallout("🔵 空間寶石！氣力+45%・神速", fighter.x, fighter.y - 195, "#38bdf8", 1.05);
  } else if (kind === "soul") {
    fighter.soulBuffTimer = COMBAT_CONFIG.stones.soulDuration;
    spawnCallout("🟠 靈魂寶石！攻擊吸血 40%", fighter.x, fighter.y - 195, "#fb923c", 1.05);
  } else if (kind === "reality") {
    fighter.realityBuffTimer = COMBAT_CONFIG.stones.realityDuration;
    spawnCallout("🔴 現實寶石！幻影連擊 +20%", fighter.x, fighter.y - 195, "#f43f5e", 1.05);
  } else if (kind === "mind") {
    const opp = fighter === gameState.p1 ? gameState.p2 : gameState.p1;
    fighter.meter = Math.min(fighter.maxMeter, fighter.meter + COMBAT_CONFIG.stones.mindMeterGain);
    if (opp && opp.alive) {
      opp.mindConfuseTimer = COMBAT_CONFIG.stones.mindDuration;
      spawnSparks(opp.x, opp.y - 145, "#facc15", 18, 280);
      spawnCallout("🌀 方向反轉！", opp.x, opp.y - 195, "#facc15", 1.1);
    }
    spawnCallout("🟡 心靈寶石！干擾對手心智", fighter.x, fighter.y - 195, "#fde047", 1.05);
  } else if (kind === "medkit") {
    const missing = Math.max(0, fighter.maxHp - fighter.hp);
    if (missing >= 4) {
      const heal = Math.min(32, Math.ceil(missing));
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 32);
      fighter.trailHp = Math.max(fighter.trailHp, fighter.hp);
      spawnCallout(`➕ 神盾補給 +${heal} HP!`, fighter.x, fighter.y - 195, "#86efac", 1.05);
    } else {
      fighter.meter = Math.min(fighter.maxMeter, fighter.meter + 30);
      spawnCallout("➕ 神盾補給！氣力 +30%", fighter.x, fighter.y - 195, "#fde047", 1.05);
    }
  }
}

function updateItems(dt) {
  if (!itemsEnabled) {
    if (gameState.items.length > 0) gameState.items = [];
    return;
  }
  if (gameState.phase !== "fighting") return;

  if (gameState.items.length === 0) {
    gameState.nextItemTimer -= dt;
    if (gameState.nextItemTimer <= 0) {
      spawnDropItem();
      gameState.nextItemTimer = 12.5 + Math.random() * 3.5;
    }
    return;
  }

  const floorY = GROUND_Y - 32;
  for (let i = gameState.items.length - 1; i >= 0; i--) {
    const it = gameState.items[i];
    if (!it.landed) {
      it.y += (it.vy || 215) * dt;
      if (it.y >= floorY) {
        it.y = floorY;
        it.landed = true;
        spawnSparks(it.x, GROUND_Y - 12, ITEM_META[it.kind].color, 10, 180);
      }
    } else {
      it.life -= dt;
      if (it.life <= 0) {
        gameState.items.splice(i, 1);
        continue;
      }
    }

    // Fair pickup check: closest alive fighter within pickup radius claims the drop
    const candidates = [gameState.p1, gameState.p2]
      .filter((f) => f.alive && Math.abs(f.x - it.x) < 48 && Math.abs(f.y - 72 - it.y) < 78)
      .sort((a, b) => Math.hypot(a.x - it.x, a.y - 72 - it.y) - Math.hypot(b.x - it.x, b.y - 72 - it.y));
    if (candidates.length > 0) {
      applyItemPickup(candidates[0], it.kind);
      gameState.items.splice(i, 1);
      gameState.nextItemTimer = 12.5 + Math.random() * 3.5;
    }
  }
}

// ============================================================================
// Stage-Specific Gimmicks (三張地圖專屬機關)
// ============================================================================
function hitHarborCrate(attacker, heavy = false) {
  const g = gameState.stageGimmick;
  if (!g || g.kind !== "harbor_crate" || !g.landed || g.hp <= 0) return false;
  g.hp -= heavy ? 2 : 1;
  sfx.block();
  spawnSparks(g.x, g.y - 26, "#f59e0b", 12, 240);
  if (g.hp <= 0) {
    const cfg = COMBAT_CONFIG.stageGimmicks;
    if (attacker && attacker.alive) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + cfg.harborCrateHeal);
      attacker.trailHp = Math.max(attacker.trailHp, attacker.hp);
      attacker.meter = Math.min(attacker.maxMeter, attacker.meter + cfg.harborCrateMeter);
      spawnCallout(`📦 破箱補給！+${cfg.harborCrateHeal}HP・+${cfg.harborCrateMeter}%氣力`, g.x, g.y - 82, "#fde047", 1.05);
    }
    sfx.heavyHit();
    spawnSparks(g.x, g.y - 26, "#fbbf24", 24, 360);
    spawnSparks(g.x, g.y - 26, "#b45309", 16, 300);
    gameState.stageGimmick = null;
    gameState.nextStageGimmickTimer = COMBAT_CONFIG.stageGimmicks.harborCrateInterval;
    return true;
  } else {
    spawnCallout("📦 木箱受損!", g.x, g.y - 72, "#fcd34d", 0.9);
    return true;
  }
}

function updateStageGimmick(dt) {
  if (gameState.phase !== "fighting") return;
  const cfg = COMBAT_CONFIG.stageGimmicks;
  const g = gameState.stageGimmick;

  if (!g) {
    gameState.nextStageGimmickTimer -= dt;
    if (gameState.nextStageGimmickTimer <= 0) {
      const randX = Math.round(240 + Math.random() * (W - 480));
      if (activeStageId === "harbor") {
        gameState.stageGimmick = {
          kind: "harbor_crate",
          x: randX,
          y: 72,
          hp: 2,
          landed: false,
          active: true,
          timer: 14.0,
          hitCooldown: 0,
        };
        sfx.itemSpawn();
        spawnCallout("🏗️ 港口補強木箱空投！(打爆補血+氣力)", randX, 118, "#fbbf24", 0.95);
      } else if (activeStageId === "tower") {
        gameState.stageGimmick = {
          kind: "tower_charge",
          x: randX,
          y: GROUND_Y,
          radius: cfg.towerZoneRadius,
          active: true,
          timer: cfg.towerZoneDuration,
        };
        sfx.itemSpawn();
        spawnCallout("⚡ 反應爐充能區啟動！(站入加速集氣)", randX, GROUND_Y - 120, "#38bdf8", 0.98);
      } else if (activeStageId === "helicarrier") {
        const dir = Math.random() < 0.5 ? -1 : 1;
        gameState.stageGimmick = {
          kind: "heli_wind",
          dir,
          warning: true,
          active: false,
          timer: cfg.heliWindWarn,
        };
        playTone({ freq: 420, endFreq: 680, duration: 0.25, type: "sine", gain: 0.12 });
        spawnCallout(dir > 0 ? "💨 高空強風來襲（向右吹）!" : "💨 高空強風來襲（向左吹）!", W / 2, 145, "#7dd3fc", 1.05);
      } else if (activeStageId === "wakanda") {
        gameState.stageGimmick = {
          kind: "wakanda_pulse",
          x: Math.round(320 + Math.random() * (W - 640)),
          y: GROUND_Y,
          radius: cfg.wakandaPulseRadius,
          warning: true,
          active: false,
          timer: cfg.wakandaPulseWarn,
        };
        playTone({ freq: 240, endFreq: 520, duration: 0.3, type: "sawtooth", gain: 0.08 });
        spawnCallout("汎合金動能蓄能！即將彈飛震波", gameState.stageGimmick.x, GROUND_Y - 118, "#a78bfa", 1.0);
      } else if (activeStageId === "asgard") {
        // Two symmetric/random lightning strike zones across the Bifrost deck
        const x1 = Math.round(230 + Math.random() * 290);
        const x2 = Math.round(W - 230 - Math.random() * 290);
        gameState.stageGimmick = {
          kind: "asgard_lightning",
          x1,
          x2,
          y: GROUND_Y,
          radius: cfg.asgardBoltRadius,
          warning: true,
          active: false,
          timer: cfg.asgardBoltWarn,
        };
        playTone({ freq: 520, endFreq: 280, duration: 0.3, type: "triangle", gain: 0.1 });
        spawnCallout("虹橋雷霆鎖定！閃避符文落雷", W / 2, 138, "#7dd3fc", 1.0);
      } else if (activeStageId === "sanctum") {
        gameState.stageGimmick = {
          kind: "sanctum_portals",
          x1: 210,
          x2: W - 210,
          y: GROUND_Y,
          radius: 56,
          active: true,
          timer: cfg.sanctumPortalDuration,
          cd1: 0,
          cd2: 0,
        };
        sfx.itemSpawn();
        spawnCallout("秘法傳送門開啟！(走入瞬移至對側)", W / 2, 140, "#fbbf24", 1.0);
      }
    }
    return;
  }

  // Update active gimmick
  if (g.kind === "harbor_crate") {
    if (!g.landed) {
      g.y += 280 * dt;
      if (g.y >= GROUND_Y) {
        g.y = GROUND_Y;
        g.landed = true;
        spawnSparks(g.x, GROUND_Y - 8, "#d97706", 12, 200);
      }
      return;
    }
    g.hitCooldown = Math.max(0, (g.hitCooldown || 0) - dt);
    g.timer -= dt;
    // Check melee attacks or projectiles hitting the crate!
    if (g.hitCooldown <= 0) {
      for (const f of [gameState.p1, gameState.p2]) {
        if (f.alive && f.state === "attack" && f.currentMove && !f.currentMove.projectile) {
          const m = f.currentMove;
          if (f.moveElapsed >= m.startup && f.moveElapsed <= m.startup + m.active) {
            const reachX = f.x + f.facing * (m.range * 0.65);
            if (Math.abs(g.x - reachX) < m.range * 0.65 + 26 && Math.abs(f.y - GROUND_Y) < 110) {
              g.hitCooldown = 0.28;
              if (hitHarborCrate(f, !!m.heavy || !!m.isSuper)) return;
            }
          }
        }
      }
      for (let i = gameState.projectiles.length - 1; i >= 0; i--) {
        const p = gameState.projectiles[i];
        if (Math.abs(p.x - g.x) < 42 && Math.abs(p.y - (g.y - 28)) < 54) {
          g.hitCooldown = 0.22;
          const broken = hitHarborCrate(p.owner, p.type === "gamma");
          if (p.type !== "shield") gameState.projectiles.splice(i, 1);
          if (broken) return;
        }
      }
    }
    if (g.timer <= 0) {
      gameState.stageGimmick = null;
      gameState.nextStageGimmickTimer = cfg.harborCrateInterval;
    }
  } else if (g.kind === "tower_charge") {
    g.timer -= dt;
    for (const f of [gameState.p1, gameState.p2]) {
      if (f.alive && f.y >= GROUND_Y - 40 && Math.abs(f.x - g.x) <= g.radius) {
        f.meter = Math.min(f.maxMeter, f.meter + cfg.towerMeterPerSec * dt);
        if (Math.random() < 0.25) {
          gameState.particles.push({
            x: f.x + (Math.random() - 0.5) * 40,
            y: GROUND_Y - 6,
            vx: 0,
            vy: -130 - Math.random() * 60,
            life: 0.35,
            maxLife: 0.35,
            size: 4,
            color: "#38bdf8",
          });
        }
      }
    }
    if (g.timer <= 0) {
      gameState.stageGimmick = null;
      gameState.nextStageGimmickTimer = cfg.towerZoneInterval;
    }
  } else if (g.kind === "heli_wind") {
    g.timer -= dt;
    if (g.warning) {
      if (g.timer <= 0) {
        g.warning = false;
        g.active = true;
        g.timer = cfg.heliWindDuration;
      }
    } else if (g.active) {
      for (const f of [gameState.p1, gameState.p2]) {
        if (!f.alive || f.state === "thrown" || f.state === "throw_hold") continue;
        const airborne = f.y < GROUND_Y - 2;
        const push = airborne ? cfg.heliWindAirPush : cfg.heliWindGroundPush;
        f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + g.dir * push * dt));
        if (airborne && f.vy > 0) {
          f.vy -= GRAVITY * 0.16 * dt; // 強風托舉延長滯空！
        }
      }
      if (g.timer <= 0) {
        gameState.stageGimmick = null;
        gameState.nextStageGimmickTimer = cfg.heliWindInterval;
      }
    }
  } else if (g.kind === "wakanda_pulse") {
    g.timer -= dt;
    if (g.warning) {
      if (g.timer <= 0) {
        // Massive Vibranium kinetic shockwave eruption!
        g.warning = false;
        g.active = true;
        g.timer = 0.72;
        gameState.shake = Math.max(gameState.shake || 0, 16);
        gameState.hitstop = Math.max(gameState.hitstop || 0, 0.065);
        playTone({ freq: 140, endFreq: 38, duration: 0.44, type: "sawtooth", gain: 0.16 });
        playTone({ freq: 520, endFreq: 180, duration: 0.26, type: "triangle", gain: 0.1 });
        spawnSparks(g.x, GROUND_Y - 12, "#c084fc", 34, 460);
        spawnSparks(g.x, GROUND_Y - 12, "#2dd4bf", 26, 380);
        spawnSparks(g.x, GROUND_Y - 12, "#ffffff", 14, 300);
        for (const f of [gameState.p1, gameState.p2]) {
          if (!f.alive) continue;
          const dx = f.x - g.x;
          if (f.y >= GROUND_Y - 70 && Math.abs(dx) <= g.radius) {
            const pushDir = dx >= 0 ? 1 : -1;
            const blocking = f.state === "block";
            if (blocking) {
              f.meter = Math.min(f.maxMeter, f.meter + 15);
              f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + pushDir * 44));
              spawnCallout("汎合金擋震 +15氣", f.x, f.y - 120, "#5eead4", 0.9);
            } else {
              f.hp = Math.max(1, f.hp - cfg.wakandaChipDmg);
              f.vy = cfg.wakandaLaunchVy;
              f.vx = pushDir * cfg.wakandaPushVx;
              f.y = GROUND_Y - 6;
              f.hitFlash = 0.22;
              spawnCallout("動能轟飛！", f.x, f.y - 125, "#e879f9", 0.95);
            }
          }
        }
      }
    } else if (g.timer <= 0) {
      gameState.stageGimmick = null;
      gameState.nextStageGimmickTimer = cfg.wakandaPulseInterval;
    }
  } else if (g.kind === "asgard_lightning") {
    g.timer -= dt;
    if (g.warning) {
      if (g.timer <= 0) {
        g.warning = false;
        g.active = true;
        g.timer = 0.48;
        gameState.shake = Math.max(gameState.shake || 0, 15);
        playTone({ freq: 880, endFreq: 75, duration: 0.36, type: "sawtooth", gain: 0.14 });
        for (const bx of [g.x1, g.x2]) {
          spawnSparks(bx, GROUND_Y - 10, "#e0f2fe", 26, 420);
          spawnSparks(bx, GROUND_Y - 10, "#fde047", 18, 340);
          for (const f of [gameState.p1, gameState.p2]) {
            if (!f.alive || Math.abs(f.x - bx) > g.radius) continue;
            if (f.state === "block") {
              f.hp = Math.max(1, f.hp - Math.round(cfg.asgardBoltDmg * 0.2));
              f.meter = Math.min(f.maxMeter, f.meter + 10);
              spawnCallout("擋下雷霆!", f.x, f.y - 120, "#7dd3fc", 0.85);
            } else {
              f.hp = Math.max(1, f.hp - cfg.asgardBoltDmg);
              f.vy = -520;
              f.hitFlash = 0.24;
              spawnCallout(`雷霆命中 -${cfg.asgardBoltDmg}`, f.x, f.y - 128, "#fde047", 0.92);
            }
          }
        }
      }
    } else if (g.timer <= 0) {
      gameState.stageGimmick = null;
      gameState.nextStageGimmickTimer = cfg.asgardBoltInterval;
    }
  } else if (g.kind === "sanctum_portals") {
    g.timer -= dt;
    g.cd1 = Math.max(0, (g.cd1 || 0) - dt);
    g.cd2 = Math.max(0, (g.cd2 || 0) - dt);
    for (const [idx, f] of [[1, gameState.p1], [2, gameState.p2]]) {
      if (!f.alive || f.state === "thrown" || f.state === "throw_hold") continue;
      const cd = idx === 1 ? g.cd1 : g.cd2;
      if (cd > 0) continue;
      if (Math.abs(f.x - g.x1) < 34 && f.y >= GROUND_Y - 75) {
        spawnSparks(g.x1, f.y - 46, "#fbbf24", 16, 260);
        f.x = g.x2 - 44;
        spawnSparks(f.x, f.y - 46, "#f97316", 18, 280);
        playTone({ freq: 620, endFreq: 980, duration: 0.16, type: "sine", gain: 0.1 });
        spawnCallout("瞬移！", f.x, f.y - 125, "#fde68a", 0.72);
        if (idx === 1) g.cd1 = cfg.sanctumPortalCooldown;
        else g.cd2 = cfg.sanctumPortalCooldown;
      } else if (Math.abs(f.x - g.x2) < 34 && f.y >= GROUND_Y - 75) {
        spawnSparks(g.x2, f.y - 46, "#fbbf24", 16, 260);
        f.x = g.x1 + 44;
        spawnSparks(f.x, f.y - 46, "#f97316", 18, 280);
        playTone({ freq: 620, endFreq: 980, duration: 0.16, type: "sine", gain: 0.1 });
        spawnCallout("瞬移！", f.x, f.y - 125, "#fde68a", 0.72);
        if (idx === 1) g.cd1 = cfg.sanctumPortalCooldown;
        else g.cd2 = cfg.sanctumPortalCooldown;
      }
    }
    if (g.timer <= 0) {
      gameState.stageGimmick = null;
      gameState.nextStageGimmickTimer = cfg.sanctumPortalInterval;
    }
  }
}

function resolvePushbox() {
  const { p1, p2 } = gameState;
  if (!p1.alive || !p2.alive) return;
  // Allow airborne fighters to jump cleanly over the opponent's head for back attacks!
  if (p1.y < GROUND_Y - 85 || p2.y < GROUND_Y - 85) return;
  const minGap = 62;
  const dx = p2.x - p1.x;
  if (Math.abs(dx) < minGap && Math.abs(p1.y - p2.y) < 95) {
    const push = (minGap - Math.abs(dx)) * 0.5;
    const sign = dx >= 0 ? 1 : -1;
    p1.x = Math.max(STAGE_LEFT, p1.x - sign * push);
    p2.x = Math.min(STAGE_RIGHT, p2.x + sign * push);
  }
}

function extrapolateGuestFighter(f, dt) {
  if (!f) return;
  if (f.trailHp > f.hp) {
    f.trailHp = Math.max(f.hp, f.trailHp - 42 * dt);
  }
  for (let i = f.afterimages.length - 1; i >= 0; i--) {
    f.afterimages[i].alpha -= 3.2 * dt;
    if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
  }
  if (!f.alive) return;
  if (f.state === "attack" && f.currentMove) {
    f.moveElapsed += dt;
  }
  f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.vx * dt));
  if (f.y < GROUND_Y || f.vy < 0) {
    f.vy += GRAVITY * dt;
    f.y = Math.min(GROUND_Y, f.y + f.vy * dt);
    if (f.y >= GROUND_Y) f.vy = 0;
  }
  if (typeof f._netTargetX === "number") {
    f._netTargetX = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f._netTargetX + f.vx * dt));
    f.x += (f._netTargetX - f.x) * Math.min(1, 14 * dt);
  }
}

function update(dt) {
  if (gameState.paused || (pregameModal && !pregameModal.classList.contains("hidden"))) {
    clearJustPressedInputs();
    return;
  }
  if (gameState.flashAlpha > 0) {
    gameState.flashAlpha = Math.max(0, gameState.flashAlpha - 2.2 * dt);
  }
  if (gameState.shake > 0) {
    gameState.shake = Math.max(0, gameState.shake - COMBAT_CONFIG.shake.decayRate * dt);
  }
  if (gameState.superCutin) {
    gameState.superCutin.timer -= dt;
    if (gameState.superCutin.timer <= 0) {
      gameState.superCutin = null;
    }
  }

  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const pt = gameState.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 400 * dt;
    pt.life -= dt;
    if (pt.life <= 0) gameState.particles.splice(i, 1);
  }
  for (let i = gameState.callouts.length - 1; i >= 0; i--) {
    const c = gameState.callouts[i];
    c.y += c.vy * dt;
    c.life -= dt;
    if (c.life <= 0) gameState.callouts.splice(i, 1);
  }

  // Online Guest: stream inputs immediately on change + smooth 60fps prediction between Host snapshots
  if (net.active && net.role === "guest") {
    if (gameState.phase === "fighting") {
      const inp = getLocalTouchAndWasdInput(true);
      if (inp.jump) net.guestLatch.jump = true;
      if (inp.light) net.guestLatch.light = true;
      if (inp.heavy) net.guestLatch.heavy = true;
      if (inp.special) net.guestLatch.special = true;
      if (inp.superMove) net.guestLatch.superMove = true;
      if (inp.throwMove) net.guestLatch.throwMove = true;
      if (inp.dashDir) net.guestLatch.dashDir = inp.dashDir;

      const heldChanged =
        inp.left !== net.lastSentHeld.left ||
        inp.right !== net.lastSentHeld.right ||
        inp.jumpHeld !== net.lastSentHeld.jumpHeld ||
        inp.block !== net.lastSentHeld.block;
      const hasLatch =
        net.guestLatch.jump || net.guestLatch.light || net.guestLatch.heavy || net.guestLatch.special || net.guestLatch.superMove || net.guestLatch.throwMove || !!net.guestLatch.dashDir;

      net.snapTick++;
      if (heldChanged || hasLatch || net.snapTick % 3 === 0) {
        net.lastSentHeld.left = inp.left;
        net.lastSentHeld.right = inp.right;
        net.lastSentHeld.jumpHeld = inp.jumpHeld;
        net.lastSentHeld.block = inp.block;
        sendNet(
          {
            type: "input",
            state: {
              left: inp.left,
              right: inp.right,
              jumpHeld: inp.jumpHeld,
              block: inp.block,
              jump: net.guestLatch.jump,
              light: net.guestLatch.light,
              heavy: net.guestLatch.heavy,
              special: net.guestLatch.special,
              superMove: net.guestLatch.superMove,
              throwMove: net.guestLatch.throwMove,
              dashDir: net.guestLatch.dashDir,
            },
          },
          !hasLatch
        );
        net.guestLatch.jump = false;
        net.guestLatch.light = false;
        net.guestLatch.heavy = false;
        net.guestLatch.special = false;
        net.guestLatch.superMove = false;
        net.guestLatch.throwMove = false;
        net.guestLatch.dashDir = 0;
      }

      if (gameState.p1 && gameState.p1.comboPopTimer > 0) {
        gameState.p1.comboPopTimer = Math.max(0, gameState.p1.comboPopTimer - dt);
      }
      if (gameState.p2 && gameState.p2.comboPopTimer > 0) {
        gameState.p2.comboPopTimer = Math.max(0, gameState.p2.comboPopTimer - dt);
      }
      if (gameState.hitstop > 0) {
        gameState.hitstop = Math.max(0, gameState.hitstop - dt);
      } else {
        extrapolateGuestFighter(gameState.p1, dt);
        extrapolateGuestFighter(gameState.p2, dt);
        for (const p of gameState.projectiles) {
          p.x += p.vx * dt;
          p.spin += 14 * dt;
        }
        for (const it of gameState.items || []) {
          if (!it.landed) {
            it.y = Math.min(GROUND_Y - 32, it.y + 215 * dt);
            if (it.y >= GROUND_Y - 32) it.landed = true;
          }
        }
      }
    }
    clearJustPressedInputs();
    return;
  }

  if (gameState.phase === "title" || gameState.phase === "match_over") {
    clearJustPressedInputs();
    return;
  }

  if (gameState.hitstop > 0) {
    gameState.hitstop = Math.max(0, gameState.hitstop - dt);
    // 停頓期間不清空 keysJustPressed / touchJustPressed，保留玩家按下的按鍵供停頓結束第一幀觸發
    if (net.active && net.role === "host" && net.conn && net.conn.open && net.pendingEvents.length > 0) {
      sendNet(buildSnapshot(), false);
    }
    return;
  }

  if (gameState.phase === "intro") {
    gameState.phaseTimer -= dt;
    if (gameState.phaseTimer < 0.55) {
      gameState.bannerText = "FIGHT!";
    }
    if (gameState.phaseTimer <= 0) {
      gameState.phase = "fighting";
      gameState.bannerText = "";
    }
  } else if (gameState.phase === "fighting") {
    gameState.matchStats.elapsedSec += dt;
    gameState.timer -= dt;
    if (gameState.timer <= 0) {
      gameState.timer = 0;
      endRound("timeout");
    }
  } else if (gameState.phase === "round_over") {
    gameState.phaseTimer -= dt;
    if (gameState.phaseTimer <= 0) {
      if (gameState.p1Wins >= 2 || gameState.p2Wins >= 2) {
        gameState.phase = "match_over";
        gameState.rematchVotes = { p1: false, p2: false };
        gameState.bannerText = gameState.p1Wins > gameState.p2Wins
          ? `${gameState.p1.name} WINS!`
          : `${gameState.p2.name} WINS!`;
        syncPauseUI();
        syncResultOverlayUI();
      } else {
        gameState.round++;
        resetRound(true);
      }
    }
  }

  const in1 = getPlayerInput("p1");
  const in2 = getPlayerInput("p2");

  // 優先檢查被投方是否按下投技鍵掙脫（確保 1P / 2P 掙脫判定完全公平）
  if (gameState.phase === "fighting") {
    if (gameState.p1.state === "thrown" && gameState.p2.state === "throw_hold" && in1.throwMove) {
      resolveThrowTech(gameState.p2, gameState.p1);
    } else if (gameState.p2.state === "thrown" && gameState.p1.state === "throw_hold" && in2.throwMove) {
      resolveThrowTech(gameState.p1, gameState.p2);
    }
  }

  updateFighter(gameState.p1, gameState.p2, in1, dt);
  updateFighter(gameState.p2, gameState.p1, in2, dt);
  resolvePushbox();
  updateProjectiles(dt);
  updateItems(dt);
  updateStageGimmick(dt);

  if (net.active && net.role === "host" && net.conn && net.conn.open) {
    net.snapTick++;
    const hasEvents = net.pendingEvents.length > 0;
    const buf = getNetBufferedAmount();
    // Stream at 60Hz when connection is clear, drop gracefully to 30Hz if buffered
    if (hasEvents || buf < 8192 || net.snapTick % 2 === 0) {
      sendNet(buildSnapshot(), !hasEvents);
    }
  }

  clearJustPressedInputs();
}

// ============================================================================
// Rendering
// ============================================================================
function getFighterSpriteKey(f) {
  const meta = HERO_META[f.id];
  if (f.state === "ko" || f.state === "hit" || f.state === "thrown") {
    return meta.hitKey;
  }
  if (f.state === "throw_hold" || f.state === "throw_whiff") {
    return MOVE_DATA[f.id].light.pose;
  }
  if (f.state === "attack" && f.currentMove) {
    return f.currentMove.pose;
  }
  if (f.id === "cap" && !f.hasShield) {
    return "cap_throw";
  }
  return meta.idleKey;
}

function drawFighter(f, timeSec) {
  const meta = HERO_META[f.id];
  const spriteKey = getFighterSpriteKey(f);
  const img = assets[spriteKey];
  if (!img || !img.complete) return;

  const baseIdleImg = assets[meta.idleKey];
  const baseIdleH = baseIdleImg ? baseIdleImg.height : 340;
  const targetScale = (meta.displayH || 192) / (baseIdleH || 340);

  // Hulk Ground-Slam Earthquake Shockwave Ring + Floor Cracks!
  if (f.slamWaveTimer > 0) {
    const t = 1 - f.slamWaveTimer / 0.48;
    const radius = 78 + t * 230;
    const alpha = Math.max(0, 1 - t * 0.92);
    const sx = f.slamWaveX || f.x;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 7 * (1 - t * 0.45);
    ctx.shadowColor = "#22c55e";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(sx, GROUND_Y + 2, radius, 22 + t * 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(sx, GROUND_Y + 2, radius * 0.74, 15, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Jagged seismic floor cracks & rising shockwave spikes radiating left & right
    ctx.strokeStyle = "#86efac";
    ctx.lineWidth = 3.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx + dir * 18, GROUND_Y + 2);
      ctx.lineTo(sx + dir * (radius * 0.45), GROUND_Y - 18);
      ctx.lineTo(sx + dir * (radius * 0.72), GROUND_Y + 5);
      ctx.lineTo(sx + dir * radius, GROUND_Y - 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ground shadow
  const airRatio = Math.max(0.35, 1 - (GROUND_Y - f.y) / 360);
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 4, 54 * airRatio, 13 * airRatio, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Afterimages for Super Moves
  for (const aft of f.afterimages) {
    const aImg = assets[aft.pose];
    if (!aImg) continue;
    ctx.save();
    ctx.globalAlpha = aft.alpha * 0.6;
    ctx.translate(aft.x, aft.y);
    ctx.scale(aft.facing, 1);
    const aw = aImg.width * targetScale;
    const ah = aImg.height * targetScale;
    ctx.drawImage(aImg, -aw / 2, -ah, aw, ah);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(f.x, f.y);

  // Subtle breathing / walk bobbing
  let bobY = 0;
  let tilt = 0;
  if (f.state === "idle") {
    bobY = Math.sin(timeSec * 6) * 2.5;
  } else if (f.state === "move") {
    bobY = Math.abs(Math.sin(timeSec * 14)) * -6;
    tilt = f.vx * 0.00025;
  } else if (f.state === "ko") {
    ctx.translate(0, -34);
    ctx.rotate(-f.facing * f.koRotation);
    ctx.translate(0, 14);
  }

  if (f.state !== "ko") {
    ctx.rotate(tilt);
  }
  ctx.scale(f.facing, 1);

  const drawW = img.width * targetScale;
  const drawH = img.height * targetScale;

  // Hover visual: Spider-Man web strand OR Iron Man twin boot thruster flames!
  if (f.id === "spidey" && f.isGliding) {
    ctx.save();
    ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(22, -110);
    ctx.lineTo(65, -240);
    ctx.stroke();
    ctx.restore();
  } else if (f.id === "ironman" && f.isGliding) {
    ctx.save();
    const flk = 18 + Math.sin(timeSec * 45) * 6;
    for (const bx of [-24, 22]) {
      const g = ctx.createLinearGradient(bx, 0, bx, flk + 12);
      g.addColorStop(0, "rgba(224, 242, 254, 0.98)");
      g.addColorStop(0.5, "rgba(56, 189, 248, 0.85)");
      g.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 7, -4);
      ctx.lineTo(bx + 7, -4);
      ctx.lineTo(bx, flk + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Hit flash / Infinity Stone Buff Aura / Passive Aura / Super glow / Regen glow
  if (f.state === "attack" && f.currentMove && f.currentMove.isSuper) {
    ctx.shadowColor = meta.flashColor;
    ctx.shadowBlur = 22;
  } else if (f.powerBuffTimer > 0) {
    ctx.shadowColor = "#d946ef";
    ctx.shadowBlur = 22;
  } else if (f.timeBuffTimer > 0) {
    ctx.shadowColor = "#4ade80";
    ctx.shadowBlur = 20;
  } else if (f.spaceBuffTimer > 0) {
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 20;
  } else if (f.id === "cap" && f.shieldChargedTimer > 0) {
    ctx.shadowColor = "#60a5fa";
    ctx.shadowBlur = 18;
  } else if (f.id === "spidey" && f.spiderSenseTimer > 0) {
    ctx.shadowColor = "#f87171";
    ctx.shadowBlur = 18;
  } else if (f.id === "hulk" && (f.rageTimer > 0 || f.hp <= f.maxHp * 0.4)) {
    ctx.shadowColor = "#4ade80";
    ctx.shadowBlur = f.rageTimer > 0 ? 22 : 14;
  } else if (f.id === "ironman" && f.arcChargeTimer > 0) {
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 18;
  } else if (f.isRegening) {
    ctx.shadowColor = "#4ade80";
    ctx.shadowBlur = 14;
  } else if (f.slowTimer > 0) {
    ctx.shadowColor = "#7dd3fc";
    ctx.shadowBlur = 14;
  }

  // Mirror Match alternate 2P suit color so players can easily tell same-character fighters apart
  const isMirrorP2 = f === gameState.p2 && gameState.p1.id === gameState.p2.id;
  if (isMirrorP2) {
    ctx.filter = meta.mirrorFilter;
  }

  ctx.drawImage(img, -drawW / 2, -drawH + bobY, drawW, drawH);
  ctx.filter = "none";

  // Overhead 1P / 2P / AI badge (especially helpful in mirror matches)
  if (f.alive) {
    ctx.save();
    ctx.scale(f.facing, 1); // un-flip text
    const tagTxt = f === gameState.p1 ? "1P" : aiEnabled ? "AI" : "2P";
    const tagColor = f === gameState.p1 ? "#ef4444" : "#3b82f6";
    const tagY = -drawH + bobY - 12;
    ctx.font = "900 12px Consolas, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = tagColor;
    ctx.fillRect(-15, tagY - 9, 30, 17);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-15, tagY - 9, 30, 17);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(tagTxt, 0, tagY);

    // Mind Stone Confusion Swirling Halo above head
    if (f.mindConfuseTimer > 0) {
      const cy = tagY - 18;
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, cy, 24, 7, Math.sin(timeSec * 8) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "900 11px 'Microsoft JhengHei', sans-serif";
      ctx.fillStyle = "#fde047";
      ctx.fillText("🌀 方向反轉", 0, cy - 12);
    }
    ctx.restore();
  }

  // Guard energy barrier visual when blocking
  if (f.state === "block") {
    const capShield = f.id === "cap" && f.hasShield;
    const guardVisual = {
      spidey: { stroke: "rgba(248, 113, 113, 0.85)", fill: "rgba(239, 68, 68, 0.16)", width: 4, r: 70 },
      cap: capShield
        ? { stroke: "rgba(96, 165, 250, 0.96)", fill: "rgba(59, 130, 246, 0.24)", width: 5, r: 76 }
        : { stroke: "rgba(148, 163, 184, 0.7)", fill: "rgba(148, 163, 184, 0.14)", width: 4, r: 70 },
      hulk: { stroke: "rgba(74, 222, 128, 0.9)", fill: "rgba(34, 197, 94, 0.18)", width: 5, r: 78 },
      ironman: { stroke: "rgba(56, 189, 248, 0.95)", fill: "rgba(14, 165, 233, 0.22)", width: 5, r: 74 },
    }[f.id];
    ctx.strokeStyle = guardVisual.stroke;
    ctx.fillStyle = guardVisual.fill;
    ctx.lineWidth = guardVisual.width;
    ctx.beginPath();
    ctx.arc(28, -98, guardVisual.r, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.fill();
  }

  // Attack kinetic slash / Unibeam chest laser beam during active frames
  if (
    f.state === "attack" &&
    f.currentMove &&
    !f.currentMove.projectile &&
    f.moveElapsed >= f.currentMove.startup &&
    f.moveElapsed <= f.currentMove.startup + f.currentMove.active
  ) {
    if (f.currentMove.beamWidth) {
      const bw = f.currentMove.beamWidth;
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.fillRect(14, -144, bw, 56);
      ctx.fillStyle = "rgba(125, 211, 252, 0.78)";
      ctx.fillRect(14, -134, bw, 36);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(14, -124, bw, 16);
      ctx.restore();
    } else {
      ctx.strokeStyle = f.currentMove.empowered
        ? "rgba(250, 204, 21, 0.96)"
        : f.id === "spidey"
          ? "rgba(255, 230, 120, 0.9)"
          : f.id === "hulk"
            ? "rgba(74, 222, 128, 0.95)"
            : f.id === "ironman"
              ? "rgba(56, 189, 248, 0.95)"
              : "rgba(147, 197, 253, 0.95)";
      ctx.lineWidth = f.currentMove.heavy ? 6 : 4;
      ctx.beginPath();
      ctx.arc(54, -95, f.currentMove.heavy ? 52 : 36, -0.9, 0.9);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawProjectiles() {
  for (const p of gameState.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.type === "web") {
      ctx.scale(Math.sign(p.vx), 1);
      const img = assets.web_blast;
      if (img && img.complete) {
        ctx.drawImage(img, -56, -30, 112, 60);
      }
    } else if (p.type === "shield") {
      ctx.rotate(p.spin);
      const img = assets.cap_shield_spin;
      if (img && img.complete) {
        ctx.drawImage(img, -34, -34, 68, 68);
      }
    } else if (p.type === "gamma") {
      ctx.scale(Math.sign(p.vx), 1);
      ctx.shadowColor = "#22c55e";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(34, 197, 94, 0.42)";
      ctx.beginPath();
      ctx.arc(0, 0, 32, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.lineTo(-18, 22);
      ctx.lineTo(-18, -22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(6, 0, 28, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.stroke();
    } else if (p.type === "repulsor") {
      ctx.scale(Math.sign(p.vx), 1);
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 18;
      const g = ctx.createRadialGradient(8, 0, 2, 0, 0, 28);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, "#7dd3fc");
      g.addColorStop(0.8, "rgba(14, 165, 233, 0.7)");
      g.addColorStop(1, "rgba(14, 165, 233, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 30, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStageGimmick(timeSec) {
  const g = gameState.stageGimmick;
  if (!g) return;
  ctx.save();
  if (g.kind === "harbor_crate") {
    const cx = g.x;
    const cy = g.y;
    // Drop shadow
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_Y + 3, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wooden reinforced supply crate
    const w = 52;
    const h = 48;
    const x0 = cx - w / 2;
    const y0 = cy - h;
    ctx.fillStyle = g.hp === 1 ? "#92400e" : "#b45309";
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, y0, w, h);
    // Cross planks
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0 + 4, y0 + 4);
    ctx.lineTo(x0 + w - 4, y0 + h - 4);
    ctx.moveTo(x0 + w - 4, y0 + 4);
    ctx.lineTo(x0 + 4, y0 + h - 4);
    ctx.stroke();
    // Label above crate
    ctx.font = "900 11px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    const lbl = g.hp === 1 ? "📦 再打1下!" : "📦 打爆補給";
    ctx.strokeText(lbl, cx, y0 - 8);
    ctx.fillStyle = "#fde047";
    ctx.fillText(lbl, cx, y0 - 8);
  } else if (g.kind === "tower_charge") {
    const pulse = 0.72 + Math.sin(timeSec * 8) * 0.25;
    const r = g.radius || 88;
    const grad = ctx.createLinearGradient(g.x, GROUND_Y - 120, g.x, GROUND_Y);
    grad.addColorStop(0, "rgba(56, 189, 248, 0)");
    grad.addColorStop(1, `rgba(56, 189, 248, ${0.32 * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(g.x - r, GROUND_Y - 120, r * 2, 120);

    ctx.strokeStyle = `rgba(125, 211, 252, ${0.9 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(g.x, GROUND_Y - 2, r, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(56, 189, 248, ${0.24 * pulse})`;
    ctx.fill();

    ctx.font = "900 12px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    ctx.strokeText("⚡ 充能區 (+氣力)", g.x, GROUND_Y - 22);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText("⚡ 充能區 (+氣力)", g.x, GROUND_Y - 22);
  } else if (g.kind === "heli_wind") {
    if (g.warning) {
      const blink = Math.floor(timeSec * 8) % 2 === 0;
      if (blink) {
        ctx.font = "900 16px 'Microsoft JhengHei', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#000";
        const wTxt = g.dir > 0 ? "⚠️ 高空強風向右吹來 >>>" : "<<< ⚠️ 高空強風向左吹來";
        ctx.strokeText(wTxt, W / 2, 112);
        ctx.fillStyle = "#7dd3fc";
        ctx.fillText(wTxt, W / 2, 112);
      }
    } else if (g.active) {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 14; i++) {
        const y = 115 + (i * 29) % 380;
        const speed = 560 + (i % 4) * 140;
        const xBase = ((timeSec * speed * g.dir) + i * 190) % (W + 220);
        const x = xBase < -110 ? xBase + W + 220 : xBase;
        const len = 75 + (i % 3) * 35;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len * g.dir, y);
        ctx.stroke();
      }
    }
  } else if (g.kind === "wakanda_pulse") {
    const r = g.radius || 185;
    if (g.warning) {
      const pulse = 0.62 + Math.sin(timeSec * 20) * 0.38;
      // Rising warning energy pillar
      const wg = ctx.createLinearGradient(g.x, GROUND_Y - 140, g.x, GROUND_Y);
      wg.addColorStop(0, "rgba(167, 139, 250, 0)");
      wg.addColorStop(1, `rgba(139, 92, 246, ${0.34 * pulse})`);
      ctx.fillStyle = wg;
      ctx.fillRect(g.x - r, GROUND_Y - 140, r * 2, 140);

      // Concentric glowing Vibranium rings
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.95 * pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(g.x, GROUND_Y - 2, r, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(124, 58, 237, ${0.28 * pulse})`;
      ctx.fill();

      ctx.strokeStyle = `rgba(45, 212, 191, ${0.88 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(g.x, GROUND_Y - 2, r * (0.45 + ((timeSec * 2.2) % 0.55)), 13, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = "900 13.5px 'Microsoft JhengHei', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#000";
      ctx.strokeText("汎合金動能蓄能 — 快跳或舉防！", g.x, GROUND_Y - 30);
      ctx.fillStyle = "#e879f9";
      ctx.fillText("汎合金動能蓄能 — 快跳或舉防！", g.x, GROUND_Y - 30);
    } else {
      const p = 1 - Math.max(0, g.timer / 0.72);
      const fade = Math.max(0, 1 - p);

      // Massive Vibranium kinetic dome burst
      const domeR = r * (0.45 + p * 0.95);
      const domeGrad = ctx.createRadialGradient(g.x, GROUND_Y - 24, 12, g.x, GROUND_Y - 24, domeR);
      domeGrad.addColorStop(0, `rgba(255, 255, 255, ${0.85 * fade})`);
      domeGrad.addColorStop(0.32, `rgba(192, 132, 252, ${0.72 * fade})`);
      domeGrad.addColorStop(0.68, `rgba(45, 212, 191, ${0.46 * fade})`);
      domeGrad.addColorStop(1, "rgba(124, 58, 237, 0)");
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(g.x, GROUND_Y - 12, domeR, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();

      // Double expanding shockwave rings
      ctx.strokeStyle = `rgba(232, 121, 249, ${fade})`;
      ctx.lineWidth = 7 * fade + 1;
      ctx.beginPath();
      ctx.ellipse(g.x, GROUND_Y - 3, r * (0.55 + p * 0.85), 24, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(45, 212, 191, ${fade})`;
      ctx.lineWidth = 4.5 * fade + 1;
      ctx.beginPath();
      ctx.ellipse(g.x, GROUND_Y - 3, r * (0.35 + p * 1.1), 16, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rising vertical kinetic energy streaks
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * fade})`;
      ctx.lineWidth = 3;
      for (let i = -3; i <= 3; i++) {
        const sx = g.x + i * (r * 0.24);
        const h = (140 + (Math.abs(i) % 2) * 80) * p;
        ctx.beginPath();
        ctx.moveTo(sx, GROUND_Y - 6);
        ctx.lineTo(sx + i * 12 * p, GROUND_Y - h - 40);
        ctx.stroke();
      }
    }
  } else if (g.kind === "asgard_lightning") {
    const r = g.radius || 82;
    const bolts = [g.x1 || 320, g.x2 || (W - 320)];
    for (const bx of bolts) {
      if (g.warning) {
        const pulse = 0.6 + Math.sin(timeSec * 18) * 0.4;
        // Faint sky beam targeting column
        const beamGrad = ctx.createLinearGradient(bx, 0, bx, GROUND_Y);
        beamGrad.addColorStop(0, `rgba(125, 211, 252, ${0.18 * pulse})`);
        beamGrad.addColorStop(1, `rgba(253, 224, 71, ${0.28 * pulse})`);
        ctx.fillStyle = beamGrad;
        ctx.fillRect(bx - r * 0.45, 0, r * 0.9, GROUND_Y);

        // Floor rune lock-on ring
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.95 * pulse})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(bx, GROUND_Y - 2, r, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(56, 189, 248, ${0.22 * pulse})`;
        ctx.fill();

        ctx.font = "900 12.5px 'Microsoft JhengHei', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#000";
        ctx.strokeText("虹橋落雷鎖定", bx, GROUND_Y - 24);
        ctx.fillStyle = "#fde047";
        ctx.fillText("虹橋落雷鎖定", bx, GROUND_Y - 24);
      } else {
        const fade = Math.max(0, g.timer / 0.48);
        // Outer prismatic Bifrost glow column
        const glow = ctx.createLinearGradient(bx - 56, 0, bx + 56, 0);
        glow.addColorStop(0, "rgba(167, 139, 250, 0)");
        glow.addColorStop(0.28, `rgba(56, 189, 248, ${0.52 * fade})`);
        glow.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * fade})`);
        glow.addColorStop(0.72, `rgba(253, 224, 71, ${0.48 * fade})`);
        glow.addColorStop(1, "rgba(45, 212, 191, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(bx - 56, 0, 112, GROUND_Y);

        // Jagged electric lightning bolt core
        ctx.strokeStyle = `rgba(255, 255, 255, ${fade})`;
        ctx.lineWidth = 7 * fade + 2;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        for (let seg = 1; seg <= 9; seg++) {
          const sy = (GROUND_Y / 9) * seg;
          const jitter = seg === 9 ? 0 : Math.sin(timeSec * 85 + seg * 3.1 + bx) * 26;
          ctx.lineTo(bx + jitter, sy);
        }
        ctx.stroke();

        // Ground impact shockwave
        ctx.strokeStyle = `rgba(125, 211, 252, ${fade})`;
        ctx.lineWidth = 5 * fade + 1;
        ctx.beginPath();
        ctx.ellipse(bx, GROUND_Y - 2, r * (1.1 - fade * 0.45), 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (g.kind === "sanctum_portals") {
    const pxList = [g.x1 || 210, g.x2 || (W - 210)];
    for (let idx = 0; idx < pxList.length; idx++) {
      const px = pxList[idx];
      const py = GROUND_Y - 64;
      const rx = 38;
      const ry = 60;
      const spinDir = idx === 0 ? 1 : -1;

      // Ground reflection on polished wooden floor
      const floorGlow = ctx.createRadialGradient(px, GROUND_Y + 2, 4, px, GROUND_Y + 2, 56);
      floorGlow.addColorStop(0, "rgba(251, 146, 60, 0.45)");
      floorGlow.addColorStop(0.5, "rgba(168, 85, 247, 0.16)");
      floorGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(px, GROUND_Y + 2, 56, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Clipped deep cosmic galaxy vortex inside the portal!
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(px, py, rx - 2, ry - 2, 0, 0, Math.PI * 2);
      ctx.clip();

      const vortex = ctx.createRadialGradient(px, py, 2, px, py, ry);
      vortex.addColorStop(0, "#1e1040");
      vortex.addColorStop(0.42, "#0d1230");
      vortex.addColorStop(0.76, "#06081a");
      vortex.addColorStop(1, "#3b1708");
      ctx.fillStyle = vortex;
      ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);

      // Rotating cosmic nebula spiral arms
      for (let arm = 0; arm < 3; arm++) {
        const baseA = timeSec * 1.4 * spinDir + (arm * Math.PI * 2) / 3;
        ctx.strokeStyle = arm === 0 ? "rgba(139, 92, 246, 0.36)" : arm === 1 ? "rgba(56, 189, 248, 0.28)" : "rgba(251, 191, 36, 0.22)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        for (let t = 0; t <= 16; t++) {
          const frac = t / 16;
          const a = baseA + frac * 3.1 * spinDir;
          const sx = px + Math.cos(a) * (rx * 0.85 * frac);
          const sy = py + Math.sin(a) * (ry * 0.85 * frac);
          if (t === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // Twinkling deep-space stars inside the vortex
      for (let s = 0; s < 22; s++) {
        const angle = (s * 2.399) + timeSec * (0.28 + (s % 3) * 0.14) * spinDir;
        const dist = 0.16 + ((s * 0.173) % 0.78);
        const sx = px + Math.cos(angle) * rx * dist;
        const sy = py + Math.sin(angle) * ry * dist;
        const tw = 0.45 + 0.55 * Math.sin(timeSec * 6 + s * 1.7);
        ctx.fillStyle = s % 5 === 0 ? `rgba(125,211,252,${tw})` : s % 4 === 0 ? `rgba(253,230,138,${tw})` : `rgba(255,255,255,${tw})`;
        const sz = s % 6 === 0 ? 2.6 : 1.5;
        ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      }
      ctx.restore();

      // Multi-layered fiery Sling-Ring perimeter halo
      ctx.strokeStyle = "rgba(234, 88, 12, 0.42)";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(px, py, rx - 1, ry - 1, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Tangential flying sparks spinning off the fiery rim
      for (let k = 0; k < 20; k++) {
        const a = timeSec * 3.4 * spinDir + (k * Math.PI * 2) / 20;
        const spX = px + Math.cos(a) * rx;
        const spY = py + Math.sin(a) * ry;
        const tx = -Math.sin(a) * spinDir;
        const ty = Math.cos(a) * spinDir;
        const len = 8 + (k % 3) * 6;
        ctx.strokeStyle = k % 2 === 0 ? "#fde047" : "#fb923c";
        ctx.lineWidth = k % 3 === 0 ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(spX, spY);
        ctx.lineTo(spX + tx * len + (Math.cos(a) * 4), spY + ty * len + (Math.sin(a) * 4));
        ctx.stroke();
      }

      ctx.font = "900 12px 'Microsoft JhengHei', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.strokeText("秘法傳送門", px, py - ry - 10);
      ctx.fillStyle = "#fde68a";
      ctx.fillText("秘法傳送門", px, py - ry - 10);
    }
  }
  ctx.restore();
}

function drawItems(timeSec) {
  if (!gameState.items || gameState.items.length === 0) return;
  for (const it of gameState.items) {
    const meta = ITEM_META[it.kind] || ITEM_META.power;
    // Blink warning in final 2.4s before despawn
    if (it.landed && it.life < 2.4 && Math.floor(timeSec * 10) % 2 === 0) continue;

    const bob = it.landed ? Math.sin(timeSec * 5.2) * 5 : 0;
    const ix = it.x;
    const iy = it.y + bob;

    ctx.save();
    // Vertical sky drop beacon while descending
    if (!it.landed) {
      const grad = ctx.createLinearGradient(ix, 60, ix, GROUND_Y);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.6, meta.color + "44");
      grad.addColorStop(1, meta.color + "88");
      ctx.fillStyle = grad;
      ctx.fillRect(ix - 10, 60, 20, GROUND_Y - 60);
    }

    // Ground ring shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.ellipse(ix, GROUND_Y + 2, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(ix, iy);
    ctx.shadowColor = meta.glow;
    ctx.shadowBlur = 18;

    if (meta.shape === "crate") {
      // S.H.I.E.L.D. Medkit Supply Crate
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-19, -17, 38, 34);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-16, -14, 32, 28);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(-16, -14, 32, 28);
      ctx.fillStyle = "#e11d48";
      ctx.fillRect(-4, -10, 8, 20);
      ctx.fillRect(-10, -4, 20, 8);
    } else {
      // Faceted Glowing Infinity Stone Diamond + Orbiting Halo Ring
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 9, Math.sin(timeSec * 3) * 0.35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(15, 0);
      ctx.lineTo(0, 19);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.fillStyle = meta.core;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Readable floating tag above item
    ctx.shadowBlur = 0;
    ctx.font = "900 11px 'Microsoft JhengHei', Consolas, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000000";
    const tag = `${meta.label}(${meta.sub})`;
    ctx.strokeText(tag, 0, -26);
    ctx.fillStyle = "#fef08a";
    ctx.fillText(tag, 0, -26);
    ctx.restore();
  }
}

function drawArcadeHUD() {
  const { p1, p2 } = gameState;
  const barY = 28;
  const barH = 24;
  const centerGap = 76;
  const barW = Math.min(440, Math.floor((W - centerGap - 168) / 2));
  const p1BarX = W / 2 - centerGap / 2 - barW;
  const p2BarX = W / 2 + centerGap / 2;

  const portSize = 56;
  const p1PortX = p1BarX - portSize - 8;
  const p2PortX = p2BarX + barW + 8;
  const portY = barY - 12;

  ctx.save();

  // Character Portraits beside Health Bars
  function drawPortrait(px, py, imgKey, fighter, accentColor) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - 3, py - 3, portSize + 6, portSize + 6);
    const pImg = assets[imgKey];
    if (pImg && pImg.complete) {
      ctx.drawImage(pImg, px, py, portSize, portSize);
    }
    const lowHp = fighter.hp > 0 && fighter.hp <= fighter.maxHp * 0.25;
    ctx.strokeStyle = fighter.isRegening
      ? "#4ade80"
      : lowHp
        ? "#ef4444"
        : accentColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, portSize, portSize);
  }

  const p1Meta = HERO_META[p1.id];
  const p2Meta = HERO_META[p2.id];
  drawPortrait(p1PortX, portY, p1Meta.portraitKey, p1, p1Meta.accent);
  drawPortrait(p2PortX, portY, p2Meta.portraitKey, p2, p2Meta.accent);

  // Score/Tag header row
  ctx.font = "900 14px Consolas, 'Microsoft JhengHei', sans-serif";
  ctx.textBaseline = "bottom";
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 4;
  ctx.fillStyle = p1Meta.softAccent;
  ctx.textAlign = "left";
  const p1Title = `1P  ${p1.zhName} ${p1.name}`;
  ctx.strokeText(p1Title, p1BarX, barY - 4);
  ctx.fillText(p1Title, p1BarX, barY - 4);
  ctx.fillStyle = p2Meta.softAccent;
  ctx.textAlign = "right";
  const p2Tag = aiEnabled ? `AI·${AI_DIFF_META[aiDifficulty].short}` : "2P";
  const p2Title = `${p2.zhName} ${p2.name}  ${p2Tag}`;
  ctx.strokeText(p2Title, p2BarX + barW, barY - 4);
  ctx.fillText(p2Title, p2BarX + barW, barY - 4);

  // Health Bar Frames (SF2 style: red underneath, yellow drains from outer edge toward center KO!)
  function drawBar(x, fighter, alignRightToCenter) {
    ctx.fillStyle = "#111827";
    ctx.fillRect(x - 3, barY - 3, barW + 6, barH + 6);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(x, barY, barW, barH);

    // Trailing orange damage flash
    const trailW = (fighter.trailHp / fighter.maxHp) * barW;
    ctx.fillStyle = "#fb923c";
    if (alignRightToCenter) {
      ctx.fillRect(x + (barW - trailW), barY, trailW, barH);
    } else {
      ctx.fillRect(x, barY, trailW, barH);
    }

    // Remaining HP (turns bright green-gold while auto-regenerating!)
    const hpW = (fighter.hp / fighter.maxHp) * barW;
    ctx.fillStyle = fighter.isRegening
      ? "#86efac"
      : fighter.hp <= fighter.maxHp * 0.25
        ? "#f59e0b"
        : "#facc15";
    if (alignRightToCenter) {
      ctx.fillRect(x + (barW - hpW), barY, hpW, barH);
    } else {
      ctx.fillRect(x, barY, hpW, barH);
    }

    ctx.strokeStyle = fighter.isRegening ? "#4ade80" : "#ffffff";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, barY, barW, barH);
  }

  drawBar(p1BarX, p1, true);
  drawBar(p2BarX, p2, false);

  // Center KO Emblem + Timer
  ctx.fillStyle = "#1e3a8a";
  ctx.fillRect(W / 2 - 30, barY - 4, 60, 32);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.strokeRect(W / 2 - 30, barY - 4, 60, 32);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 21px Impact, Arial Black, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("KO", W / 2, barY + 12);

  const tStr = String(Math.ceil(gameState.timer)).padStart(2, "0");
  ctx.font = "900 30px Consolas, monospace";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#000000";
  ctx.strokeText(tStr, W / 2, barY + 50);
  ctx.fillStyle = gameState.timer <= 15 ? "#f87171" : "#fb923c";
  ctx.fillText(tStr, W / 2, barY + 50);

  // HP numbers + Auto-Regen + Passive Status + Round Win Badges
  ctx.font = "800 12px Consolas, 'Microsoft JhengHei', sans-serif";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#000000";
  ctx.textBaseline = "top";

  function getTraitInfo(fighter) {
    if (fighter.powerBuffTimer > 0) {
      return { text: `🟣力量寶石 +25% (${fighter.powerBuffTimer.toFixed(1)}s)`, color: "#f5d0fe" };
    }
    if (fighter.timeBuffTimer > 0) {
      return { text: `🟢時間寶石 2.2x (${fighter.timeBuffTimer.toFixed(1)}s)`, color: "#86efac" };
    }
    if (fighter.spaceBuffTimer > 0) {
      return { text: `🔵空間寶石 +神速 (${fighter.spaceBuffTimer.toFixed(1)}s)`, color: "#7dd3fc" };
    }
    if (fighter.soulBuffTimer > 0) {
      return { text: `🟠靈魂寶石 吸血 (${fighter.soulBuffTimer.toFixed(1)}s)`, color: "#fdba74" };
    }
    if (fighter.realityBuffTimer > 0) {
      return { text: `🔴現實寶石 +20% (${fighter.realityBuffTimer.toFixed(1)}s)`, color: "#fda4af" };
    }
    if (fighter.mindConfuseTimer > 0) {
      return { text: `🟡心靈反轉中! (${fighter.mindConfuseTimer.toFixed(1)}s)`, color: "#fde047" };
    }
    if (fighter.id === "spidey") {
      if (fighter.spiderSenseTimer > 0) {
        return { text: "蜘蛛感應 +15%", color: "#fca5a5" };
      }
      const text = fighter.isGliding
        ? "飛行滑翔中"
        : fighter.airJumpsLeft > 0
          ? "二段跳就緒"
          : "空中躍動中";
      return { text, color: "#7dd3fc" };
    }
    if (fighter.id === "hulk") {
      if (fighter.rageTimer > 0) {
        return { text: "伽瑪狂怒 +18%", color: "#86efac" };
      }
      if (fighter.hp <= fighter.maxHp * 0.4) {
        return { text: "伽瑪暴走 +12%", color: "#4ade80" };
      }
      return { text: "狂暴重裝 210HP", color: "#86efac" };
    }
    if (fighter.id === "ironman") {
      if (fighter.arcChargeTimer > 0) {
        return { text: "反應爐超載 +16%", color: "#fde047" };
      }
      const text = fighter.isGliding
        ? "噴射懸浮中"
        : fighter.airJumpsLeft > 0
          ? "噴射跳就緒"
          : "能源裝甲就緒";
      return { text, color: "#7dd3fc" };
    }
    const text = fighter.shieldChargedTimer > 0
      ? "盾牌蓄能 +20%"
      : !fighter.hasShield
        ? "飛盾投擲中"
        : "強化盾牌 85%";
    const color = fighter.shieldChargedTimer > 0 ? "#fde047" : fighter.hasShield ? "#93c5fd" : "#94a3b8";
    return { text, color };
  }

  const p1HpTxt = `HP ${Math.ceil(p1.hp)}/${p1.maxHp}` + (p1.isRegening ? " +回血" : "");
  ctx.textAlign = "left";
  ctx.fillStyle = p1.isRegening ? "#4ade80" : "#fef08a";
  ctx.strokeText(p1HpTxt, p1BarX, barY + barH + 6);
  ctx.fillText(p1HpTxt, p1BarX, barY + barH + 6);

  const p1Trait = getTraitInfo(p1);
  ctx.fillStyle = p1Trait.color;
  ctx.strokeText(p1Trait.text, p1BarX + 122, barY + barH + 6);
  ctx.fillText(p1Trait.text, p1BarX + 122, barY + barH + 6);

  const p2HpTxt = (p2.isRegening ? "+回血 " : "") + `HP ${Math.ceil(p2.hp)}/${p2.maxHp}`;
  ctx.textAlign = "right";
  ctx.fillStyle = p2.isRegening ? "#4ade80" : "#fef08a";
  ctx.strokeText(p2HpTxt, p2BarX + barW, barY + barH + 6);
  ctx.fillText(p2HpTxt, p2BarX + barW, barY + barH + 6);

  const p2Trait = getTraitInfo(p2);
  ctx.fillStyle = p2Trait.color;
  ctx.strokeText(p2Trait.text, p2BarX + barW - 122, barY + barH + 6);
  ctx.fillText(p2Trait.text, p2BarX + barW - 122, barY + barH + 6);

  // Round Victory V badges
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < gameState.p1Wins ? "#facc15" : "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.arc(p1BarX + barW - 12 - i * 22, barY + barH + 13, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = i < gameState.p2Wins ? "#facc15" : "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.arc(p2BarX + 12 + i * 22, barY + barH + 13, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ==========================================================================
  // Clean Bottom Skill Cooldown & Super Meter Strip (y = H-58..H)
  // ==========================================================================
  const stripY = H - 58;
  ctx.fillStyle = "rgba(9, 13, 28, 0.92)";
  ctx.fillRect(0, stripY, W, H - stripY);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(0, stripY, W, 2);

  function drawSkillPill(x, y, w, h, fighter, moveKey, keyLabel, accent) {
    const move = MOVE_DATA[fighter.id][moveKey];
    const cd = fighter.cooldowns[moveKey];
    const maxCd = move.cooldown;
    const shieldOut = move.projectile === "shield" && !fighter.hasShield;
    const ready = cd <= 0 && !shieldOut;

    ctx.fillStyle = ready ? "rgba(30, 41, 59, 0.95)" : "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(x, y, w, h);

    const barHInner = 9;
    const barYInner = y + h - barHInner - 4;
    const barWInner = w - 10;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x + 5, barYInner, barWInner, barHInner);

    if (ready) {
      ctx.fillStyle = accent;
      ctx.fillRect(x + 5, barYInner, barWInner, barHInner);
    } else if (shieldOut) {
      ctx.fillStyle = "#64748b";
      ctx.fillRect(x + 5, barYInner, barWInner * 0.35, barHInner);
    } else {
      const pct = Math.max(0, Math.min(1, 1 - cd / maxCd));
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(x + 5, barYInner, barWInner * pct, barHInner);
    }

    ctx.strokeStyle = ready ? accent : "#475569";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.font = "800 12px Consolas, 'Microsoft JhengHei', sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = ready ? "#f8fafc" : "#94a3b8";
    ctx.fillText(`[${keyLabel}]${move.shortName}`, x + 5, y + 4);

    if (!ready) {
      ctx.font = "800 11px Consolas, monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = "#fde047";
      ctx.fillText(shieldOut ? "飛出" : `${cd.toFixed(1)}s`, x + w - 4, y + 5);
    }
  }

  function drawSuperPill(x, y, w, h, fighter, keyLabel, accent) {
    const move = MOVE_DATA[fighter.id].super;
    const pct = Math.min(1, fighter.meter / fighter.maxMeter);
    const cd = fighter.cooldowns.super;
    const ready = fighter.meter >= fighter.maxMeter && cd <= 0;

    ctx.fillStyle = ready ? "rgba(66, 32, 6, 0.9)" : "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(x, y, w, h);

    const barHInner = 10;
    const barYInner = y + h - barHInner - 4;
    const barWInner = w - 12;
    ctx.fillStyle = "#090d16";
    ctx.fillRect(x + 6, barYInner, barWInner, barHInner);
    ctx.fillStyle = ready ? "#facc15" : accent;
    ctx.fillRect(x + 6, barYInner, barWInner * pct, barHInner);

    ctx.strokeStyle = ready ? "#fde047" : "#475569";
    ctx.lineWidth = ready ? 2 : 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.font = "800 12px Consolas, 'Microsoft JhengHei', sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = ready ? "#fef08a" : "#e2e8f0";
    ctx.fillText(`[${keyLabel}] ${move.name}`, x + 6, y + 4);

    ctx.textAlign = "right";
    ctx.fillStyle = ready ? "#fde047" : "#94a3b8";
    ctx.fillText(ready ? "READY!" : `${Math.floor(fighter.meter)}%`, x + w - 6, y + 4);
  }

  const py = stripY + 9;
  const pillH = 40;
  const gap = 8;
  const skillW = Math.min(112, Math.floor((W - 28 - gap * 7 - 16) * 0.095));
  const superW = Math.min(250, Math.floor((W - 28 - skillW * 6 - gap * 7 - 24) / 2));

  // 1P Cooldown Strip (Left)
  drawSkillPill(14, py, skillW, pillH, p1, "light", "F", "#f87171");
  drawSkillPill(14 + (skillW + gap), py, skillW, pillH, p1, "heavy", "G", "#fb923c");
  drawSkillPill(14 + (skillW + gap) * 2, py, skillW, pillH, p1, "special", "H", "#38bdf8");
  drawSuperPill(14 + (skillW + gap) * 3, py, superW, pillH, p1, "R", "#ef4444");

  // 2P Cooldown Strip (Right)
  const p2Start = W - 14 - (skillW * 3 + gap * 3 + superW);
  drawSuperPill(p2Start, py, superW, pillH, p2, "U", "#3b82f6");
  const p2SkillsX = p2Start + superW + gap;
  drawSkillPill(p2SkillsX, py, skillW, pillH, p2, "light", "J", "#60a5fa");
  drawSkillPill(p2SkillsX + (skillW + gap), py, skillW, pillH, p2, "heavy", "K", "#38bdf8");
  drawSkillPill(p2SkillsX + (skillW + gap) * 2, py, skillW, pillH, p2, "special", "L", "#f87171");

  // ==========================================================================
  // Arcade Combo Counter & Total Combo Damage HUD (2+ HITS)
  // ==========================================================================
  function drawComboPanel(fighter, isLeft) {
    if (!fighter || fighter.comboCount < COMBAT_CONFIG.combo.minDisplay) return;
    const pop = fighter.comboPopTimer > 0
      ? 1 + 0.18 * (fighter.comboPopTimer / COMBAT_CONFIG.combo.popDuration)
      : 1;
    const fade = fighter.comboTimer > 0 && fighter.comboTimer < 0.25
      ? Math.max(0.25, fighter.comboTimer / 0.25)
      : 1;
    const anchorX = isLeft ? 28 : W - 28;
    const anchorY = 126;
    const align = isLeft ? "left" : "right";
    const accent = isLeft ? "#f87171" : "#60a5fa";
    const hotColor = fighter.comboCount >= 5 ? "#f43f5e" : fighter.comboCount >= 3 ? "#facc15" : "#38bdf8";

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(anchorX, anchorY);
    ctx.scale(pop, pop);

    // Hit count headline
    ctx.textAlign = align;
    ctx.textBaseline = "top";
    ctx.font = "italic 900 36px Impact, 'Arial Black', sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#090e1c";
    const hitText = `${fighter.comboCount} HITS!`;
    ctx.strokeText(hitText, 0, 0);
    ctx.fillStyle = hotColor;
    ctx.fillText(hitText, 0, 0);

    // Combo total damage pill underneath
    const dmgText = `連段傷害 ${Math.round(fighter.comboDamage || 0)}`;
    ctx.font = "900 14px 'Microsoft JhengHei', Consolas, sans-serif";
    const metrics = ctx.measureText(dmgText);
    const pillW = Math.max(118, Math.ceil(metrics.width) + 22);
    const pillHCombo = 24;
    const boxX = isLeft ? 0 : -pillW;
    const boxY = 42;

    ctx.fillStyle = "rgba(9, 14, 28, 0.86)";
    ctx.fillRect(boxX, boxY, pillW, pillHCombo);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, pillW, pillHCombo);

    ctx.fillStyle = "#fef08a";
    ctx.textBaseline = "middle";
    ctx.fillText(dmgText, isLeft ? 10 : -10, boxY + pillHCombo / 2 + 1);

    // Remaining combo window progress line
    const timerRatio = Math.max(0, Math.min(1, (fighter.comboTimer || 0) / COMBAT_CONFIG.combo.timeout));
    ctx.fillStyle = hotColor;
    if (isLeft) {
      ctx.fillRect(boxX, boxY + pillHCombo - 3, pillW * timerRatio, 3);
    } else {
      ctx.fillRect(boxX + pillW * (1 - timerRatio), boxY + pillHCombo - 3, pillW * timerRatio, 3);
    }

    ctx.restore();
  }

  drawComboPanel(p1, true);
  drawComboPanel(p2, false);

  ctx.restore();
}

function drawTitleOverlay(timeSec) {
  ctx.save();
  ctx.fillStyle = "rgba(5, 8, 18, 0.72)";
  ctx.fillRect(0, 0, W, H);

  // Showcase Nano Banana 3 generated Battle Key Visual
  const kv = assets.keyVisual;
  if (kv && kv.complete) {
    const kw = 640;
    const kh = 360;
    const kx = (W - kw) / 2;
    const ky = 52;
    ctx.fillStyle = "#000";
    ctx.fillRect(kx - 6, ky - 6, kw + 12, kh + 12);
    ctx.drawImage(kv, kx, ky, kw, kh);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 4;
    ctx.strokeRect(kx - 4, ky - 4, kw + 8, kh + 8);
  }

  ctx.textAlign = "center";
  ctx.font = "900 32px 'Microsoft JhengHei', Impact, sans-serif";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 6;
  const titleTxt = "蜘蛛人 VS 美國隊長：雙人街頭對打";
  ctx.strokeText(titleTxt, W / 2, 480);
  ctx.fillStyle = "#fef08a";
  ctx.fillText(titleTxt, W / 2, 480);

  if (Math.floor(timeSec * 2.5) % 2 === 0) {
    ctx.font = "900 20px 'Microsoft JhengHei', Consolas, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("按 SPACE / ENTER 或點擊畫面開始對打！", W / 2, 524);
  }
  ctx.restore();
}

function drawBanners() {
  if (gameState.phase === "match_over") return;
  if (!gameState.bannerText && !gameState.winnerText) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (gameState.bannerText) {
    ctx.font = "900 62px Impact, 'Microsoft JhengHei', sans-serif";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#000000";
    ctx.strokeText(gameState.bannerText, W / 2, H / 2 - 42);
    ctx.fillStyle = gameState.bannerText === "K.O.!" ? "#ef4444" : "#facc15";
    ctx.fillText(gameState.bannerText, W / 2, H / 2 - 42);
  }

  if (gameState.winnerText && (gameState.phase === "round_over" || gameState.phase === "match_over")) {
    ctx.font = "900 28px 'Microsoft JhengHei', sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#000000";
    ctx.strokeText(gameState.winnerText, W / 2, H / 2 + 24);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(gameState.winnerText, W / 2, H / 2 + 24);
  }

  if (gameState.phase === "match_over") {
    ctx.font = "800 18px 'Microsoft JhengHei', sans-serif";
    ctx.fillStyle = "#fde047";
    ctx.fillText("按 SPACE / ENTER 或點擊「重新開始」再戰一局", W / 2, H / 2 + 72);
  }
  ctx.restore();
}

function drawSuperCutin() {
  const ci = gameState.superCutin;
  if (!ci || ci.timer <= 0) return;
  const meta = HERO_META[ci.heroId] || HERO_META.spidey;
  const pImg = assets[meta.portraitKey];
  const progress = 1 - ci.timer / ci.duration; // 0 -> 1
  const slideIn = Math.min(1, progress / 0.12);
  const fadeOut = ci.timer < 0.22 ? Math.max(0, ci.timer / 0.22) : 1;
  const fromLeft = ci.side === "p1";

  ctx.save();
  // Dark dramatic spotlight backdrop
  ctx.fillStyle = `rgba(4, 8, 22, ${0.58 * fadeOut})`;
  ctx.fillRect(0, 0, W, H);

  // Diagonal glowing arcade speed band
  const bandH = 128;
  const bandY = H / 2 - bandH / 2 - 14;
  const offsetX = (1 - slideIn) * (fromLeft ? -360 : 360);
  ctx.globalAlpha = fadeOut;
  ctx.translate(offsetX, 0);

  const grad = ctx.createLinearGradient(0, bandY, W, bandY + bandH);
  if (fromLeft) {
    grad.addColorStop(0, "rgba(185, 28, 28, 0.94)");
    grad.addColorStop(0.55, "rgba(15, 23, 52, 0.94)");
    grad.addColorStop(1, "rgba(15, 23, 52, 0.15)");
  } else {
    grad.addColorStop(0, "rgba(15, 23, 52, 0.15)");
    grad.addColorStop(0.45, "rgba(15, 23, 52, 0.94)");
    grad.addColorStop(1, "rgba(29, 78, 216, 0.94)");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, bandY, W, bandH);

  // Gold top & bottom energy borders
  ctx.fillStyle = "#fde047";
  ctx.fillRect(0, bandY, W, 4);
  ctx.fillRect(0, bandY + bandH - 4, W, 4);

  // Diagonal comic speedlines inside band
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 3;
  for (let i = -2; i < 16; i++) {
    const sx = i * 95 + (progress * 260) % 95;
    ctx.beginPath();
    ctx.moveTo(sx, bandY + 4);
    ctx.lineTo(sx - 44, bandY + bandH - 4);
    ctx.stroke();
  }

  // Hero Portrait Box (large crisp pixel portrait)
  const portSize = 112;
  const portX = fromLeft ? 120 : W - 120 - portSize;
  const portY = bandY + (bandH - portSize) / 2;
  ctx.fillStyle = "#090e1c";
  ctx.fillRect(portX - 4, portY - 4, portSize + 8, portSize + 8);
  if (pImg && pImg.complete) {
    ctx.save();
    if (!fromLeft) {
      ctx.translate(portX + portSize, portY);
      ctx.scale(-1, 1);
      ctx.drawImage(pImg, 0, 0, portSize, portSize);
    } else {
      ctx.drawImage(pImg, portX, portY, portSize, portSize);
    }
    ctx.restore();
  }
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 3;
  ctx.strokeRect(portX, portY, portSize, portSize);

  // Hero Tag + Super Move Title
  const textX = fromLeft ? portX + portSize + 28 : portX - 28;
  ctx.textAlign = fromLeft ? "left" : "right";
  ctx.textBaseline = "top";
  ctx.font = "italic 900 18px Impact, 'Microsoft JhengHei', sans-serif";
  ctx.fillStyle = meta.softAccent || "#7dd3fc";
  ctx.fillText(`${fromLeft ? "1P" : "2P"} SUPER COMBO · ${meta.name}`, textX, bandY + 20);

  ctx.font = "italic 900 44px 'Microsoft JhengHei', Impact, sans-serif";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#090e1c";
  const superTitle = `${ci.moveName}!!`;
  ctx.strokeText(superTitle, textX, bandY + 50);
  ctx.fillStyle = "#fef08a";
  ctx.fillText(superTitle, textX, bandY + 50);

  ctx.restore();
}

function render(nowMs) {
  const timeSec = nowMs / 1000;
  ctx.save();

  if (gameState.shake > 0) {
    const sx = (Math.random() - 0.5) * gameState.shake;
    const sy = (Math.random() - 0.5) * gameState.shake;
    ctx.translate(sx, sy);
  }

  // Stage background (Harbor / Avengers Rooftop / Helicarrier Deck)
  const stKey = (STAGE_META[activeStageId] || STAGE_META.harbor).assetKey;
  const stImg = assets[stKey] || assets.stageBg;
  if (stImg && stImg.complete) {
    // Cover-crop stage artwork horizontally to fill widescreen canvas without distortion
    const bgScale = Math.max(W / stImg.width, H / stImg.height);
    const dw = stImg.width * bgScale;
    const dh = stImg.height * bgScale;
    const dx = (W - dw) / 2;
    const dy = (H - dh) * 0.86;
    ctx.drawImage(stImg, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, W, H);
  }

  // Stage-Specific Gimmicks & Infinity Stone Drops
  drawStageGimmick(timeSec);
  drawItems(timeSec);

  // Draw fighters (draw KO'd fighter behind active winner)
  if (!gameState.p1.alive && gameState.p2.alive) {
    drawFighter(gameState.p1, timeSec);
    drawFighter(gameState.p2, timeSec);
  } else {
    drawFighter(gameState.p2, timeSec);
    drawFighter(gameState.p1, timeSec);
  }

  drawProjectiles();

  // Hit particles
  for (const pt of gameState.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  // Floating combat callouts
  for (const c of gameState.callouts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
    ctx.font = `900 ${Math.round(20 * c.scale)}px Impact, 'Microsoft JhengHei', sans-serif`;
    ctx.textAlign = "center";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 4;
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  drawArcadeHUD();

  // Screen flash (Super / KO)
  if (gameState.flashAlpha > 0) {
    ctx.fillStyle = gameState.flashColor;
    ctx.globalAlpha = gameState.flashAlpha;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  if (gameState.phase === "title") {
    drawTitleOverlay(timeSec);
  } else {
    drawSuperCutin();
    drawBanners();
  }

  ctx.restore();
}

// ============================================================================
// Main Loop
// ============================================================================
let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  render(ts);
  requestAnimationFrame(loop);
}

loadAssets(() => {
  applyDeviceLayout();
  updateTouchSkillLabels();
  if (new URLSearchParams(window.location.search).get("autostart") === "1") {
    showPregameScreen("none");
    startNewMatch();
    gameState.phase = "fighting";
    gameState.bannerText = "";
    syncPauseUI();
  } else {
    const enterBtn = document.getElementById("btn-enter-game");
    if (enterBtn) enterBtn.disabled = false;
    if (loadingStatusText) loadingStatusText.textContent = "載入完成！可先觀看 30 秒宣傳片或直接進入遊戲";
    syncPauseUI();
  }
  requestAnimationFrame(loop);
});
