# Windows Desktop Shortcuts & App Launcher
# Creates desktop shortcuts for Warp Remote Client and SynOS
# Usage: powershell -ExecutionPolicy Bypass -File scripts/windows-shortcuts.ps1

Write-Host "🪟 Windows Desktop Shortcuts & App Setup" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host ""

# Define paths
$DesktopPath = [Environment]::GetFolderPath("Desktop")
$StartupPath = [Environment]::GetFolderPath("CommonStartup")
$AllUsersStartMenu = [Environment]::GetFolderPath("CommonStartMenu")

# Create directories if needed
if (!(Test-Path $DesktopPath)) { New-Item -ItemType Directory -Path $DesktopPath -Force | Out-Null }

Write-Host "1. Creating Warp Terminal Shortcut..." -ForegroundColor Blue

# Create Warp Terminal shortcut
$ShortcutPath = Join-Path $DesktopPath "Warp Terminal.lnk"
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "cmd.exe"
$Shortcut.Arguments = "/c start http://localhost:3333/warp-terminal"
$Shortcut.Description = "Remote terminal access to SynOS"
$Shortcut.IconLocation = "C:\Windows\System32\imageres.dll,6"
$Shortcut.Save()

Write-Host "✓ Warp Terminal shortcut created" -ForegroundColor Green

Write-Host "2. Creating SynOS Hub Shortcut..." -ForegroundColor Blue

# Create SynOS Hub shortcut
$ShortcutPath = Join-Path $DesktopPath "SynOS Hub.lnk"
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "cmd.exe"
$Shortcut.Arguments = "/c start http://localhost:18791"
$Shortcut.Description = "SynOS Control Center"
$Shortcut.IconLocation = "C:\Windows\System32\imageres.dll,72"
$Shortcut.Save()

Write-Host "✓ SynOS Hub shortcut created" -ForegroundColor Green

Write-Host "3. Creating Warp Models Shortcut..." -ForegroundColor Blue

# Create Warp Models shortcut
$ShortcutPath = Join-Path $DesktopPath "Warp Models.lnk"
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "cmd.exe"
$Shortcut.Arguments = "/c start http://localhost:3333/api"
$Shortcut.Description = "Warp Remote Client Models API"
$Shortcut.IconLocation = "C:\Windows\System32\imageres.dll,68"
$Shortcut.Save()

Write-Host "✓ Warp Models shortcut created" -ForegroundColor Green

Write-Host "4. Creating Command-Line Batch Files..." -ForegroundColor Blue

# Create batch files in Program Files
$BinPath = "$env:PROGRAMFILES\Warp Remote Client\bin"
if (!(Test-Path $BinPath)) { New-Item -ItemType Directory -Path $BinPath -Force | Out-Null }

# warp.bat
$WarpBat = @"
@echo off
REM Quick access to Warp Terminal

if "%1"=="start" (
    start http://localhost:3333/warp-terminal
) else if "%1"=="stop" (
    taskkill /F /IM node.exe 2>nul
    echo Warp Remote Client stopped
) else if "%1"=="status" (
    powershell -Command "if (Test-NetConnection -ComputerName localhost -Port 3333 -WarningAction SilentlyContinue | Select-Object -ExpandProperty TcpTestSucceeded) { Write-Host '✓ Warp Remote Client is running' } else { Write-Host '✗ Warp Remote Client is not running' }"
) else if "%1"=="models" (
    start http://localhost:3333/local-models
) else if "%1"=="hub" (
    start http://localhost:18791
) else (
    echo Usage: warp [start^|stop^|status^|models^|hub]
)
"@

Set-Content -Path "$BinPath\warp.bat" -Value $WarpBat -Encoding ASCII
Write-Host "✓ 'warp.bat' command created" -ForegroundColor Green

# synos.bat
$SynosBat = @"
@echo off
REM Quick access to SynOS Hub

if "%1"=="open" (
    start http://localhost:18791
) else if "%1"=="warp" (
    start http://localhost:3333/warp-terminal
) else if "%1"=="models" (
    start http://localhost:3333/local-models
) else if "%1"=="status" (
    powershell -Command "& {
        Write-Host 'SynOS Status:'
        Write-Host '  Hub: ' -NoNewline
        (Invoke-WebRequest -Uri 'http://localhost:18791/api/health' -TimeoutSec 2 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Content | ConvertFrom-Json).checks.litellm.status 2>nul || Write-Host 'unknown'
        Write-Host '  Ollama: ' -NoNewline
        if (Test-NetConnection -ComputerName localhost -Port 11434 -WarningAction SilentlyContinue | Select-Object -ExpandProperty TcpTestSucceeded) { Write-Host 'running' } else { Write-Host 'stopped' }
        Write-Host '  Warp: ' -NoNewline
        if (Test-NetConnection -ComputerName localhost -Port 3333 -WarningAction SilentlyContinue | Select-Object -ExpandProperty TcpTestSucceeded) { Write-Host 'running' } else { Write-Host 'stopped' }
    }"
) else (
    echo Usage: synos [open^|warp^|models^|status]
)
"@

Set-Content -Path "$BinPath\synos.bat" -Value $SynosBat -Encoding ASCII
Write-Host "✓ 'synos.bat' command created" -ForegroundColor Green

Write-Host "5. Adding to Windows PATH..." -ForegroundColor Blue

# Add to PATH (requires admin)
try {
    $CurrentPath = [Environment]::GetEnvironmentVariable("PATH", "User")
    if ($CurrentPath -notlike "*$BinPath*") {
        [Environment]::SetEnvironmentVariable("PATH", "$CurrentPath;$BinPath", "User")
        Write-Host "✓ Added to PATH" -ForegroundColor Green
    } else {
        Write-Host "✓ Already in PATH" -ForegroundColor Green
    }
} catch {
    Write-Host "⚠ Could not modify PATH (requires admin). Manual addition needed." -ForegroundColor Yellow
}

Write-Host "6. Creating Start Menu Shortcuts..." -ForegroundColor Blue

# Create Start Menu shortcuts folder
$StartMenuPath = Join-Path $AllUsersStartMenu "Warp Remote Client"
if (!(Test-Path $StartMenuPath)) { New-Item -ItemType Directory -Path $StartMenuPath -Force | Out-Null }

# Warp Terminal in Start Menu
$ShortcutPath = Join-Path $StartMenuPath "Warp Terminal.lnk"
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "cmd.exe"
$Shortcut.Arguments = "/c start http://localhost:3333/warp-terminal"
$Shortcut.Description = "Remote terminal access to SynOS"
$Shortcut.Save()

# SynOS Hub in Start Menu
$ShortcutPath = Join-Path $StartMenuPath "SynOS Hub.lnk"
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "cmd.exe"
$Shortcut.Arguments = "/c start http://localhost:18791"
$Shortcut.Description = "SynOS Control Center"
$Shortcut.Save()

Write-Host "✓ Start Menu shortcuts created" -ForegroundColor Green

Write-Host "7. Creating Windows Scheduled Task (Auto-Start)..." -ForegroundColor Blue

try {
    # Create scheduled task for auto-start
    $TaskAction = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c cd /d C:\path\to\remote-machine-server && npm start"
    $TaskTrigger = New-ScheduledTaskTrigger -AtLogOn
    $TaskSettings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunWithoutNetwork -MultipleInstances IgnoreNew
    
    Register-ScheduledTask -TaskName "Warp Remote Client" `
        -Action $TaskAction `
        -Trigger $TaskTrigger `
        -Settings $TaskSettings `
        -Description "Auto-start Warp Remote Client on login" `
        -Force | Out-Null
    
    Write-Host "✓ Scheduled task created" -ForegroundColor Green
} catch {
    Write-Host "⚠ Could not create scheduled task: $_" -ForegroundColor Yellow
}

Write-Host "8. Creating Uninstall Script..." -ForegroundColor Blue

# Create uninstall script
$UninstallScript = @"
# Uninstall Warp Remote Client shortcuts

# Remove desktop shortcuts
Remove-Item -Path "$DesktopPath\Warp Terminal.lnk" -Force -ErrorAction SilentlyContinue
Remove-Item -Path "$DesktopPath\SynOS Hub.lnk" -Force -ErrorAction SilentlyContinue
Remove-Item -Path "$DesktopPath\Warp Models.lnk" -Force -ErrorAction SilentlyContinue

# Remove Start Menu
Remove-Item -Path "$StartMenuPath" -Recurse -Force -ErrorAction SilentlyContinue

# Unregister scheduled task
Unregister-ScheduledTask -TaskName "Warp Remote Client" -Confirm:`$false -ErrorAction SilentlyContinue

# Remove PATH entry
`$CurrentPath = [Environment]::GetEnvironmentVariable("PATH", "User")
`$NewPath = `$CurrentPath -replace ";?$BinPath", ""
[Environment]::SetEnvironmentVariable("PATH", `$NewPath, "User")

Write-Host "✓ Uninstall complete"
"@

Set-Content -Path "$BinPath\Uninstall.ps1" -Value $UninstallScript
Write-Host "✓ Uninstall script created" -ForegroundColor Green

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "✓ Setup Complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""

Write-Host "📱 Desktop Shortcuts Created:" -ForegroundColor Cyan
Write-Host "  • Warp Terminal.lnk" -ForegroundColor White
Write-Host "  • SynOS Hub.lnk" -ForegroundColor White
Write-Host "  • Warp Models.lnk" -ForegroundColor White
Write-Host ""

Write-Host "📁 Location:" -ForegroundColor Cyan
Write-Host "  Desktop: $DesktopPath" -ForegroundColor White
Write-Host "  Start Menu: $StartMenuPath" -ForegroundColor White
Write-Host "  Commands: $BinPath" -ForegroundColor White
Write-Host ""

Write-Host "⌨️  Command-Line Shortcuts:" -ForegroundColor Cyan
Write-Host "  • warp start              - Open Warp Terminal" -ForegroundColor White
Write-Host "  • warp stop               - Stop Warp Remote Client" -ForegroundColor White
Write-Host "  • warp status             - Check status" -ForegroundColor White
Write-Host "  • warp models             - Open Models API" -ForegroundColor White
Write-Host "  • synos open              - Open SynOS Hub" -ForegroundColor White
Write-Host "  • synos warp              - Open Warp Terminal" -ForegroundColor White
Write-Host "  • synos status            - System status" -ForegroundColor White
Write-Host ""

Write-Host "🔧 Auto-Start (Scheduled Task):" -ForegroundColor Cyan
Write-Host "  Status: Enable from Task Scheduler" -ForegroundColor White
Write-Host "  Task Name: Warp Remote Client" -ForegroundColor White
Write-Host ""

Write-Host "💡 Quick Start:" -ForegroundColor Cyan
Write-Host "  1. Double-click desktop shortcuts" -ForegroundColor White
Write-Host "  2. Or use: warp start / synos open" -ForegroundColor White
Write-Host "  3. Or open Start Menu > Warp Remote Client" -ForegroundColor White
Write-Host ""

Write-Host "🗑️  Uninstall:" -ForegroundColor Cyan
Write-Host "  Run: powershell -ExecutionPolicy Bypass -File '$BinPath\Uninstall.ps1'" -ForegroundColor White
Write-Host ""
