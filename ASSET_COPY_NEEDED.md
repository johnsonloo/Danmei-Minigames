# Asset Copy Instructions

## Files to Copy from Root Level (NOT from /source)

### MDZS Game
From: `c:\Users\Asus\Desktop\python_fun\mdzs_game\`
To: `c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\mdzs\assets\`

Files needed:
- ✅ background.png (already copied)
- ❌ lwj_char.png (NEEDS COPYING)
- ❌ weapon_obj.png (NEEDS COPYING)

Current files in /source (DO NOT USE):
- lwj.png
- weapon.png

### SVSSS Game  
From: `c:\Users\Asus\Desktop\python_fun\svsss_game\`
To: `c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\svsss\assets\`

Files needed:
- ✅ shenjiu.png (already copied)
- ✅ cucumber.png (already copied)

### TGCF Game
From: `c:\Users\Asus\Desktop\python_fun\tgcf_game\`
To: `c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\tgcf\assets\`

Files needed:
- ✅ xielian.png (already copied)
- ❌ score_sword.png (NEEDS COPYING)
- ❌ sword_object_resized.png (NEEDS COPYING)  
- ❌ baiwuxiang_resized.png (NEEDS COPYING)

Current files in /source (DO NOT USE):
- baiwuxiang.png
- sword.png

## How to Copy

Run the PowerShell script:
```powershell
cd c:\Users\Asus\Desktop\python_fun\danmei_minigame
.\copy_assets.ps1
```

Or manually copy each file using File Explorer or PowerShell commands.

## JavaScript Files Updated

✅ `games/mdzs/game.js` - Updated to use lwj_char.png and weapon_obj.png
✅ `games/tgcf/game.js` - Updated to use score_sword.png and sword_object_resized.png
✅ `games/tgcf/index.html` - Updated img src to baiwuxiang_resized.png
