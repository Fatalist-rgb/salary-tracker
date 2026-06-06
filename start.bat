@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === Подсчёт ЗП ===
echo Запускаю сервер. Подожди, пока появится "Ready in...",
echo затем открой в браузере: http://localhost:3000
echo.
echo Чтобы остановить — закрой это окно.
echo.
if not exist node_modules (
  echo Первый запуск: устанавливаю зависимости...
  call npm install
  if errorlevel 1 (
    echo Ошибка установки пакетов. Проверь интернет и попробуй снова.
    pause
    exit /b 1
  )
)
call npm run dev
pause
