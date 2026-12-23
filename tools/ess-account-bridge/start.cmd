@echo off
cd /d "%~dp0"
if not defined GOOGLE_APPLICATION_CREDENTIALS set /p "GOOGLE_APPLICATION_CREDENTIALS=Full path to your private Firebase service account JSON file: "
if not exist "%GOOGLE_APPLICATION_CREDENTIALS%" (
  echo Credentials file not found.
  exit /b 1
)
if not exist node_modules\firebase-admin (
  call npm install --omit=dev
  if errorlevel 1 exit /b 1
)
call npm start
exit /b %errorlevel%
