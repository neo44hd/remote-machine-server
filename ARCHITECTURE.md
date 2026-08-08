# Warp Remote Client Architecture
## Hub-Centric Unicom Provider Model

**Version:** 1.0.0  
**Date:** August 2026  
**Status:** Production Ready

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Architecture Layers](#architecture-layers)
3. [Components](#components)
4. [Data Flow](#data-flow)
5. [Security Model](#security-model)
6. [Provider Strategy](#provider-strategy)
7. [Integration Points](#integration-points)
8. [API Reference](#api-reference)

---

## Overview

The **Warp Remote Client** is a distributed terminal and AI orchestration system that provides seamless remote access to development environments, local AI models, tools, and skills through a unified web interface.

### Core Philosophy

- **Hub as Unicom Provider**: All requests flow through the Hub, which acts as the central orchestrator
- **Unified Control**: Models, tools, skills, prompts, and agents are managed centrally
- **Graceful Degradation**: Falls back to direct providers (Ollama, LM Studio) when Hub is unavailable
- **Security First**: Bearer token authentication on all protected endpoints
- **Extensible**: Designed to support cloud providers, local models, and custom tools seamlessly

### Key Features

- 🌐 **Web-based Terminal**: Access shell from any browser/device
- 🤖 **Local AI Models**: Ollama, LM Studio with Hub orchestration
- 🔐 **Secure Authentication**: 24-hour rotating tokens
- 💾 **Persistent History**: SQLite-backed command/session history
- 🔄 **Real-time Streaming**: WebSocket + Server-Sent Events
- 🎯 **Tool Integration**: Hub-orchestrated tools and skills
- ☁️ **Cloud-Ready**: Tailscale VPN, Cloudflare, local network access

---

## Architecture Layers

### Layer 1: Network Access
```
┌─────────────────────────────────────────────────────────┐
│         End User Devices (Browser/Mobile)               │
│  • Desktop Browser (Chrome, Firefox, Safari)             │
│  • Mobile (iOS/Android via web app)                     │
│  • Terminal emulators with WebSocket support            │
└─────────────────┬───────────────────────────────────────┘
                  │ HTTPS/WSS
┌─────────────────▼───────────────────────────────────────┐
│         Access Layer (Load Balancing)                    │
│  • Local: http://synos.local:3333                       │
│  • Tailscale VPN: https://[tailscale-ip]:3333          │
│  • Cloudflare Tunnel: https://warp.example.com          │
└─────────────────┬───────────────────────────────────────┘
```

### Layer 2: API Gateway & Authentication
```
┌─────────────────────────────────────────────────────────┐
│      Warp Remote Client Server (Express.js)             │
│  Port: 3333 | Node.js | TypeScript                      │
├─────────────────────────────────────────────────────────┤
│  Middleware Stack:                                       │
│  • CORS + Helmet (Security)                            │
│  • Morgan (Logging)                                     │
│  • Compression (Performance)                            │
│  • Bearer Token Auth (warp-auth middleware)            │
│  • Body/JSON parsing (express.json)                     │
└─────────────────┬───────────────────────────────────────┘
```

### Layer 3: Routing Layer
```
┌──────────────────────────────────────────────────────────┐
│              Express Routers                              │
├──────────────┬──────────────┬──────────────┬─────────────┤
│ /warp/*      │ /local-*     │ /api/*       │ /health     │
│ Terminal API │ Models API   │ Other APIs   │ Status      │
├──────────────┼──────────────┼──────────────┼─────────────┤
│ • auth/login │ • providers  │ • dashboard  │ • liveness  │
│ • status     │ • models     │ • command    │             │
│ • command    │ • infer      │ • cloudflare │             │
│ • history    │ • stream     │ • giphify    │             │
│ • session    │ • load       │              │             │
│ • ws (WS)    │ • unload     │              │             │
└──────────────┴──────────────┴──────────────┴─────────────┘
```

### Layer 4: Service Layer
```
┌──────────────────────────────────────────────────────────┐
│         Core Services & Managers                          │
├───────────────────────┬────────────────────────────────┤
│ WarpClient            │ LocalModelsManager             │
│ • CLI execution       │ • Hub detection                │
│ • Cloud agents        │ • Model caching               │
│ • History tracking    │ • Inference routing           │
│                       │ • Provider fallback           │
├───────────────────────┼────────────────────────────────┤
│ TerminalManager       │ AccessLayer                    │
│ • Session mgmt        │ • Route configuration          │
│ • History storage     │ • Network endpoints            │
│ • WebSocket mgmt      │ • Domain routing              │
└───────────────────────┴────────────────────────────────┘
```

### Layer 5: Data Persistence
```
┌──────────────────────────────────────────────────────────┐
│         Data Storage Layer                                │
├──────────────────────┬────────────────────────────────────┤
│ SQLite Database      │ Environment Variables              │
│ (src/data/*)         │ (.env configuration)               │
│                      │                                    │
│ • warp-history.db    │ • WARP_AUTH_TOKEN                │
│   - Commands         │ • HUB_ENDPOINT                   │
│   - Sessions         │ • WARP_SECRET_KEY                │
│   - Timestamps       │ • OLLAMA_*                       │
│                      │ • LMSTUDIO_*                     │
└──────────────────────┴────────────────────────────────────┘
```

### Layer 6: Backend Providers
```
┌──────────────────────────────────────────────────────────┐
│         Provider Integration Layer                        │
├────────────┬─────────────┬──────────────┬────────────────┤
│ Hub        │ Ollama      │ LM Studio    │ Cloud APIs     │
│ (18791)    │ (11434)     │ (1234)       │ (OpenAI, etc)  │
├────────────┼─────────────┼──────────────┼────────────────┤
│ Unicom     │ Local       │ Local        │ External       │
│ Orches     │ Generalist  │ Specialized  │ Providers      │
│ • Models   │ Models      │ Models       │                │
│ • Tools    │ • Llama3.2  │ • Vision     │                │
│ • Skills   │ • Qwen2.5   │ • Code       │                │
│ • Prompts  │ • GLM-OCR   │ • Chat       │                │
│ • Agents   │ • Embedder  │ • Diffusion  │                │
└────────────┴─────────────┴──────────────┴────────────────┘
```

---

## Components

### 1. Warp Remote Client Server
**File:** `src/server.js`

Main Express server that orchestrates all components.

```javascript
// Key Features
- Express application with full middleware stack
- Helmet + CORS for security
- Morgan for request logging
- Authentication middleware
- Static file serving (HTML, CSS, JS)
- Error handling middleware
```

### 2. Local Models Manager
**File:** `src/modules/local-models/index.js`

Manages all local and remote model providers.

```javascript
// Key Methods
detectProviders()          // Find available providers (Hub first)
getHubModels()            // Fetch models from Hub
getOllamaModels()         // Direct Ollama access (fallback)
getLMStudioModels()       // Direct LM Studio access (fallback)
getAllModels()            // Combined model list with caching
runInference()            // Route inference to appropriate provider
streamInference()         // Stream output from inference
```

### 3. Warp Authentication Middleware
**File:** `src/middleware/warp-auth.js`

Handles token generation and validation.

```javascript
// Key Features
- Dynamic token generation with generateWarpToken()
- Bearer token validation
- 24-hour token expiration
- In-memory token storage (validTokens Set)
- Per-endpoint access control
- WebSocket authentication support
```

### 4. Terminal Manager
**File:** `src/modules/warp-client/terminal-manager.js`

Manages terminal sessions and history.

```javascript
// Key Features
- Session creation/deletion
- Terminal history persistence
- Session-scoped command history
- Global history search
- Session timeout management (30 minutes default)
- Maximum session limits (100 default)
```

### 5. Warp Terminal UI
**File:** `public/warp-terminal.html`

Browser-based terminal interface.

```javascript
// Key Features
- Cyberpunk-themed interface
- Real-time terminal output via WebSocket
- Command history navigation
- Session management sidebar
- Authentication token handling
- SSE and WebSocket support
```

### 6. Access Layer
**File:** `src/config/access.js`

Manages network access configuration.

```javascript
// Key Features
- Local network routes (synos.local)
- Tailscale VPN integration
- Cloudflare tunnel configuration
- Domain routing
- Health checking
```

---

## Data Flow

### Flow 1: Authentication & Token Generation

```
1. User accesses http://localhost:3333/warp-terminal
                          ↓
2. Browser loads access.html (landing page)
                          ↓
3. User clicks "Authenticate"
                          ↓
4. POST /warp/auth/login with secretKey
   {
     "secretKey": "default-warp-secret"
   }
                          ↓
5. Server validates secretKey
                          ↓
6. Server generates token: wt_${timestamp}_${random}
                          ↓
7. Server stores token in validTokens Set
                          ↓
8. Server returns token (24h expiration)
   {
     "success": true,
     "token": "wt_1786148084487_xyz...",
     "type": "Bearer",
     "expiresIn": "24h"
   }
                          ↓
9. Client stores token in localStorage
                          ↓
10. All subsequent requests include:
    Authorization: Bearer <token>
```

### Flow 2: Model Discovery & Inference

```
1. User requests: GET /local-models
   Headers: Authorization: Bearer <token>
                          ↓
2. warpAuthMiddleware validates token
                          ↓
3. LocalModelsManager.getAllModels(forceRefresh=false)
                          ↓
4. Check cache validity (30-second TTL)
   └─ If valid, return cached models
                          ↓
5. If cache expired or force refresh:
   ├─ Call getHubModels()
   │  └─ POST http://localhost:18791/api/models
   │     (If Hub available)
   │
   ├─ Call getOllamaModels()
   │  └─ GET http://localhost:11434/api/tags
   │
   └─ Call getLMStudioModels()
      └─ GET http://localhost:1234/api/models
                          ↓
6. Combine results with Hub priority:
   {
     "combined": [
       ...hubModels,      // Highest priority
       ...ollamaModels,   // Fallback
       ...lmstudioModels  // Fallback
     ]
   }
                          ↓
7. Cache results with timestamp
                          ↓
8. Return to client with metadata
   {
     "success": true,
     "models": [...],
     "counts": {
       "hub": 15,
       "ollama": 7,
       "lmstudio": 0,
       "total": 22
     }
   }
```

### Flow 3: Inference Routing

```
1. User requests inference:
   POST /local-models/:modelName/infer
   {
     "prompt": "Explain quantum computing",
     "temperature": 0.7,
     "maxTokens": 2048
   }
                          ↓
2. Authentication check ✓
                          ↓
3. LocalModelsManager.runInference(modelName, prompt, options)
                          ↓
4. getModel(modelName) from cache/providers
                          ↓
5. Route based on provider type:

   ┌─ IF provider === "hub"
   │  └─ POST http://localhost:18791/api/ai/chat
   │     (Hub orchestrates all models/tools/skills)
   │
   ├─ ELSE IF provider === "ollama"
   │  └─ POST http://localhost:11434/api/generate
   │     (Direct Ollama inference)
   │
   └─ ELSE IF provider === "lmstudio"
      └─ POST http://localhost:1234/api/chat/completions
         (Direct LM Studio inference)
                          ↓
6. Send request to appropriate endpoint
                          ↓
7. Receive response with streaming or full completion
                          ↓
8. Format response metadata
   {
     "model": "llama3.2:3b",
     "provider": "ollama",
     "response": "Quantum computing harnesses...",
     "metadata": {
       "tokens": 512,
       "promptTokens": 10,
       "completionTokens": 502
     }
   }
                          ↓
9. Return to client
```

### Flow 4: Streaming Output (WebSocket + SSE)

```
Terminal Session Created
      ↓
Browser opens WebSocket: /warp/terminal/ws?token=<token>
      ↓
Connection established
      ↓
User types command: curl http://api.example.com
      ↓
Command sent via WebSocket
      ↓
Server executes in session context
      ↓
Output streamed back via WebSocket in real-time:
{
  "sessionId": "95c709aa-...",
  "output": "Connected to api.example.com\n",
  "timestamp": "2026-08-08T00:17:47Z"
}
      ↓
Browser renders in terminal in real-time
      ↓
History stored in SQLite for persistence
```

---

## Security Model

### Authentication Layers

#### 1. Secret Key Protection
```
Requirement: POST /warp/auth/login
{
  "secretKey": "configured-secret-from-.env"
}

Response:
{
  "token": "wt_${timestamp}_${randomness}",
  "type": "Bearer",
  "expiresIn": "24h"
}
```

#### 2. Bearer Token Validation
```
Every protected request must include:
Authorization: Bearer <token>

Validation checks:
✓ Token format (matches wt_* pattern)
✓ Token exists in validTokens Set
✓ Token not expired (24-hour TTL)
✓ Signature verification (if implemented)
```

#### 3. Network Security
```
HTTPS/WSS:
- All production traffic must be encrypted
- Self-signed certificates for development
- Tailscale VPN for remote access
- Cloudflare tunnel for public exposure

CORS:
- Restricted to configured origins
- localhost:3333, localhost:8080
- Production: add specific domains

Helmet Headers:
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- X-XSS-Protection: 1; mode=block
- Content-Security-Policy: restricted
```

#### 4. Rate Limiting (Future)
```
Recommended:
- 100 requests per minute per IP
- 10 inference requests per minute per token
- WebSocket connection limits
- File upload size limits (10MB default)
```

### Data Protection

#### Token Storage
```
Server:
- In-memory Set: validTokens
- Auto-cleanup: 24-hour expiration
- No persistent token storage

Client:
- localStorage for current session
- Clear on logout or session expiry
- No token in URL parameters
```

#### History Database
```
SQLite: src/data/warp-history.db

Structure:
- Commands table
  - id, executionId, command, status, output, timestamp, sessionId
  - Indexed on: executionId, sessionId, timestamp
  
Cleanup:
- Automatic cleanup of old entries (configurable)
- Manual purge via DELETE /warp/history
- Session-specific purge via DELETE /warp/terminal/sessions/:id/history
```

---

## Provider Strategy

### Hub (Primary: Unicom Provider)

**Endpoint:** `http://localhost:18791`

```
Hub acts as the central orchestrator for:
✓ All AI models (local + cloud)
✓ Tools and skills management
✓ Prompt templates
✓ Agent orchestration
✓ Configuration management
✓ Health monitoring
```

**API Interface:**
```
GET  /api/health              # Health check
GET  /api/models              # All available models
POST /api/ai/chat             # Chat completion (streaming)
GET  /api/ai/agents           # Available agents
GET  /api/ai/recommendations  # System recommendations
```

**Benefits:**
- Single point of control
- Unified model management
- Tool/skill ecosystem
- Advanced orchestration
- Centralized logging
- Configuration management

### Ollama (Fallback: Local Generalist)

**Endpoint:** `http://localhost:11434`

```
Direct fallback when Hub unavailable.

Supported Models:
- Llama 3.2 (3B, 70B)
- Llama 3.2 Vision (11B)
- Qwen 2.5 (various sizes)
- GLM-OCR
- Embeddings models
- Custom quantizations
```

**API Interface:**
```
GET  /api/tags                     # List models
POST /api/generate                 # Text generation
POST /api/embeddings               # Embedding API
POST /api/pull                     # Download model
```

**When Used:**
- Hub unavailable
- Direct model access needed
- High throughput requirements
- Cost optimization

### LM Studio (Fallback: Local Specialized)

**Endpoint:** `http://localhost:1234`

```
Specialized models and fine-tuned variants.

Typical Use Cases:
- Vision models
- Code generation
- Specialized domain models
- Quantized variants
- Custom fine-tuned models
```

**API Interface:**
```
GET  /api/models                   # List models
GET  /api/v1/models                # OpenAI-compatible
POST /api/chat/completions        # Chat completion
POST /api/models/load             # Load model
POST /api/models/unload           # Unload model
```

**When Used:**
- Specialized tasks
- Vision processing
- Domain-specific models
- Hub unavailable

### Provider Selection Logic

```javascript
// Automatic provider selection in order:
1. Check if model exists in HubModels
   └─ Use Hub (unified orchestration)

2. Else check if model exists in OllamaModels
   └─ Use Ollama (direct fallback)

3. Else check if model exists in LMStudioModels
   └─ Use LM Studio (specialized fallback)

4. Else: throw "Model not found"

// Cache TTL: 30 seconds
// Force refresh available: ?refresh=true
```

---

## Integration Points

### With SynOS

```
SynOS (System Orchestration Layer)
       ↓
Warp Remote Client (Port 3333)
       ↓
┌──────┴──────┬──────────┬──────────┐
Hub           Ollama     LM Studio  Cloud APIs
(18791)       (11434)    (1234)
```

**Integration Method:**
- Network-based HTTP/WebSocket
- No direct code dependencies
- Stateless API calls
- Graceful error handling
- Automatic fallback

### With OpenClaw

```
OpenClaw Gateway (Port 18790)
       ↓
Hub Control Center (Port 18791)
       ↓
Warp Remote Client (Port 3333)
       ↓
User Browsers/Terminals
```

**Configuration:**
```
.env:
HUB_ENDPOINT=http://localhost:18791
WARP_AUTH_TOKEN=<24-char-secret>
WARP_SECRET_KEY=default-warp-secret
```

### With External Cloud Providers

```
Warp Remote Client
       ↓
Hub (as proxy)
       ├─ OpenAI API
       ├─ Anthropic Claude
       ├─ Google Gemini
       ├─ OpenRouter
       └─ Custom endpoints
```

---

## API Reference

### Authentication Endpoints

#### POST /warp/auth/login
```
Request:
{
  "secretKey": "default-warp-secret"
}

Response (200 OK):
{
  "success": true,
  "token": "wt_1786148084487_dkx6knwds4c",
  "type": "Bearer",
  "expiresIn": "24h",
  "usage": "Include in Authorization header: Authorization: Bearer <token>",
  "timestamp": "2026-08-08T00:17:29.576Z"
}

Error (403 Forbidden):
{
  "success": false,
  "error": "Invalid secret key"
}
```

### Model Discovery

#### GET /local-models
```
Request:
Authorization: Bearer <token>

Response (200 OK):
{
  "success": true,
  "models": [
    {
      "name": "llama3.2:3b",
      "provider": "ollama",
      "size": 2019393189,
      "quantization": "3b",
      "modifiedAt": "2026-08-04T02:17:36Z"
    },
    ...
  ],
  "counts": {
    "hub": 0,
    "ollama": 7,
    "lmstudio": 0,
    "total": 7
  },
  "timestamp": "2026-08-08T00:17:47Z"
}
```

#### GET /local-models/providers
```
Request:
Authorization: Bearer <token>

Response (200 OK):
{
  "success": true,
  "providers": {
    "hub": {
      "available": false,
      "endpoint": "http://localhost:18791",
      "type": "unicom"
    },
    "ollama": {
      "available": true,
      "endpoint": "http://localhost:11434"
    },
    "lmstudio": {
      "available": true,
      "endpoint": "http://localhost:1234"
    }
  },
  "timestamp": "2026-08-08T00:17:47Z"
}
```

### Inference

#### POST /local-models/:modelName/infer
```
Request:
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "Explain quantum computing in simple terms",
  "temperature": 0.7,
  "maxTokens": 2048
}

Response (200 OK):
{
  "success": true,
  "result": {
    "model": "llama3.2:3b",
    "provider": "ollama",
    "response": "Quantum computing harnesses principles of quantum mechanics...",
    "metadata": {
      "loadDuration": 0,
      "promptEvalCount": 10,
      "evalCount": 512,
      "evalDuration": 2500
    }
  },
  "timestamp": "2026-08-08T00:17:50Z"
}
```

#### POST /local-models/:modelName/stream
```
Request:
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "Write a poem about AI",
  "temperature": 0.8,
  "maxTokens": 512
}

Response (200 OK - Server-Sent Events):
Content-Type: text/event-stream

data: {"token":"Artificial","done":false}
data: {"token":" intelligence","done":false}
data: {"token":" dances","done":false}
...
data: [DONE]
```

### Terminal

#### POST /warp/terminal/session
```
Request:
Authorization: Bearer <token>

Response (200 OK):
{
  "success": true,
  "sessionId": "95c709aa-01be-4b46-a556-192cf06c3951",
  "message": "Terminal session created: 95c709aa-...",
  "timestamp": "2026-08-08T00:17:47Z"
}
```

#### WebSocket /warp/terminal/ws
```
URL: ws://localhost:3333/warp/terminal/ws?token=<token>

Messages:
Client → Server:
{
  "sessionId": "95c709aa-...",
  "command": "ls -la",
  "type": "command"
}

Server → Client:
{
  "sessionId": "95c709aa-...",
  "output": "total 24\ndrwx...",
  "timestamp": "2026-08-08T00:17:47Z"
}
```

---

## Deployment & Scaling

### Development Environment
```
npm install
npm start

Server: http://localhost:3333
UI: http://localhost:3333/warp-terminal
API Docs: http://localhost:3333/api
```

### Production Deployment
```
Environment variables:
- WARP_AUTH_TOKEN=<production-secret>
- WARP_SECRET_KEY=<production-key>
- HUB_ENDPOINT=http://hub.internal:18791
- NODE_ENV=production

Reverse proxy:
- Nginx/Caddy for HTTPS/WSS
- Load balancing (if multiple instances)
- SSL certificates from Let's Encrypt
```

### Monitoring

```
Health checks:
GET /health         # Simple liveness probe
GET /warp/status    # Detailed status
GET /api            # API documentation

Metrics to track:
- Request latency (avg, p95, p99)
- Inference latency per model
- Token generation frequency
- Cache hit rate (target: >80%)
- Provider availability
- Error rates by endpoint
- WebSocket connection count
```

---

## Future Enhancements

1. **Multi-tenant Support**
   - User isolation
   - Per-user quotas
   - Role-based access control (RBAC)

2. **Advanced Caching**
   - Redis integration
   - Distributed cache
   - Smart cache invalidation

3. **Monitoring & Observability**
   - Prometheus metrics
   - Jaeger distributed tracing
   - ELK logging stack

4. **Auto-scaling**
   - Horizontal pod autoscaling
   - Load-based provider switching
   - Queue management

5. **Advanced Security**
   - OAuth2/OIDC integration
   - API key management
   - Audit logging
   - RBAC policies

---

## Support & Documentation

- **API Documentation**: `GET /api` returns endpoint listing
- **Terminal UI**: `http://localhost:3333/warp-terminal`
- **Access Points**: `GET /access` shows all available routes
- **Health Status**: `GET /health` for liveness check

---

**Last Updated:** August 8, 2026  
**Maintained By:** Development Team  
**License:** MIT
