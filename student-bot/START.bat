@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo === Student bot ===
echo Папка: %CD%
echo.

REM Ищем Python: py launcher, потом python, потом python3
set "PY="
where py >nul 2>&1 && set "PY=py -3"
if not defined PY where python >nul 2>&1 && set "PY=python"
if not defined PY where python3 >nul 2>&1 && set "PY=python3"

if not defined PY (
  echo [ОШИБКА] Python не найден.
  echo.
  echo 1^) Скачай Python 3.12: https://www.python.org/downloads/windows/
  echo 2^) При установке поставь галочку "Add python.exe to PATH"
  echo 3^) Закрой это окно и снова запусти START.bat
  echo.
  echo Также отключи заглушку Store:
  echo Параметры → Приложения → Доп. параметры приложений → Псевдонимы выполнения приложений
  echo Выключи "python.exe" и "python3.exe"
  echo.
  pause
  exit /b 1
)

echo Используем: %PY%
%PY% --version
echo.

if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    echo Создал .env из .env.example
  )
)

findstr /R /C:"^BOT_TOKEN=.\+" ".env" >nul 2>&1
if errorlevel 1 (
  echo [НУЖЕН ТОКЕН]
  echo Открою .env в блокноте — вставь токен от BotFather в BOT_TOKEN=...
  echo Сохрани файл и закрой блокнот.
  echo.
  notepad ".env"
)

echo Запускаю бота...
echo Окно нельзя закрывать, пока нужен бот.
echo.
%PY% bot.py
echo.
echo Бот остановился.
pause
