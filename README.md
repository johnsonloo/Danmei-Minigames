# Danmei Mini Games

A collection of web-based mini-games inspired by popular danmei novels (MXTX & Meatbun).

## 🎮 Games Included

1. **LWJ Piakk** (Mo Dao Zu Shi) - Click/tap game
2. **Shenjiu Cucumber** (Scum Villain's Self-Saving System) - Platformer
3. **Xie Lian Sword** (Heaven Official's Blessing) - Dodge game
4. **3799 Steps** (The Husky and His White Cat Shizun) - Climbing game

## 🚀 How to Run

### Option 1: Using Live Server (VS Code Extension)
1. Install "Live Server" extension in VS Code
2. Right-click `index.html`
3. Select "Open with Live Server"

### Option 2: Using Node.js
```bash
cd c:\Users\Asus\Desktop\python_fun\danmei_minigame
npx serve
```

### Option 3: Using Python
```bash
cd c:\Users\Asus\Desktop\python_fun\danmei_minigame
python -m http.server 8080
```

Then open your browser to `http://localhost:8080`

## 📱 Features

- **Responsive Design** - Works on desktop and mobile
- **Touch Controls** - On-screen buttons for mobile devices
- **Preserved Transparency** - All PNG assets maintain alpha channels
- **Back Navigation** - Each game has a back button to return to the landing page

## 📁 Project Structure

```
danmei_minigame/
├── index.html              # Landing page
├── styles/
│   ├── main.css           # Landing page styles
│   └── game-common.css    # Shared game styles
└── games/
    ├── mdzs/              # LWJ Piakk game
    ├── svsss/             # Shenjiu Cucumber game
    ├── tgcf/              # Xie Lian Sword game
    └── 3799steps/         # 3799 Steps game
```

## 🎨 Game Controls

### LWJ Piakk (MDZS)
- **Mouse/Touch**: Click or tap on Lan Wangji to hit him
- Weapon follows your cursor/finger

### Shenjiu Cucumber (SVSSS)
- **Keyboard**: A/D to move, Space to jump
- **Touch**: On-screen ◀ ▶ buttons to move, ⬆ to jump
- Collect cucumbers to increase score

### Xie Lian Sword (TGCF)
- **Keyboard**: A/D to move
- **Touch**: On-screen ◀ ▶ buttons to move
- Catch falling swords (it hurts!)

### 3799 Steps (2ha)
- **Mouse/Touch**: Click/tap to climb one step, hold to climb continuously
- **Keyboard**: U to climb, R to reset

## 🔧 Technical Details

- Pure JavaScript (no frameworks required)
- HTML5 Canvas for rendering
- Responsive canvas scaling with device pixel ratio
- Touch event handling for mobile support
- Asset preloading with fallback graphics

## 📝 Notes

- All games were converted from Python (OpenCV/Pygame) to web-based JavaScript
- PNG transparency is preserved using Canvas API
- Games scale responsively to any screen size
- Optimized for both desktop and mobile/touch devices

---

Fan-made games for entertainment purposes only. All characters belong to their respective creators.
