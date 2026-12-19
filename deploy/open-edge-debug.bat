@echo off
chcp 65001 >nul
echo ============================================
echo  以远程调试端口重新启动 Edge（供助手接管操作）
echo  注意：会关闭当前所有 Edge 窗口，请先保存内容
echo ============================================
echo.
taskkill /IM msedge.exe /F >nul 2>&1
timeout /t 2 >nul

set EDGE=
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" set EDGE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe
if exist "C:\Program Files\Microsoft\Edge\Application\msedge.exe" set EDGE=C:\Program Files\Microsoft\Edge\Application\msedge.exe

if "%EDGE%"=="" (
  echo [!] 没有在默认路径找到 Edge。
  echo     请手动打开 Edge 安装目录里的 msedge.exe，
  echo     在快捷方式「目标」末尾加空格和 --remote-debugging-port=9222 再运行。
  pause
  exit /b 1
)

echo 正在启动 Edge（端口 9222）...
start "" "%EDGE%" --remote-debugging-port=9222 "https://tcb.cloud.tencent.com/dev"
echo.
echo 完成。请切回 Edge 窗口，助手将在此窗口中操作。
timeout /t 3 >nul
