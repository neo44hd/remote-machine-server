# Warp Remote Client Deployment & SynOS Integration Guide
## Complete Stack Orchestration, Mobile Deployment, and Terminal Installation

**Version:** 1.0.0  
**Date:** August 2026  
**Audience:** DevOps, System Administrators, Developers

---

## 📋 Table of Contents

1. [System Architecture Overview](#system-architecture-overview)
2. [SynOS Stack Integration](#synos-stack-integration)
3. [Prerequisites & Requirements](#prerequisites--requirements)
4. [Installation Steps](#installation-steps)
5. [Configuration](#configuration)
6. [Deployment Scenarios](#deployment-scenarios)
7. [Mobile Terminal Installation](#mobile-terminal-installation)
8. [Troubleshooting](#troubleshooting)
9. [Monitoring & Maintenance](#monitoring--maintenance)

---

## System Architecture Overview

### Full Stack Diagram

```
┌────────────────────────────────────────────────────────────────┐
│                     End Users                                   │
│  • Desktop Browser (Chrome, Firefox, Safari)                   │
│  • Mobile (iOS/Android PWA)                                    │
│  • Custom Terminal Clients                                     │
│  • SSH/Telnet Emulators (with WebSocket bridge)               │
└────────────────────┬─────────────────────────────────────────┘
                     │ HTTPS/WSS
┌────────────────────▼─────────────────────────────────────────┐
│              SynOS Infrastructure Layer                        │
├─────────────────────────────────────────────────────────────┤
│  Routing & Load Balancing:                                   │
│  • Local: http://synos.local:3333 (mDNS discovery)          │
│  • LAN: http://192.168.x.x:3333 (internal network)          │
│  • VPN: https://[tailscale-ip]:3333 (Tailscale)             │
│  • Public: https://warp.yourdomain.com (Cloudflare tunnel)  │
└────────────────────┬─────────────────────────────────────────┘
                     │
┌────────────────────▼─────────────────────────────────────────┐
│         OpenClaw Gateway (Port 18790)                         │
│  • API routing and aggregation                                │
│  • Request logging and monitoring                             │
│  • Rate limiting and throttling                               │
│  • Circuit breaker patterns                                   │
└────────────────────┬─────────────────────────────────────────┘
                     │
┌────────────────────▼─────────────────────────────────────────┐
│    Warp Remote Client (Port 3333 - This Project)             │
│  ┌──────────────────────────────────────────────────────────┤
│  │ Express.js Server                                         │
│  │ • Authentication (Bearer tokens)                          │
│  │ • Terminal management                                     │
│  │ • Model orchestration                                     │
│  │ • History persistence                                     │
│  └──────────────────────────────────────────────────────────┘
└────────────────────┬─────────────────────────────────────────┘
         ┌───────────┼───────────┬──────────────┐
         │           │           │              │
    ┌────▼────┐ ┌──────▼──┐ ┌────▼─────┐ ┌───▼────────┐
    │Hub      │ │Ollama   │ │LM Studio │ │Cloud APIs  │
    │(18791)  │ │(11434)  │ │(1234)    │ │(OpenAI)    │
    │Unicom   │ │Local    │ │Local     │ │External    │
    │Orches   │ │Models   │ │Models    │ │Providers   │
    └─────────┘ └─────────┘ └──────────┘ └────────────┘
```

### Component Relationships

```
SynOS Orchestration
  └─ OpenClaw Gateway (18790)
      └─ Hub Control Center (18791)
          ├─ Warp Remote Client (3333) ← NEW
          │   ├─ LocalModelsManager
          │   ├─ TerminalManager
          │   ├─ WarpClient
          │   └─ AuthMiddleware
          │
          ├─ Ollama (11434)
          ├─ LM Studio (1234)
          └─ External Providers

User Access Methods
  1. Local Network (mDNS): synos.local:3333
  2. LAN Direct: 192.168.x.x:3333
  3. Tailscale VPN: 100.x.x.x:3333
  4. Cloudflare Tunnel: warp.yourdomain.com
  5. SSH Tunnel: ssh -L 3333:localhost:3333 user@host
```

---

## SynOS Stack Integration

### How Warp Fits Into SynOS

#### SynOS Layers (from bottom up)

```
Layer 6: Application Services
├─ Warp Remote Client (NEW) ← This provides terminal + AI
├─ Dashboard
├─ Analytics
└─ Custom Services

Layer 5: AI & Model Management
├─ Hub (Unicom Provider)
├─ Ollama
└─ LM Studio

Layer 4: Data & State
├─ SQLite Databases
├─ Redis Cache
└─ File Storage

Layer 3: Network & Routing
├─ OpenClaw Gateway
├─ Tailscale Integration
└─ Cloudflare Tunnel

Layer 2: Infrastructure
├─ Docker Containers
├─ Kubernetes (optional)
└─ System Services

Layer 1: Hardware & OS
├─ macOS/Linux/Windows
├─ Network Stack
└─ Storage
```

### Integration Points

#### 1. Through OpenClaw Gateway

```
Benefits:
✓ Centralized entry point
✓ Unified authentication
✓ Rate limiting and throttling
✓ Request aggregation
✓ Centralized logging

Setup:
Configure OpenClaw to proxy /warp/* requests to localhost:3333
```

#### 2. Direct to Hub

```
Benefits:
✓ Low latency
✓ Unified model management
✓ Centralized orchestration
✓ Tool/skill ecosystem

Setup:
Warp can access Hub directly at localhost:18791
Hub acts as unicom provider for all AI operations
```

#### 3. Direct to Providers

```
Benefits:
✓ Fallback mechanism
✓ Direct model access
✓ Cost optimization (no intermediary)

Setup:
If Hub unavailable, Warp accesses Ollama/LM Studio directly
```

---

## Prerequisites & Requirements

### System Requirements

#### Minimum (Development)
```
CPU:      2 cores
RAM:      4 GB
Storage:  2 GB (SSD recommended)
OS:       macOS, Linux (Ubuntu 20.04+), Windows 10+
Node.js:  18+ (LTS)
```

#### Recommended (Production)
```
CPU:      4+ cores
RAM:      8+ GB
Storage:  10+ GB (SSD)
OS:       Linux (Ubuntu 22.04 LTS)
Node.js:  20+ LTS
Network:  1 Gbps minimum
```

### Software Dependencies

```
Core:
✓ Node.js 18+ (npm 8+)
✓ Git (for version control)

AI Providers (one or more required):
✓ Ollama (for local generalist models)
  └─ Requires ~6GB RAM for 7B models
  
✓ LM Studio (for specialized models)
  └─ Requires ~8GB RAM for 13B models
  
✓ Hub/OpenClaw (for orchestration)
  └─ Requires ~2GB RAM

Optional but Recommended:
✓ Tailscale (for secure remote access)
✓ Docker (for containerization)
✓ Nginx/Caddy (for reverse proxy)
```

### Network Requirements

```
Ports (Internal - SynOS Network):
3333    - Warp Remote Client
18790   - OpenClaw Gateway
18791   - Hub Control Center
11434   - Ollama
1234    - LM Studio

Ports (External - Internet-Facing):
443     - HTTPS (Cloudflare/Nginx)
80      - HTTP redirect to HTTPS

Firewall Rules:
- Allow 3333/tcp from SynOS network
- Allow 443/tcp from internet (if exposing)
- Block 11434, 1234, 18790, 18791 from internet
- Allow WebSocket upgrade (HTTP 101)
```

---

## Installation Steps

### Step 1: Clone Repository

```bash
# Clone the repository
git clone https://github.com/yourusername/remote-machine-server.git
cd remote-machine-server

# Checkout stable branch (or main for latest)
git checkout main
git pull origin main
```

### Step 2: Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Verify installation
npm list

# Expected output should show:
# ├── express@4.x.x
# ├── ws@8.x.x
# ├── axios@1.x.x
# ├── sqlite3@5.x.x
# └── ... (other dependencies)
```

### Step 3: Create Configuration

#### Create `.env` file

```bash
cp .env.example .env
```

#### Edit `.env` with your settings

```bash
# .env

# ============= AUTHENTICATION =============
WARP_AUTH_TOKEN=your-secure-24-char-token-here
WARP_SECRET_KEY=your-secret-key-for-login

# ============= HUB CONFIGURATION =============
HUB_ENDPOINT=http://localhost:18791

# ============= OLLAMA CONFIGURATION =============
OLLAMA_ENDPOINT=http://localhost:11434
OLLAMA_NUM_PARALLEL=1
OLLAMA_MAX_LOADED_MODELS=1

# ============= LM STUDIO CONFIGURATION =============
LMSTUDIO_ENDPOINT=http://localhost:1234

# ============= SERVER CONFIGURATION =============
NODE_ENV=development
PORT=3333
HOST=localhost

# ============= WARP CONFIGURATION =============
WARP_CLI_PATH=/usr/local/bin/warp
MAX_COMMAND_TIMEOUT=30000

# ============= DATABASE =============
DATABASE_PATH=src/data/warp-history.db

# ============= LOGGING =============
LOG_LEVEL=info
```

### Step 4: Verify Provider Connectivity

```bash
# Test Hub connectivity
curl -s http://localhost:18791/api/health | jq .

# Test Ollama
curl -s http://localhost:11434/api/tags | jq .

# Test LM Studio
curl -s http://localhost:1234/api/models | jq .
```

### Step 5: Start the Server

#### Development Mode

```bash
npm start

# Expected output:
# [2026-08-08T00:17:29.562Z] [Server] [INFO ] Warp Client initialized
# [2026-08-08T00:17:29.562Z] [Server] [INFO ] Terminal Manager initialized
# Server listening on http://localhost:3333
```

#### Production Mode

```bash
NODE_ENV=production npm start

# OR use process manager (PM2)
pm2 start src/index.js --name "warp-remote-client" --env production
pm2 save
pm2 startup
```

### Step 6: Test Installation

```bash
# Test health endpoint
curl http://localhost:3333/health

# Response:
# {"success":true,"status":"healthy","timestamp":"..."}

# Test authentication
curl -X POST http://localhost:3333/warp/auth/login \
  -H "Content-Type: application/json" \
  -d '{"secretKey":"your-secret-key"}'

# Test local models endpoint
TOKEN=$(curl -s -X POST http://localhost:3333/warp/auth/login \
  -H "Content-Type: application/json" \
  -d '{"secretKey":"your-secret-key"}' | jq -r '.token')

curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3333/local-models
```

---

## Configuration

### Environment Variables

#### Security Variables

```bash
WARP_AUTH_TOKEN=<secret-token>
# Used for token validation (if not using dynamic generation)
# Length: 24+ characters
# Recommended: Use `openssl rand -base64 32`

WARP_SECRET_KEY=<login-secret>
# Used for login endpoint validation
# Required to authenticate and get token
# Change this for production security
```

#### Provider Endpoints

```bash
HUB_ENDPOINT=http://localhost:18791
# Primary unicom provider (Hub)
# Default: localhost (same machine)
# Can be: IP address, hostname, or FQDN

OLLAMA_ENDPOINT=http://localhost:11434
# Fallback provider for local generalist models
# Required if Hub unavailable
# Usually same machine, can be remote

LMSTUDIO_ENDPOINT=http://localhost:1234
# Fallback provider for specialized models
# Optional but recommended
# Can be on different machine
```

#### Server Configuration

```bash
PORT=3333
# Server port
# Change if conflict with other services

HOST=localhost
# Binding address
# 0.0.0.0 for public (not recommended, use reverse proxy)
# localhost for development
# Specific IP for production

NODE_ENV=production
# production: minimal logging, optimizations
# development: verbose logging, source maps
```

### Configuration Files

#### `.env` (Environment Variables)
```
Location: Project root
Purpose: Sensitive data and local overrides
Security: ADD TO .gitignore (never commit)
```

#### `src/config/access.js`
```
Location: src/config/
Purpose: Network access configuration
Contains: Local routes, VPN, tunnel config
```

#### `.env.example`
```
Location: Project root
Purpose: Template for developers
Updated: When adding new env variables
Committed: YES (no secrets)
```

---

## Deployment Scenarios

### Scenario 1: Local Development

```bash
# Setup (once)
npm install
cp .env.example .env
# Edit .env with local values

# Daily startup
npm start

# Access
Browser: http://localhost:3333/warp-terminal
Terminal: curl -H "Authorization: Bearer <token>" \
  http://localhost:3333/local-models
```

### Scenario 2: Single Machine SynOS

```
Architecture:
┌─────────────────────────┐
│  macOS/Linux Machine    │
├─────────────────────────┤
│ Port 18791: Hub         │
│ Port 11434: Ollama      │
│ Port 1234:  LM Studio   │
│ Port 3333:  Warp Client │
└─────────────────────────┘

Setup:
1. All services on same machine
2. All use localhost endpoints
3. mDNS for local network discovery

Access:
- Local: http://synos.local:3333
- LAN: http://192.168.x.x:3333
```

### Scenario 3: Multi-Machine with OpenClaw

```
Architecture:
┌─────────────────────────────────────┐
│  OpenClaw Gateway (Port 18790)      │
├─────────────────────────────────────┤
│ ↓ Routes to appropriate services    │
├───┬───────────┬──────────┬──────┐
│18791  │ 11434  │  1234    │ 3333 │
│ Hub   │ Ollama │ LM Studio│ Warp │
└───┴───────────┴──────────┴──────┘

Setup:
1. Gateway routes all requests
2. Services can be on different machines
3. Centralized authentication at gateway

Configuration (OpenClaw):
/api/*        → API services
/warp/*       → Warp Remote Client (3333)
/ai/*         → Hub (18791)
/models/*     → Ollama/LM Studio
```

### Scenario 4: Docker Containerized

```yaml
# docker-compose.yml
version: '3.8'

services:
  warp-client:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "3333:3333"
    environment:
      HUB_ENDPOINT: http://hub:18791
      OLLAMA_ENDPOINT: http://ollama:11434
      LMSTUDIO_ENDPOINT: http://lmstudio:1234
    depends_on:
      - ollama
      - lmstudio
    networks:
      - synos

  ollama:
    image: ollama/ollama:latest
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
    networks:
      - synos

  lmstudio:
    image: lmstudio:latest
    ports:
      - "1234:1234"
    networks:
      - synos

volumes:
  ollama_data:

networks:
  synos:
    driver: bridge
```

**Deployment:**
```bash
docker-compose up -d
docker-compose logs -f warp-client
```

### Scenario 5: Kubernetes Cluster

```yaml
# k8s-warp-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: warp-remote-client
  namespace: synos
spec:
  replicas: 2
  selector:
    matchLabels:
      app: warp-remote-client
  template:
    metadata:
      labels:
        app: warp-remote-client
    spec:
      containers:
      - name: warp-client
        image: warp-client:latest
        ports:
        - containerPort: 3333
        env:
        - name: HUB_ENDPOINT
          value: http://hub:18791
        - name: OLLAMA_ENDPOINT
          value: http://ollama:11434
        livenessProbe:
          httpGet:
            path: /health
            port: 3333
          initialDelaySeconds: 10
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3333
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: warp-client
  namespace: synos
spec:
  selector:
    app: warp-remote-client
  ports:
  - protocol: TCP
    port: 3333
    targetPort: 3333
  type: ClusterIP
```

**Deployment:**
```bash
kubectl apply -f k8s-warp-deployment.yaml
kubectl get pods -n synos
kubectl logs -f deployment/warp-remote-client -n synos
```

---

## Mobile Terminal Installation

### Option 1: Web App (PWA)

The Warp Remote Client is installable as a Progressive Web App (PWA).

#### iOS Installation

1. **Open in Safari**
   - Navigate to `https://synos.local:3333` (on local network)
   - Or use VPN for remote access

2. **Install as Web App**
   - Tap Share button (bottom toolbar)
   - Tap "Add to Home Screen"
   - Name: "Warp Terminal"
   - Tap "Add"

3. **Access**
   - App icon appears on home screen
   - Tap to launch full-screen app
   - Works offline (with cached terminal state)

#### Android Installation

1. **Open in Chrome**
   - Navigate to `https://synos.local:3333`
   - Or use VPN for remote access

2. **Install as Web App**
   - Tap Menu (⋮ button)
   - Tap "Install app"
   - Confirm installation

3. **Access**
   - App icon on home screen and app drawer
   - Tap to launch app
   - Push notifications enabled

### Option 2: SSH Bridge (Terminal Emulator)

For traditional SSH clients with WebSocket bridge.

#### Termux (Android)

```bash
# Install termux-app from F-Droid

# Install dependencies
apt update && apt upgrade
apt install openssh

# Create tunnel to Warp
ssh -L 3333:localhost:3333 user@your-synos-machine

# Access via localhost
curl -H "Authorization: Bearer <token>" \
  http://localhost:3333/local-models
```

#### iSH (iOS)

```bash
# Install from App Store

# Install SSH client
apk add openssh-client

# Create tunnel
ssh -L 3333:localhost:3333 user@your-synos-machine

# Access via localhost
wget -q -O- --header="Authorization: Bearer <token>" \
  http://localhost:3333/local-models
```

### Option 3: Custom Mobile Client (React Native)

Create native mobile app using React Native.

```javascript
// components/WarpTerminal.tsx
import React, { useState, useEffect } from 'react';
import { WebSocket } from 'react-native';
import { View, TextInput, ScrollView, Text } from 'react-native';

interface TerminalSession {
  sessionId: string;
  ws: WebSocket | null;
  output: string;
  input: string;
}

export const WarpTerminal: React.FC = () => {
  const [session, setSession] = useState<TerminalSession | null>(null);
  const [token, setToken] = useState<string>('');

  useEffect(() => {
    const initSession = async () => {
      // 1. Authenticate
      const loginRes = await fetch('http://synos.local:3333/warp/auth/login', {
        method: 'POST',
        body: JSON.stringify({ secretKey: 'your-secret-key' })
      });
      const { token: authToken } = await loginRes.json();
      setToken(authToken);

      // 2. Create terminal session
      const sessionRes = await fetch('http://synos.local:3333/warp/terminal/session', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      const { sessionId } = await sessionRes.json();

      // 3. Connect WebSocket
      const ws = new WebSocket(
        `ws://synos.local:3333/warp/terminal/ws?token=${authToken}`
      );

      ws.onmessage = (event) => {
        const { output } = JSON.parse(event.data);
        setSession(prev => ({
          ...prev!,
          output: prev!.output + output
        }));
      };

      setSession({
        sessionId,
        ws,
        output: '',
        input: ''
      });
    };

    initSession();
  }, []);

  const executeCommand = () => {
    if (session?.ws) {
      session.ws.send(JSON.stringify({
        sessionId: session.sessionId,
        command: session.input,
        type: 'command'
      }));
      setSession(prev => ({
        ...prev!,
        input: ''
      }));
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1, padding: 10 }}>
        <Text>{session?.output}</Text>
      </ScrollView>
      <TextInput
        value={session?.input}
        onChangeText={(text) => setSession(prev => ({...prev!, input: text}))}
        onSubmitEditing={executeCommand}
        placeholder="Enter command..."
      />
    </View>
  );
};
```

**Build & Deploy:**
```bash
# React Native CLI
npx react-native init WarpTerminal
# ... implement WarpTerminal component ...

# iOS
cd ios && pod install && cd ..
npx react-native run-ios

# Android
npx react-native run-android
```

---

## Troubleshooting

### Issue: "Connection refused" to Hub

```
Error: connect ECONNREFUSED 127.0.0.1:18791

Solution:
1. Check Hub is running: ps aux | grep hub
2. Verify port 18791 is listening: lsof -i :18791
3. Check firewall: sudo ufw allow 18791
4. Verify HUB_ENDPOINT in .env: echo $HUB_ENDPOINT
5. If remote machine: use IP instead of localhost
```

### Issue: Token validation fails

```
Error: Forbidden - Invalid token

Solution:
1. Verify token format: should start with "wt_"
2. Check token not expired (24-hour TTL)
3. Verify WARP_SECRET_KEY in .env
4. Check token in Authorization header: Bearer <token>
5. Token stored in validTokens Set (in-memory)
```

### Issue: Models not detected

```
Error: GET /local-models returns empty

Solution:
1. Check Ollama running: curl http://localhost:11434/api/tags
2. Check LM Studio running: curl http://localhost:1234/api/models
3. Clear cache: GET /local-models?refresh=true
4. Verify model endpoints in .env
5. Check Ollama has models: ollama list
```

### Issue: WebSocket connection fails

```
Error: WebSocket connection refused

Solution:
1. Check port 3333 is accessible
2. Verify firewall allows WebSocket upgrade (HTTP 101)
3. Check token query param: ?token=<valid-token>
4. Look for: ws.onopen not firing
5. Enable CORS for WebSocket in production
```

### Issue: Database locked error

```
Error: database is locked

Solution:
1. Close other connections to database
2. Delete lock file: rm src/data/warp-history.db-shm
3. Restart server: npm start
4. Consider using WAL mode for concurrent access
```

### Issue: Out of memory with Ollama

```
Error: ENOMEM or OOM killer

Solution:
1. Reduce Ollama OLLAMA_NUM_PARALLEL=1
2. Set OLLAMA_MAX_LOADED_MODELS=1 (load one model at a time)
3. Use smaller models (3B instead of 70B)
4. Monitor: watch -n 1 free -h
5. Increase swap: sudo fallocate -l 4G /swapfile
```

---

## Monitoring & Maintenance

### Health Checks

#### Manual Health Check

```bash
# Server health
curl http://localhost:3333/health

# Provider health
curl http://localhost:18791/api/health    # Hub
curl http://localhost:11434/api/tags      # Ollama
curl http://localhost:1234/api/models     # LM Studio
```

#### Automated Health Monitoring (with PM2)

```bash
# Install PM2
npm install -g pm2

# Start with monitoring
pm2 start src/index.js --name warp-client --watch
pm2 monit
pm2 save
pm2 startup
```

#### Prometheus Metrics (Advanced)

```javascript
// Add to src/server.js
import promClient from 'prom-client';

const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code']
});

app.get('/metrics', (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(promClient.register.metrics());
});
```

### Logging & Debugging

#### Enable Debug Logging

```bash
# Verbose logging
DEBUG=* npm start

# Specific component
DEBUG=LocalModels npm start

# Save to file
npm start 2>&1 | tee warp-client.log
```

#### Check Logs

```bash
# Recent logs
tail -f logs/warp-client.log

# Errors only
grep ERROR logs/warp-client.log

# Last 100 lines
tail -100 logs/warp-client.log
```

### Maintenance Tasks

#### Weekly
```bash
# Check disk space
df -h

# Check model health
curl http://localhost:11434/api/tags

# Monitor token generation
# Check logs for "Invalid token" messages
```

#### Monthly
```bash
# Backup database
cp src/data/warp-history.db src/data/warp-history.db.backup

# Clear old history (>30 days)
sqlite3 src/data/warp-history.db \
  "DELETE FROM commands WHERE timestamp < datetime('now', '-30 days')"

# Update dependencies
npm update

# Check for security vulnerabilities
npm audit
npm audit fix
```

#### Quarterly
```bash
# Major version updates
npm upgrade

# Test disaster recovery
# Verify backups are working
# Test failover mechanisms

# Performance profiling
node --prof src/index.js
node --prof-process isolate-*.log > profile.txt
```

### Database Maintenance

#### Backup & Restore

```bash
# Backup
cp src/data/warp-history.db \
   backups/warp-history-$(date +%Y%m%d).db

# Restore
cp backups/warp-history-20260808.db src/data/warp-history.db
npm start

# Verify
sqlite3 src/data/warp-history.db ".tables"
```

#### Optimize Database

```bash
# Analyze & optimize
sqlite3 src/data/warp-history.db << EOF
ANALYZE;
PRAGMA optimize;
VACUUM;
EOF
```

### Performance Tuning

#### Cache Configuration

```javascript
// src/modules/local-models/index.js
this.cacheDuration = 30000; // 30 seconds (increase for stability)
                             // decrease for freshness
```

#### Connection Pooling

```javascript
// For production with multiple instances
const pool = {
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};
```

---

## Integration Checklist

Before going to production, verify:

- [ ] All environment variables configured
- [ ] Hub/Ollama/LM Studio connectivity tested
- [ ] Authentication working (token generation & validation)
- [ ] Terminal sessions created successfully
- [ ] Model detection working from all providers
- [ ] Inference tested with at least one model
- [ ] WebSocket streaming verified
- [ ] Database created and accessible
- [ ] Reverse proxy (Nginx/Caddy) configured for HTTPS
- [ ] Firewall rules applied (port 3333 accessible from SynOS network)
- [ ] Monitoring configured (health checks, logging)
- [ ] Backup strategy established
- [ ] Disaster recovery tested
- [ ] Load testing completed
- [ ] Security audit completed
- [ ] Documentation updated for team

---

## Support & Resources

### Documentation
- **API Reference**: See `ARCHITECTURE.md`
- **Configuration**: See `.env.example`
- **Deployment**: This guide

### Quick Commands

```bash
# Start server
npm start

# Run tests
npm test

# Build for production
npm run build

# Check health
curl http://localhost:3333/health

# Get available endpoints
curl http://localhost:3333/api

# Authenticate
curl -X POST http://localhost:3333/warp/auth/login \
  -H "Content-Type: application/json" \
  -d '{"secretKey":"your-secret-key"}'
```

### Getting Help

1. **Check logs**: `npm start` with `DEBUG=*`
2. **Test endpoints**: Use curl to verify connectivity
3. **Verify config**: Check `.env` and provider endpoints
4. **Check documentation**: ARCHITECTURE.md and README.md
5. **Community**: GitHub Issues and Discussions

---

**Last Updated:** August 8, 2026  
**Status:** Production Ready  
**Version:** 1.0.0  
**License:** MIT

---

## Appendix: Quick Reference

### Port Reference
```
3333   - Warp Remote Client
18790  - OpenClaw Gateway
18791  - Hub Control Center
11434  - Ollama
1234   - LM Studio
443    - HTTPS (Reverse Proxy)
```

### Environment Variables Quick List
```
WARP_AUTH_TOKEN=<secret>
WARP_SECRET_KEY=<secret>
HUB_ENDPOINT=http://localhost:18791
OLLAMA_ENDPOINT=http://localhost:11434
LMSTUDIO_ENDPOINT=http://localhost:1234
NODE_ENV=production
PORT=3333
```

### Essential Commands
```
npm install      # Install dependencies
npm start        # Start server
npm test         # Run tests
curl /health     # Check server status
systemctl start synos  # Start SynOS (if systemd)
docker-compose up      # Start with Docker
```
