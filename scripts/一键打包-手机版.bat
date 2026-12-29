@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo ============================================
echo   办公小管家 - 重新打包 手机版 apk
echo ============================================
where bash >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 bash，请安装 Git for Windows 后重试。
  pause
  exit /b 1
)
if "%ANDROID_SDK_ROOT%"=="" set ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk
echo Android SDK: %ANDROID_SDK_ROOT%
bash scripts/build-apk.sh
echo.
pause
