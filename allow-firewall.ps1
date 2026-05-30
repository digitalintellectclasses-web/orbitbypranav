# Orbit Firewall Helper
# Run this to allow your phone to connect

$ruleName = "Orbit Server"
$port = 4000

$existing = netsh advfirewall firewall show rule name="$ruleName" 2>$null
if ($LASTEXITCODE -eq 0) {
  Write-Host "Rule already exists." -ForegroundColor Green
  exit
}

# Re-launch as admin if not already
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host "Requesting admin privileges..." -ForegroundColor Yellow
  Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  exit
}

# Add rule
netsh advfirewall firewall add rule name="$ruleName" dir=in action=allow protocol=TCP localport=$port
Write-Host "[OK] Firewall rule added for port $port" -ForegroundColor Green

# Show IP
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch "Loopback|Virtual|Bluetooth" } | Select-Object -First 1).IPAddress
Write-Host "Access from your phone at: http://$($ip):$port/staff" -ForegroundColor Cyan
Write-Host "Admin dashboard at:      http://$($ip):$port/admin" -ForegroundColor Cyan

Start-Sleep -Seconds 3
