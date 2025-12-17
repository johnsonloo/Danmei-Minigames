# Copy root-level PNG assets from Python games to web game assets

# MDZS Game
Copy-Item "c:\Users\Asus\Desktop\python_fun\mdzs_game\lwj_char.png" -Destination "c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\mdzs\assets\lwj_char.png"
Copy-Item "c:\Users\Asus\Desktop\python_fun\mdzs_game\weapon_obj.png" -Destination "c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\mdzs\assets\weapon_obj.png"

# TGCF Game
Copy-Item "c:\Users\Asus\Desktop\python_fun\tgcf_game\score_sword.png" -Destination "c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\tgcf\assets\score_sword.png"
Copy-Item "c:\Users\Asus\Desktop\python_fun\tgcf_game\sword_object_resized.png" -Destination "c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\tgcf\assets\sword_object_resized.png"
Copy-Item "c:\Users\Asus\Desktop\python_fun\tgcf_game\baiwuxiang_resized.png" -Destination "c:\Users\Asus\Desktop\python_fun\danmei_minigame\games\tgcf\assets\baiwuxiang_resized.png"

Write-Host "Root-level PNG assets copied successfully!" -ForegroundColor Green
