# 🧪 Testing and Startup Guide

**Warp Remote Client + SynOS Hub**  
**Version:** 1.0.0  
**Status:** Production Ready ✅  
**Last Updated:** 2026-08-08

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Startup Procedures](#startup-procedures)
4. [Testing Checklist](#testing-checklist)
5. [Verification Steps](#verification-steps)
6. [Troubleshooting](#troubleshooting)

---

## 🔧 Prerequisites

### System Requirements

**Node.js & npm:**
```bash
node --version    # Should be >= 18.0.0
npm --version     # Should be >= 9.0.0
```

**Install if needed:**
```bash
# macOS
brew install node@18

# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Windows
# Download from https://nodejs.org/
```

**Optional Services (for full functionality):**

```bash
# Ollama (for local AI models)
curl https://ollama.ai/install.sh | sh
ollama pull llama2

# LM Studio (alternative model runner)
# Download from https://lmstudio.ai/

# Cloudflare CLI (for tunnel management)
brew install cloudflare/cloudflare/cf-cli  # macOS
# or download from https://developers.cloudflare.com/cloudflare-one/connections/connect-applications/install-and-setup/installation/
```

### Port Availability

Ensure these ports are available:
```
3333   - Warp Remote Client
18791  - SynOS Hub
11434  - Ollama (optional)
1234   - LM Studio (optional)
```

Check port usage:
```bash
# macOS/Linux
lsof -i :3333
lsof -i :18791

# Windows (PowerShell)
Get-NetTcpConnection -LocalPort 3333
```

---

## ⚙️ Environment Setup

### Step 1: Clone Repository

```bash
git clone https://github.com/neo44hd/remote-machine-server.git
cd remote-machine-server
```

### Step 2: Install Dependencies

```bash
npm install
```

This installs all required packages from `package.json`:
- Express.js
- WebSocket support
- SQLite3
- Axios
- Security packages
- Development tools

**Expected output:**
```
added 156 packages, and audited 157 packages in 2m 45s
```

### Step 3: Configure Environment

```bash
# Create .env file from template
cp .env.example .env

# Edit .env with your settings
nano .env  # or your preferred editor
```

**Minimum .env configuration:**

```bash
# Server Configuration
NODE_ENV=production
PORT=3333
HOST=0.0.0.0

# Warp Client
WARP_CLI_PATH=/usr/local/bin/warp
WARP_API_KEY=your_api_key_here
MAX_COMMAND_TIMEOUT=30000

# Hub Integration (required)
HUB_ENDPOINT=http://localhost:18791

# Authentication
WARP_AUTH_SECRET=your_jwt_secret_here

# Logging
LOG_LEVEL=info
```

### Step 4: Verify Dependencies

```bash
npm ls --depth=0
```

Should show all major packages installed.

---

## 🚀 Startup Procedures

### Option 1: Development Mode (with auto-reload)

```bash
npm run dev
```

**Expected output:**
```
[Main] 🧠 Brain Control Center - Starting up...
[Main] Environment: development
[Main] Port: 3333
[Main] Host: 0.0.0.0
[Main] Log Level: debug
[Server] ✅ Server configured
[Main] 🎉 Server listening on http://localhost:3333
```

**Features:**
- Auto-restart on file changes
- Verbose logging
- Development settings

### Option 2: Production Mode

```bash
npm start
```

**Expected output:**
```
[Main] 🧠 Brain Control Client - Starting up...
[Main] Environment: production
[Main] Port: 3333
[Main] Host: 0.0.0.0
[Main] Log Level: info
[Server] ✅ Server configured
[Main] 🎉 Server listening on http://localhost:3333
```

### Option 3: Docker

```bash
# Build image
npm run docker:build

# Run container
npm run docker:run
```

### Option 4: Using Desktop Shortcuts

After setup, start using:

**macOS/Linux:**
```bash
bash scripts/setup-shortcuts.sh
warp start
```

**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File scripts/windows-shortcuts.ps1
warp start
```

---

## ✅ Testing Checklist

### Phase 1: Server Health (5 minutes)

- [ ] Server starts without errors
- [ ] No port conflicts
- [ ] Process stays running
- [ ] No crash on startup
- [ ] Logs appear in console

**Test command:**
```bash
npm start

# In another terminal:
curl http://localhost:3333/health
```

### Phase 2: API Endpoints (10 minutes)

- [ ] Health endpoint responds
- [ ] Dashboard endpoint accessible
- [ ] API documentation loads
- [ ] CORS headers present

**Test commands:**
```bash
# Health check
curl http://localhost:3333/health

# Dashboard
curl http://localhost:3333/api/dashboard/status

# API docs
curl http://localhost:3333/api

# Check headers
curl -I http://localhost:3333/health
```

### Phase 3: Authentication (10 minutes)

- [ ] Login endpoint works
- [ ] Token is generated
- [ ] Token has correct format
- [ ] Expired token detected

**Test command:**
```bash
# Generate token
TOKEN=$(curl -s -X POST http://localhost:3333/warp/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin"}' \
  | jq -r '.token')

# Verify token
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3333/warp/status

# Check expiry
echo $TOKEN | jq '. | split(".") | .[1]' | base64 -d
```

### Phase 4: Terminal Sessions (15 minutes)

- [ ] Session creation works
- [ ] Session persists
- [ ] Command execution works
- [ ] Output is captured
- [ ] History is stored

**Test command:**
```bash
# Create session
SESSION=$(curl -s -X POST http://localhost:3333/warp/session \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  | jq -r '.sessionId')

# Execute command
curl -X POST http://localhost:3333/warp/terminal/command \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"sessionId\":\"$SESSION\",\"command\":\"echo hello\"}"

# Get history
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3333/warp/terminal/history?sessionId=$SESSION
```

### Phase 5: Local Models (10 minutes)

- [ ] Models endpoint accessible
- [ ] Provider detection works
- [ ] Hub endpoint checked
- [ ] Fallback providers listed

**Test command:**
```bash
# Check models
curl http://localhost:3333/local-models/list

# Check provider status
curl http://localhost:3333/local-models/status

# Check providers
curl http://localhost:3333/local-models/providers
```

### Phase 6: WebSocket Connection (10 minutes)

- [ ] WebSocket endpoint accessible
- [ ] Connection establishes
- [ ] Messages transfer correctly
- [ ] Disconnection is clean

**Test with wscat:**
```bash
npm install -g wscat

wscat -c ws://localhost:3333/warp/terminal/ws \
  -H "Authorization: Bearer $TOKEN"

# In wscat prompt:
# > {"type":"connect"}
# > {"type":"command","data":"echo test"}
# > exit
```

### Phase 7: Database (5 minutes)

- [ ] SQLite file created
- [ ] Tables initialized
- [ ] Data persists
- [ ] Queries work

**Test command:**
```bash
sqlite3 ./history.db ".tables"
sqlite3 ./history.db "SELECT count(*) FROM sqlite_master WHERE type='table';"
```

### Phase 8: Desktop Shortcuts (10 minutes)

**macOS:**
- [ ] Apps created in ~/Applications/Warp/
- [ ] Commands available (/usr/local/bin/warp)
- [ ] Spotlight search works
- [ ] Launchd plist created

```bash
bash scripts/macos-shortcuts.sh
warp start
warp status
```

**Linux:**
- [ ] Desktop files created
- [ ] Commands available (~/.local/bin/warp)
- [ ] Application menu shows shortcuts
- [ ] Systemd service created

```bash
bash scripts/linux-shortcuts.sh
warp start
systemctl --user status warp-remote
```

**Windows:**
- [ ] Desktop shortcuts created
- [ ] Batch commands available
- [ ] Start Menu folder created
- [ ] Task scheduled

```powershell
powershell -ExecutionPolicy Bypass -File scripts/windows-shortcuts.ps1
warp start
warp status
```

---

## 🔍 Verification Steps

### Complete System Verification

```bash
#!/bin/bash

echo "🧪 Warp Remote Client - System Verification"
echo "==========================================="
echo ""

# 1. Check Node.js
echo "1️⃣ Node.js Version:"
node --version
echo ""

# 2. Check npm
echo "2️⃣ npm Version:"
npm --version
echo ""

# 3. Check dependencies
echo "3️⃣ Dependencies installed:"
npm ls --depth=0 | head -5
echo ""

# 4. Check .env file
echo "4️⃣ Configuration file:"
[ -f .env ] && echo "✅ .env exists" || echo "❌ .env missing"
echo ""

# 5. Check ports
echo "5️⃣ Port availability:"
lsof -i :3333 >/dev/null 2>&1 && echo "❌ Port 3333 in use" || echo "✅ Port 3333 available"
lsof -i :18791 >/dev/null 2>&1 && echo "⚠️  Port 18791 in use" || echo "✅ Port 18791 available"
echo ""

# 6. Start server (background)
echo "6️⃣ Starting server..."
npm start &
SERVER_PID=$!
sleep 3

# 7. Health check
echo "7️⃣ Health check:"
HEALTH=$(curl -s http://localhost:3333/health)
if echo "$HEALTH" | grep -q "healthy"; then
  echo "✅ Health check passed"
else
  echo "❌ Health check failed"
fi
echo ""

# 8. API check
echo "8️⃣ API endpoints:"
curl -s http://localhost:3333/api | jq '.endpoints | keys' 2>/dev/null || echo "⚠️  API format check"
echo ""

# 9. Clean up
echo "9️⃣ Cleaning up..."
kill $SERVER_PID 2>/dev/null
echo "✅ Test complete"
```

Save as `verify-setup.sh` and run:
```bash
chmod +x verify-setup.sh
./verify-setup.sh
```

---

## 🐛 Troubleshooting

### Issue 1: Port Already in Use

**Error:**
```
EADDRINUSE: address already in use :::3333
```

**Solution:**
```bash
# Find process using port
lsof -i :3333

# Kill process
kill -9 <PID>

# Or use different port
PORT=3334 npm start
```

### Issue 2: Module Not Found

**Error:**
```
Cannot find module 'express'
```

**Solution:**
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### Issue 3: Warp CLI Not Found

**Error:**
```
ENOENT: no such file or directory, spawn '/usr/local/bin/warp'
```

**Solution:**
```bash
# Check if Warp is installed
which warp

# If not installed:
# Download from https://www.warp.dev/

# Or specify custom path in .env
WARP_CLI_PATH=/path/to/warp npm start
```

### Issue 4: Hub Connection Failed

**Error:**
```
Error: connect ECONNREFUSED 127.0.0.1:18791
```

**Solution:**
```bash
# Check if SynOS Hub is running
curl http://localhost:18791/api/health

# If not running, start Hub separately
# Or adjust HUB_ENDPOINT in .env

# Check with netstat
netstat -tlnp | grep 18791
```

### Issue 5: Authentication Fails

**Error:**
```
401 Unauthorized
```

**Solution:**
```bash
# Check token format
curl -H "Authorization: Bearer <token>" http://localhost:3333/warp/status

# Generate new token
curl -X POST http://localhost:3333/warp/auth/login \
  -d '{"username":"admin","password":"admin"}' \
  -H "Content-Type: application/json"

# Check JWT_SECRET in .env
grep WARP_AUTH_SECRET .env
```

### Issue 6: Database Lock

**Error:**
```
SQLITE_CANTOPEN or database is locked
```

**Solution:**
```bash
# Check if multiple processes accessing DB
lsof | grep history.db

# Restart server
npm start

# If persistent, backup and recreate
cp history.db history.db.bak
rm history.db
npm start  # Will recreate on next command
```

---

## 📊 Performance Testing

### Load Testing

```bash
# Install Apache Bench
brew install httpd  # macOS
apt-get install apache2-utils  # Ubuntu

# Test health endpoint
ab -n 1000 -c 10 http://localhost:3333/health

# Test API endpoint
ab -n 1000 -c 10 http://localhost:3333/api/dashboard/status
```

### WebSocket Stress Test

```bash
# Install Artillery
npm install -g artillery

# Create load-test.yml
cat > load-test.yml << 'EOF'
config:
  target: "ws://localhost:3333"
  phases:
    - duration: 60
      arrivalRate: 10
      
scenarios:
  - name: "WebSocket Stress Test"
    flow:
      - think: 5
      - ws.connect: "Bearer token_here"
      - ws.send: '{"type":"command"}'
      - think: 10
      - ws.close:
EOF

# Run test
artillery run load-test.yml
```

---

## 📚 Next Steps After Startup

1. **Create Authentication Token**
   ```bash
   curl -X POST http://localhost:3333/warp/auth/login
   ```

2. **Access Web Terminal**
   - Open browser: `http://localhost:3333/warp-terminal`
   - Or use: `warp start`

3. **Open SynOS Hub**
   - Direct: `http://localhost:18791`
   - Or use: `synos open`

4. **View Documentation**
   - INTEGRATION_INVENTORY.md - Complete reference
   - ARCHITECTURE.md - System design
   - DEPLOYMENT_GUIDE.md - Production setup
   - API_ENDPOINTS.md - API specification

5. **Configure for Production**
   - Set up reverse proxy (nginx)
   - Enable SSL/TLS
   - Configure firewall rules
   - Set up monitoring
   - Enable auto-start service

---

## 🎯 Success Criteria

✅ **You've successfully set up Warp Remote Client when:**

1. Server starts without errors
2. Health check returns 200 OK
3. Bearer token generates successfully
4. Terminal session creates and executes commands
5. Database persists command history
6. Desktop shortcuts work on your platform
7. All 40+ API endpoints are accessible
8. WebSocket connection establishes
9. Provider detection works
10. Logging shows all activity

---

## 📞 Support

If you encounter issues:

1. Check [INTEGRATION_INVENTORY.md](./INTEGRATION_INVENTORY.md) for system overview
2. Review [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for setup details
3. Check logs: `npm start` output
4. Review [Troubleshooting section](#troubleshooting) above
5. Open issue on GitHub with error details

---

**Created:** 2026-08-08  
**Version:** 1.0.0  
**Status:** Production Ready ✅  
**Co-Authored-By:** Oz <oz-agent@warp.dev>
