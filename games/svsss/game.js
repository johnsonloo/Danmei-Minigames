// Shenjiu Cucumber Game - SVSSS
// Converted from Python/OpenCV to JavaScript/Canvas

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const instructionsEl = document.getElementById('instructions');

// Responsive canvas setup
let viewW, viewH;
let dpr = window.devicePixelRatio || 1;
let groundY;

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
    
    // Ground at 85% of height (leaving room for touch controls)
    groundY = viewH * 0.75;
    
    // Update character size based on screen
    updateSizes();
}

// Game constants (will be adjusted for screen size)
let gravity = 1;
let jumpPower = 15;
let moveSpeed = 5;

// Character dimensions
let charW = 60, charH = 80;
let foodW = 40, foodH = 40;

// Game state
let score = 0;
let character = {
    x: 100,
    y: 0,
    vy: 0,
    onGround: true,
    facing: 'right',
    nomTime: 0
};

let foods = [];
let nextSpawnTime = 0;
let assetsLoaded = false;

// Input state
const keys = {
    left: false,
    right: false,
    jump: false
};

// Swipe/drag input (mobile)
let dragActive = false;
let activeTouchId = null;
let dragX = null;
let swipeStartX = 0;
let swipeStartY = 0;
let swipeConsumedJump = false;
let jumpQueued = false;

// Load images
const characterImg = new Image();
const foodImg = new Image();
let loadedCount = 0;

function onAssetLoad() {
    loadedCount++;
    if (loadedCount >= 2) {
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
characterImg.src = 'assets/shenjiu.png';

foodImg.onload = onAssetLoad;
foodImg.onerror = () => { console.error('Failed to load food'); onAssetLoad(); };
foodImg.src = 'assets/cucumber.png';

function updateSizes() {
    // Scale character to screen
    charH = Math.min(80, viewH * 0.12);
    charW = charH * 0.75;
    
    // Scale food
    foodH = Math.min(40, viewH * 0.06);
    foodW = foodH;
    
    // Adjust physics for screen size
    gravity = viewH * 0.002;
    jumpPower = viewH * 0.028;
    moveSpeed = viewW * 0.008;
    
    // Update character position
    character.y = groundY - charH;
}

function spawnFoods() {
    foods = [];
    const count = 1 + Math.floor(Math.random() * 3);
    const maxJumpY = groundY - charH - (jumpPower * jumpPower / (2 * gravity));
    
    for (let i = 0; i < count; i++) {
        const fx = Math.random() * (viewW - foodW);
        const fy = maxJumpY + Math.random() * (groundY - foodH - maxJumpY);
        foods.push({
            x: fx,
            y: fy,
            active: true
        });
    }
    
    nextSpawnTime = performance.now() + 1000 + Math.random() * 3000;
}

function update() {
    const now = performance.now();
    
    // Handle input (drag has priority over buttons/keys)
    if (dragActive && dragX !== null) {
        const targetX = dragX - charW / 2;
        const prevX = character.x;
        character.x = targetX;
        if (character.x < prevX) character.facing = 'left';
        if (character.x > prevX) character.facing = 'right';
    } else {
        if (keys.left) {
            character.x -= moveSpeed;
            character.facing = 'left';
        }
        if (keys.right) {
            character.x += moveSpeed;
            character.facing = 'right';
        }
    }
    
    // Clamp position
    character.x = Math.max(0, Math.min(viewW - charW, character.x));
    
    // Jump (button/keyboard or swipe-up)
    if ((keys.jump || jumpQueued) && character.onGround) {
        character.vy = -jumpPower;
        character.onGround = false;
        jumpQueued = false;
    }
    
    // Gravity
    character.y += character.vy;
    character.vy += gravity;
    
    // Ground collision
    if (character.y + charH >= groundY) {
        character.y = groundY - charH;
        character.vy = 0;
        character.onGround = true;
    }
    
    // Spawn foods
    if (now >= nextSpawnTime) {
        spawnFoods();
    }
    
    // Collision detection
    const charCenterX = character.x + charW / 2;
    const charCenterY = character.y + charH / 2;
    
    for (let food of foods) {
        if (!food.active) continue;
        
        const foodCenterX = food.x + foodW / 2;
        const foodCenterY = food.y + foodH / 2;
        
        const dist = Math.sqrt(
            Math.pow(charCenterX - foodCenterX, 2) + 
            Math.pow(charCenterY - foodCenterY, 2)
        );
        
        if (dist < Math.max(charW, foodW) * 0.6) {
            food.active = false;
            score++;
            scoreDisplay.textContent = score;
            character.nomTime = now + 500;
        }
    }
}

function draw() {
    const now = performance.now();
    
    if (!assetsLoaded) {
        // Loading screen
        ctx.fillStyle = '#134e5e';
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Loading...', viewW / 2, viewH / 2);
        return;
    }
    
    // Clear canvas with gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, viewH);
    gradient.addColorStop(0, '#71b280');
    gradient.addColorStop(1, '#134e5e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, viewW, viewH);
    
    // Draw ground
    ctx.strokeStyle = '#2d5a3d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(viewW, groundY);
    ctx.stroke();
    
    // Draw grass effect
    ctx.fillStyle = '#2d5a3d';
    ctx.fillRect(0, groundY, viewW, viewH - groundY);
    
    // Draw foods
    for (let food of foods) {
        if (!food.active) continue;
        
        if (foodImg.complete && foodImg.naturalWidth > 0) {
            ctx.drawImage(foodImg, food.x, food.y, foodW, foodH);
        } else {
            // Fallback: green circle
            ctx.fillStyle = '#4ade80';
            ctx.beginPath();
            ctx.ellipse(food.x + foodW/2, food.y + foodH/2, foodW/2, foodH/2, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Draw character
    ctx.save();
    if (character.facing === 'left') {
        ctx.translate(character.x + charW, 0);
        ctx.scale(-1, 1);
        ctx.translate(-character.x, 0);
    }
    
    if (characterImg.complete && characterImg.naturalWidth > 0) {
        ctx.drawImage(characterImg, character.x, character.y, charW, charH);
    } else {
        // Fallback: colored rectangle
        ctx.fillStyle = '#71b280';
        ctx.fillRect(character.x, character.y, charW, charH);
    }
    ctx.restore();
    
    // Nom nom text
    if (now < character.nomTime) {
        ctx.save();
        ctx.font = 'bold 20px sans-serif';
        ctx.fillStyle = '#000';
        ctx.textAlign = 'center';
        ctx.fillText('nom nom', character.x + charW / 2, character.y - 10);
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
    if (key === ' ' || key === 'w' || key === 'arrowup') {
        keys.jump = true;
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') keys.left = false;
    if (key === 'd' || key === 'arrowright') keys.right = false;
    if (key === ' ' || key === 'w' || key === 'arrowup') keys.jump = false;
});

// Touch controls
const btnLeft = document.getElementById('btnLeft');
const btnRight = document.getElementById('btnRight');
const btnJump = document.getElementById('btnJump');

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
addTouchHandlers(btnJump, 'jump');

// Swipe/drag controls on the canvas:
// - Drag left/right to move
// - Swipe up to jump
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
    swipeStartX = pos.x;
    swipeStartY = pos.y;
    dragX = pos.x;
    dragActive = true;
    swipeConsumedJump = false;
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

    // Swipe-up jump detection
    const dy = swipeStartY - pos.y;
    const dx = pos.x - swipeStartX;
    const minSwipeUp = viewH * 0.10;
    const maxSideDrift = viewW * 0.12;
    if (!swipeConsumedJump && dy > minSwipeUp && Math.abs(dx) < maxSideDrift) {
        jumpQueued = true;
        swipeConsumedJump = true;
    }

    e.preventDefault();
}, { passive: false });

function endCanvasTouch(e) {
    if (!e.changedTouches) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchId) {
            dragActive = false;
            activeTouchId = null;
            dragX = null;
            swipeConsumedJump = false;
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
spawnFoods();
gameLoop();
