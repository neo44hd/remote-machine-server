# 🎯 Desktop Shortcuts & Quick Access

This guide explains how to set up and use desktop shortcuts for the Warp Remote Client and SynOS.

## Quick Start

### macOS & Linux
```bash
bash scripts/setup-shortcuts.sh
```

### Windows
```powershell
powershell -ExecutionPolicy Bypass -File scripts/windows-shortcuts.ps1
```

---

## Features

### 📱 Desktop Shortcuts
Quickly access Warp Terminal and SynOS Hub directly from your desktop:
- **Warp Terminal** - Remote terminal access to SynOS
- **SynOS Hub** - SynOS Control Center 
- **Warp Models** - Models API dashboard

### ⌨️ Command-Line Tools
Fast access from terminal:

**macOS & Linux:**
```bash
# Start Warp Terminal
warp start
# or
synos warp

# Open SynOS Hub
synos open
# or
warp hub

# Check status
warp status
synos status

# View available models
warp models

# Control server
warp stop
```

**Windows:**
```cmd
# Start Warp Terminal
warp start

# Open SynOS Hub
synos open

# Check status
warp status
synos status

# View models
warp models

# Stop server
warp stop
```

### 📁 Menu Integration
- **macOS**: Spotlight search (Cmd+Space → search "Warp" or "SynOS")
- **Linux**: Application menu integration (search in Activities)
- **Windows**: Start Menu → Warp Remote Client

### ⚙️ Auto-Start (Optional)

**macOS:**
Auto-start is configured via `launchd`. To enable:
```bash
# Already installed by setup script
# Services auto-start on login by default
```

**Linux:**
Auto-start is configured via `systemd`. To enable:
```bash
# Already installed by setup script
# Enable with: systemctl --user enable warp-remote
```

**Windows:**
Configure via Task Scheduler (created by setup script):
1. Open Task Scheduler
2. Find "Warp Remote Client" in library
3. Enable the task for auto-start on login

---

## Installation Details

### What Gets Created

#### macOS
- 3 native .app applications in `~/Applications/Warp`
- Command-line tools in `/usr/local/bin/`: `warp`, `synos`
- Launchd plist files for auto-start
- Launchd agent for persistent service

#### Linux
- XDG desktop files in `~/.local/share/applications/`
- Command-line tools in `~/.local/bin/`: `warp`, `synos`
- Systemd user service files
- Application database registration

#### Windows
- Desktop shortcuts on Desktop
- Start Menu folder: `Warp Remote Client`
- Batch commands in `%PROGRAMFILES%\Warp Remote Client\bin\`
- Scheduled task for auto-start (optional)
- Uninstall script included

### Locations

**macOS:**
```
~/Applications/Warp/          # Native apps
/usr/local/bin/warp          # Command
/usr/local/bin/synos         # Command
~/Library/LaunchAgents/       # Auto-start config
```

**Linux:**
```
~/.local/share/applications/  # Desktop files
~/.local/bin/warp             # Command
~/.local/bin/synos            # Command
~/.config/systemd/user/       # Systemd services
```

**Windows:**
```
Desktop/                                      # Desktop shortcuts
Start Menu/Programs/Warp Remote Client/      # Start Menu folder
%PROGRAMFILES%\Warp Remote Client\bin\       # Commands
Task Scheduler\Microsoft\Windows\...         # Scheduled task
```

---

## Usage Examples

### Starting the Server

```bash
# Manual start
npm start

# Or use shortcut command (if installed)
warp start
```

Then access via:
- **Warp Terminal**: http://localhost:3333/warp-terminal
- **SynOS Hub**: http://localhost:18791
- **Models API**: http://localhost:3333/local-models
- **API Docs**: http://localhost:3333/api

### Checking Status

```bash
# Check all services
synos status

# Or individually
warp status          # Check Warp Remote Client
ollama ps            # Check Ollama (if installed)
```

### Managing Models

```bash
# View available models
warp models

# Access via API
curl http://localhost:3333/local-models/list
```

### Network Access

**Local network (if mDNS available):**
```bash
# Replace localhost with local hostname
http://synos.local:3333/warp-terminal
http://synos.local:18791
```

**Remote access (if tunneling configured):**
- Cloudflare Tunnel: Configure in SynOS Hub
- Tailscale: Configure in SynOS Hub networking

---

## Troubleshooting

### Command Not Found

**macOS/Linux:**
```bash
# Check if installation succeeded
ls /usr/local/bin/warp  # macOS
ls ~/.local/bin/warp    # Linux

# If missing, reinstall
bash scripts/setup-shortcuts.sh

# Add to PATH if needed
export PATH="/usr/local/bin:$PATH"
```

**Windows:**
```powershell
# Run setup again with admin privileges
powershell -ExecutionPolicy Bypass -File scripts/windows-shortcuts.ps1
```

### Shortcuts Not Appearing

**macOS:**
```bash
# Refresh Spotlight
mdutil -i on /
# Wait a moment and try searching again
```

**Linux:**
```bash
# Update desktop database
update-desktop-database ~/.local/share/applications/
# Try launcher again
```

**Windows:**
```powershell
# Restart Windows Explorer
Restart-Process -Name explorer
```

### Port Already in Use

If ports 3333, 18791, or 11434 are in use:

```bash
# Check what's using the port
# macOS/Linux
lsof -i :3333

# Windows (PowerShell)
Get-NetTcpConnection -LocalPort 3333
```

### Auto-Start Not Working

**macOS:**
```bash
# Check launchd status
launchctl list | grep warp

# Enable if needed
launchctl load ~/Library/LaunchAgents/dev.synos.warp.plist
```

**Linux:**
```bash
# Check systemd status
systemctl --user status warp-remote

# Enable if needed
systemctl --user enable warp-remote
systemctl --user start warp-remote
```

**Windows:**
1. Open Task Scheduler
2. Search for "Warp Remote Client"
3. Right-click and select "Enable"
4. Check "Run whether user is logged in"

---

## Uninstallation

### macOS & Linux

```bash
# Remove desktop shortcuts (optional)
rm -rf ~/Applications/Warp           # macOS
rm ~/.local/share/applications/warp* # Linux

# Remove commands
rm /usr/local/bin/warp   # macOS
rm ~/.local/bin/warp     # Linux

# Disable auto-start
launchctl unload ~/Library/LaunchAgents/*.plist              # macOS
systemctl --user disable warp-remote                        # Linux
```

### Windows

```powershell
# Run uninstall script
powershell -ExecutionPolicy Bypass -File "$env:PROGRAMFILES\Warp Remote Client\bin\Uninstall.ps1"

# Or manual removal:
# 1. Delete desktop shortcuts
# 2. Delete Start Menu folder
# 3. Unregister scheduled task in Task Scheduler
# 4. Remove PATH entry in Environment Variables
```

---

## Advanced Configuration

### Custom Endpoints

Edit command files to change default URLs:

**macOS:**
```bash
# Edit: /usr/local/bin/warp
# Change WARP_URL and HUB_URL variables
```

**Linux:**
```bash
# Edit: ~/.local/bin/warp
# Change WARP_URL and HUB_URL variables
```

**Windows:**
```batch
# Edit: %PROGRAMFILES%\Warp Remote Client\bin\warp.bat
# Change http://localhost:3333 URLs
```

### Network Configuration

For remote access, edit `.env`:

```bash
# Enable external access
WARP_HOST=0.0.0.0
WARP_CORS_ORIGIN=*

# Or use SynOS networking configuration
# See DEPLOYMENT_GUIDE.md for details
```

### Custom App Names

**macOS:**
```bash
# Rename apps before running setup
# Or edit created .app bundles manually
```

**Linux:**
```bash
# Edit .desktop files in ~/.local/share/applications/
# Update Name, Icon, and Exec fields
```

---

## Support

For issues or questions:

1. Check DEPLOYMENT_GUIDE.md for architecture details
2. Review server logs: `npm start` output
3. Check system logs:
   - **macOS**: `log stream --predicate 'process == "Warp"'`
   - **Linux**: `journalctl --user-unit warp-remote -f`
   - **Windows**: Event Viewer → Applications

---

## File Manifest

```
scripts/
  ├── setup-shortcuts.sh          # Unified installer (macOS/Linux)
  ├── macos-shortcuts.sh          # macOS setup script
  ├── linux-shortcuts.sh          # Linux setup script
  ├── windows-shortcuts.ps1       # Windows setup script
  └── README.md                   # This file

SHORTCUTS.md                       # This guide
ARCHITECTURE.md                    # Technical reference
DEPLOYMENT_GUIDE.md               # Deployment guide
```

---

**Created:** 2026-08-08  
**Version:** 1.0  
**Compatible with:** macOS 10.15+, Ubuntu 18.04+, Windows 10+
