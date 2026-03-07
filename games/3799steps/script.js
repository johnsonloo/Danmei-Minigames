// Simple working version of the 3799 Steps game
console.log('Game script loading...');


const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

if (!canvas || !ctx) {
  console.error('Canvas or context not found!');
  throw new Error('Canvas setup failed');
}

// Responsive canvas setup
function resizeCanvas() {
  // Use device pixel ratio for crisp rendering
  const dpr = window.devicePixelRatio || 1;
  // Use full window dimensions for adaptive resolution
  let w = window.innerWidth;
  let h = window.innerHeight;
  // Ensure portrait orientation for mobile
  if (w > h && h < 600) { // Swap if landscape and height is small (likely mobile)
    [w, h] = [h, w];
  }
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform
  ctx.scale(dpr, dpr);
  viewW = w;
  viewH = h;
  slabCache.clear();
  stepStyleCache.clear();
  // Clear only transient mid-air particles (they're brief animations that will re-spawn naturally)
  bloodDrops.length = 0;
  bloodSplats.length = 0;
  bloodDrips.length = 0;
  // Save old step dimensions BEFORE recomputing so we can scale stored blood proportionally
  const oldStepW = stepW;
  const oldStepH = stepH;
  // Recompute responsive step dimensions on resize
  computeStepDimensions();
  // Scale all stored blood pixel sizes to match the new stepW/stepH
  // (positions ox/oy are already normalized 0-1, only absolute size values need scaling)
  if (oldStepW > 0 && oldStepH > 0 && (stepW !== oldStepW || stepH !== oldStepH)) {
    const wScale = stepW / oldStepW;
    const hScale = stepH / oldStepH;
    for (const [, record] of stepBlood) {
      for (const s of record.splats) {
        s.size *= wScale;
        for (const pc of (s.piecesData || [])) {
          pc.rx *= wScale; pc.ry *= wScale;
          pc.rW *= wScale; pc.rH *= wScale;
        }
      }
      for (const d of record.drips) {
        d.length *= hScale;
        d.width *= wScale;
      }
    }
  }
  draw();
}
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);

console.log('Canvas loaded:', canvas.width, canvas.height);

// Game settings
const numSteps = 3799;
let stepW = 90;
let stepH = 50;
let margin = 60;
const offsetX = 10;
let viewW = canvas.width;
let viewH = canvas.height;

// Responsive step dimensions – keeps stairs proportional on mobile & desktop.
// Mobile (<= 600px wide): stairs fill ~32% of screen width for comfortable visibility.
// Tablet (600-1024px): smooth transition between mobile and desktop sizes.
// Desktop (> 1024px): cap width so stairs aren't enormous on wide monitors.
function computeStepDimensions() {
  const MIN_STEP_W = 80;
  const MAX_STEP_W = 300;
  let ratio;
  if (viewW <= 600) {
    ratio = 0.32;              // mobile – generous proportion
  } else if (viewW <= 1024) {
    // lerp from 0.32 down to 0.22
    const t = (viewW - 600) / (1024 - 600);
    ratio = 0.32 - t * (0.32 - 0.22);
  } else {
    ratio = 0.18;              // desktop – larger slabs
  }
  stepW = Math.max(MIN_STEP_W, Math.min(MAX_STEP_W, Math.floor(viewW * ratio)));
  // Keep step height proportional to width for consistent block look
  stepH = Math.max(30, Math.floor(stepW * 0.45));
  margin = Math.max(20, Math.floor(Math.min(viewW, viewH) * 0.04));
}
// Initial computation
computeStepDimensions();

// Game state
let stepPos = 0;
let gameOver = false;


// Asset loading system with robust error handling and loading indicator
let bgImg = null, char1Img = null, char2Img = null, flagImg = null;
let assetsLoaded = false;
let assetsFailed = false;
let assetsToLoad = 4;
let assetsLoadedCount = 0;
// step texture pattern (first option: textured/photo steps)
let stepPattern = null;
const STEP_STYLE_TEXTURE = true; // first option: use photo/texture for steps

// Stone style cache and seed for deterministic per-step variation (moss, chips)
const STONE_GLOBAL_SEED = 424242;
const stepStyleCache = new Map(); // stepIndex -> { alpha, moss: [{ox, oy, w, h, color, alpha}], chips: [{x,y,w,h}], cracks: [...] }

// slab polygon cache for irregular stone slabs
const slabCache = new Map();

function getSlabShape(i) {
  if (slabCache.has(i)) return slabCache.get(i);
  const rand = mulberry32(STONE_GLOBAL_SEED + 100000 + i);

  // Each slab is a proper isometric parallelogram block.
  // Irregularity comes from small Y bumps along each edge (like natural stone).
  // x is normalized 0..1 across step width; yBump is a fraction of depth/height.

  // Helper to generate an edge with N points and subtle bumps
  function makeEdge(count, bumpScale) {
    const edge = [];
    for (let v = 0; v < count; v++) {
      let x = v / (count - 1);
      if (v > 0 && v < count - 1) {
        x += (rand() - 0.5) * (1.0 / count) * 0.3;
      }
      x = Math.max(0, Math.min(1, x));
      const yBump = (rand() - 0.5) * bumpScale;
      edge.push({ x, yBump });
    }
    edge[0].x = 0;
    edge[count - 1].x = 1;
    return edge;
  }

  const frontEdge  = makeEdge(6 + Math.floor(rand() * 4), 0.06);
  const backEdge   = makeEdge(5 + Math.floor(rand() * 4), 0.06);
  // Bottom edge bumps only go downward (positive) so slab always fills its slot
  const bottomEdgeRaw = makeEdge(5 + Math.floor(rand() * 4), 0.06);
  const bottomEdge = bottomEdgeRaw.map(v => ({ x: v.x, yBump: Math.abs(v.yBump) }));

  // No height variation - steps fill exactly their vertical slot (no gaps)
  const heightVar = 1.0;

  const result = { frontEdge, backEdge, bottomEdge, heightVar };
  slabCache.set(i, result);
  return result;
}

function getStepStyle(i) {
  if (stepStyleCache.has(i)) return stepStyleCache.get(i);
  const rand = mulberry32(STONE_GLOBAL_SEED + i);
  const alpha = 0.9 + rand() * 0.2;

  // Stone base color (grayscale)
  const grayBase = 130 + Math.floor(rand() * 50);
  const stoneColor = { r: grayBase, g: grayBase, b: grayBase };

  // Color patches for surface variation (lighter/darker spots)
  const patchCount = 3 + Math.floor(rand() * 5);
  const patches = [];
  for (let p = 0; p < patchCount; p++) {
    patches.push({
      ox: rand(), oy: rand(),
      w: 0.08 + rand() * 0.25, h: 0.06 + rand() * 0.2,
      bright: (rand() - 0.5) * 40, a: 0.15 + rand() * 0.25
    });
  }

  // Cracks: thin dark lines across stone surface
  const crackCount = 1 + Math.floor(rand() * 4);
  const cracks = [];
  for (let c = 0; c < crackCount; c++) {
    const startX = rand(), startY = rand();
    const segments = 2 + Math.floor(rand() * 4);
    const segs = [];
    let cx = startX, cy = startY;
    for (let s = 0; s < segments; s++) {
      cx += (rand() - 0.4) * 0.3;
      cy += (rand() - 0.4) * 0.25;
      segs.push({ x: Math.max(0, Math.min(1, cx)), y: Math.max(0, Math.min(1, cy)) });
    }
    cracks.push({ startX, startY, segs, lineW: 0.5 + rand() * 1.5, a: 0.2 + rand() * 0.4 });
  }

  // Mineral veins (lighter colored lines)
  const veinCount = Math.floor(rand() * 3);
  const veins = [];
  for (let v = 0; v < veinCount; v++) {
    const startX = rand(), startY = rand();
    const segments = 2 + Math.floor(rand() * 3);
    const segs = [];
    let vx = startX, vy = startY;
    for (let s = 0; s < segments; s++) {
      vx += (rand() - 0.5) * 0.35;
      vy += (rand() - 0.5) * 0.3;
      segs.push({ x: Math.max(0, Math.min(1, vx)), y: Math.max(0, Math.min(1, vy)) });
    }
    veins.push({ startX, startY, segs, lineW: 0.8 + rand() * 1.2, bright: 20 + rand() * 30, a: 0.15 + rand() * 0.3 });
  }

  // Speckles (tiny dots for stone grain texture)
  const speckleCount = 8 + Math.floor(rand() * 15);
  const speckles = [];
  for (let s = 0; s < speckleCount; s++) {
    speckles.push({ ox: rand(), oy: rand(), r: 0.5 + rand() * 2, bright: (rand() - 0.5) * 50, a: 0.1 + rand() * 0.25 });
  }

  // Moss patches (subtle, small lichen spots)
  const mossCount = rand() < 0.4 ? 1 : 0; // only ~40% of steps get moss
  const moss = [];
  for (let m = 0; m < mossCount; m++) {
    const ox = 0.1 + rand() * 0.8;
    const oy = 0.2 + rand() * 0.6;
    const w = Math.max(2, Math.floor((rand() * 0.4 + 0.2) * stepW * 0.04));
    const h = Math.max(2, Math.floor(w * (0.5 + rand() * 0.5)));
    const g = Math.floor(60 + rand() * 50);
    const colorBase = `rgba(40,${g},30,`;
    const pieces = [];
    const piecesCount = 1 + Math.floor(rand() * 2);
    for (let pi = 0; pi < piecesCount; pi++) {
      pieces.push({
        rx: (rand() - 0.5) * w * 0.5, ry: (rand() - 0.5) * h * 0.5,
        pw: Math.max(1, Math.floor(w * (0.3 + rand() * 0.5))),
        ph: Math.max(1, Math.floor(w * (0.2 + rand() * 0.4))),
        angle: rand() * Math.PI, pa: 0.2 + rand() * 0.2
      });
    }
    moss.push({ ox, oy, w, h, colorBase, alpha: 0.25 + rand() * 0.15, pieces });
  }

  // Chips for front face (normalized coords)
  const chipCount = Math.floor(rand() * 2);
  const chips = [];
  for (let c = 0; c < chipCount; c++) {
    chips.push({
      x: rand(), y: rand(),
      w: 0.05 + rand() * 0.18, h: 0.04 + rand() * 0.15,
      alpha: 0.25 + rand() * 0.4,
      type: rand() > 0.5 ? 'tri' : 'arc', rot: rand() * Math.PI
    });
  }

  const style = { alpha, stoneColor, patches, cracks, veins, speckles, moss, chips };
  stepStyleCache.set(i, style);
  return style;
}

// Toggle rendering of characters (set false to show stairs-only like the ASCII sketch)
const SHOW_CHARACTERS = true;

// Blood drip effect configuration
const ENABLE_BLOOD = true;
const BLOOD_PER_STEP = 4; // droplets spawned per step
const BLOOD_GRAVITY = 0.35;
const BLOOD_MAX = 200; // cap total active droplets
const BLOOD_FADE = 0.02;
const BLOOD_SPLAT_LIFE = 18;

// Particle arrays (world-space coordinates)
const bloodDrops = []; // { wx, wy, vx, vy, alpha, r }
const bloodSplats = []; // { wx, wy, life, alpha, size }
// Vertical dripping streaks that run down the step faces after a splat (world-space)
const bloodDrips = []; // { x: wx, y: wy, vy, length, maxLength, alpha, width }
// Stored per-step deterministic blood patterns (normalized coords)
const stepBlood = new Map(); // stepIndex -> { splats: [{ox, oy, size, pieces:[{rx,ry,rW,rH,angle}] }], drips: [{ox, oy, maxLength, width}] }
// Global seed for deterministic generation (change for variety)
const BLOOD_GLOBAL_SEED = 0;

// small seeded PRNG (mulberry32)
function mulberry32(a) {
  return function() {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function showLoadingScreen() {
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Loading game assets...', viewW/2, viewH/2);
}

function assetLoaded() {
  assetsLoadedCount++;
  if (assetsLoadedCount === assetsToLoad) {
    assetsLoaded = true;
    draw();
    console.log('All assets loaded!');
  }
}

function assetFailed(name) {
  assetsFailed = true;
  console.warn(name + ' failed to load. Using fallback.');
  assetLoaded();
}

function loadAssets() {
  showLoadingScreen();
  // Background
  bgImg = new window.Image();
  bgImg.onload = function() {
    // Create a repeating pattern from the background image to texture steps
    try {
      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = bgImg.width;
      tmpCanvas.height = bgImg.height;
      const tctx = tmpCanvas.getContext('2d');
      tctx.drawImage(bgImg, 0, 0);
      stepPattern = ctx.createPattern(tmpCanvas, 'repeat');
    } catch (e) {
      console.warn('Failed to create step pattern:', e);
      stepPattern = null;
    }
    assetLoaded();
  };
  bgImg.onerror = () => assetFailed('Background');
  bgImg.src = 'assets/resources/images/bg.png';

  // Character 1 (Chu Wanning)
  char1Img = new window.Image();
  char1Img.onload = assetLoaded;
  char1Img.onerror = () => assetFailed('Chu Wanning');
  char1Img.src = 'assets/resources/images/wanning.png';

  // Character 2 (Mo Ran)
  char2Img = new window.Image();
  char2Img.onload = assetLoaded;
  char2Img.onerror = () => assetFailed('Mo Ran');
  char2Img.src = 'assets/resources/images/moran.png';

  // Flag
  flagImg = new window.Image();
  flagImg.onload = assetLoaded;
  flagImg.onerror = () => assetFailed('Flag');
  flagImg.src = 'assets/resources/images/flag.png';
}

loadAssets();

function getStepXY(i) {
  // Calculate positions so steps stack upward from the bottom.
  // Bottom step (i=0) sits near the bottom-left; each next step
  // shifts right by `lateralOffset` and up by `verticalOffset` so
  // the tops form the stacked block appearance from the sketch.
  const baseX = Math.max(margin, Math.floor(viewW * 0.08));
  const baseY = viewH - margin - stepH; // front-top Y of the bottom step

  // Use the rendered top 'depth' so each step's top sits on the previous top.
  // This makes the lateral and vertical shifts equal to the top-face offset,
  // producing the stacked-block look from the sketch.
  const depth = Math.max(8, Math.floor(stepW / 8));
  const lateralOffset = depth;
  // Use verticalOffset so the next step's front face sits below the previous top.
  // verticalOffset = stepH + depth ensures the upper block's bottom aligns with
  // the previous block's top-back edge, producing discrete stacked blocks.
  const verticalOffset = stepH + depth;

  const x = baseX + i * lateralOffset;
  const y = baseY - i * verticalOffset;
  return { x, y };
}

function updateDebugInfo() {
  try {
    document.getElementById('stepInfo').textContent = `Step: ${stepPos + 1} / ${numSteps}`;
  } catch (e) {
    console.log('Debug update failed:', e);
  }
}



function draw() {
  // Step dimensions are computed in computeStepDimensions() on resize

  if (!assetsLoaded && !assetsFailed) {
    showLoadingScreen();
    return;
  }
  console.log('Drawing at step:', stepPos);

  // Clear canvas
  ctx.clearRect(0, 0, viewW, viewH);

  // Draw background
  if (bgImg && bgImg.complete && !assetsFailed) {
    ctx.drawImage(bgImg, 0, 0, viewW, viewH);
  } else {
    // Fallback background
    ctx.fillStyle = '#1a3a1a';
    ctx.fillRect(0, 0, viewW, viewH);
  }
  
  // Update debug info
  updateDebugInfo();

  // Calculate character position
  const { x, y } = getStepXY(stepPos);
  const charX = x + 20;
  const charY = y + stepH/2 - 25;

  // Simple camera - center on character
  const camX = charX - viewW/2;
  const camY = charY - viewH/2;

  // Draw steps: iterate the full sequence so the stacked tower exists in full.
  // The inner visibility check still prevents off-screen rendering for performance.
  const startStep = 0;
  const endStep = numSteps - 1;

  for (let i = startStep; i <= endStep; i++) {
    const stepXY = getStepXY(i);
    const screenX = stepXY.x - camX;
    const screenY = stepXY.y - camY;

    // Only draw if visible
    if (screenX > -stepW && screenX < viewW + stepW &&
        screenY > -stepH && screenY < viewH + stepH) {

      // Draw 3D step as proper isometric parallelogram block with stone texture
      const depth = Math.max(8, Math.floor(stepW / 8));
      const slab = getSlabShape(i);
      const style = getStepStyle(i);
      const effStepH = Math.floor(stepH * slab.heightVar);
      const sc = style.stoneColor;
      const iBright = i === stepPos ? 15 : 0;

      // Isometric parallelogram corners:
      //   Front-left:  (stepXY.x, stepXY.y)
      //   Front-right: (stepXY.x + stepW, stepXY.y)
      //   Back-left:   (stepXY.x + depth, stepXY.y - depth)
      //   Back-right:  (stepXY.x + stepW + depth, stepXY.y - depth)
      // Each edge has subtle Y bumps for stone irregularity.

      const frontEdgePts = slab.frontEdge.map(v => ({
        sx: stepXY.x + v.x * stepW - camX,
        sy: stepXY.y + v.yBump * depth - camY
      }));
      const backEdgePts = slab.backEdge.map(v => ({
        sx: stepXY.x + depth + v.x * stepW - camX,
        sy: stepXY.y - depth + v.yBump * depth - camY
      }));
      const bottomEdgePts = slab.bottomEdge.map(v => ({
        sx: stepXY.x + v.x * stepW - camX,
        sy: stepXY.y + effStepH + v.yBump * effStepH - camY
      }));

      // Shorthand for corner points
      const fFirst = frontEdgePts[0];
      const fLast = frontEdgePts[frontEdgePts.length - 1];
      const bFirst = backEdgePts[0];
      const bLast = backEdgePts[backEdgePts.length - 1];
      const btLast = bottomEdgePts[bottomEdgePts.length - 1];

      // --- TOP FACE (parallelogram with bumps) ---
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fFirst.sx, fFirst.sy);
      for (let t = 1; t < frontEdgePts.length; t++) ctx.lineTo(frontEdgePts[t].sx, frontEdgePts[t].sy);
      ctx.lineTo(bLast.sx, bLast.sy);
      for (let t = backEdgePts.length - 2; t >= 0; t--) ctx.lineTo(backEdgePts[t].sx, backEdgePts[t].sy);
      ctx.closePath();
      ctx.clip();

      // Fill with solid random gray stone color
      const topG = Math.min(255, sc.r + iBright);
      ctx.fillStyle = `rgb(${topG},${topG},${topG})`;
      ctx.fill();

      // Top face bounds for detail placement
      const topMinX = fFirst.sx;
      const topFaceW = fLast.sx - fFirst.sx || stepW;
      const topMinY = bFirst.sy;
      const topFaceH = fFirst.sy - bFirst.sy || depth;

      // Color patches on top (grayscale)
      for (let pi = 0; pi < style.patches.length; pi++) {
        const p = style.patches[pi];
        const px = topMinX + p.ox * topFaceW;
        const py = topMinY + p.oy * topFaceH;
        const pw = p.w * topFaceW;
        const ph = p.h * topFaceH;
        const gv = Math.max(0, Math.min(255, sc.r + p.bright));
        ctx.fillStyle = `rgba(${gv},${gv},${gv},${p.a})`;
        ctx.beginPath();
        ctx.ellipse(px + pw / 2, py + ph / 2, Math.max(1, pw / 2), Math.max(1, ph / 2), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stone grain speckles on top (grayscale)
      for (let si2 = 0; si2 < style.speckles.length; si2++) {
        const sp = style.speckles[si2];
        const gv = Math.max(0, Math.min(255, sc.r + sp.bright));
        ctx.fillStyle = `rgba(${gv},${gv},${gv},${sp.a})`;
        ctx.beginPath();
        ctx.arc(topMinX + sp.ox * topFaceW, topMinY + sp.oy * topFaceH, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cracks on top
      for (let ci = 0; ci < style.cracks.length; ci++) {
        const cr = style.cracks[ci];
        ctx.beginPath();
        ctx.moveTo(topMinX + cr.startX * topFaceW, topMinY + cr.startY * topFaceH);
        for (let sg = 0; sg < cr.segs.length; sg++) ctx.lineTo(topMinX + cr.segs[sg].x * topFaceW, topMinY + cr.segs[sg].y * topFaceH);
        ctx.strokeStyle = `rgba(30,30,30,${cr.a})`;
        ctx.lineWidth = cr.lineW;
        ctx.stroke();
      }

      // Mineral veins on top (lighter gray)
      for (let vi = 0; vi < style.veins.length; vi++) {
        const vn = style.veins[vi];
        ctx.beginPath();
        ctx.moveTo(topMinX + vn.startX * topFaceW, topMinY + vn.startY * topFaceH);
        for (let sg = 0; sg < vn.segs.length; sg++) ctx.lineTo(topMinX + vn.segs[sg].x * topFaceW, topMinY + vn.segs[sg].y * topFaceH);
        const vg = Math.min(255, sc.r + vn.bright);
        ctx.strokeStyle = `rgba(${vg},${vg},${vg},${vn.a})`;
        ctx.lineWidth = vn.lineW;
        ctx.stroke();
      }

      // Moss patches on top
      for (let mi = 0; mi < style.moss.length; mi++) {
        const m = style.moss[mi];
        const msx = topMinX + m.ox * topFaceW;
        const msy = topMinY + m.oy * topFaceH;
        for (let pi = 0; pi < m.pieces.length; pi++) {
          const pc = m.pieces[pi];
          ctx.beginPath();
          ctx.fillStyle = m.colorBase + (pc.pa * m.alpha * style.alpha) + ')';
          ctx.ellipse(msx + pc.rx, msy + pc.ry, pc.pw, pc.ph, pc.angle, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // --- FRONT FACE ---
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fFirst.sx, fFirst.sy);
      for (let t = 1; t < frontEdgePts.length; t++) ctx.lineTo(frontEdgePts[t].sx, frontEdgePts[t].sy);
      ctx.lineTo(btLast.sx, btLast.sy);
      for (let t = bottomEdgePts.length - 2; t >= 0; t--) ctx.lineTo(bottomEdgePts[t].sx, bottomEdgePts[t].sy);
      ctx.closePath();
      ctx.clip();

      const fg = Math.max(0, sc.r - 45 + iBright);
      ctx.fillStyle = `rgb(${fg},${fg},${fg})`;
      ctx.fill();

      // Front face color patches (grayscale)
      for (let pi = 0; pi < style.patches.length; pi++) {
        const p = style.patches[pi];
        const px = screenX + p.ox * stepW;
        const py = screenY + p.oy * effStepH;
        const pw = p.w * stepW;
        const ph = p.h * effStepH;
        const gv = Math.max(0, Math.min(255, fg + p.bright));
        ctx.fillStyle = `rgba(${gv},${gv},${gv},${p.a})`;
        ctx.beginPath();
        ctx.ellipse(px + pw / 2, py + ph / 2, Math.max(1, pw / 2), Math.max(1, ph / 2), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Front face cracks
      for (let ci = 0; ci < style.cracks.length; ci++) {
        const cr = style.cracks[ci];
        ctx.beginPath();
        ctx.moveTo(screenX + cr.startX * stepW, screenY + cr.startY * effStepH);
        for (let sg = 0; sg < cr.segs.length; sg++) ctx.lineTo(screenX + cr.segs[sg].x * stepW, screenY + cr.segs[sg].y * effStepH);
        ctx.strokeStyle = `rgba(25,25,25,${cr.a * 0.8})`;
        ctx.lineWidth = cr.lineW;
        ctx.stroke();
      }

      // Chips on front face
      for (let ci = 0; ci < style.chips.length; ci++) {
        const c = style.chips[ci];
        const cx = screenX + c.x * stepW;
        const cy = screenY + c.y * effStepH;
        const cw = c.w * stepW;
        const ch = c.h * effStepH;
        ctx.save();
        ctx.translate(cx + cw / 2, cy + ch / 2);
        ctx.rotate(c.rot || 0);
        ctx.fillStyle = `rgba(20,20,20,${c.alpha})`;
        if (c.type === 'tri') {
          ctx.beginPath();
          ctx.moveTo(-cw / 2, ch / 2);
          ctx.lineTo(cw / 2, ch / 2);
          ctx.lineTo(0, -ch / 2);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(cw, ch) / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      // --- SIDE FACE (right edge) ---
      const sideG = Math.max(0, sc.r - 65 + iBright);
      ctx.fillStyle = `rgb(${sideG},${sideG},${sideG})`;
      ctx.beginPath();
      ctx.moveTo(fLast.sx, fLast.sy);
      ctx.lineTo(bLast.sx, bLast.sy);
      ctx.lineTo(bLast.sx, bLast.sy + effStepH);
      ctx.lineTo(btLast.sx, btLast.sy);
      ctx.closePath();
      ctx.fill();

      // --- Outlines ---
      ctx.strokeStyle = 'rgba(50,50,50,0.5)';
      ctx.lineWidth = 0.8;

      // Top face outline
      ctx.beginPath();
      ctx.moveTo(fFirst.sx, fFirst.sy);
      for (let t = 1; t < frontEdgePts.length; t++) ctx.lineTo(frontEdgePts[t].sx, frontEdgePts[t].sy);
      ctx.lineTo(bLast.sx, bLast.sy);
      for (let t = backEdgePts.length - 2; t >= 0; t--) ctx.lineTo(backEdgePts[t].sx, backEdgePts[t].sy);
      ctx.closePath();
      ctx.stroke();

      // Front face outline
      ctx.beginPath();
      ctx.moveTo(fFirst.sx, fFirst.sy);
      for (let t = 1; t < frontEdgePts.length; t++) ctx.lineTo(frontEdgePts[t].sx, frontEdgePts[t].sy);
      ctx.lineTo(btLast.sx, btLast.sy);
      for (let t = bottomEdgePts.length - 2; t >= 0; t--) ctx.lineTo(bottomEdgePts[t].sx, bottomEdgePts[t].sy);
      ctx.closePath();
      ctx.stroke();

      // Side face outline
      ctx.beginPath();
      ctx.moveTo(fLast.sx, fLast.sy);
      ctx.lineTo(bLast.sx, bLast.sy);
      ctx.lineTo(bLast.sx, bLast.sy + effStepH);
      ctx.lineTo(btLast.sx, btLast.sy);
      ctx.closePath();
      ctx.stroke();

  // (current-step highlight removed)
      // Draw stored blood for this step (if any)
      if (stepBlood.has(i)) {
        const record = stepBlood.get(i);
        // draw splats
        for (let si = 0; si < record.splats.length; si++) {
          const s = record.splats[si];
          const wx = stepXY.x + (s.ox * stepW);
          const wy = stepXY.y + (s.oy * stepH);
          const sx = wx - camX;
          const sy = wy - camY;
          ctx.fillStyle = `rgba(120,0,0,${s.alpha !== undefined ? s.alpha : 1})`;
          const pArr = s.piecesData || [];
          for (let k = 0; k < pArr.length; k++) {
            const pc = pArr[k];
            ctx.beginPath();
            ctx.ellipse(sx + pc.rx, sy + pc.ry, pc.rW, pc.rH, pc.angle, 0, Math.PI * 2);
            ctx.fill();
          }
          // small center
          ctx.beginPath();
          ctx.fillStyle = `rgba(90,0,0,${s.alpha !== undefined ? Math.max(0.5, s.alpha) : 1})`;
          ctx.ellipse(sx, sy, Math.max(2, s.size * 0.25), Math.max(1, s.size * 0.12), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // draw stored drips
        for (let di = 0; di < record.drips.length; di++) {
          const d = record.drips[di];
          const wx = stepXY.x + (d.ox * stepW);
          const wy = stepXY.y + (d.oy * stepH);
          const sx = wx - camX;
          const sy = wy - camY;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(110,10,10,${d.alpha !== undefined ? d.alpha : 1})`;
          ctx.lineWidth = Math.max(1, d.width);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + d.length);
          ctx.stroke();
          ctx.beginPath();
          ctx.fillStyle = `rgba(150,0,0,${d.alpha !== undefined ? d.alpha : 1})`;
          ctx.ellipse(sx, sy + d.length + 1, Math.max(1.2, d.width * 0.9), Math.max(1, d.width * 0.5), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Draw characters on current step (place on top face of the isometric step)
  // Wrapped behind SHOW_CHARACTERS so we can render stairs-only when desired.
  if (SHOW_CHARACTERS) {
  // Recompute top surface of the current step so characters' feet rest on it.
  const depthForChars = Math.max(8, Math.floor(stepW / 8));
  const currentStep = getStepXY(stepPos);
  const currentScreenX = currentStep.x - camX;
  const currentScreenY = currentStep.y - camY; // this is front-top of the step
  // Top surface Y is above front by 'depthForChars'
  const topY = currentScreenY - depthForChars;

  // Character vertical size (scale to step height)
  const charHeight = stepH; // characters will be roughly step tall
  // Character sizing: compute both widths first so positioning can center the pair
  const leftCharScale = (char2Img && char2Img.height) ? (charHeight / char2Img.height) : 1;
  const leftCharW = char2Img ? (char2Img.width * leftCharScale) : Math.max(16, Math.floor(stepW / 4));
  const rightCharScale = (char1Img && char1Img.height) ? (charHeight / char1Img.height) : 1;
  const rightCharW = char1Img ? (char1Img.width * rightCharScale) : Math.max(16, Math.floor(stepW / 4));

  // Position both characters centered on the step top and touching (small negative gap)
  const centerX = currentScreenX + Math.floor(stepW * 0.5);
  const desiredGap = -Math.max(2, Math.floor(stepW * 0.03));
  const leftCharX = centerX - Math.floor((leftCharW + rightCharW + desiredGap) / 2);
  const leftCharY = topY - charHeight; // draw so bottom sits on top surface
  const rightCharX = leftCharX + leftCharW + desiredGap;
  const rightCharY = leftCharY;

    // Draw left character (Mo Ran)
    if (char2Img && char2Img.complete && !assetsFailed) {
      ctx.drawImage(char2Img, leftCharX, leftCharY, leftCharW, charHeight);
    } else {
      // Fallback red rectangle for left character (use computed size)
      ctx.fillStyle = 'red';
      ctx.fillRect(leftCharX, leftCharY, leftCharW, charHeight);
      ctx.fillStyle = 'darkred';
      ctx.fillRect(leftCharX + 2, leftCharY + 2, Math.max(8, Math.floor(leftCharW * 0.6)), Math.max(8, Math.floor(charHeight * 0.25)));
    }

    // Draw right character (Chu Wanning)
    if (char1Img && char1Img.complete && !assetsFailed) {
      ctx.drawImage(char1Img, rightCharX, rightCharY, rightCharW, charHeight);
    } else {
      // Fallback blue rectangle for right character (use computed size)
      ctx.fillStyle = 'blue';
      ctx.fillRect(rightCharX, rightCharY, rightCharW, charHeight);
      ctx.fillStyle = 'darkblue';
      ctx.fillRect(rightCharX + 2, rightCharY + 2, Math.max(8, Math.floor(rightCharW * 0.6)), Math.max(8, Math.floor(charHeight * 0.25)));
    }
  } // end SHOW_CHARACTERS

  // Draw goal flag on last step
  if (stepPos >= numSteps - 20) { // Show flag when near end
    const goalXY = getStepXY(numSteps - 1);
    const flagScreenX = goalXY.x - camX;
    const flagScreenY = goalXY.y - camY - Math.max(40, Math.floor(stepH));

  if (flagScreenX > -50 && flagScreenX < viewW + 50) {

      if (flagImg && flagImg.complete && !assetsFailed) {
        // Draw flag image
        const flagW = stepW * 1.2;
        const flagH = (flagImg.height / flagImg.width) * flagW;
        ctx.drawImage(flagImg, flagScreenX + stepW/2 - flagW/2, flagScreenY, flagW, flagH);
      } else {
        // Fallback flag
        // Flag pole
        ctx.strokeStyle = 'brown';
        ctx.lineWidth = Math.max(3, Math.floor(stepW/30));
        ctx.beginPath();
        ctx.moveTo(flagScreenX + stepW/2, flagScreenY);
        ctx.lineTo(flagScreenX + stepW/2, flagScreenY + Math.max(40, Math.floor(stepH*1.2)));
        ctx.stroke();

        // Flag
        ctx.fillStyle = 'yellow';
        ctx.fillRect(flagScreenX + stepW/2, flagScreenY, Math.max(24, Math.floor(stepW/3)), Math.max(16, Math.floor(stepH/3)));
        ctx.fillStyle = 'red';
        ctx.font = Math.max(10, Math.floor(stepH/5)) + 'px sans-serif';
        ctx.fillText('END', flagScreenX + stepW/2 + 5, flagScreenY + Math.max(10, Math.floor(stepH/6)));
      }
    }
  }

  // Game completed message
  if (stepPos === numSteps - 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.fillStyle = 'white';
    ctx.font = 'bold ' + Math.max(18, Math.floor(viewH/20)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JOURNEY COMPLETE!', viewW/2, viewH/2 - Math.max(40, Math.floor(viewH/12)));

    ctx.font = Math.max(14, Math.floor(viewH/32)) + 'px sans-serif';
    ctx.fillText(`Chu Wanning carries Mo Ran ${numSteps} steps`, viewW/2, viewH/2 - Math.max(12, Math.floor(viewH/40)));
    ctx.fillText('A significant moment in their story', viewW/2, viewH/2 + Math.max(8, Math.floor(viewH/60)));

    ctx.fillStyle = 'yellow';
    ctx.font = Math.max(12, Math.floor(viewH/40)) + 'px sans-serif';
    ctx.fillText('Press R to reset', viewW/2, viewH/2 + Math.max(30, Math.floor(viewH/24)));
  }

  // Always update & draw blood particles last so they render on top of steps/characters
  updateBloodParticles(camX, camY);

  console.log('Draw complete');
}

function resetGame() {
  stepPos = 0;
  gameOver = false;
  // clear existing particles and optionally seed the first step so blood is visible from start
  bloodDrops.length = 0;
  bloodSplats.length = 0;
  bloodDrips.length = 0;
  draw();
  if (ENABLE_BLOOD && BLOOD_PER_STEP > 0) spawnBloodAtStep(0);
}

function climbStep() {
  if (!gameOver && stepPos < numSteps - 1) {
    stepPos++;
  // spawn blood at this step (before drawing so it appears immediately)
  spawnBloodAtStep(stepPos);
  draw();
  console.log('Climbed to step:', stepPos + 1);
  }
}

// Spawn blood droplets at top of current step
function spawnBloodAtStep(stepIndex) {
  if (!ENABLE_BLOOD) return;
  const step = getStepXY(stepIndex);
  // Create or reuse a deterministic stored pattern for this step (normalized coords)
  if (!stepBlood.has(stepIndex)) {
    const seed = BLOOD_GLOBAL_SEED + stepIndex;
    const rand = mulberry32(seed);
    const splatCount = 1 + Math.floor(rand() * 2);
    const rec = { splats: [], drips: [] };
    const baseSize = Math.max(6, Math.floor(stepW / 12));
    for (let si = 0; si < splatCount; si++) {
      const ox = 0.2 + rand() * 0.6; // normalized across step width
      const oy = - (rand() * 0.12); // slightly above front top into top-face area
      const size = baseSize * (0.8 + rand() * 1.2);
      const pieces = 3 + Math.floor(size / 8);
      const pieceArr = [];
      for (let k = 0; k < pieces; k++) {
        pieceArr.push({
          rx: (rand() - 0.5) * size * 0.8,
          ry: (rand() - 0.5) * size * 0.4,
          rW: size * (0.5 + rand() * 0.6),
          rH: size * (0.35 + rand() * 0.5),
          angle: rand() * Math.PI
        });
      }
      rec.splats.push({ ox, oy, size, alpha: 1, piecesData: pieceArr });

      // generate drips for this splat
      const dripCount = Math.floor(rand() * 3);
      for (let di = 0; di < dripCount; di++) {
        const dox = ox + (rand() - 0.5) * 0.12;
        const doy = oy + 0.02 + rand() * 0.06;
        rec.drips.push({ ox: dox, oy: doy, maxLength: 20 + Math.floor(rand() * 60), width: 1 + rand() * 2, alpha: 1, length: 10 + rand() * 30 });
      }
    }
    stepBlood.set(stepIndex, rec);
  }

  // Still spawn transient animated drops in world-space for the current step so we see falling motion
  const depth = Math.max(8, Math.floor(stepW / 8));
  const baseWX = step.x + Math.floor(stepW * 0.5);
  const baseWY = step.y - depth; // top surface world Y
  for (let i = 0; i < BLOOD_PER_STEP; i++) {
    if (bloodDrops.length >= BLOOD_MAX) break;
    const vx = (Math.random() - 0.5) * 0.6;
    const vy = Math.random() * -0.8;
    const wx = baseWX + (Math.random() - 0.5) * stepW * 0.6;
    const wy = baseWY + (Math.random() - 0.5) * 4;
    bloodDrops.push({ wx, wy, vx, vy, alpha: 1, r: Math.max(2, Math.random() * 3) });
  }
}

// Persist a transient blood splat to the per-step stored blood record
function commitSplatToStep(splat) {
  const stepXY = getStepXY(splat.stepIndex);
  if (!stepBlood.has(splat.stepIndex)) {
    stepBlood.set(splat.stepIndex, { splats: [], drips: [] });
  }
  const rec = stepBlood.get(splat.stepIndex);
  const ox = (splat.wx - stepXY.x) / stepW;
  const oy = (splat.wy - stepXY.y) / stepH;
  rec.splats.push({ ox, oy, size: splat.size, alpha: 0.85, piecesData: splat.pieces || [] });
}

// Persist a transient blood drip to the per-step stored blood record
function commitDripToStep(drip) {
  const stepXY = getStepXY(drip.stepIndex);
  if (!stepBlood.has(drip.stepIndex)) {
    stepBlood.set(drip.stepIndex, { splats: [], drips: [] });
  }
  const rec = stepBlood.get(drip.stepIndex);
  const ox = (drip.wx - stepXY.x) / stepW;
  const oy = (drip.startWy - stepXY.y) / stepH;
  rec.drips.push({ ox, oy, length: drip.length, width: drip.width, alpha: 0.8 });
}

function updateBloodParticles(camX, camY) {
  // update drops (world-space -> move in world coords)
  for (let i = bloodDrops.length - 1; i >= 0; i--) {
    const p = bloodDrops[i];
    p.vy += BLOOD_GRAVITY;
    p.wx += p.vx;
    p.wy += p.vy;
    p.alpha -= BLOOD_FADE * 0.5;

    // collision with steps: find nearest step front world Y under particle
    for (let s = 0; s < 6; s++) {
      const si = Math.max(0, stepPos - 3 + s);
      const stepXY = getStepXY(si);
      const depth = Math.max(8, Math.floor(stepW / 8));
      const topWY = stepXY.y - depth;
      const frontWY = stepXY.y + stepH;

      // if particle is between topWY and frontWY and within step world X range, create splat
      if (p.wx > stepXY.x - 4 && p.wx < stepXY.x + stepW + 4 && p.wy >= topWY && p.wy <= frontWY + 6 && p.vy > 0) {
        const splatWX = p.wx;
        const splatWY = Math.min(frontWY, p.wy);
        const baseSize = Math.max(6, p.r * 2 + Math.random() * 8);
        // Pre-generate stable piece positions for flicker-free rendering
        const splatRand = mulberry32(Math.floor(splatWX * 100 + splatWY * 37));
        const pieceCount = 3 + Math.floor(baseSize / 8);
        const splatPieces = [];
        for (let pk = 0; pk < pieceCount; pk++) {
          splatPieces.push({
            rx: (splatRand() - 0.5) * baseSize * 0.8,
            ry: (splatRand() - 0.5) * baseSize * 0.4,
            rW: baseSize * (0.5 + splatRand() * 0.6),
            rH: baseSize * (0.35 + splatRand() * 0.5),
            angle: splatRand() * Math.PI
          });
        }
        bloodSplats.push({ wx: splatWX, wy: splatWY, life: BLOOD_SPLAT_LIFE, alpha: 1, size: baseSize, pieces: splatPieces, stepIndex: si });

        const dripCount = 1 + Math.floor(Math.random() * 3);
        for (let d = 0; d < dripCount; d++) {
          const dx = splatWX + (Math.random() - 0.5) * baseSize * 0.8;
          const dw = 1 + Math.random() * 2;
          bloodDrips.push({ wx: dx, wy: splatWY + 2, startWy: splatWY + 2, vy: 0.6 + Math.random() * 1.2, length: 0, maxLength: 20 + Math.random() * 60, alpha: 1, width: dw, maxWidth: dw + 1 + Math.random() * 2, stepIndex: si });
        }

        bloodDrops.splice(i, 1);
        break;
      }
    }

    if (p.alpha <= 0) bloodDrops.splice(i, 1);
  }

  // update splats
  for (let i = bloodSplats.length - 1; i >= 0; i--) {
    const s = bloodSplats[i];
    s.life--;
    s.alpha = Math.max(0, s.life / BLOOD_SPLAT_LIFE);
    if (s.life <= 0) {
      // Persist to step blood before removing
      if (s.stepIndex !== undefined) commitSplatToStep(s);
      bloodSplats.splice(i, 1);
    }
  }

  // update drips: grow length with viscous deceleration, spread width, persist when done
  for (let i = bloodDrips.length - 1; i >= 0; i--) {
    const d = bloodDrips[i];
    d.vy *= 0.96; // viscous deceleration
    d.length = Math.min(d.length + Math.max(0.1, d.vy), d.maxLength);
    // Spread width gradually
    if (d.maxWidth && d.width < d.maxWidth) d.width += 0.03;
    // Fade slowly once near max length
    if (d.length >= d.maxLength * 0.95) d.alpha -= 0.015;
    if (d.alpha <= 0) {
      // Persist to step blood before removing
      if (d.stepIndex !== undefined) commitDripToStep(d);
      bloodDrips.splice(i, 1);
    }
  }

  // draw drops (convert world->screen)
  for (let i = 0; i < bloodDrops.length; i++) {
    const p = bloodDrops[i];
    const sx = p.wx - camX;
    const sy = p.wy - camY;
    ctx.beginPath();
    ctx.fillStyle = `rgba(150,0,0,${Math.max(0, p.alpha)})`;
    ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // draw splats (using pre-generated stable piece positions)
  for (let i = 0; i < bloodSplats.length; i++) {
    const s = bloodSplats[i];
    const sx = s.wx - camX;
    const sy = s.wy - camY;
    ctx.fillStyle = `rgba(120,0,0,${s.alpha})`;
    if (s.pieces) {
      for (let k = 0; k < s.pieces.length; k++) {
        const pc = s.pieces[k];
        ctx.beginPath();
        ctx.ellipse(sx + pc.rx, sy + pc.ry, pc.rW, pc.rH, pc.angle, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.fillStyle = `rgba(90,0,0,${Math.max(0.5, s.alpha)})`;
    ctx.ellipse(sx, sy, Math.max(2, s.size * 0.25), Math.max(1, s.size * 0.12), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // draw drips (world->screen, using fixed startWy origin)
  for (let i = 0; i < bloodDrips.length; i++) {
    const d = bloodDrips[i];
    const sx = d.wx - camX;
    const sy = (d.startWy || d.wy) - camY;
    ctx.beginPath();
    ctx.strokeStyle = `rgba(110,10,10,${Math.max(0, d.alpha)})`;
    ctx.lineWidth = Math.max(1, d.width);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + d.length);
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = `rgba(150,0,0,${Math.max(0, d.alpha)})`;
    ctx.ellipse(sx, sy + d.length + 1, Math.max(1.2, d.width * 0.9), Math.max(1, d.width * 0.5), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}


// Event handlers
document.getElementById('btnReset').addEventListener('click', resetGame);

// Touch and mouse controls for single click or continuous hold
let stepInterval = null;
let holdTimer = null;
let isHolding = false;
let mouseIsDown = false;  // track raw button state to avoid spurious events

function startHoldDetection() {
  if (holdTimer) return; // Prevent multiple timers
  holdTimer = setTimeout(() => {
    isHolding = true;
    startContinuousStep();
  }, 300); // 300ms to detect hold
}

// Called only on deliberate release (mouseup / touchend) – may trigger single-step climb
function stopHoldDetection() {
  if (holdTimer) {
    clearTimeout(holdTimer);
    holdTimer = null;
  }
  if (!isHolding) {
    // Quick release before 300ms → single click / tap
    climbStep();
  }
  isHolding = false;
  mouseIsDown = false;
  stopContinuousStep();
}

// Called on cancel-like events (mouseleave, blur) – cleans up without climbing
function cancelHoldDetection() {
  if (holdTimer) {
    clearTimeout(holdTimer);
    holdTimer = null;
  }
  isHolding = false;
  mouseIsDown = false;
  stopContinuousStep();
}

function startContinuousStep() {
  if (stepInterval) return; // Prevent multiple intervals
  stepInterval = setInterval(() => {
    climbStep();
  }, 200); // Climb every 200ms while holding
}

function stopContinuousStep() {
  if (stepInterval) {
    clearInterval(stepInterval);
    stepInterval = null;
  }
}

// Touch events
canvas.addEventListener('touchstart', function(e) {
  e.preventDefault();
  startHoldDetection();
}, { passive: false });

canvas.addEventListener('touchend', function(e) {
  e.preventDefault();
  stopHoldDetection();
}, { passive: false });

canvas.addEventListener('touchcancel', function(e) {
  e.preventDefault();
  cancelHoldDetection();
}, { passive: false });

// Mouse events – use document-level mouseup so we catch release even outside canvas
canvas.addEventListener('mousedown', function(e) {
  e.preventDefault();
  mouseIsDown = true;
  startHoldDetection();
});

document.addEventListener('mouseup', function(e) {
  if (!mouseIsDown) return; // ignore stray mouseup events
  e.preventDefault();
  stopHoldDetection();
});

canvas.addEventListener('mouseleave', function(e) {
  // Only cancel (no climb) if mouse left while button is held.
  // This prevents accidental step-up when dragging mouse off canvas.
  if (mouseIsDown) cancelHoldDetection();
});

// Keyboard controls (keep for desktop)
document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'u') {
    climbStep();
  } else if (key === 'r') {
    resetGame();
  }
});

// Initialize game and responsive canvas
resizeCanvas();
// Seed initial blood at step 0 so the effect is visible immediately (if enabled)
if (ENABLE_BLOOD && BLOOD_PER_STEP > 0) spawnBloodAtStep(0);
console.log('Game ready!');