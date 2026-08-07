# Remote Machine Server - Security Guidelines

## Overview

Remote Machine Server provides direct access to your machine. Security is critical.

## Network Security

### Tailscale (Recommended)
- **Private VPN:** Only accessible from your Tailscale network (100.x.x.x)
- **Auto-encrypted:** All traffic encrypted end-to-end
- **Setup:** No firewall rules needed

```bash
# Install Tailscale
brew install tailscale

# Start daemon
sudo tailscaled

# Authenticate
tailscale up

# Find your IP
tailscale ip -4

# Access from another device on Tailscale
open https://100.x.x.x:3333
```

### VPN Alternative
If not using Tailscale:
- Use WireGuard or OpenVPN for encryption
- Or use SSH port forwarding:

```bash
ssh -L 3333:localhost:3333 user@remote-machine
# Access locally: http://localhost:3333
```

### DO NOT Expose Publicly
- Do not open port 3333 to the internet without Tailscale
- Always use HTTPS/WSS, never HTTP/WS in production
- Use a reverse proxy (nginx/Caddy) if exposing publicly

## Authentication

### API Token (For Agents)
```bash
# Generate strong token
openssl rand -hex 32

# Set in .env
API_TOKEN=your_generated_token_here

# Use in requests
curl -H "Authorization: Bearer $API_TOKEN" \
  http://localhost:3333/api/machine/exec
```

### JWT Token (For Web UI)
```javascript
// Automatically handled by login
POST /api/machine/auth/token
{
  "username": "david",
  "password": "strong_password"
}

// Returns JWT token
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 86400  // 24 hours
}
```

### Token Management
- **Rotate tokens regularly:** Every 90 days minimum
- **Store securely:** Use environment variables, not in code
- **Revoke promptly:** When compromised or no longer needed
- **Short expiry:** 24-48 hours for web tokens

## Authorization

### File Access Control
```json
{
  "user": "david",
  "permissions": {
    "files": {
      "read": [
        "/Users/davidnows/Projects",
        "/Users/davidnows/Documents"
      ],
      "write": [
        "/Users/davidnows/Projects"
      ],
      "delete": false
    }
  }
}
```

**Best practices:**
- Whitelist allowed directories only
- Never grant access to system directories (`/System`, `/usr/bin`)
- Block home directory unless necessary
- Deny delete operations for sensitive data

### Command Execution Control
```json
{
  "user": "david",
  "permissions": {
    "shell": {
      "enabled": true,
      "whitelist": [
        "npm",
        "node",
        "git",
        "ls",
        "cat",
        "grep"
      ],
      "blacklist": [
        "sudo",
        "rm -rf",
        "dd",
        "mkfs"
      ]
    }
  }
}
```

**Best practices:**
- Use whitelist (allow specific commands)
- Not blacklist (deny specific commands)
- Prefer to deny shell access entirely if not needed
- Log all command executions

### Process Management Control
```json
{
  "user": "david",
  "permissions": {
    "processes": {
      "view": true,
      "kill": [
        "npm",
        "node",
        "python"
      ],
      "blacklist": [
        "launchd",
        "kernel",
        "systemd"
      ]
    }
  }
}
```

**Best practices:**
- Only allow killing application processes
- Never allow killing system processes
- Audit all kill operations
- Set reasonable timeouts

## Data Protection

### Audit Logging
All actions are logged. Enable and review regularly:

```bash
# Logs stored in
./audit-logs/

# Rotate logs
# Set in .env
LOG_LEVEL=info

# Example audit entry
{
  "timestamp": "2026-08-07T17:08:46Z",
  "user": "david",
  "action": "execute",
  "command": "npm start",
  "cwd": "/Users/davidnows/project",
  "result": "success",
  "exitCode": 0,
  "duration": 1500
}
```

**Best practices:**
- Enable audit logging
- Review logs regularly
- Archive old logs
- Store logs securely (encrypted)
- Never expose logs publicly

### No Credential Storage
- The server does NOT store passwords
- Passwords are verified but NOT logged
- API tokens are hashed before storage
- Credentials are NEVER sent in responses

## Environment Variables

### Required Secrets
```env
# CRITICAL - Generate strong random strings
JWT_SECRET=use-openssl-rand-hex-32
API_TOKEN=use-openssl-rand-hex-32

# Use strong password for initial setup
ADMIN_PASSWORD=strong-random-password-here
```

### Safe Handling
```bash
# ✅ GOOD - Use environment variables
export JWT_SECRET=$(openssl rand -hex 32)
npm start

# ✅ GOOD - Load from .env (not in git)
npm start  # Reads .env locally

# ❌ BAD - Hardcoded in code
JWT_SECRET = "hardcoded-value"

# ❌ BAD - In git repository
git add .env  # DO NOT DO THIS
```

### .env File
- Add to `.gitignore` (already done)
- Never commit `.env` to git
- Use `.env.example` for documentation
- Copy `.env.example` to `.env` locally

## HTTPS/TLS

### Development (HTTP OK)
```bash
# Local only
npm run dev
# Accessible at http://localhost:3333
```

### Production (HTTPS Required)
```bash
# Use reverse proxy with TLS
# Example: nginx + Let's Encrypt

# Or use Docker with TLS
docker-compose up  # Configure with HTTPS
```

### Certificate Management
- Use Let's Encrypt for free certificates
- Auto-renew certificates
- Use intermediate certificates
- Set strong cipher suites

## Rate Limiting

### Default Configuration
```env
RATE_LIMIT_REQUESTS=100    # per window
RATE_LIMIT_WINDOW=60000    # milliseconds (1 minute)
```

**Protection against:**
- Brute force attacks
- DOS attacks
- Accidental spamming

**Monitoring:**
- Watch for 429 errors
- Alert on repeated rate limiting
- Adjust limits based on usage patterns

## Firewall Rules

### If Not Using Tailscale

```bash
# macOS - Allow only from specific IPs
sudo pfctl -e

# Create rules file: /etc/pf.conf
# Add:
pass in on en0 proto tcp from {192.168.1.0/24} to any port 3333
block in proto tcp to any port 3333

# Test
sudo pfctl -n -f /etc/pf.conf

# Enable
sudo pfctl -f /etc/pf.conf
```

### Docker Network
```yaml
# docker-compose.yml
networks:
  private-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

## User Management

### Single User (Current Setup)
- Server accessible to you only
- No multi-user support yet
- All actions attributed to single user

### Future Multi-User
When implemented:
- Unique credentials per user
- Separate permission profiles
- Individual audit trails
- Session management

## Monitoring & Alerts

### Key Metrics to Monitor
- Failed authentication attempts
- Rate limit violations (429 errors)
- Command execution failures
- File access denials
- Process kill attempts

### Log Parsing
```bash
# Find failed authentications
grep "AUTH_FAILED" audit-logs/*.json | wc -l

# Find rate limiting
grep "RATE_LIMITED" audit-logs/*.json

# Find permission denials
grep "PERMISSION_DENIED" audit-logs/*.json
```

### Alerting
Consider setting up alerts for:
- Multiple failed auth attempts (brute force)
- Unusual commands being executed
- Attempts to access forbidden directories
- Process kill attempts on critical services

## Incident Response

### If Compromised
1. **Immediately revoke tokens**
   ```bash
   # Generate new JWT_SECRET
   export JWT_SECRET=$(openssl rand -hex 32)
   # Restart server
   npm restart
   ```

2. **Change password**
   ```bash
   # Set new ADMIN_PASSWORD
   export ADMIN_PASSWORD="new-strong-password"
   ```

3. **Review logs**
   ```bash
   # Check what was accessed
   cat audit-logs/*.json | grep -v "success" | jq
   ```

4. **Rotate all tokens**
   ```bash
   # Generate new API_TOKEN
   export API_TOKEN=$(openssl rand -hex 32)
   ```

### Post-Incident
- Archive audit logs for forensics
- Document what happened
- Implement additional protections
- Test incident response plan

## Security Checklist

- [ ] Tailscale or VPN enabled
- [ ] HTTPS/TLS certificate installed (production)
- [ ] JWT_SECRET set to random value
- [ ] API_TOKEN set to random value
- [ ] ADMIN_PASSWORD changed from default
- [ ] .env file in .gitignore (not in git)
- [ ] File permissions configured (whitelist only)
- [ ] Command whitelist configured
- [ ] Process kill blacklist configured
- [ ] Audit logging enabled
- [ ] Firewall rules configured
- [ ] Rate limiting enabled
- [ ] No credentials in code/logs
- [ ] Regular token rotation scheduled
- [ ] Monitoring/alerting configured
- [ ] Incident response plan documented
- [ ] Security updated regularly

## Common Vulnerabilities

### Path Traversal
**Vulnerability:**
```bash
GET /api/machine/files?path=../../../../etc/passwd
```

**Protection:**
- All paths validated and canonicalized
- Only allowed directories accessible
- .. and absolute paths blocked

### Command Injection
**Vulnerability:**
```bash
POST /api/machine/exec
{
  "command": "npm start && rm -rf /"
}
```

**Protection:**
- Commands run in isolated child process
- No shell interpretation
- Whitelist of allowed commands

### CSRF (Cross-Site Request Forgery)
**Protection:**
- SameSite cookies enforced
- CSRF tokens on state-changing operations
- Origin validation

### XSS (Cross-Site Scripting)
**Protection:**
- Output sanitization
- Content Security Policy headers
- Trusted HTML only

## Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/nodejs-security/)
- [Express.js Security](https://expressjs.com/en/advanced/best-practice-security.html)
- [Tailscale Security](https://tailscale.com/kb/1167/mfa/)

## Support & Reporting

Found a security issue?
- **Do NOT open public issue**
- Email: security@example.com
- Include details and reproduction steps
- We will respond within 24 hours
