@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."
echo ============================================
echo  团队日历 · 推送到 Git 仓库（云托管 Git 部署用）
echo ============================================
echo.
set /p REPO=请粘贴仓库地址（如 https://github.com/用户名/team-calendar.git ）：
if "%REPO%"=="" (echo 未输入地址，已退出。 & pause & exit /b 1)
echo.
echo 正在配置远程仓库并推送...
git remote remove origin 2>nul
git remote add origin %REPO%
git branch -M main
git add -A
git -c user.email="team-calendar@local" -c user.name="team-calendar" commit -m "chore: 更新网页端" 2>nul
echo.
echo >>> 接下来会要求登录：
echo     GitHub 用户名 + Personal Access Token（不是登录密码）
echo     Gitee / CODING 可直接用账号密码
echo.
git push -u origin main
echo.
echo ============================================
echo  推送结束。若显示 Everything up-to-date 说明已推好；
echo  若报错，把报错截图发我。
echo ============================================
pause
