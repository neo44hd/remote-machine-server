# Brain Control Center - API Endpoints Documentation

## Overview

The Brain Control Center API provides endpoints for controlling and monitoring your AI stack including LM Studio, Ollama, SearXNG, Qdrant, n8n, OpenWebUI, Obsidian, and GitHub.

## Base URL

```
http://localhost:3333
```

## Health & System Endpoints

### GET /health
Simple health check endpoint.

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/health
```

### GET /
Root endpoint with API information.

**Response:**
```json
{
  "success": true,
  "message": "Brain Control Center - Intelligent Dashboard for AI Stack Operations",
  "documentation": "Visit /api for endpoint documentation",
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/
```

### GET /api
Complete API documentation with all available endpoints.

**Response:**
```json
{
  "success": true,
  "name": "Brain Control Center API",
  "version": "1.0.0",
  "endpoints": {
    "dashboard": {...},
    "commands": {...}
  },
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/api
```

---

## Dashboard Endpoints

### GET /api/dashboard/health
Dedicated health check for dashboard.

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/api/dashboard/health
```

### GET /api/dashboard/status
Returns health status of all configured services.

**Response:**
```json
{
  "success": true,
  "timestamp": "2026-08-07T17:21:07.396Z",
  "services": {
    "lmstudio": {
      "name": "LM Studio",
      "icon": "🤖",
      "online": false,
      "url": "http://localhost:1234",
      "timestamp": "2026-08-07T17:21:07.396Z"
    },
    "ollama": {
      "name": "Ollama",
      "icon": "🔗",
      "online": false,
      "url": "http://localhost:11434",
      "timestamp": "2026-08-07T17:21:07.396Z"
    },
    "searxng": {
      "name": "SearXNG",
      "icon": "🔍",
      "online": false,
      "url": "http://localhost:8888",
      "timestamp": "2026-08-07T17:21:07.396Z"
    }
  },
  "summary": {
    "total": 8,
    "online": 0,
    "offline": 8
  }
}
```

**Validation:**
```bash
curl http://localhost:3333/api/dashboard/status

# Check if a specific service is online
curl http://localhost:3333/api/dashboard/status | jq '.services.ollama.online'
```

### GET /api/dashboard/widgets
Returns widget information for UI rendering.

**Response:**
```json
{
  "success": true,
  "timestamp": "2026-08-07T17:21:07.396Z",
  "widgets": [
    {
      "id": "lmstudio",
      "name": "LM Studio",
      "icon": "🤖",
      "category": "models",
      "description": "Local LLM inference engine",
      "status": "offline",
      "url": "http://localhost:1234",
      "commands": ["lmstudio_status", "lmstudio_list_models"],
      "metrics": ["memory_used", "models_loaded", "response_time"],
      "timestamp": "2026-08-07T17:21:07.396Z"
    }
  ],
  "count": 8
}
```

**Validation:**
```bash
curl http://localhost:3333/api/dashboard/widgets

# Count widgets
curl http://localhost:3333/api/dashboard/widgets | jq '.count'

# List widget IDs
curl http://localhost:3333/api/dashboard/widgets | jq '.widgets[].id'
```

### GET /api/dashboard/commands
Returns all available commands grouped by service.

**Response:**
```json
{
  "success": true,
  "timestamp": "2026-08-07T17:21:07.396Z",
  "commands": {
    "lmstudio": [
      {
        "id": "lmstudio_status",
        "label": "Check LM Studio Status",
        "category": "lmstudio",
        "safe": true,
        "documentation": "Get health status of LM Studio service"
      }
    ],
    "ollama": [...],
    "system": [...]
  },
  "total": 25
}
```

**Validation:**
```bash
curl http://localhost:3333/api/dashboard/commands

# Count total commands
curl http://localhost:3333/api/dashboard/commands | jq '.total'

# List commands for a specific service
curl http://localhost:3333/api/dashboard/commands | jq '.commands.ollama'
```

### GET /api/dashboard/services
Returns detailed service configuration and available commands.

**Response:**
```json
{
  "success": true,
  "timestamp": "2026-08-07T17:21:07.396Z",
  "services": {
    "lmstudio": {
      "name": "LM Studio",
      "icon": "🤖",
      "description": "Local LLM inference engine",
      "url": "http://localhost:1234",
      "category": "models",
      "enabled": true,
      "commands": ["lmstudio_status", "lmstudio_list_models"]
    }
  },
  "count": 8
}
```

**Validation:**
```bash
curl http://localhost:3333/api/dashboard/services

# Check if Ollama is enabled
curl http://localhost:3333/api/dashboard/services | jq '.services.ollama.enabled'
```

### GET /api/dashboard/statistics
Returns command execution statistics.

**Response:**
```json
{
  "success": true,
  "timestamp": "2026-08-07T17:21:07.396Z",
  "statistics": {
    "totalCommands": 25,
    "totalExecutions": 0,
    "successCount": 0,
    "errorCount": 0,
    "averageDuration": 0,
    "byCategory": {...},
    "byService": {...}
  }
}
```

**Validation:**
```bash
curl http://localhost:3333/api/dashboard/statistics
```

---

## Command Endpoints

### GET /api/command/list
List all available commands with optional filters.

**Query Parameters:**
- `service` (optional): Filter by service name
- `category` (optional): Filter by category

**Response:**
```json
{
  "success": true,
  "commands": [
    {
      "id": "lmstudio_status",
      "label": "Check LM Studio Status",
      "category": "lmstudio",
      "service": "lmstudio",
      "safe": true,
      "documentation": "Get health status of LM Studio service"
    }
  ],
  "count": 25,
  "filters": {},
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
# List all commands
curl http://localhost:3333/api/command/list

# Filter by service
curl "http://localhost:3333/api/command/list?service=ollama"

# Filter by category
curl "http://localhost:3333/api/command/list?category=system"

# Count commands for ollama service
curl "http://localhost:3333/api/command/list?service=ollama" | jq '.count'
```

### GET /api/command/:commandId
Get detailed information about a specific command.

**Parameters:**
- `commandId` (required): The ID of the command

**Response:**
```json
{
  "success": true,
  "command": {
    "id": "ollama_status",
    "label": "Check Ollama Status",
    "description": "Get list of available Ollama models and status",
    "category": "ollama",
    "service": "ollama",
    "safe": true,
    "executor": "http",
    "params": [],
    "validators": ["service_online"],
    "documentation": "Get list of available Ollama models and status"
  },
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/api/command/ollama_status

# Get command label
curl http://localhost:3333/api/command/ollama_status | jq '.command.label'

# Check if command is safe
curl http://localhost:3333/api/command/ollama_status | jq '.command.safe'
```

### POST /api/command/execute
Execute a command.

**Request Body:**
```json
{
  "commandId": "system_status",
  "params": {}
}
```

**Response:**
```json
{
  "success": true,
  "executionId": "550e8400-e29b-41d4-a716-446655440000",
  "commandId": "system_status",
  "status": "success",
  "output": "Darwin macbook.local 20.6.0 Darwin Kernel Version...",
  "error": null,
  "duration": 125,
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
# Execute a safe command
curl -X POST http://localhost:3333/api/command/execute \
  -H "Content-Type: application/json" \
  -d '{"commandId": "system_status"}'

# Execute a command with parameters
curl -X POST http://localhost:3333/api/command/execute \
  -H "Content-Type: application/json" \
  -d '{"commandId": "searxng_search", "params": {"q": "machine learning"}}'

# Check execution was successful
curl -X POST http://localhost:3333/api/command/execute \
  -H "Content-Type: application/json" \
  -d '{"commandId": "system_status"}' | jq '.success'
```

### GET /api/command/history
Get command execution history.

**Query Parameters:**
- `commandId` (optional): Filter by command ID
- `status` (optional): Filter by status (success/error)
- `limit` (optional, default: 50): Number of records to return
- `offset` (optional, default: 0): Offset for pagination

**Response:**
```json
{
  "success": true,
  "history": [
    {
      "executionId": "550e8400-e29b-41d4-a716-446655440000",
      "commandId": "system_status",
      "status": "success",
      "result": "Darwin macbook...",
      "duration": 125,
      "timestamp": "2026-08-07T17:21:07.396Z"
    }
  ],
  "count": 1,
  "filters": {},
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/api/command/history

# Get last 10 executions
curl "http://localhost:3333/api/command/history?limit=10"

# Get executions for a specific command
curl "http://localhost:3333/api/command/history?commandId=system_status"

# Get only successful executions
curl "http://localhost:3333/api/command/history?status=success"
```

### POST /api/command/validate
Validate a command without executing it.

**Request Body:**
```json
{
  "commandId": "ollama_pull_model",
  "params": {
    "model_name": "mistral:7b"
  }
}
```

**Response:**
```json
{
  "success": true,
  "commandId": "ollama_pull_model",
  "valid": true,
  "errors": [],
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
# Validate a command
curl -X POST http://localhost:3333/api/command/validate \
  -H "Content-Type: application/json" \
  -d '{"commandId": "system_status"}'

# Check validation result
curl -X POST http://localhost:3333/api/command/validate \
  -H "Content-Type: application/json" \
  -d '{"commandId": "system_status"}' | jq '.valid'
```

### GET /api/command/stats/all
Get command execution statistics.

**Response:**
```json
{
  "success": true,
  "statistics": {
    "totalCommands": 25,
    "totalExecutions": 5,
    "successCount": 4,
    "errorCount": 1,
    "averageDuration": 250,
    "byCategory": {...},
    "byService": {...}
  },
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

**Validation:**
```bash
curl http://localhost:3333/api/command/stats/all

# Check success rate
curl http://localhost:3333/api/command/stats/all | jq '.statistics | {total: .totalExecutions, success: .successCount, error: .errorCount}'
```

---

## Error Responses

All endpoints return error responses in the following format:

```json
{
  "success": false,
  "error": "Error message describing what went wrong",
  "timestamp": "2026-08-07T17:21:07.396Z"
}
```

Common HTTP status codes:
- `200 OK` - Request successful
- `400 Bad Request` - Missing or invalid parameters
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

---

## Testing Scripts

### Test all endpoints (requires curl and jq)

```bash
#!/bin/bash

echo "Testing Brain Control Center API..."
echo ""

# Health checks
echo "✓ Health endpoint:"
curl -s http://localhost:3333/health | jq '.status'

echo "✓ Dashboard status:"
curl -s http://localhost:3333/api/dashboard/status | jq '.summary'

echo "✓ Available widgets:"
curl -s http://localhost:3333/api/dashboard/widgets | jq '.count'

echo "✓ Available commands:"
curl -s http://localhost:3333/api/command/list | jq '.count'

echo "✓ Dashboard statistics:"
curl -s http://localhost:3333/api/dashboard/statistics | jq '.statistics.totalCommands'

echo ""
echo "All endpoints working! 🎉"
```

---

## Notes

- All timestamps are in ISO 8601 format (UTC)
- Commands marked with `safe: true` can be executed freely
- Commands marked with `safe: false` require explicit confirmation
- The API automatically handles service health checks and timeouts
- Responses are always in JSON format
