#!/bin/bash
# Linux Desktop Shortcuts & App Launcher
# Creates desktop shortcuts for GNOME, KDE, and generic Linux desktops
# Usage: bash scripts/linux-shortcuts.sh

set -e

DESKTOP_DIR="$HOME/Desktop"
APPS_DIR="$HOME/.local/share/applications"
ICONS_DIR="$HOME/.local/share/icons/hicolor/256x256/apps"

mkdir -p "$DESKTOP_DIR" "$APPS_DIR" "$ICONS_DIR"

echo "🐧 Linux Desktop Shortcuts & App Setup"
echo "======================================"
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

# ============================================================================
# 1. Create Warp Terminal Desktop Entry
# ============================================================================

echo -e "${BLUE}1. Creating Warp Terminal desktop entry...${NC}"

cat > "$APPS_DIR/warp-terminal.desktop" << 'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=Warp Terminal
Comment=Remote terminal access to SynOS
Exec=bash -c 'xdg-open http://localhost:3333/warp-terminal'
Icon=utilities-terminal
Categories=Development;Utility;
Terminal=false
StartupNotify=true
X-GNOME-Autostart-enabled=false
EOF

chmod +x "$APPS_DIR/warp-terminal.desktop"
echo -e "${GREEN}✓ Warp Terminal entry created${NC}"

# ============================================================================
# 2. Create SynOS Hub Desktop Entry
# ============================================================================

echo -e "${BLUE}2. Creating SynOS Hub desktop entry...${NC}"

cat > "$APPS_DIR/synos-hub.desktop" << 'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=SynOS Hub
Comment=SynOS Control Center
Exec=bash -c 'xdg-open http://localhost:18791'
Icon=system-management-tools
Categories=System;Utility;
Terminal=false
StartupNotify=true
X-GNOME-Autostart-enabled=false
EOF

chmod +x "$APPS_DIR/synos-hub.desktop"
echo -e "${GREEN}✓ SynOS Hub entry created${NC}"

# ============================================================================
# 3. Create Warp Models Desktop Entry
# ============================================================================

echo -e "${BLUE}3. Creating Warp Models desktop entry...${NC}"

cat > "$APPS_DIR/warp-models.desktop" << 'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=Warp Models
Comment=Warp Remote Client Models API
Exec=bash -c 'xdg-open http://localhost:3333/api'
Icon=preferences-system-network
Categories=Development;Utility;
Terminal=false
StartupNotify=true
EOF

chmod +x "$APPS_DIR/warp-models.desktop"
echo -e "${GREEN}✓ Warp Models entry created${NC}"

# ============================================================================
# 4. Create Desktop Shortcuts
# ============================================================================

echo -e "${BLUE}4. Creating Desktop Shortcuts...${NC}"

# Warp Terminal shortcut
cat > "$DESKTOP_DIR/Warp Terminal.desktop" << 'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=Warp Terminal
Comment=Remote terminal access to SynOS
Exec=bash -c 'xdg-open http://localhost:3333/warp-terminal'
Icon=utilities-terminal
Categories=Development;
Terminal=false
EOF

chmod +x "$DESKTOP_DIR/Warp Terminal.desktop"
echo -e "${GREEN}✓ Warp Terminal shortcut created${NC}"

# SynOS Hub shortcut
cat > "$DESKTOP_DIR/SynOS Hub.desktop" << 'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=SynOS Hub
Comment=SynOS Control Center
Exec=bash -c 'xdg-open http://localhost:18791'
Icon=system-management-tools
Categories=System;
Terminal=false
EOF

chmod +x "$DESKTOP_DIR/SynOS Hub.desktop"
echo -e "${GREEN}✓ SynOS Hub shortcut created${NC}"

# Models shortcut
cat > "$DESKTOP_DIR/Warp Models.desktop" << 'EOF'
[Desktop Entry]
Version=1.0
Type=Application
Name=Warp Models
Comment=Warp Remote Client Models
Exec=bash -c 'xdg-open http://localhost:3333/api'
Icon=preferences-system-network
Categories=Development;
Terminal=false
EOF

chmod +x "$DESKTOP_DIR/Warp Models.desktop"
echo -e "${GREEN}✓ Warp Models shortcut created${NC}"

# ============================================================================
# 5. Create Command-Line Shortcuts
# ============================================================================

echo -e "${BLUE}5. Creating Command-Line Shortcuts...${NC}"

mkdir -p ~/.local/bin

# warp command
cat > ~/.local/bin/warp << 'EOF'
#!/bin/bash
# Quick access to Warp Terminal

case "$1" in
    start)
        xdg-open "http://localhost:3333/warp-terminal" 2>/dev/null || echo "Open http://localhost:3333/warp-terminal in browser"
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
        xdg-open "http://localhost:3333/local-models" 2>/dev/null || echo "Open http://localhost:3333/local-models in browser"
        ;;
    hub)
        xdg-open "http://localhost:18791" 2>/dev/null || echo "Open http://localhost:18791 in browser"
        ;;
    logs)
        tail -f "$HOME/.local/share/warp-client/logs/warp-client.log" 2>/dev/null || echo "Logs not found"
        ;;
    *)
        echo "Usage: warp {start|stop|status|models|hub|logs}"
        ;;
esac
EOF

chmod +x ~/.local/bin/warp
echo -e "${GREEN}✓ 'warp' command created${NC}"

# synos command
cat > ~/.local/bin/synos << 'EOF'
#!/bin/bash
# Quick access to SynOS Hub

case "$1" in
    open)
        xdg-open "http://localhost:18791" 2>/dev/null || echo "Open http://localhost:18791 in browser"
        ;;
    warp)
        xdg-open "http://localhost:3333/warp-terminal" 2>/dev/null || echo "Open http://localhost:3333/warp-terminal in browser"
        ;;
    models)
        xdg-open "http://localhost:3333/local-models" 2>/dev/null || echo "Open http://localhost:3333/local-models in browser"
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

chmod +x ~/.local/bin/synos
echo -e "${GREEN}✓ 'synos' command created${NC}"

# ============================================================================
# 6. Create Systemd User Service (Optional)
# ============================================================================

echo -e "${BLUE}6. Creating Systemd User Service...${NC}"

mkdir -p ~/.config/systemd/user

cat > ~/.config/systemd/user/warp-client.service << EOF
[Unit]
Description=Warp Remote Client
Documentation=file:///Users/davidnows/remote-machine-server/README.md
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$HOME/remote-machine-server
ExecStart=$HOME/.nvm/versions/node/\$(node --version | cut -dv -f2)/bin/npm start
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
Environment="NODE_ENV=production"

[Install]
WantedBy=default.target
EOF

echo -e "${GREEN}✓ Systemd service created${NC}"

# ============================================================================
# 7. Create Desktop Menu Entries
# ============================================================================

echo -e "${BLUE}7. Registering with desktop...${NC}"

# Update desktop database
update-desktop-database ~/.local/share/applications 2>/dev/null || true

echo -e "${GREEN}✓ Desktop entries registered${NC}"

# ============================================================================
# 8. Summary
# ============================================================================

echo ""
echo "============================================"
echo -e "${GREEN}✓ Setup Complete!${NC}"
echo "============================================"
echo ""
echo "📱 Desktop Shortcuts Created:"
echo "  • ~/Desktop/Warp Terminal.desktop"
echo "  • ~/Desktop/SynOS Hub.desktop"
echo "  • ~/Desktop/Warp Models.desktop"
echo ""
echo "📂 Location:"
echo "  Applications: ~/.local/share/applications/"
echo "  Desktop: ~/Desktop/"
echo ""
echo "⌨️  Command-Line Shortcuts:"
echo "  • warp start              - Open Warp Terminal"
echo "  • warp stop               - Stop Warp Remote Client"
echo "  • warp status             - Check status"
echo "  • warp models             - Open Models API"
echo "  • warp logs               - View logs"
echo "  • synos open              - Open SynOS Hub"
echo "  • synos warp              - Open Warp Terminal"
echo "  • synos status            - System status"
echo ""
echo "🔧 Systemd Service:"
echo "  Location: ~/.config/systemd/user/warp-client.service"
echo "  To enable: systemctl --user enable warp-client.service"
echo "  To start: systemctl --user start warp-client.service"
echo "  To check: systemctl --user status warp-client.service"
echo ""
echo "💡 Quick Start:"
echo "  1. Click desktop shortcuts (Warp Terminal, SynOS Hub)"
echo "  2. Or use: warp start / synos open"
echo "  3. Or enable systemd service: systemctl --user enable warp-client"
echo ""
echo "📝 Note: Make sure ~/.local/bin is in your PATH"
echo "  Add to ~/.bashrc or ~/.zshrc if needed:"
echo "  export PATH=\"\$HOME/.local/bin:\$PATH\""
echo ""
