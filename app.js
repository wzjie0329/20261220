import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// 防詐題庫：依設施分類，供碰碰車、摩天輪與打鴨子關卡抽題
const QUESTIONS = [
  { ride: "bumper", prompt: "收到「包裹異常請點連結補繳運費」，最安全的做法是？", A: "立刻輸入信用卡", B: "到官方 App 查證", C: "轉發親友問問", D: "傳身分證照", answer: "B", tip: "勿點陌生短網址，一律從官方 App 查證。" },
  { ride: "bumper", prompt: "客服要求到 ATM 解除分期付款，這是？", A: "正常銀行流程", B: "常見詐騙話術", C: "VIP 退款優惠", D: "測試餘額", answer: "B", tip: "ATM 沒有解除分期功能。" },
  { ride: "bumper", prompt: "群組保證「穩賺不賠、每日領息」，應該？", A: "先匯款試水溫", B: "借錢加碼投資", C: "封鎖檢舉查證", D: "給銀行帳號", answer: "C", tip: "高報酬零風險多為投資詐騙。" },
  { ride: "ferris", prompt: "簡訊顯示「tw-gift.xyz 領免費券」，應該？", A: "點進去填個資", B: "刪除或官查", C: "回傳驗證碼", D: "轉傳班群", answer: "B", tip: "不明網域多為釣魚網站。" },
  { ride: "ferris", prompt: "親友帳號突然借錢且拒接電話，第一步是？", A: "立刻匯款救急", B: "換管道本人確認", C: "給 OTP 驗證碼", D: "裝未知 APK", answer: "B", tip: "帳號可能被盜用，務必二次確認。" },
  { ride: "ferris", prompt: "求職要先繳「保證金、治裝費」才錄取，這是？", A: "公司制度嚴謹", B: "高風險求職陷阱", C: "新人押金", D: "報稅預扣", answer: "B", tip: "合法徵才不會在入職前要求匯款。" },
  { ride: "duck", prompt: "「限時代購免關稅、私下匯款 5 折」，應該？", A: "私下轉帳搶便宜", B: "走平台交易查評", C: "傳條碼給對方", D: "付訂不留紀錄", answer: "B", tip: "脫離平台私下交易缺乏保障。" },
  { ride: "duck", prompt: "手機跳出「防毒到期請輸卡號」彈窗，應？", A: "直接關閉刪除", B: "輸入安全碼", C: "掃描不明碼", D: "安裝外來檔", answer: "A", tip: "瀏覽器彈窗常偽造系統警示。" },
  { ride: "duck", prompt: "遇到疑似詐騙訊息或連結，可撥打哪支專線？", A: "119", B: "165", C: "114", D: "104", answer: "B", tip: "165 為反詐騙諮詢專線。" }
];

// 防呆音效合成器：所有呼叫皆包 try/catch，避免任何瀏覽器環境中斷主程式
const SoundFX = (() => {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!enabled) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, type = "sine", delay = 0, peak = 0.12, slideTo = null) {
    const audioCtx = getCtx();
    if (!audioCtx) return;
    try {
      const start = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + duration);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    } catch {
      // 忽略單次播放例外
    }
  }

  return {
    unlock() {
      const c = getCtx();
      if (c && c.state === "suspended") {
        c.resume().catch(() => {});
      }
      // 播放極短靜音脈衝，協助部分 Safari / GitHub Pages iframe 解鎖
      playTone(440, 0.01, "sine", 0, 0.001);
    },
    click() { playTone(640, 0.06, "triangle", 0, 0.09); },
    camSwitch() {
      playTone(520, 0.06, "sine", 0, 0.08);
      playTone(780, 0.08, "sine", 0.05, 0.08);
    },
    checkin() {
      playTone(587.33, 0.1, "triangle", 0, 0.12);
      playTone(880, 0.2, "sine", 0.09, 0.13);
    },
    tick(isGo = false) {
      playTone(isGo ? 987.77 : 520, isGo ? 0.2 : 0.08, "triangle", 0, isGo ? 0.13 : 0.08);
    },
    startGame() {
      playTone(440, 0.09, "triangle", 0, 0.1);
      playTone(554.37, 0.09, "triangle", 0.08, 0.1);
      playTone(659.25, 0.16, "triangle", 0.16, 0.11);
    },
    lockTick() { playTone(760, 0.035, "sine", 0, 0.05); },
    shoot() { playTone(920, 0.09, "square", 0, 0.07, 220); },
    correct() {
      playTone(523.25, 0.11, "sine", 0, 0.13);
      playTone(659.25, 0.11, "sine", 0.09, 0.13);
      playTone(783.99, 0.22, "sine", 0.18, 0.14);
    },
    wrong() {
      playTone(270, 0.15, "sawtooth", 0, 0.09, 200);
      playTone(190, 0.24, "sawtooth", 0.12, 0.085, 130);
    },
    rideClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => playTone(f, 0.17, "triangle", idx * 0.09, 0.12));
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => playTone(f, 0.25, "triangle", idx * 0.1, 0.13));
    },
    lose() {
      [392.0, 349.23, 311.13, 261.63].forEach((f, idx) => playTone(f, 0.24, "sawtooth", idx * 0.14, 0.08));
    },
    setEnabled(v) { enabled = Boolean(v); },
    isEnabled() { return enabled; }
  };
})();

const unlockAudioOnce = () => {
  SoundFX.unlock();
};
window.addEventListener("pointerdown", unlockAudioOnce, { passive: true });
window.addEventListener("keydown", unlockAudioOnce, { passive: true });

// DOM 元素參考
const canvas = document.getElementById("scene-canvas");
const introOverlay = document.getElementById("intro-overlay");
const stepStart = document.getElementById("step-start");
const stepRules = document.getElementById("step-rules");
const stepStory = document.getElementById("step-story");
const topBar = document.getElementById("top-bar");
const instructionCard = document.getElementById("instruction-card");
const instCaseText = document.getElementById("inst-case-text");
const interactToast = document.getElementById("interact-toast");
const camModeBtn = document.getElementById("btn-cam-mode");
const transitionOverlay = document.getElementById("transition-overlay");
const transitionChapter = document.getElementById("transition-chapter");
const transitionTitle = document.getElementById("transition-title");
const transitionSub = document.getElementById("transition-sub");
const transitionCount = document.getElementById("transition-count");
const mgLayer = document.getElementById("minigame-layer");
const mgCanvas = document.getElementById("mg-canvas");
const mgCtx = mgCanvas.getContext("2d");
const mgBanner = document.getElementById("mg-top-banner");
const mgStory = document.getElementById("mg-story-box");
const mgControls = document.getElementById("mg-controls");
const mgExitBtn = document.getElementById("mg-exit-btn");
const endingOverlay = document.getElementById("ending-overlay");
const endingSunburst = document.getElementById("ending-sunburst");
const endingFxCanvas = document.getElementById("ending-fx-canvas");
const endingFxCtx = endingFxCanvas.getContext("2d");

// 開場步驟切換
const showStep = (target) => {
  [stepStart, stepRules, stepStory].forEach((el) => el.classList.add("hidden"));
  target.classList.remove("hidden");
};
document.getElementById("btn-to-rules").onclick = () => { SoundFX.unlock(); SoundFX.click(); showStep(stepRules); };
document.getElementById("btn-back-start").onclick = () => { SoundFX.unlock(); SoundFX.click(); showStep(stepStart); };
document.getElementById("btn-to-story").onclick = () => { SoundFX.unlock(); SoundFX.click(); showStep(stepStory); };
document.getElementById("btn-back-rules").onclick = () => { SoundFX.unlock(); SoundFX.click(); showStep(stepRules); };

// 走道與視角常數
const INNER_RING_RADIUS = 7.2;
const RING_RADIUS = 12.5;
const OUTER_RING_RADIUS = 18.2;
const PATH_HALF_WIDTH = 2.2;
const accentColors = ["#fda4af", "#fde047", "#93c5fd", "#c4b5fd"];
const CAM_MODES = ["overview", "follow", "first"];
const CAM_LABELS = { overview: "視角：俯瞰", follow: "視角：偵探", first: "視角：第一人稱" };

// 3 座主設施設定（會進入防詐小遊戲）
const rides = {
  bumper: {
    id: "bumper", code: "CASE 01", chapter: "第一章・碰碰車棚", label: "碰碰車棚",
    sub: "駕駛碰碰車穩踩會動的發光答案墊！", story: "案卷 01：碰碰車棚出現假物流簡訊。",
    clearedNote: "已封鎖假物流連結。", pos: new THREE.Vector3(-12.5, 0, -10.5),
    entry: new THREE.Vector3(-9.2, 0, -8.8), color: "#fb7185"
  },
  ferris: {
    id: "ferris", code: "CASE 02", chapter: "第二章・摩天輪", label: "摩天輪",
    sub: "鎖定頂部安全閘門車廂！", story: "案卷 02：摩天輪廣播假中獎通知。",
    clearedNote: "已拆除假中獎廣播。", pos: new THREE.Vector3(12.5, 0, -10.5),
    entry: new THREE.Vector3(9.2, 0, -8.8), color: "#38bdf8"
  },
  duck: {
    id: "duck", code: "CASE 03", chapter: "第三章・歡樂打鴨子", label: "歡樂打鴨子",
    sub: "瞄準帶標牌的小黃鴨開火！", story: "案卷 03：射擊攤出現可疑代購暗號。",
    clearedNote: "已破解代購暗號。", pos: new THREE.Vector3(0, 0, 14.5),
    entry: new THREE.Vector3(0, 0, 12.5), color: "#facc15"
  }
};

// 其他 5 座打卡點（只加分、不答題）
const bonusSpots = {
  carousel: { id: "carousel", label: "旋轉木馬打卡", points: 15, pos: new THREE.Vector3(-14.5, 0, 12.2), color: "#f472b6" },
  pirate: { id: "pirate", label: "海盜船打卡", points: 15, pos: new THREE.Vector3(15.2, 0, 11.8), color: "#fb923c" },
  cups: { id: "cups", label: "咖啡杯打卡", points: 15, pos: new THREE.Vector3(0, 0, -18.5), color: "#c084fc" },
  drop: { id: "drop", label: "跳樓機打卡", points: 15, pos: new THREE.Vector3(-21.5, 0, 1.5), color: "#818cf8" },
  train: { id: "train", label: "小火車打卡", points: 15, pos: new THREE.Vector3(20.5, 0, 1.5), color: "#34d399" }
};

// 遊戲狀態
const state = {
  started: false, inTransition: false, inMiniGame: false, ended: false,
  camModeIndex: 0,
  style: "detective", score: 0, lives: 3, combo: 0, maxCombo: 0, correctCount: 0,
  clearedRides: new Set(), checkedSpots: new Set(),
  nearTarget: null, pathQueue: [], pendingAction: null,
  playerPos: { x: 0, z: RING_RADIUS }, playerYaw: Math.PI
};

function updateHud() {
  document.getElementById("hud-score").textContent = `★ ${state.score} 分`;
  document.getElementById("hud-rides").textContent = `設施 ${state.clearedRides.size}/3`;
  document.getElementById("hud-lives").textContent = "❤️".repeat(Math.max(0, state.lives)) || "💔";
  const rem = Object.values(rides).filter((r) => !state.clearedRides.has(r.id));
  const spotText = `打卡 ${state.checkedSpots.size}/${Object.keys(bonusSpots).length}`;
  instCaseText.textContent = rem.length
    ? `未解鎖：${rem.map((r) => r.label).join("、")}（${state.clearedRides.size}/3・${spotText}）`
    : `三座設施全部解除警報！（${spotText}）`;
}

// 切換俯瞰 / 偵探 / 第一人稱視角
function cycleCamMode() {
  SoundFX.unlock();
  SoundFX.camSwitch();
  state.camModeIndex = (state.camModeIndex + 1) % CAM_MODES.length;
  const mode = CAM_MODES[state.camModeIndex];
  camModeBtn.textContent = CAM_LABELS[mode];
  controls.enabled = mode !== "first";
  playerGroup.visible = mode !== "first";
}
camModeBtn.onclick = cycleCamMode;

// 產生招牌貼圖
function makeSignTexture(text, bg = "#0f172a", fg = "#fde047") {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = bg;
  g.roundRect(8, 8, 496, 112, 24);
  g.fill();
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.stroke();
  g.fillStyle = fg;
  g.font = "900 54px 'Noto Sans TC', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 產生精緻石板走道貼圖（含拼縫與微亮邊）
function makePaverTexture(repeatX = 4, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#eef2f6";
  g.fillRect(0, 0, 256, 256);

  const rows = 4, cols = 4;
  const rw = 256 / cols, rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + offset;
      const y = r * rh;
      g.fillStyle = (r + col) % 2 === 0 ? "#f8fafc" : "#e9eff5";
      g.fillRect(x + 3, y + 3, rw - 6, rh - 6);
      g.strokeStyle = "#cbd5e1";
      g.lineWidth = 2;
      g.strokeRect(x + 3, y + 3, rw - 6, rh - 6);
    }
  }
  // 走道兩側導引金線
  g.fillStyle = "#fde047";
  g.fillRect(0, 0, 256, 10);
  g.fillRect(0, 246, 256, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Three.js 渲染器與場景初始化
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#cce7ff");
scene.fog = new THREE.FogExp2("#dff2ff", 0.0055);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.2, 280);
camera.position.set(0, 27, 46);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.46;
controls.target.set(0, 2.5, 0);

scene.add(new THREE.HemisphereLight("#ffffff", "#99f6e4", 1.25));
const sun = new THREE.DirectionalLight("#fffbeb", 1.65);
sun.position.set(24, 40, 22);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// 浮空島本體
const island = new THREE.Group();
scene.add(island);

const topIsland = new THREE.Mesh(
  new THREE.CylinderGeometry(28.5, 26.2, 2.6, 64),
  new THREE.MeshStandardMaterial({ color: "#86efac", roughness: 0.85 })
);
topIsland.position.set(0, -1.3, 0);
topIsland.receiveShadow = true;
island.add(topIsland);

const grassRim = new THREE.Mesh(
  new THREE.TorusGeometry(27.8, 0.7, 14, 72),
  new THREE.MeshStandardMaterial({ color: "#4ade80", roughness: 0.8 })
);
grassRim.rotation.x = Math.PI / 2;
grassRim.position.set(0, -0.1, 0);
island.add(grassRim);

const underCone = new THREE.Mesh(
  new THREE.ConeGeometry(26, 15.5, 48),
  new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.95 })
);
underCone.rotation.x = Math.PI;
underCone.position.set(0, -10.2, 0);
island.add(underCone);

// 浮游岩塊與雲朵
const rocks = [], clouds = [];
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2;
  const dist = 30 + (i % 3) * 3.2;
  const r = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.85 + (i % 3) * 0.42, 0),
    new THREE.MeshStandardMaterial({ color: i % 2 ? "#e2e8f0" : "#cbd5e1", roughness: 0.9 })
  );
  const baseY = -4.2 - (i % 4) * 2.6;
  r.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
  r.userData = { baseY, phase: i * 0.7 };
  island.add(r);
  rocks.push(r);
}
for (let i = 0; i < 7; i++) {
  const cg = new THREE.Group();
  const cMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 });
  for (const [ox, oy, oz, rad] of [[0,0,0,1.6],[1.3,-0.2,0.2,1.15],[-1.3,-0.25,-0.1,1.1],[0.3,0.55,-0.2,1.0]]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 14, 14), cMat);
    puff.position.set(ox, oy, oz);
    cg.add(puff);
  }
  const ang = (i / 7) * Math.PI * 2;
  cg.position.set(Math.cos(ang) * 38, 8 + (i % 3) * 4.5, Math.sin(ang) * 38);
  cg.userData = { ang, radius: 38, baseY: cg.position.y, speed: 0.04 + (i % 3) * 0.015 };
  scene.add(cg);
  clouds.push(cg);
}

// 精緻走道系統（石板貼圖＋路緣石＋中央羅盤圈）
const paverLongTex = makePaverTexture(10, 1);
const paverBridgeTex = makePaverTexture(4, 1);
const pathMat = new THREE.MeshStandardMaterial({ map: paverLongTex, roughness: 0.65 });
const pathTrimMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.25, roughness: 0.6 });

const hPath = new THREE.Mesh(new THREE.BoxGeometry(44, 0.34, PATH_HALF_WIDTH * 2), pathMat);
hPath.position.set(0, 0.17, 0); hPath.receiveShadow = true;
island.add(hPath);

const vPath = new THREE.Mesh(new THREE.BoxGeometry(PATH_HALF_WIDTH * 2, 0.34, 44), pathMat);
vPath.position.set(0, 0.17, 0); vPath.receiveShadow = true;
island.add(vPath);

const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.85, 0.38, 40), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.55 }));
plaza.position.set(0, 0.19, 0); plaza.receiveShadow = true;
island.add(plaza);

const plazaGoldRing = new THREE.Mesh(
  new THREE.TorusGeometry(4.55, 0.12, 12, 48),
  new THREE.MeshStandardMaterial({ color: "#fde047", metalness: 0.65, roughness: 0.3 })
);
plazaGoldRing.rotation.x = Math.PI / 2; plazaGoldRing.position.set(0, 0.36, 0);
island.add(plazaGoldRing);

for (const rad of [INNER_RING_RADIUS, RING_RADIUS, OUTER_RING_RADIUS]) {
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(rad - PATH_HALF_WIDTH * 0.84, rad + PATH_HALF_WIDTH * 0.84, 72),
    new THREE.MeshStandardMaterial({ color: rad === RING_RADIUS ? "#f8fafc" : "#e2e8f0", side: THREE.DoubleSide, roughness: 0.62 })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(0, 0.19, 0);
  island.add(ringMesh);

  for (const edgeOffset of [-PATH_HALF_WIDTH * 0.84, PATH_HALF_WIDTH * 0.84]) {
    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(rad + edgeOffset, 0.08, 8, 72),
      new THREE.MeshStandardMaterial({ color: rad === RING_RADIUS ? "#38bdf8" : "#cbd5e1", roughness: 0.5 })
    );
    curb.rotation.x = Math.PI / 2; curb.position.set(0, 0.24, 0);
    island.add(curb);
  }
}

const diagConnectors = [
  { a: new THREE.Vector3(0, 0.18, 0), b: new THREE.Vector3(-12.5, 0.18, -10.5) },
  { a: new THREE.Vector3(0, 0.18, 0), b: new THREE.Vector3(12.5, 0.18, -10.5) },
  { a: new THREE.Vector3(0, 0.18, 0), b: new THREE.Vector3(0, 0.18, 14.5) }
];
const bridgeMat = new THREE.MeshStandardMaterial({ map: paverBridgeTex, roughness: 0.65 });
for (const seg of diagConnectors) {
  const mid = seg.a.clone().add(seg.b).multiplyScalar(0.5);
  const len = seg.a.distanceTo(seg.b);
  const angle = Math.atan2(seg.b.x - seg.a.x, seg.b.z - seg.a.z);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(PATH_HALF_WIDTH * 1.42, 0.32, len), bridgeMat);
  bridge.position.copy(mid);
  bridge.rotation.y = angle;
  bridge.receiveShadow = true;
  island.add(bridge);
}

for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  if (Math.abs(Math.sin(a * 2)) < 0.25) continue;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.92, 10), pathTrimMat);
  post.position.set(Math.cos(a) * (OUTER_RING_RADIUS + PATH_HALF_WIDTH + 0.55), 0.48, Math.sin(a) * (OUTER_RING_RADIUS + PATH_HALF_WIDTH + 0.55));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), new THREE.MeshStandardMaterial({ color: "#fde047", metalness: 0.5 }));
  cap.position.set(post.position.x, 0.96, post.position.z);
  island.add(post, cap);
}

// 走道燈柱
const lampBulbs = [];
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  const lamp = new THREE.Group();
  lamp.position.set(Math.cos(a) * (RING_RADIUS + PATH_HALF_WIDTH + 0.6), 0, Math.sin(a) * (RING_RADIUS + PATH_HALF_WIDTH + 0.6));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 3.3, 10), new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.55 }));
  pole.position.set(0, 1.65, 0);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 16), new THREE.MeshStandardMaterial({ color: "#fde047" }));
  collar.rotation.x = Math.PI / 2; collar.position.set(0, 3.05, 0);
  const bulbMat = new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#fde047", emissiveIntensity: 0.9 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 14), bulbMat);
  bulb.position.set(0, 3.38, 0);
  lamp.add(pole, collar, bulb);
  island.add(lamp);
  lampBulbs.push(bulbMat);
}

const clickableObjects = [];
const spotRings = {};
function addBonusRing(key, spot) {
  const ringMat = new THREE.MeshStandardMaterial({ color: spot.color, emissive: spot.color, emissiveIntensity: 0.65 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.16, 12, 36), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(spot.pos.x, 0.35, spot.pos.z);
  ring.userData.bonusId = key;
  island.add(ring);
  clickableObjects.push(ring);
  spotRings[key] = ringMat;
}

// 打卡設施 1：旋轉木馬
const carouselSpin = new THREE.Group();
const carousel = new THREE.Group();
carousel.position.set(-14.5, 0, 12.2);
const cBase = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.85, 0.95, 28), new THREE.MeshStandardMaterial({ color: "#f472b6", roughness: 0.45 }));
cBase.position.set(0, 0.48, 0); cBase.castShadow = true;
const cTrim = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.14, 10, 36), new THREE.MeshStandardMaterial({ color: "#fde047", metalness: 0.6 }));
cTrim.rotation.x = Math.PI / 2; cTrim.position.set(0, 0.95, 0);
carousel.add(cBase, cTrim);
const cRoof = new THREE.Mesh(new THREE.ConeGeometry(3.75, 2.25, 16), new THREE.MeshStandardMaterial({ color: "#ec4899", roughness: 0.4 }));
cRoof.position.set(0, 4.35, 0); cRoof.castShadow = true;
const cSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 12), new THREE.MeshStandardMaterial({ color: "#fde047", metalness: 0.7 }));
cSpire.position.set(0, 5.9, 0);
carouselSpin.add(cRoof, cSpire);
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  const px = Math.cos(a) * 2.35, pz = Math.sin(a) * 2.35;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), new THREE.MeshStandardMaterial({ color: "#fef08a", metalness: 0.6 }));
  pole.position.set(px, 2.2, pz);
  const horse = new THREE.Group();
  horse.position.set(px, 1.55 + (i % 2) * 0.25, pz);
  horse.rotation.y = -a + Math.PI / 2;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.52, 6, 12), new THREE.MeshStandardMaterial({ color: i % 2 ? "#ffffff" : "#fde047" }));
  body.rotation.z = Math.PI / 2;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.48, 10), new THREE.MeshStandardMaterial({ color: "#f8fafc" }));
  neck.position.set(0.34, 0.3, 0); neck.rotation.z = -0.35;
  horse.add(body, neck);
  carouselSpin.add(pole, horse);
}
carousel.add(carouselSpin);
carousel.traverse((o) => { if (o.isMesh) o.userData.bonusId = "carousel"; });
island.add(carousel);
clickableObjects.push(carousel);
addBonusRing("carousel", bonusSpots.carousel);

// 打卡設施 2：海盜船
const piratePivot = new THREE.Group();
piratePivot.position.set(15.2, 3.9, 11.8);
const pirateStand = new THREE.Group();
pirateStand.position.copy(piratePivot.position);
const legMat = new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.5 });
for (const zOff of [-1.2, 1.2]) {
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), legMat);
  legL.position.set(-1.3, -1.9, zOff); legL.rotation.z = -0.32;
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), legMat);
  legR.position.set(1.3, -1.9, zOff); legR.rotation.z = 0.32;
  pirateStand.add(legL, legR);
}
island.add(pirateStand);
const boat = new THREE.Group();
boat.position.set(0, -2.5, 0);
const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 3.6, 8, 16), new THREE.MeshStandardMaterial({ color: "#9a3412", roughness: 0.6 }));
hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.85);
const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 1.55), new THREE.MeshStandardMaterial({ color: "#fde047", metalness: 0.5 }));
deckTrim.position.set(0, 0.52, 0);
const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 8), new THREE.MeshStandardMaterial({ color: "#78350f" }));
mast.position.set(0, 1.6, 0);
const sail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.08), new THREE.MeshStandardMaterial({ color: "#fff1f2" }));
sail.position.set(0.75, 1.9, 0);
boat.add(hull, deckTrim, mast, sail);
piratePivot.add(boat);
piratePivot.traverse((o) => { if (o.isMesh) o.userData.bonusId = "pirate"; });
island.add(piratePivot);
clickableObjects.push(piratePivot);
addBonusRing("pirate", bonusSpots.pirate);

// 打卡設施 3：咖啡杯轉盤
const cupsGroup = new THREE.Group();
cupsGroup.position.set(0, 0.35, -18.5);
const cupPlatform = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.45, 28), new THREE.MeshStandardMaterial({ color: "#a855f7", roughness: 0.45 }));
cupPlatform.position.set(0, 0.22, 0);
cupsGroup.add(cupPlatform);
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2;
  const cup = new THREE.Group();
  cup.position.set(Math.cos(a) * 1.95, 0.45, Math.sin(a) * 1.95);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.12, 10, 24), new THREE.MeshStandardMaterial({ color: "#ffffff" }));
  rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.0, 0);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.62, 1.0, 20), new THREE.MeshStandardMaterial({ color: accentColors[i], roughness: 0.35 }));
  body.position.set(0, 0.5, 0);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), new THREE.MeshStandardMaterial({ color: "#ffffff" }));
  handle.position.set(0.82, 0.55, 0);
  cup.add(body, rim, handle);
  cupsGroup.add(cup);
}
cupsGroup.traverse((o) => { if (o.isMesh) o.userData.bonusId = "cups"; });
island.add(cupsGroup);
clickableObjects.push(cupsGroup);
addBonusRing("cups", bonusSpots.cups);

// 熱氣球
const balloon = new THREE.Group();
balloon.position.set(0, 14.5, -23.5);
const env = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 24), new THREE.MeshStandardMaterial({ color: "#c084fc", roughness: 0.45 }));
env.scale.set(1, 1.2, 1);
const stripe = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.22, 10, 32), new THREE.MeshStandardMaterial({ color: "#fde047" }));
stripe.rotation.x = Math.PI / 2;
const basket = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.25, 1.75), new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.8 }));
basket.position.set(0, -4.8, 0);
balloon.add(env, stripe, basket);
for (const [rx, rz] of [[-0.7,-0.7],[0.7,-0.7],[-0.7,0.7],[0.7,0.7]]) {
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), new THREE.MeshStandardMaterial({ color: "#78350f" }));
  rope.position.set(rx, -3.4, rz);
  balloon.add(rope);
}
island.add(balloon);

// 雲霄飛車
const coasterPts = [];
for (let i = 0; i <= 48; i++) {
  const a = (i / 48) * Math.PI * 2;
  const r = 22.8 + Math.sin(a * 3) * 1.4;
  const y = 2.4 + Math.sin(a * 2) * 1.8 + Math.cos(a * 4) * 0.7;
  coasterPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
}
const coasterCurve = new THREE.CatmullRomCurve3(coasterPts, true);
const railMesh = new THREE.Mesh(
  new THREE.TubeGeometry(coasterCurve, 140, 0.2, 8, true),
  new THREE.MeshStandardMaterial({ color: "#ef4444", metalness: 0.4, roughness: 0.35 })
);
railMesh.castShadow = true;
island.add(railMesh);
for (let i = 0; i < 16; i++) {
  const p = coasterCurve.getPointAt(i / 16);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, p.y + 0.5, 6), new THREE.MeshStandardMaterial({ color: "#94a3b8" }));
  pillar.position.set(p.x, (p.y - 0.5) / 2, p.z);
  island.add(pillar);
}
const coasterCart = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.0, 6, 12), new THREE.MeshStandardMaterial({ color: "#fde047" }));
coasterCart.rotation.x = Math.PI / 2;
island.add(coasterCart);

// 打卡設施 4：跳樓機
const dropTower = new THREE.Group();
dropTower.position.set(-21.5, 0, 1.5);
const dtBase = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.7, 24), new THREE.MeshStandardMaterial({ color: "#6366f1" }));
dtBase.position.set(0, 0.35, 0);
const dtPole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 12.5, 14), new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.6 }));
dtPole.position.set(0, 6.4, 0);
const dtCrown = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 8, 20), new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#fde047", emissiveIntensity: 0.6 }));
dtCrown.rotation.x = Math.PI / 2; dtCrown.position.set(0, 12.6, 0);
const dtCabin = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.1, 20), new THREE.MeshStandardMaterial({ color: "#fb7185" }));
dtCabin.position.set(0, 3.5, 0);
const dtRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 24), new THREE.MeshStandardMaterial({ color: "#fde047" }));
dtRing.rotation.x = Math.PI / 2; dtCabin.add(dtRing);
dropTower.add(dtBase, dtPole, dtCrown, dtCabin);
dropTower.traverse((o) => { if (o.isMesh) o.userData.bonusId = "drop"; });
island.add(dropTower);
clickableObjects.push(dropTower);
addBonusRing("drop", bonusSpots.drop);

// 打卡設施 5：小火車
const trainGroup = new THREE.Group();
trainGroup.position.set(20.5, 0.25, 1.5);
const trainTrack = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.12, 8, 36), new THREE.MeshStandardMaterial({ color: "#475569" }));
trainTrack.rotation.x = Math.PI / 2;
trainGroup.add(trainTrack);
const trainSpin = new THREE.Group();
for (let i = 0; i < 3; i++) {
  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.72, 6, 12), new THREE.MeshStandardMaterial({ color: i === 0 ? "#ef4444" : "#38bdf8" }));
  body.rotation.x = Math.PI / 2;
  car.add(body);
  if (i === 0) {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.45, 10), new THREE.MeshStandardMaterial({ color: "#1e293b" }));
    chimney.position.set(0, 0.55, 0.32);
    car.add(chimney);
  }
  car.position.set(3.8, 0.45, 0);
  const p = new THREE.Group();
  p.rotation.y = -i * 0.42;
  p.add(car);
  trainSpin.add(p);
}
trainGroup.add(trainSpin);
trainGroup.traverse((o) => { if (o.isMesh) o.userData.bonusId = "train"; });
island.add(trainGroup);
clickableObjects.push(trainGroup);
addBonusRing("train", bonusSpots.train);

// 3 座主設施（精緻化 3D 模型：摩天輪與打鴨子去方塊感）
const rideMeshes = {}, bumperCars = [];
Object.entries(rides).forEach(([key, cfg]) => {
  const g = new THREE.Group();
  g.position.copy(cfg.pos);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 5.35, 0.85, 40), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.45 }));
  base.position.set(0, 0.42, 0); base.receiveShadow = true;
  const ringTrim = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.18, 12, 44), new THREE.MeshStandardMaterial({ color: cfg.color, emissive: cfg.color, emissiveIntensity: 0.4 }));
  ringTrim.rotation.x = Math.PI / 2; ringTrim.position.set(0, 0.86, 0);
  g.add(base, ringTrim);

  const signY = key === "ferris" ? 10.6 : key === "bumper" ? 9.2 : 6.6;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.15, 0.28),
    new THREE.MeshStandardMaterial({ map: makeSignTexture(cfg.label, "#0f172a", "#fde047") })
  );
  sign.position.set(0, signY, 0);
  g.add(sign);

  if (key === "bumper") {
    const archMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.55 });
    for (const sx of [-2.25, 2.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.1, 10), archMat);
      post.position.set(sx, 8.2, 0);
      g.add(post);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.45, 2.35, 20), new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.38 }));
    roof.position.set(0, 7.25, 0); roof.castShadow = true;
    const roofRim = new THREE.Mesh(new THREE.TorusGeometry(5.32, 0.15, 10, 40), new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#fde047", emissiveIntensity: 0.5 }));
    roofRim.rotation.x = Math.PI / 2; roofRim.position.set(0, 6.1, 0);
    g.add(roof, roofRim);

    for (let i = 0; i < 8; i++) {
      const pa = (i / 8) * Math.PI * 2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.4, 8), new THREE.MeshStandardMaterial({ color: "#cbd5e1" }));
      pole.position.set(Math.cos(pa) * 4.4, 3.4, Math.sin(pa) * 4.4);
      g.add(pole);
    }
    for (let i = 0; i < 6; i++) {
      const pivot = new THREE.Group();
      pivot.userData.speed = i < 3 ? 1.15 : -0.88;
      pivot.rotation.y = (i / 3) * Math.PI * 2;
      const carGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.85, 6, 12), new THREE.MeshStandardMaterial({ color: accentColors[i % 4], roughness: 0.35 }));
      body.rotation.z = Math.PI / 2;
      const bumperRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 18), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.7 }));
      bumperRing.rotation.x = Math.PI / 2; bumperRing.position.set(0, -0.1, 0);
      const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), new THREE.MeshStandardMaterial({ color: "#bae6fd", roughness: 0.2 }));
      cabin.position.set(0, 0.42, 0);
      carGroup.add(body, bumperRing, cabin);
      carGroup.position.set(i < 3 ? 1.7 : 3.0, 1.25, 0);
      pivot.add(carGroup);
      g.add(pivot);
      bumperCars.push(pivot);
    }
  } else if (key === "ferris") {
    const legMatF = new THREE.MeshStandardMaterial({ color: "#0369a1", metalness: 0.6, roughness: 0.35 });
    for (const zOff of [-1.35, 1.35]) {
      const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.9, 10), legMatF);
      l1.position.set(-2.0, 3.0, zOff); l1.rotation.z = -0.34;
      const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.9, 10), legMatF);
      l2.position.set(2.0, 3.0, zOff); l2.rotation.z = 0.34;
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.7, 8), legMatF);
      cross.rotation.x = Math.PI / 2; cross.position.set(0, 5.6, zOff);
      g.add(l1, l2, cross);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 3.1, 20), new THREE.MeshStandardMaterial({ color: "#fde047", metalness: 0.7, roughness: 0.25 }));
    hub.rotation.x = Math.PI / 2; hub.position.set(0, 5.6, 0);
    g.add(hub);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 5.6, 0);
    for (const zOff of [-1.05, 1.05]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.14, 12, 48), new THREE.MeshStandardMaterial({ color: "#0284c7", metalness: 0.5 }));
      rim.position.z = zOff;
      wheelGroup.add(rim);
    }
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.1, 10, 36), new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#ec4899", emissiveIntensity: 0.35 }));
    wheelGroup.add(innerRim);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#fde047", emissiveIntensity: 0.9 }));
      bulb.position.set(Math.cos(a) * 3.68, Math.sin(a) * 3.68, 0);
      wheelGroup.add(bulb);

      if (i % 2 === 0) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 7.1, 6), new THREE.MeshStandardMaterial({ color: "#e0f2fe" }));
        spoke.rotation.z = a;
        wheelGroup.add(spoke);

        const cabinGroup = new THREE.Group();
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6), new THREE.MeshStandardMaterial({ color: "#cbd5e1" }));
        hanger.position.set(0, 0.32, 0);
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.46, 0.78, 16), new THREE.MeshStandardMaterial({ color: accentColors[(i / 2) % 4], roughness: 0.3 }));
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 }));
        canopy.position.set(0, 0.35, 0);
        cabinGroup.add(hanger, pod, canopy);
        cabinGroup.position.set(Math.cos(a) * 3.55, Math.sin(a) * 3.55, 0);
        wheelGroup.add(cabinGroup);
      }
    }
    g.userData.wheelGroup = wheelGroup;
    g.add(wheelGroup);
  } else {
    const stall = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.0, 3.6, 24, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: "#fef08a", roughness: 0.6 }));
    stall.rotation.y = Math.PI; stall.position.set(0, 2.2, -0.6); stall.castShadow = true;
    const counter = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.95, 28), new THREE.MeshStandardMaterial({ color: "#fb923c", roughness: 0.5 }));
    counter.position.set(0, 1.25, 0.2);
    const awning = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.65, 24), new THREE.MeshStandardMaterial({ color: "#ea580c", roughness: 0.45 }));
    awning.position.set(0, 4.75, -0.4);
    const awningTrim = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.14, 10, 36), new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#fde047", emissiveIntensity: 0.4 }));
    awningTrim.rotation.x = Math.PI / 2; awningTrim.position.set(0, 4.0, -0.4);
    g.add(stall, counter, awning, awningTrim);

    const duckRow = new THREE.Group();
    duckRow.position.set(0, 1.95, 1.55);
    for (let i = -2; i <= 2; i++) {
      const duck = new THREE.Group();
      duck.position.set(i * 1.15, 0, 0);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.45, 6, 12), new THREE.MeshStandardMaterial({ color: "#fde047" }));
      body.rotation.z = Math.PI / 2;
      const headD = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), new THREE.MeshStandardMaterial({ color: "#fde047" }));
      headD.position.set(0.25, 0.35, 0.15);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 8), new THREE.MeshStandardMaterial({ color: "#f97316" }));
      beak.rotation.x = Math.PI / 2; beak.position.set(0.25, 0.32, 0.48);
      const crest = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshStandardMaterial({ color: "#ef4444" }));
      crest.position.set(0.25, 0.62, 0.15);
      duck.add(body, headD, beak, crest);
      duckRow.add(duck);
    }
    g.userData.duckRow = duckRow;
    g.add(duckRow);
  }

  g.traverse((o) => { if (o.isMesh) o.userData.rideId = key; });
  island.add(g);
  rideMeshes[key] = g;
  clickableObjects.push(g);
});

// 玩家角色（第一人稱時自動隱藏）
const playerGroup = new THREE.Group();
playerGroup.position.set(state.playerPos.x, 0.25, state.playerPos.z);
scene.add(playerGroup);
const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.38, 16), new THREE.MeshStandardMaterial({ color: "#0284c7" }));
coat.position.set(0, 1.05, 0);
playerGroup.add(coat);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 20), new THREE.MeshStandardMaterial({ color: "#fde68a" }));
head.position.set(0, 2.08, 0);
playerGroup.add(head);
const hatGroup = new THREE.Group();
hatGroup.position.set(0, 2.58, 0);
playerGroup.add(hatGroup);

function applyPlayerStyle(style) {
  while (hatGroup.children.length) hatGroup.remove(hatGroup.children[0]);
  if (style === "detective") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.1, 20), new THREE.MeshStandardMaterial({ color: "#1e293b" }));
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.48, 20), new THREE.MeshStandardMaterial({ color: "#334155" }));
    crown.position.set(0, 0.24, 0);
    hatGroup.add(brim, crown);
  } else if (style === "bunny") {
    for (const s of [-0.28, 0.28]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 6, 10), new THREE.MeshStandardMaterial({ color: "#fff" }));
      ear.position.set(s, 0.38, 0);
      hatGroup.add(ear);
    }
  } else if (style === "crown") {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 0.46, 6), new THREE.MeshStandardMaterial({ color: "#facc15" }));
    c.position.set(0, 0.2, 0);
    hatGroup.add(c);
  }
}
applyPlayerStyle(state.style);

document.querySelectorAll(".style-btn").forEach((btn) => {
  btn.onclick = () => {
    SoundFX.unlock();
    SoundFX.click();
    document.querySelectorAll(".style-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.style = btn.dataset.style;
    applyPlayerStyle(state.style);
  };
});

document.getElementById("btn-enter-park").onclick = () => {
  SoundFX.unlock();
  SoundFX.startGame();
  introOverlay.classList.add("hidden");
  topBar.classList.remove("hidden");
  instructionCard.classList.remove("hidden");
  state.started = true;
  updateHud();
};

// 走道碰撞與吸附計算
const keys = new Set();
function distToSegmentXZ(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const len2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function isOnWalkway(x, z) {
  const r = Math.hypot(x, z);
  if (r <= 4.6) return true;
  if (Math.abs(z) <= PATH_HALF_WIDTH && Math.abs(x) <= 22) return true;
  if (Math.abs(x) <= PATH_HALF_WIDTH && Math.abs(z) <= 22) return true;
  for (const rad of [INNER_RING_RADIUS, RING_RADIUS, OUTER_RING_RADIUS]) {
    if (Math.abs(r - rad) <= PATH_HALF_WIDTH * 0.95) return true;
  }
  for (const seg of diagConnectors) {
    if (distToSegmentXZ(x, z, seg.a.x, seg.a.z, seg.b.x, seg.b.z) <= PATH_HALF_WIDTH * 0.95) return true;
  }
  return false;
}

function snapToWalkway(x, z) {
  const candidates = [
    { x: Math.max(-22, Math.min(22, x)), z: 0 },
    { x: 0, z: Math.max(-22, Math.min(22, z)) }
  ];
  const r = Math.hypot(x, z) || 1;
  for (const rad of [INNER_RING_RADIUS, RING_RADIUS, OUTER_RING_RADIUS]) {
    candidates.push({ x: (x / r) * rad, z: (z / r) * rad });
  }
  for (const seg of diagConnectors) {
    const vx = seg.b.x - seg.a.x, vz = seg.b.z - seg.a.z;
    const len2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - seg.a.x) * vx + (z - seg.a.z) * vz) / len2));
    candidates.push({ x: seg.a.x + t * vx, z: seg.a.z + t * vz });
  }
  return candidates.sort((a, b) => Math.hypot(x - a.x, z - a.z) - Math.hypot(x - b.x, z - b.z))[0];
}

// 打卡得分（不進入答題）
function claimBonusSpot(spotId) {
  const spot = bonusSpots[spotId];
  if (!spot || state.checkedSpots.has(spotId)) return;
  SoundFX.checkin();
  state.checkedSpots.add(spotId);
  state.score += spot.points;
  if (spotRings[spotId]) {
    spotRings[spotId].color.set("#4ade80");
    spotRings[spotId].emissive.set("#22c55e");
  }
  updateHud();
  interactToast.classList.remove("hidden");
  interactToast.textContent = `✨ ${spot.label} +${spot.points} 分！`;
}

// 點擊 3D 設施或走道寻路
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };
canvas.addEventListener("pointerdown", (e) => { downPos = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("pointerup", (e) => {
  if (!state.started || state.inMiniGame || state.inTransition || state.ended) return;
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(clickableObjects, true);
  if (hits.length) {
    const { rideId, bonusId } = hits[0].object.userData;
    if (rideId && rides[rideId]) {
      SoundFX.click();
      const dist = Math.hypot(state.playerPos.x - rides[rideId].pos.x, state.playerPos.z - rides[rideId].pos.z);
      state.nearTarget = { type: "ride", id: rideId };
      if (dist < 11) beginRideTransition(rideId);
      else {
        const entrySnap = snapToWalkway(rides[rideId].entry.x, rides[rideId].entry.z);
        state.pathQueue = [new THREE.Vector3(entrySnap.x, 0.25, entrySnap.z)];
        state.pendingAction = { type: "ride", id: rideId };
      }
      return;
    }
    if (bonusId && bonusSpots[bonusId]) {
      SoundFX.click();
      const dist = Math.hypot(state.playerPos.x - bonusSpots[bonusId].pos.x, state.playerPos.z - bonusSpots[bonusId].pos.z);
      state.nearTarget = { type: "bonus", id: bonusId };
      if (dist < 10.5) claimBonusSpot(bonusId);
      else {
        const snap = snapToWalkway(bonusSpots[bonusId].pos.x, bonusSpots[bonusId].pos.z);
        state.pathQueue = [new THREE.Vector3(snap.x, 0.25, snap.z)];
        state.pendingAction = { type: "bonus", id: bonusId };
      }
      return;
    }
  }

  const gHits = raycaster.intersectObject(topIsland, false);
  if (gHits.length) {
    SoundFX.click();
    const s = snapToWalkway(gHits[0].point.x, gHits[0].point.z);
    state.pathQueue = [new THREE.Vector3(s.x, 0.25, s.z)];
    state.pendingAction = null;
  }
});

// 過場動畫
let transitionTimer = null;
function beginRideTransition(rideId) {
  const cfg = rides[rideId];
  if (!cfg || state.inTransition) return;
  clearInterval(transitionTimer);
  state.pendingAction = null;
  state.pathQueue = [];
  state.inTransition = true;
  interactToast.classList.add("hidden");
  transitionChapter.textContent = cfg.code;
  transitionTitle.textContent = cfg.chapter;
  transitionSub.textContent = cfg.sub;
  transitionOverlay.classList.remove("hidden");
  const steps = ["3", "2", "1", "GO!"];
  let i = 0;
  transitionCount.textContent = steps[0];
  SoundFX.tick(false);
  transitionTimer = setInterval(() => {
    i++;
    if (i < steps.length) {
      transitionCount.textContent = steps[i];
      SoundFX.tick(steps[i] === "GO!");
    } else {
      clearInterval(transitionTimer);
      transitionOverlay.classList.add("hidden");
      state.inTransition = false;
      startMiniGame(rideId);
    }
  }, 550);
}

interactToast.onclick = () => {
  if (!state.nearTarget) return;
  if (state.nearTarget.type === "ride") beginRideTransition(state.nearTarget.id);
  else claimBonusSpot(state.nearTarget.id);
};
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === "v" && state.started && !state.inMiniGame && !state.ended) cycleCamMode();
  if (k === "e" && state.started && !state.inMiniGame && !state.inTransition && state.nearTarget) {
    if (state.nearTarget.type === "ride") beginRideTransition(state.nearTarget.id);
    else claimBonusSpot(state.nearTarget.id);
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

// 2D 小遊戲邏輯
let mg = null;
const bumperPads = [
  { key: "A", x: 185, y: 270, color: "#4ade80", glow: "rgba(74, 222, 128, 0.45)" },
  { key: "B", x: 382, y: 270, color: "#60a5fa", glow: "rgba(96, 165, 250, 0.45)" },
  { key: "C", x: 578, y: 270, color: "#facc15", glow: "rgba(250, 204, 21, 0.45)" },
  { key: "D", x: 775, y: 270, color: "#f472b6", glow: "rgba(244, 114, 182, 0.45)" }
];

function startMiniGame(rideId) {
  SoundFX.startGame();
  state.inMiniGame = true;
  instructionCard.classList.add("hidden");
  mgLayer.classList.remove("hidden");
  mgStory.classList.remove("hidden");
  mgStory.textContent = rides[rideId].story;
  const bank = QUESTIONS.filter((q) => q.ride === rideId);
  mg = {
    rideId, questions: bank, qIndex: 0, lockTimer: 45, feedback: "", feedbackTimer: 0,
    advancing: false, screenShake: 0, lastLockSoundAt: 0,
    bumperCar: { x: 480, y: 448, angle: -Math.PI / 2, speed: 0, dwell: 0, hoverKey: null, status: "巡航中" },
    bumperPads: bumperPads.map((p, idx) => ({
      ...p, baseX: p.x, baseY: p.y, phase: idx * 1.45, ampX: 34, ampY: 28, speed: 0.0016 + idx * 0.00022
    })),
    wheelAngle: 0,
    ducks: [
      { key: "A", x: 180, y: 295, vx: 1.7, hitFlash: 0 },
      { key: "B", x: 380, y: 360, vx: -1.5, hitFlash: 0 },
      { key: "C", x: 580, y: 295, vx: 1.8, hitFlash: 0 },
      { key: "D", x: 780, y: 360, vx: -1.4, hitFlash: 0 }
    ],
    aim: { x: 480, y: 300 },
    shots: [], sparks: []
  };
  renderMgControls();
}

function renderMgControls() {
  mgControls.innerHTML = "";
  const q = mg?.questions[mg.qIndex];
  if (!q) return;
  if (mg.rideId === "bumper") {
    mgControls.classList.add("hidden");
    return;
  }
  mgControls.classList.remove("hidden");
  const disabled = mg.lockTimer > 0 || mg.advancing;
  if (mg.rideId === "ferris") {
    const lockBtn = document.createElement("button");
    lockBtn.className = "mg-action-btn lock-btn";
    lockBtn.disabled = disabled;
    lockBtn.textContent = "鎖定頂部安全閘門車廂";
    lockBtn.onclick = () => {
      SoundFX.click();
      const keysArr = ["A", "B", "C", "D"];
      const norm = ((mg.wheelAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      submitAnswer(keysArr[Math.floor((norm / (Math.PI * 2)) * 4) % 4]);
    };
    mgControls.appendChild(lockBtn);
  }
  ["A", "B", "C", "D"].forEach((k) => {
    const b = document.createElement("button");
    b.className = "mg-action-btn";
    b.disabled = disabled;
    b.textContent = q[k];
    b.onclick = () => { SoundFX.click(); submitAnswer(k); };
    mgControls.appendChild(b);
  });
}

function spawnSparks(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const sp = 2 + Math.random() * 5;
    mg.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 22, color });
  }
}

function submitAnswer(choice) {
  if (!mg || mg.lockTimer > 0 || mg.advancing) return;
  mg.advancing = true;
  mg.bumperCar.dwell = 0;
  mg.bumperCar.hoverKey = null;

  const q = mg.questions[mg.qIndex];
  if (choice === q.answer) {
    SoundFX.correct();
    state.combo++;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.correctCount++;
    state.score += 30 + (state.combo - 1) * 10;
    mg.feedback = `✅ 破解成功！${q.tip}`;
    spawnSparks(480, 270, "#4ade80", 24);
  } else {
    SoundFX.wrong();
    state.combo = 0;
    state.lives--;
    mg.screenShake = 18;
    mg.feedback = `❌ 警訊！正確答案是「${q[q.answer]}」。${q.tip}`;
    spawnSparks(480, 270, "#fb7185", 22);
  }
  mg.feedbackTimer = 130;
  mg.lockTimer = 95;
  renderMgControls();
  updateHud();

  if (state.lives <= 0) return setTimeout(() => finishEnding(false), 1650);

  setTimeout(() => {
    if (!mg) return;
    mg.qIndex++;
    if (mg.qIndex >= mg.questions.length) {
      SoundFX.rideClear();
      state.clearedRides.add(mg.rideId);
      state.score += 40;
      updateHud();
      closeMiniGame();
      if (state.clearedRides.size >= 3) finishEnding(true);
    } else {
      mg.advancing = false;
      mg.lockTimer = 35;
      renderMgControls();
    }
  }, 1650);
}

function closeMiniGame() {
  mg = null;
  state.inMiniGame = false;
  mgControls.classList.remove("hidden");
  mgLayer.classList.add("hidden");
  mgStory.classList.add("hidden");
  if (!state.ended) instructionCard.classList.remove("hidden");
}
mgExitBtn.onclick = () => { SoundFX.click(); closeMiniGame(); };

mgCanvas.addEventListener("pointermove", (e) => {
  if (!mg) return;
  const r = mgCanvas.getBoundingClientRect();
  mg.aim.x = ((e.clientX - r.left) / r.width) * 960;
  mg.aim.y = ((e.clientY - r.top) / r.height) * 540;
});

mgCanvas.addEventListener("pointerdown", (e) => {
  if (!mg || mg.lockTimer > 0 || mg.advancing || mg.rideId !== "duck") return;
  SoundFX.shoot();
  const r = mgCanvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 960;
  const y = ((e.clientY - r.top) / r.height) * 540;
  mg.shots.push({ x, y, life: 18 });
  mg.screenShake = 10;
  spawnSparks(x, y, "#fde047", 10);
  for (const d of mg.ducks) {
    if (Math.hypot(x - d.x, y - d.y) < 58) {
      d.hitFlash = 18;
      mg.screenShake = 20;
      spawnSparks(d.x, d.y, "#fb923c", 20);
      return submitAnswer(d.key);
    }
  }
});

// 繪製 2D 小遊戲畫面
function drawMiniGame() {
  const q = mg.questions[mg.qIndex] || mg.questions[0];
  mgBanner.textContent = mg.feedbackTimer > 0 ? mg.feedback : `【${rides[mg.rideId].chapter}】${q.prompt}`;
  if (mg.feedbackTimer > 0) mg.feedbackTimer--;
  if (mg.lockTimer > 0) {
    const prev = mg.lockTimer;
    mg.lockTimer--;
    if (prev === 1 && !mg.advancing) renderMgControls();
  }

  mgCtx.save();
  if (mg.screenShake > 0) {
    const mag = mg.screenShake * 0.9;
    mgCtx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    mg.screenShake--;
  }
  mgCtx.clearRect(-30, -30, 1020, 600);

  if (mg.rideId === "bumper") {
    const now = Date.now() * 0.004;
    const bgGrad = mgCtx.createRadialGradient(480, 290, 60, 480, 290, 560);
    bgGrad.addColorStop(0, "#1e293b"); bgGrad.addColorStop(1, "#090d16");
    mgCtx.fillStyle = bgGrad; mgCtx.fillRect(0, 0, 960, 540);
    mgCtx.strokeStyle = "rgba(125, 211, 252, 0.14)"; mgCtx.lineWidth = 1.5;
    for (let gx = 76; gx <= 884; gx += 48) { mgCtx.beginPath(); mgCtx.moveTo(gx, 82); mgCtx.lineTo(gx, 514); mgCtx.stroke(); }
    for (let gy = 82; gy <= 514; gy += 48) { mgCtx.beginPath(); mgCtx.moveTo(56, gy); mgCtx.lineTo(904, gy); mgCtx.stroke(); }
    mgCtx.save(); mgCtx.shadowColor = "#38bdf8"; mgCtx.shadowBlur = 16; mgCtx.strokeStyle = "#38bdf8"; mgCtx.lineWidth = 5; mgCtx.strokeRect(56, 82, 848, 432); mgCtx.restore();
    for (let i = 0; i < 28; i++) {
      const lx = 72 + (i / 28) * 816;
      const lit = Math.floor(now * 2 + i) % 3 === 0;
      mgCtx.fillStyle = lit ? "#fde047" : "#334155";
      mgCtx.beginPath(); mgCtx.arc(lx, 82, 4, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.beginPath(); mgCtx.arc(lx, 514, 4, 0, Math.PI * 2); mgCtx.fill();
    }

    const car = mg.bumperCar;
    let vx = 0, vy = 0;
    if (keys.has("arrowleft") || keys.has("a")) vx--;
    if (keys.has("arrowright") || keys.has("d")) vx++;
    if (keys.has("arrowup") || keys.has("w")) vy--;
    if (keys.has("arrowdown") || keys.has("s")) vy++;
    if (vx || vy) {
      const len = Math.hypot(vx, vy);
      car.x += (vx / len) * 5.6; car.y += (vy / len) * 5.6;
      car.angle = Math.atan2(vy, vx); car.speed = 5.6; car.status = "加速衝刺";
    } else { car.speed = 0; car.status = "待機中"; }
    car.x = Math.max(96, Math.min(864, car.x)); car.y = Math.max(128, Math.min(474, car.y));

    const pads = mg.bumperPads;
    for (const p of pads) {
      const tPad = Date.now() * p.speed + p.phase;
      p.x = Math.max(138, Math.min(822, p.baseX + Math.cos(tPad) * p.ampX));
      p.y = Math.max(158, Math.min(350, p.baseY + Math.sin(tPad * 1.35) * p.ampY));
    }

    let hit = null;
    for (const p of pads) {
      const dist = Math.hypot(car.x - p.x, car.y - p.y);
      const active = dist < 74;
      mgCtx.save();
      const halo = mgCtx.createRadialGradient(p.x, p.y, 28, p.x, p.y, active ? 92 : 78);
      halo.addColorStop(0, p.glow); halo.addColorStop(1, "rgba(0,0,0,0)");
      mgCtx.fillStyle = halo; mgCtx.beginPath(); mgCtx.arc(p.x, p.y, active ? 92 : 78, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.beginPath(); mgCtx.arc(p.x, p.y, 60, 0, Math.PI * 2);
      mgCtx.fillStyle = active ? "#ffffff" : p.color; mgCtx.fill();
      mgCtx.lineWidth = active ? 6 : 3.5; mgCtx.strokeStyle = "#0f172a"; mgCtx.stroke();
      if (active && mg.lockTimer === 0 && !mg.advancing) {
        const prog = Math.min(1, car.dwell / 42);
        mgCtx.beginPath(); mgCtx.arc(p.x, p.y, 69, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        mgCtx.strokeStyle = "#fde047"; mgCtx.lineWidth = 7; mgCtx.stroke();
      }
      mgCtx.fillStyle = "#0f172a"; mgCtx.font = "900 28px sans-serif"; mgCtx.textAlign = "center"; mgCtx.textBaseline = "middle";
      mgCtx.fillText(p.key, p.x, p.y - 2);
      mgCtx.fillStyle = "rgba(15, 23, 42, 0.9)"; mgCtx.beginPath(); mgCtx.roundRect(p.x - 76, p.y + 68, 152, 28, 10); mgCtx.fill();
      mgCtx.strokeStyle = active ? "#fde047" : "rgba(255,255,255,0.22)"; mgCtx.lineWidth = 1.5; mgCtx.stroke();
      mgCtx.fillStyle = "#f8fafc"; mgCtx.font = "700 13px 'Noto Sans TC', sans-serif";
      mgCtx.fillText(q[p.key], p.x, p.y + 83);
      mgCtx.restore();
      if (active) hit = p.key;
    }

    if (hit && mg.lockTimer === 0 && !mg.advancing) {
      car.dwell = car.hoverKey === hit ? car.dwell + 1 : 1; car.hoverKey = hit;
      car.status = `鎖定中 ${hit} (${Math.min(100, Math.round((car.dwell / 42) * 100))}%)`;
      const nowMs = Date.now();
      if (nowMs - mg.lastLockSoundAt > 260) {
        SoundFX.lockTick();
        mg.lastLockSoundAt = nowMs;
      }
      if (car.dwell >= 42) { car.dwell = 0; submitAnswer(hit); }
    } else { car.dwell = 0; car.hoverKey = null; }

    mgCtx.save(); mgCtx.translate(car.x, car.y); mgCtx.rotate(car.angle + Math.PI / 2);
    mgCtx.fillStyle = "#1e293b"; mgCtx.beginPath(); mgCtx.ellipse(0, 0, 43, 51, 0, 0, Math.PI * 2); mgCtx.fill();
    mgCtx.fillStyle = "#fb7185"; mgCtx.beginPath(); mgCtx.ellipse(0, 0, 35, 43, 0, 0, Math.PI * 2); mgCtx.fill();
    mgCtx.fillStyle = "#fde047"; mgCtx.beginPath(); mgCtx.roundRect(-14, -38, 28, 16, 6); mgCtx.fill();
    mgCtx.fillStyle = "#bae6fd"; mgCtx.beginPath(); mgCtx.roundRect(-21, -14, 42, 24, 9); mgCtx.fill();
    mgCtx.restore();

    mgCtx.fillStyle = "rgba(15,23,42,0.9)"; mgCtx.beginPath(); mgCtx.roundRect(18, 16, 460, 46, 12); mgCtx.fill();
    mgCtx.fillStyle = "#fde047"; mgCtx.font = "800 15px sans-serif"; mgCtx.textAlign = "left"; mgCtx.textBaseline = "alphabetic";
    mgCtx.fillText(`車況：${car.status}  速度：${car.speed.toFixed(1)}（開車穩踩移動中的 A–D 鎖定）`, 32, 45);
  } else if (mg.rideId === "ferris") {
    const sky = mgCtx.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, "#090d16"); sky.addColorStop(0.55, "#1e1b4b"); sky.addColorStop(1, "#0f172a");
    mgCtx.fillStyle = sky; mgCtx.fillRect(0, 0, 960, 540);

    for (let s = 0; s < 36; s++) {
      const sx = (s * 173) % 960, sy = (s * 89) % 360;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(Date.now() * 0.002 + s));
      mgCtx.fillStyle = `rgba(254,249,195,${tw})`;
      mgCtx.beginPath(); mgCtx.arc(sx, sy, (s % 2) + 1.2, 0, Math.PI * 2); mgCtx.fill();
    }
    mgCtx.fillStyle = "#14532d"; mgCtx.fillRect(0, 496, 960, 44);
    mgCtx.fillStyle = "#166534"; mgCtx.beginPath(); mgCtx.ellipse(480, 502, 520, 26, 0, 0, Math.PI * 2); mgCtx.fill();

    mg.wheelAngle += 0.014;
    const cx = 480, cy = 285, r = 148;

    mgCtx.strokeStyle = "#0284c7"; mgCtx.lineWidth = 14; mgCtx.lineCap = "round";
    mgCtx.beginPath(); mgCtx.moveTo(cx - 150, 506); mgCtx.lineTo(cx, cy); mgCtx.lineTo(cx + 150, 506); mgCtx.stroke();
    mgCtx.strokeStyle = "#38bdf8"; mgCtx.lineWidth = 7;
    mgCtx.beginPath(); mgCtx.moveTo(cx - 92, 412); mgCtx.lineTo(cx + 92, 412); mgCtx.stroke();

    mgCtx.save(); mgCtx.shadowColor = "#f472b6"; mgCtx.shadowBlur = 18;
    mgCtx.strokeStyle = "#f472b6"; mgCtx.lineWidth = 10;
    mgCtx.beginPath(); mgCtx.arc(cx, cy, r, 0, Math.PI * 2); mgCtx.stroke();
    mgCtx.restore();

    mgCtx.strokeStyle = "#fde047"; mgCtx.lineWidth = 3;
    mgCtx.beginPath(); mgCtx.arc(cx, cy, r * 0.52, 0, Math.PI * 2); mgCtx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = mg.wheelAngle + (i * Math.PI) / 4;
      mgCtx.strokeStyle = "rgba(224,242,254,0.72)"; mgCtx.lineWidth = 2.5;
      mgCtx.beginPath(); mgCtx.moveTo(cx, cy); mgCtx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); mgCtx.stroke();
      const lit = Math.floor(Date.now() * 0.006 + i) % 2 === 0;
      mgCtx.fillStyle = lit ? "#fde047" : "#f472b6";
      mgCtx.beginPath(); mgCtx.arc(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10), 4.5, 0, Math.PI * 2); mgCtx.fill();
    }

    const keysArr = ["A", "B", "C", "D"];
    const cabinColors = ["#fb7185", "#38bdf8", "#facc15", "#c084fc"];
    for (let i = 0; i < 4; i++) {
      const a = mg.wheelAngle + (i * Math.PI) / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      mgCtx.strokeStyle = "#e2e8f0"; mgCtx.lineWidth = 3;
      mgCtx.beginPath(); mgCtx.moveTo(x, y - 16); mgCtx.lineTo(x, y + 4); mgCtx.stroke();
      mgCtx.fillStyle = cabinColors[i];
      mgCtx.beginPath(); mgCtx.roundRect(x - 36, y + 2, 72, 44, 12); mgCtx.fill();
      mgCtx.strokeStyle = "#ffffff"; mgCtx.lineWidth = 2; mgCtx.stroke();
      mgCtx.fillStyle = "#fef9c3"; mgCtx.beginPath(); mgCtx.roundRect(x - 25, y + 8, 50, 16, 6); mgCtx.fill();
      mgCtx.fillStyle = "#0f172a"; mgCtx.font = "900 20px sans-serif"; mgCtx.textAlign = "center";
      mgCtx.fillText(keysArr[i], x, y + 38);
    }

    mgCtx.fillStyle = "#f8fafc"; mgCtx.beginPath(); mgCtx.arc(cx, cy, 18, 0, Math.PI * 2); mgCtx.fill();
    mgCtx.strokeStyle = "#0284c7"; mgCtx.lineWidth = 5; mgCtx.stroke();

    mgCtx.strokeStyle = "#4ade80"; mgCtx.lineWidth = 4; mgCtx.setLineDash([8, 6]);
    mgCtx.strokeRect(cx - 60, cy - r - 8, 120, 70); mgCtx.setLineDash([]);
    mgCtx.fillStyle = "#4ade80"; mgCtx.font = "800 14px sans-serif"; mgCtx.textAlign = "center";
    mgCtx.fillText("安全閘門鎖定區", cx, cy - r - 16);
  } else {
    const bg = mgCtx.createLinearGradient(0, 0, 0, 540);
    bg.addColorStop(0, "#0f766e"); bg.addColorStop(0.68, "#115e59"); bg.addColorStop(1, "#0284c7");
    mgCtx.fillStyle = bg; mgCtx.fillRect(0, 0, 960, 540);

    mgCtx.strokeStyle = "#fde047"; mgCtx.lineWidth = 3;
    mgCtx.beginPath(); mgCtx.moveTo(0, 38); mgCtx.lineTo(960, 38); mgCtx.stroke();
    for (let fx = 24; fx < 940; fx += 64) {
      mgCtx.fillStyle = fx % 128 === 24 ? "#fb7185" : "#fde047";
      mgCtx.beginPath(); mgCtx.moveTo(fx, 38); mgCtx.lineTo(fx + 28, 38); mgCtx.lineTo(fx + 14, 68); mgCtx.closePath(); mgCtx.fill();
    }

    mgCtx.fillStyle = "#78350f"; mgCtx.fillRect(0, 488, 960, 52);
    mgCtx.fillStyle = "#92400e"; mgCtx.fillRect(0, 480, 960, 12);

    mgCtx.strokeStyle = "rgba(186,230,253,0.45)"; mgCtx.lineWidth = 3;
    for (let wy = 335; wy <= 465; wy += 42) {
      mgCtx.beginPath();
      for (let wx = 0; wx <= 960; wx += 40) {
        const py = wy + Math.sin(wx * 0.03 + Date.now() * 0.004 + wy) * 6;
        if (wx === 0) mgCtx.moveTo(wx, py); else mgCtx.lineTo(wx, py);
      }
      mgCtx.stroke();
    }

    for (const d of mg.ducks) {
      d.x += d.vx; if (d.x < 120 || d.x > 840) d.vx *= -1; if (d.hitFlash > 0) d.hitFlash--;
      const bob = Math.sin(Date.now() * 0.006 + d.x * 0.02) * 5;
      const dx = d.x, dy = d.y + bob;
      mgCtx.save(); mgCtx.translate(dx, dy);
      mgCtx.strokeStyle = "rgba(255,255,255,0.65)"; mgCtx.lineWidth = 3;
      mgCtx.beginPath(); mgCtx.ellipse(0, 32, 54, 12, 0, 0, Math.PI * 2); mgCtx.stroke();
      mgCtx.fillStyle = d.hitFlash > 0 ? "#fff" : "#eab308";
      mgCtx.beginPath(); mgCtx.moveTo(-42, 4); mgCtx.lineTo(-62, -12); mgCtx.lineTo(-48, 18); mgCtx.closePath(); mgCtx.fill();
      mgCtx.fillStyle = d.hitFlash > 0 ? "#fff" : "#fde047";
      mgCtx.beginPath(); mgCtx.ellipse(-4, 10, 44, 28, -0.1, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.strokeStyle = "#ca8a04"; mgCtx.lineWidth = 3; mgCtx.stroke();
      mgCtx.fillStyle = d.hitFlash > 0 ? "#f8fafc" : "#facc15";
      mgCtx.beginPath(); mgCtx.ellipse(-8, 10, 20, 13, -0.25, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.fillStyle = d.hitFlash > 0 ? "#fff" : "#fde047";
      mgCtx.beginPath(); mgCtx.arc(28, -18, 22, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.strokeStyle = "#ca8a04"; mgCtx.lineWidth = 3; mgCtx.stroke();
      mgCtx.fillStyle = "#ef4444"; mgCtx.beginPath(); mgCtx.roundRect(22, -46, 12, 10, 4); mgCtx.fill();
      mgCtx.fillStyle = "#f97316"; mgCtx.beginPath(); mgCtx.ellipse(54, -14, 16, 8, 0.08, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.fillStyle = "#0f172a"; mgCtx.beginPath(); mgCtx.arc(34, -23, 4.5, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.fillStyle = "#ffffff"; mgCtx.beginPath(); mgCtx.arc(35.5, -24.5, 1.8, 0, Math.PI * 2); mgCtx.fill();
      mgCtx.fillStyle = "#0f172a"; mgCtx.beginPath(); mgCtx.roundRect(-20, -4, 40, 28, 8); mgCtx.fill();
      mgCtx.fillStyle = "#fde047"; mgCtx.font = "900 18px sans-serif"; mgCtx.textAlign = "center";
      mgCtx.fillText(d.key, 0, 16);
      mgCtx.restore();
    }

    for (let i = mg.shots.length - 1; i >= 0; i--) {
      const s = mg.shots[i]; mgCtx.strokeStyle = "#fde047"; mgCtx.lineWidth = 4;
      mgCtx.beginPath(); mgCtx.arc(s.x, s.y, 34 - s.life, 0, Math.PI * 2); mgCtx.stroke();
      s.life--; if (s.life <= 0) mg.shots.splice(i, 1);
    }

    mgCtx.strokeStyle = "#f43f5e"; mgCtx.lineWidth = 2.5; mgCtx.beginPath();
    mgCtx.arc(mg.aim.x, mg.aim.y, 24, 0, Math.PI * 2);
    mgCtx.moveTo(mg.aim.x - 34, mg.aim.y); mgCtx.lineTo(mg.aim.x + 34, mg.aim.y);
    mgCtx.moveTo(mg.aim.x, mg.aim.y - 34); mgCtx.lineTo(mg.aim.x, mg.aim.y + 34); mgCtx.stroke();
  }

  for (let i = mg.sparks.length - 1; i >= 0; i--) {
    const sp = mg.sparks[i]; sp.x += sp.vx; sp.y += sp.vy; sp.life--;
    mgCtx.fillStyle = sp.color; mgCtx.fillRect(sp.x - 4, sp.y - 4, 8, 8);
    if (sp.life <= 0) mg.sparks.splice(i, 1);
  }
  mgCtx.restore();
}

// 結尾彩帶畫面
let endingRaf = null;
function finishEnding(success) {
  if (success) SoundFX.win();
  else SoundFX.lose();
  closeMiniGame();
  state.ended = true;
  endingOverlay.classList.remove("hidden");
  endingSunburst.classList.toggle("hidden", !success);
  document.getElementById("ending-badge").textContent = success ? "🏆" : "⚠️";
  document.getElementById("ending-title").textContent = success ? "浮空島警報解除！" : "偵探任務待續";
  document.getElementById("ending-desc").textContent = success ? "彩帶慶祝整座浮空島恢復安全！" : "記住不點陌生連結、遇事撥打 165。";
  document.getElementById("ending-epilogue").textContent = Object.values(rides).map((r) => r.clearedNote).join(" ");
  document.getElementById("stat-score").textContent = state.score;
  document.getElementById("stat-correct").textContent = state.correctCount;
  document.getElementById("stat-lives").textContent = Math.max(0, state.lives);
  document.getElementById("stat-combo").textContent = state.maxCombo;

  endingFxCanvas.width = window.innerWidth; endingFxCanvas.height = window.innerHeight;
  const ribbons = Array.from({ length: 160 }, (_, i) => ({
    x: Math.random() * endingFxCanvas.width, y: Math.random() * endingFxCanvas.height,
    w: success ? 8 + Math.random() * 8 : 3, h: success ? 14 + Math.random() * 14 : 16,
    vx: success ? (Math.random() - 0.5) * 3.5 : -0.6, vy: success ? 2.2 + Math.random() * 3.5 : 6.5 + Math.random() * 4,
    rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.16,
    color: success ? accentColors[i % accentColors.length] : "#93c5fd"
  }));
  const drawFx = () => {
    endingFxCtx.clearRect(0, 0, endingFxCanvas.width, endingFxCanvas.height);
    for (const r of ribbons) {
      r.x += r.vx; r.y += r.vy; r.rot += r.vr;
      if (r.y > endingFxCanvas.height + 20) { r.y = -20; r.x = Math.random() * endingFxCanvas.width; }
      endingFxCtx.save(); endingFxCtx.translate(r.x, r.y); endingFxCtx.rotate(r.rot);
      endingFxCtx.fillStyle = r.color; endingFxCtx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h); endingFxCtx.restore();
    }
    endingRaf = requestAnimationFrame(drawFx);
  };
  drawFx();
}

document.getElementById("btn-retry").onclick = () => {
  SoundFX.unlock();
  SoundFX.click();
  cancelAnimationFrame(endingRaf); endingOverlay.classList.add("hidden");
  state.ended = false; state.score = 0; state.lives = 3; state.combo = 0; state.maxCombo = 0; state.correctCount = 0;
  state.pathQueue = []; state.pendingAction = null; state.playerPos = { x: 0, z: RING_RADIUS };
  state.clearedRides.clear(); state.checkedSpots.clear();
  Object.entries(bonusSpots).forEach(([k, s]) => {
    if (spotRings[k]) { spotRings[k].color.set(s.color); spotRings[k].emissive.set(s.color); }
  });
  updateHud();
};
document.getElementById("btn-home").onclick = () => {
  SoundFX.unlock();
  SoundFX.click();
  cancelAnimationFrame(endingRaf); endingOverlay.classList.add("hidden");
  topBar.classList.add("hidden"); instructionCard.classList.add("hidden");
  introOverlay.classList.remove("hidden"); showStep(stepStart);
  state.started = false; state.ended = false;
};

document.getElementById("boot-status").textContent = "3D 浮空島已就緒。";

// 主迴圈
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta(), t = clock.elapsedTime;

  balloon.position.y = 14.5 + Math.sin(t * 1.1) * 0.9;
  carouselSpin.rotation.y += dt * 0.65;
  piratePivot.rotation.z = Math.sin(t * 1.6) * 0.58;
  cupsGroup.rotation.y += dt * 0.75;
  trainSpin.rotation.y += dt * 0.85;
  dtCabin.position.y = 2.2 + (Math.sin(t * 1.1) * 0.5 + 0.5) * 7.5;

  const u = (t * 0.05) % 1;
  const cp = coasterCurve.getPointAt(u);
  const ct = coasterCurve.getTangentAt(u);
  coasterCart.position.copy(cp);
  coasterCart.lookAt(cp.clone().add(ct));

  rocks.forEach((r) => { r.position.y = r.userData.baseY + Math.sin(t * 1.2 + r.userData.phase) * 0.45; });
  clouds.forEach((c) => {
    c.userData.ang += dt * c.userData.speed;
    c.position.x = Math.cos(c.userData.ang) * c.userData.radius;
    c.position.z = Math.sin(c.userData.ang) * c.userData.radius;
    c.position.y = c.userData.baseY + Math.sin(t * 0.8 + c.userData.ang) * 0.5;
  });
  lampBulbs.forEach((m, i) => { m.emissiveIntensity = 0.65 + Math.sin(t * 3 + i) * 0.35; });
  bumperCars.forEach((p) => { p.rotation.y += dt * p.userData.speed; });
  if (rideMeshes.ferris?.userData.wheelGroup) rideMeshes.ferris.userData.wheelGroup.rotation.z += dt * 0.55;
  if (rideMeshes.duck?.userData.duckRow) rideMeshes.duck.userData.duckRow.position.y = 1.95 + Math.sin(t * 2.5) * 0.14;

  if (state.started && !state.inMiniGame && !state.inTransition && !state.ended) {
    let dx = 0, dz = 0;
    if (keys.has("arrowleft") || keys.has("a")) dx--;
    if (keys.has("arrowright") || keys.has("d")) dx++;
    if (keys.has("arrowup") || keys.has("w")) dz--;
    if (keys.has("arrowdown") || keys.has("s")) dz++;
    if (dx || dz) {
      state.pathQueue = []; state.pendingAction = null;
      const len = Math.hypot(dx, dz);
      const nx = state.playerPos.x + (dx / len) * 9.5 * dt, nz = state.playerPos.z + (dz / len) * 9.5 * dt;
      if (isOnWalkway(nx, nz)) { state.playerPos.x = nx; state.playerPos.z = nz; state.playerYaw = Math.atan2(dx, dz); }
      else { const s = snapToWalkway(nx, nz); state.playerPos.x = s.x; state.playerPos.z = s.z; }
    } else if (state.pathQueue.length) {
      const wp = state.pathQueue[0], vx = wp.x - state.playerPos.x, vz = wp.z - state.playerPos.z, d = Math.hypot(vx, vz);
      if (d < 1.2) {
        state.pathQueue.shift();
        if (!state.pathQueue.length && state.pendingAction) {
          const act = state.pendingAction; state.pendingAction = null;
          if (act.type === "ride") beginRideTransition(act.id);
          else claimBonusSpot(act.id);
        }
      } else {
        const tx = state.playerPos.x + (vx / d) * 11.5 * dt;
        const tz = state.playerPos.z + (vz / d) * 11.5 * dt;
        const s = isOnWalkway(tx, tz) ? { x: tx, z: tz } : snapToWalkway(tx, tz);
        state.playerPos.x = s.x; state.playerPos.z = s.z;
        state.playerYaw = Math.atan2(vx, vz);
      }
    }
    playerGroup.position.set(state.playerPos.x, 0.25 + Math.abs(Math.sin(t * 7)) * 0.06, state.playerPos.z);
    playerGroup.rotation.y = state.playerYaw;

    const camMode = CAM_MODES[state.camModeIndex];
    if (camMode === "first") {
      const eyeX = state.playerPos.x;
      const eyeY = 2.35 + Math.abs(Math.sin(t * 7)) * 0.05;
      const eyeZ = state.playerPos.z;
      camera.position.lerp(new THREE.Vector3(eyeX, eyeY, eyeZ), 0.35);
      camera.lookAt(eyeX + Math.sin(state.playerYaw) * 10, eyeY - 0.15, eyeZ + Math.cos(state.playerYaw) * 10);
    } else if (camMode === "follow") {
      const target = new THREE.Vector3(state.playerPos.x, 1.8, state.playerPos.z);
      const desired = new THREE.Vector3(
        state.playerPos.x - Math.sin(state.playerYaw) * 11,
        8.2,
        state.playerPos.z - Math.cos(state.playerYaw) * 11
      );
      camera.position.lerp(desired, 0.12);
      controls.target.lerp(target, 0.18);
      controls.update();
    } else {
      controls.update();
    }

    let found = null, bestD = 9.0;
    for (const [id, cfg] of Object.entries(rides)) {
      const d = Math.hypot(state.playerPos.x - cfg.pos.x, state.playerPos.z - cfg.pos.z);
      if (d < bestD) { bestD = d; found = { type: "ride", id }; }
    }
    for (const [id, spot] of Object.entries(bonusSpots)) {
      if (state.checkedSpots.has(id)) continue;
      const d = Math.hypot(state.playerPos.x - spot.pos.x, state.playerPos.z - spot.pos.z);
      if (d < bestD) { bestD = d; found = { type: "bonus", id }; }
    }
    state.nearTarget = found;
    if (found) {
      interactToast.classList.remove("hidden");
      interactToast.textContent = found.type === "ride"
        ? `按 E 或點擊進入 ${rides[found.id].chapter}`
        : `按 E 或點擊打卡 ${bonusSpots[found.id].label}（+${bonusSpots[found.id].points} 分）`;
    } else if (!interactToast.textContent.includes("✨")) {
      interactToast.classList.add("hidden");
    }
  } else {
    controls.update();
  }

  renderer.render(scene, camera);
  if (state.inMiniGame && mg) drawMiniGame();
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
