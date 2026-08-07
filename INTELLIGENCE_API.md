# Brain Control Center - Intelligence & Obsidian API

Complete REST API documentation for the intelligence and memory layers of the Brain Control Center.

## Overview

The Intelligence API provides:
- Error diagnostics with 30+ patterns
- Repair suggestions (safe, approval-needed, dangerous)
- Learning from execution patterns
- Multi-source intelligent suggestions
- Execution history tracking

The Obsidian API provides:
- Automatic note creation and sync
- Template management
- Vault configuration
- Sync history and status

## Intelligence API (`/api/intelligence`)

### Diagnostics

#### POST `/diagnose`
Diagnose an error with optional context.

**Request:**
```json
{
  "error": "connection refused",
  "context": {
    "service": "ollama",
    "port": 11434
  }
}
```

**Response:**
```json
{
  "success": true,
  "diagnosis": {
    "id": "uuid",
    "timestamp": "2024-01-15T10:30:00Z",
    "errorMessage": "connection refused",
    "primary": {
      "errorType": "connection",
      "service": "any",
      "severity": "high",
      "confidence": 0.9
    },
    "matches": [...]
  }
}
```

#### GET `/diagnose/history?limit=50`
Get diagnosis history.

#### GET `/diagnose/service/:service`
Get errors for specific service (lmstudio, ollama, qdrant, n8n, searxng, obsidian).

---

### Repairs

#### POST `/repair/suggest`
Get repair suggestions for a diagnosis.

**Request:**
```json
{
  "diagnosis": {
    "primary": {
      "errorType": "connection",
      "service": "ollama"
    }
  }
}
```

**Response:**
```json
{
  "success": true,
  "suggestions": {
    "repairs": [
      {
        "id": "uuid",
        "action": "check_service_running",
        "description": "Check if service is running",
        "category": "safe",
        "isDangerous": false,
        "needsApproval": false,
        "canAutoExecute": false
      }
    ]
  }
}
```

#### GET `/repair/history?limit=100`
Get repair history.

#### GET `/repair/category/:category`
Get repairs by category: `safe`, `safe_with_approval`, `dangerous`.

---

### Learning

#### POST `/learn`
Record learning from execution.

**Request:**
```json
{
  "execution": {
    "command": "ollama list",
    "status": "success",
    "durationMs": 245,
    "error": null,
    "metadata": {
      "service": "ollama"
    }
  }
}
```

#### GET `/learn/patterns/:command`
Get learned patterns for a command.

#### GET `/learn/reliability?command=ollama%20list`
Predict command reliability based on history.

**Response:**
```json
{
  "success": true,
  "reliability": {
    "command": "ollama list",
    "isReliable": true,
    "successRate": 0.92,
    "confidence": 0.85,
    "recommendation": "Safe to use"
  }
}
```

#### GET `/learn/summary`
Get learning summary (total patterns, success rate, etc).

#### GET `/learn/reliable?minConfidence=0.8`
Get high-confidence patterns.

#### GET `/learn/problematic?maxSuccessRate=0.5`
Get problematic patterns with low success rates.

---

### Suggestions

#### POST `/suggest`
Get intelligent suggestions based on current context.

**Request:**
```json
{
  "context": {
    "limit": 100
  }
}
```

**Response:**
```json
{
  "success": true,
  "suggestions": {
    "suggestions": [
      {
        "id": "uuid",
        "type": "frequent_command",
        "priority": "medium",
        "title": "Frequently Used Command",
        "message": "You often run: 'npm start' (5 times)",
        "confidence": 0.5
      }
    ]
  }
}
```

#### GET `/suggest/service/:service`
Get suggestions for a specific service.

---

### Execution Tracking

#### POST `/execution`
Record a command execution.

**Request:**
```json
{
  "command": "ollama list",
  "status": "success",
  "startTime": "2024-01-15T10:30:00Z",
  "endTime": "2024-01-15T10:30:01Z",
  "durationMs": 1000,
  "output": "mistral-7b...",
  "metadata": {
    "service": "ollama"
  }
}
```

#### GET `/execution/history?limit=100&status=success`
Get execution history with optional filters:
- `limit`: number of records
- `status`: success, error, pending
- `commandId`: filter by command

---

### Health

#### GET `/health`
Health check for intelligence layer.

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "components": {
    "diagnostician": "ready",
    "repairAgent": "ready",
    "learner": "ready",
    "suggester": "ready"
  },
  "learningStatus": {
    "totalPatterns": 45,
    "averageSuccessRate": "87.3%"
  }
}
```

---

## Obsidian API (`/api/obsidian`)

### Initialization

#### POST `/initialize`
Initialize Obsidian vault connection.

**Request:**
```json
{
  "vaultPath": "~/Documents/Obsidian Vault"
}
```

---

### Note Creation

#### POST `/execution-note`
Create an execution note.

**Request:**
```json
{
  "execution": {
    "id": "exec-123",
    "command": "ollama list",
    "status": "success",
    "startTime": "2024-01-15T10:30:00Z",
    "output": "Models listed"
  },
  "templateName": "success"
}
```

#### POST `/daily-summary`
Create daily summary note.

**Request:**
```json
{
  "date": "2024-01-15"
}
```

#### POST `/learning-summary`
Create learning summary note.

**Request:**
```json
{
  "summary": {
    "totalPatterns": 45,
    "averageSuccessRate": 0.873,
    "reliablePatterns": 38,
    "problematicPatterns": 2
  }
}
```

#### POST `/diagnosis-note`
Create error diagnosis note.

**Request:**
```json
{
  "diagnosis": {
    "id": "diag-123",
    "errorMessage": "connection refused",
    "primary": {
      "errorType": "connection",
      "severity": "high"
    }
  }
}
```

#### POST `/index`
Create or update index note.

---

### Templates

#### GET `/templates`
List all available templates.

**Response:**
```json
{
  "success": true,
  "templates": [
    "execution",
    "success",
    "error",
    "diagnosis",
    "repair",
    "performance",
    "service",
    "learning",
    "dailySummary",
    "weeklyReport"
  ],
  "count": 10
}
```

#### GET `/templates/:name`
Get template details and variables.

**Response:**
```json
{
  "success": true,
  "name": "execution",
  "template": "# Execution: {{command}}\n...",
  "variables": ["command", "timestamp", "status", "duration"],
  "variableCount": 4
}
```

#### POST `/templates`
Create custom template.

**Request:**
```json
{
  "name": "custom_template",
  "content": "# Custom\n{{custom_var}}"
}
```

#### POST `/render-template`
Render template with data.

**Request:**
```json
{
  "templateName": "execution",
  "data": {
    "command": "npm start",
    "timestamp": "2024-01-15T10:30:00Z",
    "status": "success"
  }
}
```

---

### Sync Management

#### GET `/syncs?limit=100&status=synced`
Get Obsidian sync history.

**Response:**
```json
{
  "success": true,
  "syncs": [
    {
      "id": "sync-123",
      "executionId": "exec-123",
      "vaultPath": "~/Documents/Obsidian Vault",
      "notePath": "Brain Control Center/2024-01-15/...",
      "status": "synced",
      "created_at": "2024-01-15T10:30:00Z"
    }
  ],
  "count": 42
}
```

#### GET `/syncs/status/:status`
Get syncs by status: `synced`, `error`, `pending`.

---

### Configuration

#### GET `/config`
Get current Obsidian configuration.

**Response:**
```json
{
  "success": true,
  "config": {
    "vaultPath": "~/Documents/Obsidian Vault",
    "notesPath": "Brain Control Center",
    "enabled": true,
    "autoCreateFolders": true
  }
}
```

#### PUT `/config`
Update Obsidian configuration.

**Request:**
```json
{
  "vaultPath": "~/Obsidian/MyVault",
  "enabled": true
}
```

---

### Health

#### GET `/health`
Health check for Obsidian integration.

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "vaultInitialized": true,
  "vaultPath": "~/Documents/Obsidian Vault",
  "recentSyncs": 42,
  "successfulSyncs": 40,
  "successRate": "95.2%"
}
```

---

## Error Patterns Detected

The diagnostician recognizes 30+ error patterns:

### Connection Errors
- `connection_refused` - Service not responding
- `timeout` - Request timed out
- `port_in_use` - Port already in use
- `network_unreachable` - Network unreachable

### Memory Errors
- `out_of_memory` - System OOM
- `memory_limit_exceeded` - Process exceeded limit

### Model/Service Errors
- `model_not_found` - Model file missing
- `model_loading_failed` - Load failure
- `service_down` - Service not running
- `collection_not_found` - Vector collection missing
- `workflow_missing` - Workflow undefined

### File/Permission Errors
- `file_not_found` - File missing
- `permission_denied` - Access denied
- `vault_not_found` - Obsidian vault missing

### Network Errors
- `dns_resolution_failed` - DNS lookup failed

---

## Note Templates

### Available Templates

1. **execution** - Generic execution report
2. **success** - Successful execution
3. **error** - Failed execution with error details
4. **diagnosis** - Error diagnosis report
5. **repair** - Repair suggestions
6. **performance** - Performance analysis
7. **service** - Service status report
8. **learning** - Learning insights
9. **dailySummary** - Daily execution summary
10. **weeklyReport** - Weekly metrics and trends

Each template uses `{{variable}}` syntax for substitution.

---

## Configuration Files

### `config/healingPatterns.yaml`
Defines error patterns and their solutions:
- 13 common errors mapped
- Step-by-step repair procedures
- Service-specific configurations

### `config/obsidian.config.yaml`
Obsidian vault configuration:
- Folder structure
- Naming conventions
- Sync settings
- Archiving policy
- Performance tuning

---

## Safety & Permissions

### Auto-Repair Disabled by Default
```javascript
const repairAgent = new RepairAgent({ 
  enableAutoRepair: false  // Dangerous operations disabled
});
```

### Repair Categories
- **safe**: Can auto-execute
- **safe_with_approval**: Requires approval
- **dangerous**: Requires explicit user approval

---

## Example Workflows

### 1. Diagnose & Repair
```bash
# Diagnose error
POST /api/intelligence/diagnose
{ "error": "connection refused", "context": { "service": "ollama" } }

# Get repairs
POST /api/intelligence/repair/suggest
{ "diagnosis": { ... } }

# Auto-create diagnosis note in Obsidian
POST /api/obsidian/diagnosis-note
{ "diagnosis": { ... } }
```

### 2. Record Execution & Learn
```bash
# Record execution
POST /api/intelligence/execution
{ "command": "ollama list", "status": "success", "durationMs": 245 }

# Check reliability
GET /api/intelligence/learn/reliability?command=ollama%20list

# Create daily summary
POST /api/obsidian/daily-summary
{ "date": "2024-01-15" }
```

### 3. Get Intelligent Suggestions
```bash
# Get context-aware suggestions
POST /api/intelligence/suggest
{ "context": { "limit": 100 } }

# Get service-specific suggestions
GET /api/intelligence/suggest/service/ollama
```

---

## Integration Examples

### With Command Executor
```javascript
import intelligenceRouter from './api/intelligence.js';
import obsidianRouter from './api/obsidian.js';

app.use('/api/intelligence', intelligenceRouter);
app.use('/api/obsidian', obsidianRouter);
```

### With Dashboard
```javascript
// On error
const diagnosis = await diagnostician.diagnose(error);
const repairs = repairAgent.suggestRepairs(diagnosis);

// Auto-document
await obsidianSync.createDiagnosisNote(diagnosis);

// Get suggestions
const suggestions = await suggester.getSuggestions(context);
```

---

## Database Schema

### Executions Table
- `id`: UUID
- `command_id`: Command identifier
- `command`: Full command text
- `status`: success, error, pending
- `start_time`: ISO timestamp
- `end_time`: ISO timestamp
- `duration_ms`: Execution time
- `output`: Command output
- `error`: Error message
- `metadata`: JSON object
- `created_at`, `updated_at`: Timestamps

### Error Patterns Table
- `error_type`: Type of error
- `error_signature`: Unique pattern
- `frequency`: How many times seen
- `last_seen`, `first_seen`: Timestamps
- `solutions`: Suggested fixes (JSON)

### Learning Data Table
- `pattern_type`: Type (command_success, error_frequency, etc)
- `pattern`: Generalized pattern
- `success_count`, `failure_count`: Metrics
- `confidence_score`: 0-1 score

---

## Performance Considerations

- Database uses WAL mode for concurrent access
- Suggester caches results for 60 seconds
- Obsidian sync batches operations
- Max output size: 10KB per execution note
- Max file size for sync: 1MB

---

For more details, see `src/intelligence/`, `src/integrations/`, and `src/api/` directories.
