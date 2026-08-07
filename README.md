# 🖥️ Remote Machine Server

**DeX-style remote machine access.** Control your computer remotely like Samsung DeX, but with intelligent APIs for agents.

Access your machine from anywhere (via Tailscale or VPN) through a professional web interface and REST/WebSocket APIs.

## 🎯 What Is This?

Imagine connecting your laptop to an external monitor using DeX — you can see everything, control everything, run apps, access files. **Remote Machine Server brings this to the web:**

- 📁 **File Explorer** — Navigate, upload, download, manage files
- 💻 **Terminal** — Interactive shell access with real-time output
- 🚀 **Process Manager** — View, launch, and kill processes
- 🤖 **Agent APIs** — Programmatic control for AI agents and automation
- 🔐 **Secure** — Tailscale integration, granular permissions, audit logging

## ✨ Features

### For Humans
- Web-based desktop interface (macOS-style)
- Real-time terminal with ANSI colors
- File drag-and-drop, preview, download
- Process monitoring (CPU, memory)
- Activity feed of recent actions

### For Agents
```bash
# Agents can control the machine via REST APIs
curl -H "Authorization: Bearer $TOKEN" \
  -X POST http://localhost:3333/api/machine/exec \
  -d '{"command": "npm start"}' \
  -H "Content-Type: application/json"
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- macOS (Linux/Windows support coming)
- Tailscale (for remote access)

### Installation

```bash
# Clone the repo
git clone https://github.com/neo44hd/remote-machine-server.git
cd remote-machine-server

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Start development server
npm run dev
```

The server starts on `http://localhost:3333`

### Docker

```bash
# Build
npm run docker:build

# Run
npm run docker:run

# Access via Tailscale IP
# http://100.x.x.x:3333
```

## 📡 API Endpoints

### Health & System

```
GET /api/machine/health
GET /api/machine/system
```

### Files

```
GET  /api/machine/files?path=/Users/davidnows
GET  /api/machine/file/read?path=/Users/davidnows/file.txt
POST /api/machine/file/write    { path, content }
POST /api/machine/file/delete   { path }
POST /api/machine/file/rename   { old, new }
```

### Execution

```
POST /api/machine/exec          { command, timeout }
WS   /api/machine/shell         (WebSocket for interactive terminal)
```

### Processes

```
GET  /api/machine/processes
POST /api/machine/process/kill  { pid }
POST /api/machine/app/launch    { cmd, cwd }
```

### Authentication

```
POST /api/machine/auth/token    { username, password }
```

Full OpenAPI documentation available at `/api/docs` (once running).

## 🔐 Security

### Authentication
- **Tailscale:** Private network access only (100.x.x.x)
- **API Token:** Bearer token for agent access
- **Session:** JWT for web interface

### Permissions
Granular control per user:
```json
{
  "user": "david",
  "permissions": {
    "files": {
      "read": ["/Users/davidnows/Projects"],
      "write": ["/Users/davidnows/Projects"],
      "delete": false
    },
    "processes": {
      "view": true,
      "kill": ["npm", "python"]
    },
    "shell": {
      "enabled": true,
      "whitelist": ["ls", "npm", "git"]
    }
  }
}
```

### Audit Logging
Every action is logged:
- Who (user ID)
- What (command/file operation)
- When (timestamp)
- Result (success/error)

## 📁 Project Structure

```
remote-machine-server/
├── src/
│   ├── index.js                    # Entry point
│   ├── server.js                   # Express server setup
│   ├── modules/
│   │   ├── fileExplorer.js        # File operations
│   │   ├── shellExecutor.js       # Command execution
│   │   ├── processManager.js      # Process control
│   │   ├── permissions.js         # Authorization
│   │   ├── auditLog.js            # Logging
│   │   └── websocket.js           # WebSocket handler
│   ├── routes/
│   │   ├── files.js               # File endpoints
│   │   ├── exec.js                # Execution endpoints
│   │   ├── processes.js           # Process endpoints
│   │   ├── system.js              # System info endpoints
│   │   └── auth.js                # Authentication
│   ├── middleware/
│   │   ├── auth.js                # Token validation
│   │   ├── errorHandler.js        # Error handling
│   │   ├── rateLimit.js           # Rate limiting
│   │   └── audit.js               # Audit logging
│   ├── utils/
│   │   ├── logger.js              # Logging utility
│   │   └── config.js              # Configuration management
│   └── public/
│       ├── index.html             # Web interface
│       ├── desktop.css            # Styling
│       ├── fileManager.js         # File explorer UI
│       ├── terminal.js            # Terminal UI
│       └── processManager.js      # Process UI
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── entrypoint.sh
├── docs/
│   ├── API.md                     # OpenAPI docs
│   ├── ARCHITECTURE.md            # Design docs
│   ├── DEPLOYMENT.md              # Deployment guide
│   └── SECURITY.md                # Security guidelines
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── package.json
├── README.md
└── LICENSE
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm test:watch

# Coverage report
npm run test:coverage
```

Tests include:
- Unit tests for each module
- Integration tests for API endpoints
- Security tests for permission validation
- Performance tests

## 📚 Documentation

- **[API Documentation](./docs/API.md)** — Detailed endpoint specs
- **[Architecture](./docs/ARCHITECTURE.md)** — System design
- **[Security](./docs/SECURITY.md)** — Security best practices
- **[Deployment](./docs/DEPLOYMENT.md)** — Production setup

## 🔌 Integration

### With AI Provider Hub
```javascript
// In ai-provider-hub, agents can call:
const response = await fetch('http://localhost:3333/api/machine/exec', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${MACHINE_API_TOKEN}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    command: 'npm start',
    timeout: 30000
  })
});
```

### With Other Services
The server exposes standard REST + WebSocket APIs. Can be integrated with:
- Home Assistant (via REST calls)
- n8n workflows (via HTTP nodes)
- Custom scripts (via API client)
- Mobile apps (via REST API)

## 🚢 Deployment

### Local Development
```bash
npm run dev
```

### Docker (Recommended)
```bash
docker-compose up
```

### Tailscale Access
```bash
# From any device on Tailscale network:
https://100.x.x.x:3333
```

### Production
See [DEPLOYMENT.md](./docs/DEPLOYMENT.md) for production setup with:
- SSL/TLS certificates
- Reverse proxy (nginx)
- Process manager (PM2/systemd)
- Monitoring (Prometheus/Grafana)

## 🤝 Contributing

Contributions welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md)

Development workflow:
1. Fork the repo
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Write tests
4. Make changes
5. Run linter (`npm run lint`)
6. Commit with message (`git commit -m 'Add amazing feature'`)
7. Push to branch (`git push origin feature/amazing-feature`)
8. Open Pull Request

## 📝 License

MIT License - see [LICENSE](./LICENSE) file

## 🆘 Support

- **Issues:** [GitHub Issues](https://github.com/neo44hd/remote-machine-server/issues)
- **Discussions:** [GitHub Discussions](https://github.com/neo44hd/remote-machine-server/discussions)
- **Documentation:** [Full docs](./docs/)

## 🗺️ Roadmap

### V1.0 (Current)
- ✅ Core machine APIs
- ✅ File explorer
- ✅ Terminal access
- ✅ Process manager
- ✅ Web interface

### V1.1
- 📋 Real-time screenshots
- 📋 Remote clipboard
- 📋 Performance monitoring

### V2.0
- 🚀 Multi-user support
- 🚀 Advanced permissions
- 🚀 Kubernetes integration
- 🚀 Mobile apps

## 👨‍💻 Author

**neo44hd** — Creator of SynK-IA ecosystem

---

**Remote Machine Server** — Because your computer shouldn't be a closed box.
