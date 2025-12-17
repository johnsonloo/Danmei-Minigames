// Xie Lian Sword Game - TGCF
// Converted from Python/OpenCV to JavaScript/Canvas

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const instructionsEl = document.getElementById('instructions');

// Responsive canvas setup
let viewW, viewH;
let dpr = window.devicePixelRatio || 1;

// Game constants
const TOP_OFFSET = 60;
const BOTTOM_OFFSET = 150; // Room for touch controls

function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = viewW * dpr;
    canvas.height = viewH * dpr;
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    
    updateSizes();
}

// Sizes (will be scaled)
let charW = 60, charH = 90;
let objW = 40, objH = 60;
let moveStep = 10;

// Game state
let score = 0;
let charX = 0;
let charY = 0;
let fallingObjects = [];
let textTimer = 0;
let assetsLoaded = false;

// Input state
const keys = {
    left: false,
    right: false
};

// Swipe/drag input (mobile)
let dragActive = false;
let activeTouchId = null;
let dragX = null;

// Load images
const characterImg = new Image();
const objectImg = new Image();
const scoreIconImg = new Image();
const topRightImg = new Image();
let loadedCount = 0;

function onAssetLoad() {
    loadedCount++;
    if (loadedCount >= 2) { // character and object are required
        assetsLoaded = true;
        updateSizes();
        
        // Hide instructions after 4 seconds
        setTimeout(() => {
            instructionsEl.classList.add('hidden');
        }, 4000);
    }
}

characterImg.onload = onAssetLoad;
characterImg.onerror = () => { console.error('Failed to load character'); onAssetLoad(); };
characterImg.src = 'assets/xielian.png';

objectImg.onload = onAssetLoad;
objectImg.onerror = () => { console.error('Failed to load object'); onAssetLoad(); };
objectImg.src = 'assets/sword_object_resized.png';

// Optional icons
scoreIconImg.src = 'assets/score_sword.png';
topRightImg.src = 'assets/baiwuxiang_resized.png';

function updateSizes() {
    // Scale character to screen
    charH = Math.min(90, viewH * 0.12);
    charW = charH * 0.67;
    
    // Scale objects
    objH = Math.min(60, viewH * 0.08);
    objW = objH * 0.67;
    
    // Move speed based on screen width
    moveStep = viewW * 0.012;
    
    // Position character at bottom
    charX = (viewW - charW) / 2;
    charY = viewH - BOTTOM_OFFSET - charH;
}

function spawnObject() {
    const x = Math.random() * (viewW - objW);
    const speed = 2 + Math.random() * 4;
    fallingObjects.push({
        x: x,
        y: TOP_OFFSET,
        speed: speed
    });
}

function update() {
    const now = performance.now();
    
    // Handle input (drag has priority over buttons/keys)
    if (dragActive && dragX !== null) {
        charX = Math.max(0, Math.min(viewW - charW, dragX - charW / 2));
    } else {
        if (keys.left) {
            charX = Math.max(0, charX - moveStep);
        }
        if (keys.right) {
            charX = Math.min(viewW - charW, charX + moveStep);
        }
    }
    
    // Spawn new objects randomly
    if (Math.random() < 0.03) {
        spawnObject();
    }
    
    // Update falling objects
    for (let i = fallingObjects.length - 1; i >= 0; i--) {
        const obj = fallingObjects[i];
        obj.y += obj.speed;
        
        // Collision detection (AABB)
        if (charX < obj.x + objW &&
            charX + charW > obj.x &&
            charY < obj.y + objH &&
            charY + charH > obj.y) {
            // Hit!
            fallingObjects.splice(i, 1);
            score++;
            scoreDisplay.textContent = score;
            textTimer = now + 1500;
            continue;
        }
        
        // Remove if off screen
        if (obj.y > viewH) {
            fallingObjects.splice(i, 1);
        }
    }
}

function draw() {
    const now = performance.now();
    
    if (!assetsLoaded) {
        // Loading screen
        ctx.fillStyle = '#4a00e0';
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Loading...', viewW / 2, viewH / 2);
        return;
    }
    
    // Clear canvas with gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, viewH);
    gradient.addColorStop(0, '#8e2de2');
    gradient.addColorStop(1, '#4a00e0');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, viewW, viewH);
    
    // Draw falling objects
    for (let obj of fallingObjects) {
        if (objectImg.complete && objectImg.naturalWidth > 0) {
            ctx.drawImage(objectImg, obj.x, obj.y, objW, objH);
        } else {
            // Fallback: silver rectangle
            ctx.fillStyle = '#c0c0c0';
            ctx.fillRect(obj.x, obj.y, objW, objH);
        }
    }
    
    // Draw character
    if (characterImg.complete && characterImg.naturalWidth > 0) {
        ctx.drawImage(characterImg, charX, charY, charW, charH);
    } else {
        // Fallback: colored rectangle
        ctx.fillStyle = '#fff';
        ctx.fillRect(charX, charY, charW, charH);
    }
    
    // "It hurts!" text
    if (now < textTimer) {
        ctx.save();
        ctx.font = 'bold 20px sans-serif';
        ctx.fillStyle = '#ff0000';
        ctx.textAlign = 'left';
        ctx.fillText('it hurts!', charX + charW + 10, charY + 30);
        ctx.restore();
    }
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Keyboard controls
document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') keys.left = true;
    if (key === 'd' || key === 'arrowright') keys.right = true;
});

document.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') keys.left = false;
    if (key === 'd' || key === 'arrowright') keys.right = false;
});

// Touch controls
const btnLeft = document.getElementById('btnLeft');
const btnRight = document.getElementById('btnRight');

function addTouchHandlers(btn, key) {
    btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        keys[key] = true;
        btn.classList.add('active');
    }, { passive: false });
    
    btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        keys[key] = false;
        btn.classList.remove('active');
    }, { passive: false });
    
    btn.addEventListener('touchcancel', (e) => {
        keys[key] = false;
        btn.classList.remove('active');
    });
    
    // Mouse fallback for testing
    btn.addEventListener('mousedown', () => {
        keys[key] = true;
        btn.classList.add('active');
    });
    
    btn.addEventListener('mouseup', () => {
        keys[key] = false;
        btn.classList.remove('active');
    });
    
    btn.addEventListener('mouseleave', () => {
        keys[key] = false;
        btn.classList.remove('active');
    });
}

addTouchHandlers(btnLeft, 'left');
addTouchHandlers(btnRight, 'right');

// Swipe/drag controls on the canvas: drag left/right to move
function getCanvasTouchPos(touch) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
    };
}

canvas.addEventListener('touchstart', (e) => {
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const touch = e.changedTouches[0];
    activeTouchId = touch.identifier;
    const pos = getCanvasTouchPos(touch);
    dragX = pos.x;
    dragActive = true;
    e.preventDefault();
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
    if (!dragActive || activeTouchId === null) return;
    const touches = e.changedTouches;
    if (!touches) return;

    let relevantTouch = null;
    for (let i = 0; i < touches.length; i++) {
        if (touches[i].identifier === activeTouchId) {
            relevantTouch = touches[i];
            break;
        }
    }
    if (!relevantTouch) return;

    const pos = getCanvasTouchPos(relevantTouch);
    dragX = pos.x;
    e.preventDefault();
}, { passive: false });

function endCanvasTouch(e) {
    if (!e.changedTouches) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchId) {
            dragActive = false;
            activeTouchId = null;
            dragX = null;
            break;
        }
    }
}

canvas.addEventListener('touchend', endCanvasTouch, { passive: true });
canvas.addEventListener('touchcancel', endCanvasTouch, { passive: true });

// Prevent context menu on touch controls
document.querySelectorAll('.touch-btn').forEach(btn => {
    btn.addEventListener('contextmenu', e => e.preventDefault());
});

// Handle resize
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);

// Initialize
resizeCanvas();
gameLoop();
