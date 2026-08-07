# Remote Machine Server - API Documentation

## Base URL
```
http://localhost:3333  (local development)
https://100.x.x.x:3333 (remote via Tailscale)
```

## Authentication

### Bearer Token (Agents)
```bash
curl -H "Authorization: Bearer YOUR_API_TOKEN" \
  http://localhost:3333/api/machine/exec
```

### JWT Token (Web UI)
```bash
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:3333/api/machine/system
```

### Session Cookie (Web UI)
```bash
curl -b "session=YOUR_SESSION_COOKIE" \
  http://localhost:3333/api/machine/system
```

## Status Codes
- `200` — Success
- `201` — Created
- `400` — Bad Request
- `401` — Unauthorized
- `403` — Forbidden
- `404` — Not Found
- `408` — Timeout
- `429` — Rate Limited
- `500` — Server Error

## Response Format

### Success
```json
{
  "success": true,
  "data": { ... },
  "timestamp": "2026-08-07T17:08:46Z"
}
```

### Error
```json
{
  "success": false,
  "error": "Command execution failed",
  "code": "EXEC_ERROR",
  "details": "...",
  "timestamp": "2026-08-07T17:08:46Z"
}
```

---

## Health & System

### Get Health Status
```
GET /api/machine/health
```

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "uptime": 3600,
    "timestamp": "2026-08-07T17:08:46Z"
  }
}
```

### Get System Information
```
GET /api/machine/system
```

**Response:**
```json
{
  "success": true,
  "data": {
    "hostname": "david-macbook",
    "platform": "darwin",
    "arch": "arm64",
    "cpus": 8,
    "memory": {
      "total": 17179869184,
      "free": 4294967296,
      "used": 12884901888,
      "percent": 75
    },
    "uptime": 3600,
    "loadavg": [1.5, 2.0, 1.8],
    "timestamp": "2026-08-07T17:08:46Z"
  }
}
```

---

## File Operations

### List Files
```
GET /api/machine/files?path=/Users/davidnows&limit=100&offset=0
```

**Query Parameters:**
- `path` (required) — Directory path
- `limit` (optional, default: 100) — Max results
- `offset` (optional, default: 0) — Pagination offset

**Response:**
```json
{
  "success": true,
  "data": {
    "path": "/Users/davidnows",
    "total": 25,
    "files": [
      {
        "name": "Desktop",
        "type": "directory",
        "size": 4096,
        "mode": "755",
        "modified": "2026-08-07T10:00:00Z",
        "isHidden": false
      },
      {
        "name": "file.txt",
        "type": "file",
        "size": 1024,
        "mode": "644",
        "modified": "2026-08-07T09:00:00Z",
        "isHidden": false
      }
    ]
  }
}
```

### Read File
```
GET /api/machine/file/read?path=/Users/davidnows/file.txt
```

**Query Parameters:**
- `path` (required) — File path

**Response:**
```json
{
  "success": true,
  "data": {
    "path": "/Users/davidnows/file.txt",
    "content": "file content here...",
    "size": 1024,
    "encoding": "utf-8"
  }
}
```

### Write File
```
POST /api/machine/file/write
Content-Type: application/json

{
  "path": "/Users/davidnows/newfile.txt",
  "content": "file content",
  "append": false,
  "mode": "644"
}
```

**Request Body:**
- `path` (required) — File path
- `content` (required) — File content
- `append` (optional, default: false) — Append to file
- `mode` (optional) — Unix file mode

**Response:**
```json
{
  "success": true,
  "data": {
    "path": "/Users/davidnows/newfile.txt",
    "size": 12,
    "created": true
  }
}
```

### Delete File
```
POST /api/machine/file/delete
Content-Type: application/json

{
  "path": "/Users/davidnows/file.txt",
  "recursive": false
}
```

**Request Body:**
- `path` (required) — File/directory path
- `recursive` (optional, default: false) — Delete recursively

**Response:**
```json
{
  "success": true,
  "data": {
    "path": "/Users/davidnows/file.txt",
    "deleted": true
  }
}
```

### Rename File
```
POST /api/machine/file/rename
Content-Type: application/json

{
  "oldPath": "/Users/davidnows/old.txt",
  "newPath": "/Users/davidnows/new.txt"
}
```

**Request Body:**
- `oldPath` (required) — Current path
- `newPath` (required) — New path

**Response:**
```json
{
  "success": true,
  "data": {
    "oldPath": "/Users/davidnows/old.txt",
    "newPath": "/Users/davidnows/new.txt"
  }
}
```

### Upload File
```
POST /api/machine/file/upload
Content-Type: multipart/form-data

file=<binary_data>
path=/Users/davidnows/Uploads/
```

**Form Data:**
- `file` (required) — File binary data
- `path` (required) — Destination directory

**Response:**
```json
{
  "success": true,
  "data": {
    "path": "/Users/davidnows/Uploads/filename.txt",
    "size": 2048,
    "url": "/api/machine/file/download?path=/Users/davidnows/Uploads/filename.txt"
  }
}
```

### Download File
```
GET /api/machine/file/download?path=/Users/davidnows/file.txt
```

Returns binary file data with appropriate headers.

---

## Command Execution

### Execute Command
```
POST /api/machine/exec
Content-Type: application/json

{
  "command": "npm start",
  "timeout": 30000,
  "cwd": "/Users/davidnows/project",
  "env": {
    "DEBUG": "true"
  }
}
```

**Request Body:**
- `command` (required) — Command to execute
- `timeout` (optional, default: 30000) — Timeout in milliseconds
- `cwd` (optional) — Working directory
- `env` (optional) — Environment variables

**Response:**
```json
{
  "success": true,
  "data": {
    "pid": 12345,
    "command": "npm start",
    "exitCode": 0,
    "stdout": "Server running on port 3000\n",
    "stderr": "",
    "duration": 1500,
    "timestamp": "2026-08-07T17:08:46Z"
  }
}
```

### Interactive Shell (WebSocket)
```
WS /api/machine/shell?token=YOUR_JWT_TOKEN
```

**Connect:**
```javascript
const ws = new WebSocket('ws://localhost:3333/api/machine/shell?token=YOUR_TOKEN');
```

**Send Input:**
```javascript
ws.send(JSON.stringify({
  type: "input",
  data: "ls -la\n"
}));
```

**Receive Output:**
```javascript
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.type === 'output') {
    console.log(msg.data); // terminal output
  }
};
```

**Message Types:**
- `output` — Terminal output
- `error` — Error message
- `exit` — Shell exit
- `resize` — Terminal resize (send only)

**Example:**
```javascript
ws.send(JSON.stringify({
  type: "resize",
  cols: 80,
  rows: 24
}));
```

---

## Process Management

### List Processes
```
GET /api/machine/processes
```

**Response:**
```json
{
  "success": true,
  "data": {
    "total": 250,
    "processes": [
      {
        "pid": 1,
        "name": "launchd",
        "cpu": 0.1,
        "memory": 10485760,
        "command": "/sbin/launchd"
      },
      {
        "pid": 450,
        "name": "node",
        "cpu": 2.5,
        "memory": 314572800,
        "command": "node src/index.js"
      }
    ]
  }
}
```

### Get Process Details
```
GET /api/machine/process/:pid
```

**Response:**
```json
{
  "success": true,
  "data": {
    "pid": 450,
    "name": "node",
    "command": "node src/index.js",
    "cwd": "/Users/davidnows/project",
    "cpu": 2.5,
    "memory": 314572800,
    "state": "S",
    "user": "davidnows",
    "startTime": "2026-08-07T15:00:00Z"
  }
}
```

### Kill Process
```
POST /api/machine/process/kill
Content-Type: application/json

{
  "pid": 450,
  "signal": "SIGTERM"
}
```

**Request Body:**
- `pid` (required) — Process ID
- `signal` (optional, default: "SIGTERM") — Signal to send

**Response:**
```json
{
  "success": true,
  "data": {
    "pid": 450,
    "killed": true,
    "signal": "SIGTERM"
  }
}
```

### Launch Application
```
POST /api/machine/app/launch
Content-Type: application/json

{
  "command": "npm start",
  "cwd": "/Users/davidnows/project",
  "detached": true
}
```

**Request Body:**
- `command` (required) — Command to launch
- `cwd` (optional) — Working directory
- `detached` (optional, default: true) — Launch in background

**Response:**
```json
{
  "success": true,
  "data": {
    "pid": 12345,
    "command": "npm start",
    "launched": true
  }
}
```

---

## Authentication

### Get Token
```
POST /api/machine/auth/token
Content-Type: application/json

{
  "username": "david",
  "password": "your_password"
}
```

**Request Body:**
- `username` (required) — User ID
- `password` (required) — Password

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 86400,
    "type": "Bearer"
  }
}
```

### Validate Token
```
GET /api/machine/auth/validate
Authorization: Bearer YOUR_JWT_TOKEN
```

**Response:**
```json
{
  "success": true,
  "data": {
    "valid": true,
    "user": "david",
    "expiresAt": "2026-08-08T17:08:46Z"
  }
}
```

### Logout
```
POST /api/machine/auth/logout
Authorization: Bearer YOUR_JWT_TOKEN
```

**Response:**
```json
{
  "success": true,
  "data": {
    "logged_out": true
  }
}
```

---

## Error Examples

### Unauthorized
```
Status: 401

{
  "success": false,
  "error": "Unauthorized",
  "code": "AUTH_FAILED",
  "details": "Missing or invalid token"
}
```

### Permission Denied
```
Status: 403

{
  "success": false,
  "error": "Permission Denied",
  "code": "PERMISSION_DENIED",
  "details": "User 'david' cannot kill process 1 (launchd)"
}
```

### Not Found
```
Status: 404

{
  "success": false,
  "error": "Not Found",
  "code": "FILE_NOT_FOUND",
  "details": "File '/Users/davidnows/nonexistent.txt' not found"
}
```

### Timeout
```
Status: 408

{
  "success": false,
  "error": "Timeout",
  "code": "EXEC_TIMEOUT",
  "details": "Command execution exceeded 30000ms timeout"
}
```

### Rate Limited
```
Status: 429

{
  "success": false,
  "error": "Rate Limited",
  "code": "RATE_LIMITED",
  "details": "Too many requests. Try again in 60 seconds.",
  "retryAfter": 60
}
```

---

## Rate Limiting

All endpoints are rate-limited to **100 requests per minute** per user.

**Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1659877200
```

When rate limited, the server returns:
```
Status: 429
Retry-After: 60
```

---

## Pagination

File listing and process listing support pagination:

```
GET /api/machine/files?path=/&limit=50&offset=0
```

**Parameters:**
- `limit` — Max results (1-1000, default: 100)
- `offset` — Skip N results (default: 0)

**Response includes:**
```json
{
  "data": {
    "total": 250,
    "limit": 50,
    "offset": 0,
    "files": [...]
  }
}
```

---

## Webhooks (Future)

Webhooks will support real-time event notifications:

```
POST https://your-webhook-url.com/events
X-Signature: sha256=...

{
  "type": "process.started",
  "data": { "pid": 123, "command": "npm start" },
  "timestamp": "2026-08-07T17:08:46Z"
}
```

Event types:
- `process.started`
- `process.killed`
- `file.created`
- `file.deleted`
- `command.executed`

---

## OpenAPI Spec

Full OpenAPI 3.0 specification available at `/api/docs` when running locally.

```bash
curl http://localhost:3333/api/docs | jq
```
