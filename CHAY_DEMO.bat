@echo off
rem Nhay dup de chay SpaceMotion: tu cai thu vien lan dau, bat server va mo trinh duyet.
setlocal
title SpaceMotion
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua co Node.js. Cai ban LTS tai https://nodejs.org roi chay lai file nay.
  pause
  exit /b 1
)

if not exist "node_modules\vite\package.json" (
  echo Lan dau chay: dang cai thu vien, can co mang...
  call npm install
  if errorlevel 1 (
    echo [LOI] Cai thu vien that bai. Kiem tra mang roi chay lai.
    pause
    exit /b 1
  )
)

rem Uu tien Chrome vi dieu khien bang giong noi can Chrome hoac Edge.
if not defined BROWSER (
  reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>nul && set "BROWSER=chrome"
)

rem Server da bat san thi chi mo them trang, khong chay ban thu hai.
curl.exe -s -m 3 http://127.0.0.1:5173/ 2>nul | findstr /c:"SpaceMotion" >nul
if not errorlevel 1 (
  echo SpaceMotion dang chay san, mo trinh duyet...
  if defined BROWSER (start "" "%BROWSER%" http://127.0.0.1:5173/) else (start "" http://127.0.0.1:5173/)
  exit /b 0
)

echo Dang bat SpaceMotion. Giu cua so nay mo khi demo, dong cua so hoac nhan Ctrl+C de tat.
call npm run dev -- --open
if errorlevel 1 pause
