# Remote Machine Server - Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     Remote Clients                              │
│  (Web UI, Agents, Mobile Apps via Tailscale or VPN)            │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTPS/WSS
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│               Express Server (Port 3333)                        │
├─────────────────────────────────────────────────────────────────┤
│  Middleware Layer                                               │
│  ├─ CORS & Security Headers                                    │
│  ├─ Authentication (JWT, Bearer Token, Tailscale)             │
│  ├─ Rate Limiting (100 req/min)                               │
│  └─ Audit Logging                                              │
├─────────────────────────────────────────────────────────────────┤
│  Route Handlers                                                 │
│  ├─ /api/machine/files/* (File Operations)                    │
│  ├─ /api/machine/exec (Command Execution)                    │
│  ├─ /api/machine/shell (WebSocket Terminal)                  │
│  ├─ /api/machine/processes (Process Management)              │
│  ├─ /api/machine/system (System Info)                        │
│  └─ /api/machine/auth (Authentication)                       │
├─────────────────────────────────────────────────────────────────┤
│  Core Modules                                                   │
│  ├─ FileExplorer (fs, path utilities)                         │
│  ├─ ShellExecutor (child_process, PTY)                        │
│  ├─ ProcessManager (ps-based management)                      │
│  ├─ Permissions (Fine-grained ACL)                           │
│  ├─ AuditLog (SQLite database)                                │
│  └─ WebSocket Handler (Real-time communication)              │
└──────────────────────────┬──────────────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
   ┌─────────┐       ┌──────────┐      ┌──────────┐
   │ Logs    │       │ Data     │      │ Audit    │
   │ *.log   │       │ *.db     │      │ *.json   │
   └─────────┘       └──────────┘      └──────────┘
```

## Layered Architecture

### 1. **Presentation Layer** (Public Assets)
- Web UI (`public/index.html`)
- CSS styling (`public/desktop.css`)
- Client-side modules:
  - File Manager UI (`public/fileManager.js`)
  - Terminal UI (`public/terminal.js`)
  - Process Manager UI (`public/processManager.js`)

### 2. **API Layer** (Routes & Endpoints)
- **File Routes** (`src/routes/files.js`)
  - List directories
  - Read/write/delete files
  - Upload files
  - Get file info

- **Execution Routes** (`src/routes/exec.js`)
  - Execute commands
  - Streaming output via WebSocket
  - Timeout & resource limits

- **Process Routes** (`src/routes/processes.js`)
  - List running processes
  - Kill process
  - Get process details (CPU, memory)

- **System Routes** (`src/routes/system.js`)
  - Health check
  - System info (CPU, memory, uptime)
  - Disk usage

- **Auth Routes** (`src/routes/auth.js`)
  - Token generation
  - Session management
  - Permission validation

### 3. **Middleware Layer**
- **Authentication** (`src/middleware/auth.js`)
  - Validates JWT tokens
  - Checks API bearer tokens
  - Validates Tailscale origin
  - Passes user context to routes

- **Rate Limiting** (`src/middleware/rateLimit.js`)
  - Per-user request throttling
  - DOS prevention
  - Configurable limits per endpoint

- **Error Handling** (`src/middleware/errorHandler.js`)
  - Catches route errors
  - Formats error responses
  - Logs errors to audit trail

- **Audit Logging** (`src/middleware/audit.js`)
  - Logs all requests/responses
  - Captures user actions
  - Records success/failure states

### 4. **Core Module Layer**
Reusable, testable business logic:

#### FileExplorer (`src/modules/fileExplorer.js`)
```javascript
class FileExplorer {
  // List files in directory
  async list(path, options) { }
  
  // Read file content
  async read(path) { }
  
  // Write file
  async write(path, content) { }
  
  // Delete file/directory
  async delete(path) { }
  
  // Get file metadata
  async stat(path) { }
  
  // Validate path (security)
  validatePath(path) { }
}
```

#### ShellExecutor (`src/modules/shellExecutor.js`)
```javascript
class ShellExecutor {
  // Execute command, return result
  async execute(command, timeout) { }
  
  // Start interactive shell (PTY)
  startPTY(cwd) { }
  
  // Validate command against whitelist
  validateCommand(command) { }
  
  // Kill running process
  kill(pid) { }
}
```

#### ProcessManager (`src/modules/processManager.js`)
```javascript
class ProcessManager {
  // List all processes
  async list() { }
  
  // Get process details
  async getDetails(pid) { }
  
  // Kill process
  async kill(pid) { }
  
  // Launch app/command
  async launch(cmd, cwd) { }
}
```

#### Permissions (`src/modules/permissions.js`)
```javascript
class Permissions {
  // Check if user can perform action
  can(user, action, resource) { }
  
  // Validate file access
  validateFileAccess(user, path, operation) { }
  
  // Validate command execution
  validateCommand(user, command) { }
  
  // Validate process operation
  validateProcessOp(user, pid, operation) { }
}
```

#### AuditLog (`src/modules/auditLog.js`)
```javascript
class AuditLog {
  // Log action
  async log(action, user, resource, result) { }
  
  // Query logs
  async query(filters) { }
  
  // Get user activity
  async getUserActivity(userId) { }
}
```

### 5. **Utility Layer**
Helper functions:

- **Logger** (`src/utils/logger.js`)
  - Structured logging (JSON format)
  - Log levels (debug, info, warn, error)
  - File rotation support

- **Config** (`src/utils/config.js`)
  - Load environment variables
  - Validate configuration
  - Provide defaults

## Communication Patterns

### REST API (HTTP)
```
Client → POST /api/machine/exec
       ← { success: true, output: "..." }
```

**Advantages:**
- Simple request/response
- Stateless
- Easy to test
- Standard REST conventions

**Use cases:**
- File operations
- Non-interactive command execution
- Process management
- System info queries

### WebSocket (WS)
```
Client → WS /api/machine/shell
       ↔ { type: "input", data: "ls\n" }
       ← { type: "output", data: "total 100\n..." }
```

**Advantages:**
- Bidirectional
- Low latency
- Persistent connection
- Real-time streaming

**Use cases:**
- Interactive terminal
- Streaming output
- Live process monitoring
- Real-time notifications

## Data Flow Examples

### File Read Operation
```
1. Client: GET /api/machine/files?path=/Users/david
2. Middleware: Check auth token ✓
3. Middleware: Rate limit ✓
4. Route: Call fileExplorer.list()
5. Module: fs.readdir() + stat() for each file
6. Module: Validate paths
7. Route: Format response
8. Middleware: Log to audit trail
9. Response: 200 { files: [...] }
```

### Command Execution with Streaming
```
1. Client: POST /api/machine/exec { command: "npm start" }
2. Middleware: Check auth ✓
3. Middleware: Rate limit ✓
4. Route: Validate command ✓
5. Module: Start child_process
6. Module: Stream stdout/stderr
7. SSE/WebSocket: Send output chunks in real-time
8. Client: Receives updates
9. Module: Wait for process exit
10. Response: { exitCode, output }
11. Middleware: Audit log success
```

### WebSocket Terminal Session
```
1. Client: Connect to WS /api/machine/shell
2. Middleware: Validate token ✓
3. Module: Create PTY
4. Module: Spawn shell process
5. Client: Send "ls\n"
6. Module: Write to PTY stdin
7. Module: Read from PTY stdout
8. Server: Send output frame
9. Client: Display output
10. Repeat 5-9 until disconnect
```

## Security Layers

### 1. Network Layer
- Tailscale: Private VPN tunnel (100.x.x.x)
- TLS: HTTPS/WSS encryption

### 2. Authentication Layer
- JWT tokens: Signed, expiring sessions
- API tokens: Static tokens for agents
- Session cookies: Web UI sessions

### 3. Authorization Layer
- Per-user permissions
- File path allowlists/blocklists
- Command whitelisting
- Process kill restrictions

### 4. Execution Layer
- Command validation
- Timeout enforcement
- Resource limits
- Signal handling

### 5. Audit Layer
- All actions logged
- User identification
- Timestamp + context
- Success/failure status

## Configuration Management

```
.env (local)
├─ NODE_ENV
├─ PORT
├─ JWT_SECRET
├─ API_TOKEN
├─ SHELL_WHITELIST
├─ ALLOWED_KILL_PROCESSES
└─ (50+ variables)

Config Loader (src/utils/config.js)
├─ Load from .env
├─ Validate against schema
├─ Apply defaults
└─ Export merged config

Usage:
const config = require('./utils/config');
console.log(config.PORT); // 3333
```

## Error Handling Strategy

```
Error Hierarchy:
├─ ValidationError (400)
│  └─ Invalid path, command, parameters
├─ AuthenticationError (401)
│  └─ Missing/invalid token
├─ AuthorizationError (403)
│  └─ Permission denied
├─ NotFoundError (404)
│  └─ File, process not found
├─ TimeoutError (408)
│  └─ Command execution timeout
└─ ServerError (500)
   └─ Internal error
```

## Deployment Patterns

### Development
```bash
npm run dev
# Runs with nodemon, hot reload
```

### Local Production
```bash
npm start
# Single process, fixed memory
```

### Docker
```bash
docker-compose up
# Isolated, volume mounts, networking
```

### Kubernetes
```bash
kubectl apply -f k8s/
# Multi-replica, load balancing, auto-recovery
```

## Performance Considerations

1. **File Operations**
   - Stream large files
   - Limit directory listing (pagination)
   - Cache file metadata briefly

2. **Command Execution**
   - Set timeouts (default 30s)
   - Limit concurrent commands (10)
   - Buffer output (10MB max)

3. **Process Management**
   - Cache process list (5s TTL)
   - Limit concurrent ps calls (1)

4. **WebSocket**
   - Ping/pong keepalive (30s)
   - Message size limits (1MB)
   - Connection timeout (1 hour)

## Testing Architecture

```
tests/
├─ unit/
│  ├─ modules/
│  │  ├─ fileExplorer.test.js
│  │  ├─ shellExecutor.test.js
│  │  ├─ permissions.test.js
│  │  └─ auditLog.test.js
│  └─ utils/
│     ├─ config.test.js
│     └─ logger.test.js
├─ integration/
│  ├─ api/
│  │  ├─ files.test.js
│  │  ├─ exec.test.js
│  │  └─ auth.test.js
│  └─ websocket.test.js
└─ fixtures/
   ├─ test-files/
   └─ mock-data.js
```

## Future Scalability

1. **Horizontal Scaling**
   - Multiple server instances
   - Shared audit log database
   - Session store (Redis)

2. **Advanced Features**
   - Kubernetes pod management
   - SSH agent integration
   - Blockchain audit trail
   - Multi-tenancy

3. **Performance Optimization**
   - WebRTC for direct P2P
   - Edge computing nodes
   - Caching layer (Redis)
   - Message queue (Bull/RabbitMQ)
