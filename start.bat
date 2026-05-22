@echo off
chcp 65001 >nul
set PATH=%USERPROFILE%\nodejs\node-v22.15.1-win-x64;%PATH%

echo ================================
echo   小红书AI助手 - XHS AI
echo ================================
echo.

cd /d "%~dp0"

if not exist "data\xhs.db" (
    echo [1/3] 初始化数据库...
    cd server
    node seed.js
    cd ..
)

echo [2/3] 已就绪
echo [3/3] 启动服务...
echo.
echo 打开浏览器访问: http://localhost:3000
echo 按 Ctrl+C 停止服务
echo ================================
echo.

cd server
node index.js
pause
