#!/bin/bash
# macOS Desktop Shortcuts & App Launcher
# Creates native macOS apps and desktop shortcuts for Warp Remote Client and SynOS
# Usage: bash scripts/macos-shortcuts.sh

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
APPS_DIR="$HOME/Applications"
DESKTOP_DIR="$HOME/Desktop"

echo "🍎 macOS Desktop Shortcuts & App Setup"
echo "======================================"
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# ============================================================================
# 1. Create Warp Terminal App
# ============================================================================

echo -e "${BLUE}1. Creating Warp Terminal App...${NC}"

WARP_APP="$APPS_DIR/Warp Terminal.app"
mkdir -p "$WARP_APP/Contents/MacOS"
mkdir -p "$WARP_APP/Contents/Resources"

# Create launch script
cat > "$WARP_APP/Contents/MacOS/Warp Terminal" << 'EOF'
#!/bin/bash
# Warp Terminal macOS App Launcher

# Find available local URL
if ping -c 1 synos.local &>/dev/null 2>&1; then
    URL="https://synos.local:3333/warp-terminal"
elif [ -n "$HUB_IP" ]; then
    URL="http://$HUB_IP:3333/warp-terminal"
else
    URL="http://localhost:3333/warp-terminal"
fi

# Open in default browser
open "$URL"
EOF

chmod +x "$WARP_APP/Contents/MacOS/Warp Terminal"

# Create Info.plist
cat > "$WARP_APP/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleExecutable</key>
	<string>Warp Terminal</string>
	<key>CFBundleIdentifier</key>
	<string>com.synos.warp-terminal</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>Warp Terminal</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>1.0</string>
	<key>CFBundleVersion</key>
	<string>1</string>
	<key>LSMinimumSystemVersion</key>
	<string>10.12</string>
	<key>NSAppTransportSecurity</key>
	<dict>
		<key>NSAllowsArbitraryLoads</key>
		<true/>
		<key>NSAllowsArbitraryLoadsInWebContent</key>
		<true/>
	</dict>
	<key>NSPrincipalClass</key>
	<string>NSApplication</string>
</dict>
</plist>
EOF

echo -e "${GREEN}✓ Warp Terminal app created${NC}"

# ============================================================================
# 2. Create SynOS Hub App
# ============================================================================

echo -e "${BLUE}2. Creating SynOS Hub App...${NC}"

SYNOS_APP="$APPS_DIR/SynOS Hub.app"
mkdir -p "$SYNOS_APP/Contents/MacOS"
mkdir -p "$SYNOS_APP/Contents/Resources"

# Create launch script
cat > "$SYNOS_APP/Contents/MacOS/SynOS Hub" << 'EOF'
#!/bin/bash
# SynOS Hub macOS App Launcher

# Find available URL
if ping -c 1 synos.local &>/dev/null 2>&1; then
    URL="https://synos.local:18791"
elif [ -n "$HUB_IP" ]; then
    URL="http://$HUB_IP:18791"
else
    URL="http://localhost:18791"
fi

# Open in default browser
open "$URL"
EOF

chmod +x "$SYNOS_APP/Contents/MacOS/SynOS Hub"

# Create Info.plist
cat > "$SYNOS_APP/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleExecutable</key>
	<string>SynOS Hub</string>
	<key>CFBundleIdentifier</key>
	<string>com.synos.hub</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>SynOS Hub</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>1.0</string>
	<key>CFBundleVersion</key>
	<string>1</string>
	<key>LSMinimumSystemVersion</key>
	<string>10.12</string>
	<key>NSAppTransportSecurity</key>
	<dict>
		<key>NSAllowsArbitraryLoads</key>
		<true/>
		<key>NSAllowsArbitraryLoadsInWebContent</key>
		<true/>
	</dict>
	<key>NSPrincipalClass</key>
	<string>NSApplication</string>
</dict>
</plist>
EOF

echo -e "${GREEN}✓ SynOS Hub app created${NC}"

# ============================================================================
# 3. Create Warp Models Explorer App
# ============================================================================

echo -e "${BLUE}3. Creating Warp Models Explorer App...${NC}"

MODELS_APP="$APPS_DIR/Warp Models.app"
mkdir -p "$MODELS_APP/Contents/MacOS"
mkdir -p "$MODELS_APP/Contents/Resources"

cat > "$MODELS_APP/Contents/MacOS/Warp Models" << 'EOF'
#!/bin/bash
# Warp Models Explorer - REST API Client

# Determine base URL
if ping -c 1 synos.local &>/dev/null 2>&1; then
    BASE_URL="https://synos.local:3333"
elif [ -n "$HUB_IP" ]; then
    BASE_URL="http://$HUB_IP:3333"
else
    BASE_URL="http://localhost:3333"
fi

# Open models API endpoint
open "$BASE_URL/api"
EOF

chmod +x "$MODELS_APP/Contents/MacOS/Warp Models"

cat > "$MODELS_APP/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleExecutable</key>
	<string>Warp Models</string>
	<key>CFBundleIdentifier</key>
	<string>com.synos.warp-models</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>Warp Models</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>1.0</string>
	<key>CFBundleVersion</key>
	<string>1</string>
	<key>LSMinimumSystemVersion</key>
	<string>10.12</string>
	<key>NSAppTransportSecurity</key>
	<dict>
		<key>NSAllowsArbitraryLoads</key>
		<true/>
	</dict>
	<key>NSPrincipalClass</key>
	<string>NSApplication</string>
</dict>
</plist>
EOF

echo -e "${GREEN}✓ Warp Models Explorer app created${NC}"

# ============================================================================
# 4. Create Desktop Aliases/Shortcuts
# ============================================================================

echo -e "${BLUE}4. Creating Desktop Shortcuts...${NC}"

# Warp Terminal shortcut
ln -sf "$WARP_APP" "$DESKTOP_DIR/Warp Terminal.app" 2>/dev/null || true
echo -e "${GREEN}✓ Warp Terminal shortcut created${NC}"

# SynOS Hub shortcut
ln -sf "$SYNOS_APP" "$DESKTOP_DIR/SynOS Hub.app" 2>/dev/null || true
echo -e "${GREEN}✓ SynOS Hub shortcut created${NC}"

# Models Explorer shortcut
ln -sf "$MODELS_APP" "$DESKTOP_DIR/Warp Models.app" 2>/dev/null || true
echo -e "${GREEN}✓ Warp Models shortcut created${NC}"

# ============================================================================
# 5. Create Quick Launch Scripts
# ============================================================================

echo -e "${BLUE}5. Creating Quick Launch Scripts...${NC}"

# Start Warp Remote Client
cat > "$HOME/Library/Scripts/Start Warp.command" << 'EOF'
#!/bin/bash
cd /Users/davidnows/remote-machine-server
npm start
EOF

chmod +x "$HOME/Library/Scripts/Start Warp.command"
echo -e "${GREEN}✓ Start Warp script created${NC}"

# Stop Warp Remote Client
cat > "$HOME/Library/Scripts/Stop Warp.command" << 'EOF'
#!/bin/bash
pkill -f "node.*src/index.js"
echo "✓ Warp Remote Client stopped"
sleep 2
EOF

chmod +x "$HOME/Library/Scripts/Stop Warp.command"
echo -e "${GREEN}✓ Stop Warp script created${NC}"

# ============================================================================
# 6. Create Launchd Plist for Auto-Start
# ============================================================================

echo -e "${BLUE}6. Creating Auto-Start Configuration...${NC}"

cat > "$HOME/Library/LaunchAgents/com.synos.warp-client.plist" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>com.synos.warp-client</string>
	<key>Program</key>
	<string>$HOME/Library/Scripts/Start Warp.command</string>
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<true/>
	<key>StandardOutPath</key>
	<string>$HOME/Library/Logs/warp-client.log</string>
	<key>StandardErrorPath</key>
	<string>$HOME/Library/Logs/warp-client-error.log</string>
	<key>WorkingDirectory</key>
	<string>$HOME/remote-machine-server</string>
	<key>EnvironmentVariables</key>
	<dict>
		<key>PATH</key>
		<string>/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
		<key>NODE_ENV</key>
		<string>production</string>
	</dict>
</dict>
</plist>
EOF

echo -e "${GREEN}✓ Auto-start configuration created${NC}"

# ============================================================================
# 7. Create Spotlight Shortcuts
# ============================================================================

echo -e "${BLUE}7. Registering with Spotlight...${NC}"

# Update Spotlight index
mdimport "$WARP_APP" 2>/dev/null || true
mdimport "$SYNOS_APP" 2>/dev/null || true
mdimport "$MODELS_APP" 2>/dev/null || true

echo -e "${GREEN}✓ Apps registered with Spotlight${NC}"

# ============================================================================
# 8. Create Command-Line Shortcuts
# ============================================================================

echo -e "${BLUE}8. Creating Command-Line Shortcuts...${NC}"

# Create /usr/local/bin shortcuts
mkdir -p /usr/local/bin

# warp command
cat > /usr/local/bin/warp << 'EOF'
#!/bin/bash
# Quick access to Warp Terminal

case "$1" in
    start)
        open -a "Warp Terminal"
        ;;
    stop)
        pkill -f "node.*src/index.js"
        echo "Warp Remote Client stopped"
        ;;
    status)
        if curl -s http://localhost:3333/health &>/dev/null; then
            echo "✓ Warp Remote Client is running"
        else
            echo "✗ Warp Remote Client is not running"
        fi
        ;;
    models)
        open "http://localhost:3333/local-models"
        ;;
    hub)
        open "http://localhost:18791"
        ;;
    logs)
        tail -f "$HOME/Library/Logs/warp-client.log"
        ;;
    *)
        echo "Usage: warp {start|stop|status|models|hub|logs}"
        ;;
esac
EOF

chmod +x /usr/local/bin/warp

echo -e "${GREEN}✓ 'warp' command created${NC}"

# synos command
cat > /usr/local/bin/synos << 'EOF'
#!/bin/bash
# Quick access to SynOS Hub

case "$1" in
    open)
        open -a "SynOS Hub"
        ;;
    warp)
        open -a "Warp Terminal"
        ;;
    models)
        open "http://localhost:3333/local-models"
        ;;
    status)
        echo "SynOS Status:"
        echo "  Hub: $(curl -s http://localhost:18791/api/health | jq -r .checks.litellm.status 2>/dev/null || echo 'unknown')"
        echo "  Ollama: $(curl -s http://localhost:11434/api/tags &>/dev/null && echo 'running' || echo 'stopped')"
        echo "  Warp: $(curl -s http://localhost:3333/health &>/dev/null && echo 'running' || echo 'stopped')"
        ;;
    *)
        echo "Usage: synos {open|warp|models|status}"
        ;;
esac
EOF

chmod +x /usr/local/bin/synos

echo -e "${GREEN}✓ 'synos' command created${NC}"

# ============================================================================
# 9. Summary
# ============================================================================

echo ""
echo "============================================"
echo -e "${GREEN}✓ Setup Complete!${NC}"
echo "============================================"
echo ""
echo "📱 Desktop Apps Created:"
echo "  • Warp Terminal.app"
echo "  • SynOS Hub.app"
echo "  • Warp Models.app"
echo ""
echo "📁 Location:"
echo "  ~/Applications/ (and desktop shortcuts)"
echo ""
echo "⌨️  Command-Line Shortcuts:"
echo "  • warp start              - Start Warp Terminal"
echo "  • warp stop               - Stop Warp Remote Client"
echo "  • warp status             - Check status"
echo "  • warp models             - Open Models API"
echo "  • warp logs               - View logs"
echo "  • synos open              - Open SynOS Hub"
echo "  • synos warp              - Open Warp Terminal"
echo "  • synos status            - System status"
echo ""
echo "🔧 Auto-Start Setup:"
echo "  Configuration: ~/Library/LaunchAgents/com.synos.warp-client.plist"
echo "  To enable: launchctl load ~/Library/LaunchAgents/com.synos.warp-client.plist"
echo "  To disable: launchctl unload ~/Library/LaunchAgents/com.synos.warp-client.plist"
echo ""
echo "🔍 Spotlight:"
echo "  Apps are searchable via Spotlight (Cmd+Space)"
echo ""
echo "💡 Quick Start:"
echo "  1. Search Spotlight: 'Warp Terminal' or 'SynOS Hub'"
echo "  2. Or click desktop shortcuts"
echo "  3. Or use: warp start / synos open"
echo ""
