#!/bin/bash

# Unified Setup Script for Desktop Shortcuts
# Detects OS and runs appropriate shortcut setup
# Usage: bash scripts/setup-shortcuts.sh

echo "🚀 Warp Remote Client & SynOS Desktop Shortcuts Setup"
echo "======================================================"
echo ""

# Detect OS
OS=$(uname -s)

case "$OS" in
  Darwin)
    echo "🍎 Detected macOS"
    echo ""
    
    # Check if script exists
    if [ -f "scripts/macos-shortcuts.sh" ]; then
      echo "Running macOS setup..."
      bash scripts/macos-shortcuts.sh
    else
      echo "❌ scripts/macos-shortcuts.sh not found"
      exit 1
    fi
    ;;
    
  Linux)
    echo "🐧 Detected Linux"
    echo ""
    
    # Check if script exists
    if [ -f "scripts/linux-shortcuts.sh" ]; then
      echo "Running Linux setup..."
      bash scripts/linux-shortcuts.sh
    else
      echo "❌ scripts/linux-shortcuts.sh not found"
      exit 1
    fi
    ;;
    
  MINGW*|MSYS*|CYGWIN*)
    echo "🪟 Detected Windows (via Git Bash/MinGW)"
    echo ""
    echo "⚠️  For Windows, run the PowerShell script directly:"
    echo ""
    echo "  powershell -ExecutionPolicy Bypass -File scripts/windows-shortcuts.ps1"
    echo ""
    exit 1
    ;;
    
  *)
    echo "❌ Unsupported OS: $OS"
    echo ""
    echo "Supported platforms:"
    echo "  • macOS (Darwin)"
    echo "  • Linux"
    echo "  • Windows (run PowerShell script manually)"
    echo ""
    exit 1
    ;;
esac

echo ""
echo "✓ Setup complete!"
echo ""
echo "Next steps:"
echo "  1. The shortcuts have been created and installed"
echo "  2. Start the Warp Remote Client with: npm start"
echo "  3. Access it via the new shortcuts or command-line tools"
echo ""
