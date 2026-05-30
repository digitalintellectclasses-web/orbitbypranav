@echo off
echo ============================================
echo  Project Orbit - Firewall Helper
echo ============================================
echo.
echo This will allow your phone to connect.
echo.
echo When the UAC prompt appears, click YES.
echo.
echo ============================================
pause

:: Self-elevate
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Requesting administrator privileges...
  powershell Start-Process -FilePath "%~f0" -Verb RunAs
  exit /b
)

netsh advfirewall firewall add rule name="Orbit Server" dir=in action=allow protocol=TCP localport=4000
echo.
echo [OK] Firewall rule added for port 4000
echo.
echo Now access from your phone at:
echo   http://192.168.1.109:4000/staff
echo   http://192.168.1.109:4000/admin
echo.
pause
