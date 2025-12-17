// LWJ Piakk Game - MDZS
// Converted from Python/OpenCV to JavaScript/Canvas

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hitCountDisplay = document.getElementById('hitCount');
const instructionsEl = document.getElementById('instructions');

// Responsive canvas setup
let viewW, viewH;
let dpr = window.devicePixelRatio || 1;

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
    
    // Recalculate character position
    updateCharacterPosition();
    draw();
}

// Game state
let hitCount = 0;
let showText = false;
let textPos = { x: 0, y: 0 };
let lastHitTime = 0;
let mouseX = 0, mouseY = 0;
let assetsLoaded = false;
let bgLoaded = false;

// Character dimensions (will be scaled)
let charW = 200, charH = 300;
let weaponW = 80, weaponH = 80;
let charPos = { x: 0, y: 0 };

// Load images
const characterImg = new Image();
const weaponImg = new Image();
const bgImg = new Image();
let loadedCount = 0;

function onAssetLoad() {
    loadedCount++;
    if (loadedCount >= 2) { // character and weapon are required
        assetsLoaded = true;
        updateCharacterPosition();
        draw();
        
        // Hide instructions after 3 seconds
        setTimeout(() => {
            instructionsEl.classList.add('hidden');
        }, 3000);
    }
}

characterImg.onload = function() {
    charW = characterImg.width;
    charH = characterImg.height;
    onAssetLoad();
};
characterImg.onerror = () => { console.error('Failed to load character'); onAssetLoad(); };
characterImg.src = 'assets/lwj_char.png';

weaponImg.onload = function() {
    // Scale weapon to reasonable size
    const scale = 80 / Math.max(weaponImg.width, weaponImg.height);
    weaponW = weaponImg.width * scale;
    weaponH = weaponImg.height * scale;
    onAssetLoad();
};
weaponImg.onerror = () => { console.error('Failed to load weapon'); onAssetLoad(); };
weaponImg.src = 'assets/weapon_obj.png';

// Try to load background - the Python version uses 'background.png'
bgImg.onload = () => { 
    bgLoaded = true;
    console.log('Background loaded successfully');
    draw(); 
};
bgImg.onerror = () => { 
    console.log('Background not found, using gradient fallback');
    bgLoaded = false;
};
bgImg.src = 'assets/background.png';

function updateCharacterPosition() {
    // Scale character to fit screen nicely
    const maxCharH = viewH * 0.5;
    const maxCharW = viewW * 0.4;
    const scale = Math.min(maxCharH / charH, maxCharW / charW, 1);
    charW = characterImg.width * scale;
    charH = characterImg.height * scale;
    
    // Position character in center-bottom area
    charPos.x = (viewW - charW) / 2;
    charPos.y = viewH - charH - viewH * 0.1;
}

function draw() {
    if (!assetsLoaded) {
        // Loading screen
        ctx.fillStyle = '#1e3c72';
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Loading...', viewW / 2, viewH / 2);
        return;
    }
    
    // Clear canvas and draw background
    if (bgLoaded && bgImg.complete && bgImg.naturalWidth > 0) {
        // Draw background image to fill screen
        ctx.drawImage(bgImg, 0, 0, viewW, viewH);
    } else {
        // Fallback gradient background
        const gradient = ctx.createLinearGradient(0, 0, viewW, viewH);
        gradient.addColorStop(0, '#1e3c72');
        gradient.addColorStop(1, '#2a5298');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, viewW, viewH);
    }
    
    // Calculate shake effect
    const now = performance.now() / 1000;
    const elapsed = now - lastHitTime;
    let shakeX = 0, shakeY = 0;
    
    if (elapsed > 0.1 && elapsed < 0.6) {
        shakeX = 5 * Math.sin(elapsed * 50);
        shakeY = 5 * Math.cos(elapsed * 50);
    }
    
    // Draw character with shake
    if (characterImg.complete && characterImg.naturalWidth > 0) {
        ctx.drawImage(characterImg, 
            charPos.x + shakeX, 
            charPos.y + shakeY, 
            charW, charH);
    } else {
        // Fallback rectangle
        ctx.fillStyle = '#4a90d9';
        ctx.fillRect(charPos.x + shakeX, charPos.y + shakeY, charW, charH);
    }
    
    // Draw weapon following mouse/touch
    if (weaponImg.complete && weaponImg.naturalWidth > 0) {
        ctx.drawImage(weaponImg, 
            mouseX - weaponW / 2, 
            mouseY - weaponH / 2, 
            weaponW, weaponH);
    } else {
        // Fallback weapon circle
        ctx.fillStyle = '#ffd93d';
        ctx.beginPath();
        ctx.arc(mouseX, mouseY, 30, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Show "piakkk" text
    if (showText && elapsed < 0.5) {
        ctx.save();
        ctx.font = 'bold 32px sans-serif';
        ctx.fillStyle = '#ffff00';
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;
        ctx.textAlign = 'center';
        ctx.strokeText('piakkk!', textPos.x, textPos.y);
        ctx.fillText('piakkk!', textPos.x, textPos.y);
        ctx.restore();
    } else if (elapsed >= 0.5) {
        showText = false;
    }
}

function checkHit(x, y) {
    // Check if click/tap is within character bounds
    if (x >= charPos.x && x <= charPos.x + charW &&
        y >= charPos.y && y <= charPos.y + charH) {
        hitCount++;
        hitCountDisplay.textContent = hitCount;
        showText = true;
        textPos = { x: x, y: y - 20 };
        lastHitTime = performance.now() / 1000;
        return true;
    }
    return false;
}

// Mouse events
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
    draw();
});

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    checkHit(x, y);
    draw();
});

// Touch events
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    mouseX = touch.clientX - rect.left;
    mouseY = touch.clientY - rect.top;
    draw();
}, { passive: false });

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    mouseX = touch.clientX - rect.left;
    mouseY = touch.clientY - rect.top;
    checkHit(mouseX, mouseY);
    draw();
}, { passive: false });

// Handle resize
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);

// Game loop for smooth animation
function gameLoop() {
    draw();
    requestAnimationFrame(gameLoop);
}

// Initialize
resizeCanvas();
gameLoop();
