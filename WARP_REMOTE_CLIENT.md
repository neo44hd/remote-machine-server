# 🔮 Warp Remote Client - Guía Completa

Accede a Warp desde cualquier dispositivo (móvil, tablet, otro ordenador) con soporte para modelos locales (Ollama, LM Studio).

---

## 📋 Tabla de Contenidos

1. [Introducción](#introducción)
2. [Características](#características)
3. [Instalación y Setup](#instalación-y-setup)
4. [Autenticación](#autenticación)
5. [API Endpoints](#api-endpoints)
6. [Modelos Locales](#modelos-locales)
7. [Uso desde Móvil](#uso-desde-móvil)
8. [Troubleshooting](#troubleshooting)

---

## 🌟 Introducción

Warp Remote Client es un cliente terminal web que te permite:

- ✅ Acceder a Warp desde cualquier navegador
- ✅ Ejecutar comandos Warp de forma remota
- ✅ Usar modelos locales (Ollama, LM Studio) en lugar de cloud
- ✅ Persistencia de historial en SQLite
- ✅ Autenticación por token
- ✅ Acceso desde Tailscale, Cloudflare o local

---

## ✨ Características

### Terminal Web
- Interface similar a Warp CLI
- Historial de comandos con navegación (↑↓)
- Sidebar con sesiones activas
- Historial persistente
- Soporte para WebSocket streaming

### Modelos Locales
- Detecta automáticamente Ollama y LM Studio
- Selecciona qué modelo usar en tiempo real
- Streaming de tokens en vivo
- Carga/descarga de modelos dinámicamente
- Soporta: Ollama, LM Studio

### Seguridad
- Autenticación por token Bearer
- Endpoints `/warp/*` protegidos
- Tokens con expiración de 24 horas
- Login con secret key

### Persistencia
- Historial en SQLite
- Sesiones guardadas
- Estadísticas por sesión
- Búsqueda en historial

---

## 🚀 Instalación y Setup

### 1. Prerrequisitos

```bash
# Node.js 18+
node --version

# Modelos locales (opcional)
# Ollama - https://ollama.ai
# LM Studio - https://lmstudio.ai
```

### 2. Configurar `.env`

```bash
# Copiar .env.example
cp .env.example .env

# Editar y configurar (opcional - se generan automáticamente)
WARP_API_KEY=your_warp_api_key
WARP_SECRET_KEY=your_secret_key_for_login
```

### 3. Iniciar Servidor

```bash
npm install
npm start
```

El servidor estará disponible en: `http://localhost:3333`

---

## 🔐 Autenticación

### Obtener Token

```bash
# Request
curl -X POST http://localhost:3333/warp/auth/login \
  -H "Content-Type: application/json" \
  -d '{"secretKey":"default-warp-secret"}'

# Response
{
  "success": true,
  "token": "wt_1786146559702_wxitfve223p",
  "type": "Bearer",
  "expiresIn": "24h"
}
```

### Usar Token en Requests

```bash
TOKEN="wt_1786146559702_wxitfve223p"

curl http://localhost:3333/warp/terminal/sessions \
  -H "Authorization: Bearer $TOKEN"
```

### WebSocket con Token

```javascript
const token = "wt_1786146559702_wxitfve223p";
const ws = new WebSocket(`ws://localhost:3333/warp/terminal/ws?token=${token}`);
```

---

## 🔌 API Endpoints

### Warp Terminal

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/warp/status` | Estado de Warp (público) |
| POST | `/warp/command` | Ejecutar comando |
| GET | `/warp/agents` | Listar agentes |
| POST | `/warp/agents/run` | Ejecutar cloud agent |
| POST | `/warp/terminal/session` | Crear sesión |
| GET | `/warp/terminal/sessions` | Listar sesiones |
| DELETE | `/warp/terminal/sessions/:id` | Cerrar sesión |
| GET | `/warp/terminal/history` | Historial global |

### Autenticación

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/warp/auth/login` | Obtener token |
| GET | `/warp/auth/validate` | Validar token |
| POST | `/warp/auth/refresh` | Refrescar token |

### Modelos Locales

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/local-models/providers` | Detectar Ollama/LM Studio |
| GET | `/local-models` | Listar todos los modelos |
| GET | `/local-models/:name` | Información de modelo |
| POST | `/local-models/:name/load` | Cargar modelo |
| POST | `/local-models/:name/unload` | Descargar modelo |
| POST | `/local-models/:name/pull` | Descargar modelo (Ollama) |
| POST | `/local-models/:name/infer` | Inference no-stream |
| POST | `/local-models/:name/stream` | Inference con streaming |

---

## 🤖 Modelos Locales

### Detectar Modelos Disponibles

```bash
curl -X GET http://localhost:3333/local-models/providers \
  -H "Authorization: Bearer $TOKEN"

# Response
{
  "providers": {
    "ollama": { "available": true, "endpoint": "http://localhost:11434" },
    "lmstudio": { "available": false, "endpoint": "http://localhost:1234" }
  }
}
```

### Listar Modelos

```bash
curl -X GET http://localhost:3333/local-models \
  -H "Authorization: Bearer $TOKEN"

# Response
{
  "models": [
    {
      "name": "llama2:7b",
      "provider": "ollama",
      "size": 3826087936,
      "quantization": "q4_0"
    }
  ],
  "counts": { "ollama": 1, "lmstudio": 0, "total": 1 }
}
```

### Ejecutar Inference

```bash
curl -X POST http://localhost:3333/local-models/llama2:7b/infer \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Explica qué es una red neuronal",
    "temperature": 0.7,
    "topP": 0.95
  }'

# Response
{
  "result": {
    "model": "llama2:7b",
    "provider": "ollama",
    "response": "Una red neuronal es un modelo computacional inspirado en redes biológicas..."
  }
}
```

### Stream Inference

```bash
curl -X POST http://localhost:3333/local-models/llama2:7b/stream \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Hola"}'

# Response (SSE)
data: {"token":"Una","done":false}
data: {"token":" red","done":false}
data: {"token":" neuronal...","done":true}
```

---

## 📱 Uso desde Móvil

### Opción 1: Tailscale (Privado)

```
https://synos.tail[domain].ts.net/warp-terminal
```

1. Abre desde tu móvil con Tailscale activo
2. Obten token: `POST /warp/auth/login`
3. Usa la terminal web

### Opción 2: Cloudflare (Público)

```
https://synos.tudominio.com/warp-terminal
```

1. Configurar CNAME en Cloudflare
2. Implementar autenticación en Cloudflare Workers (opcional)
3. Acceder desde cualquier lugar

### Opción 3: Local

```
http://synos.local:3333/warp-terminal
```

1. Configurar `/etc/hosts` en tu dispositivo local
2. Acceder en red local

---

## 🛠️ Troubleshooting

### Token Inválido

```bash
# Solución: Obtener nuevo token
curl -X POST http://localhost:3333/warp/auth/login \
  -H "Content-Type: application/json" \
  -d '{"secretKey":"default-warp-secret"}'
```

### Modelos No Detectados

```bash
# Verificar que Ollama/LM Studio está corriendo
# Ollama: http://localhost:11434/api/tags
# LM Studio: http://localhost:1234/api/models

curl http://localhost:11434/api/tags
```

### WebSocket Timeout

- Aumentar `MAX_COMMAND_TIMEOUT` en `.env`
- Verificar conexión de red
- Revisar logs del servidor

### Historial No Persiste

- Verificar permisos en `src/data/`
- Crear directorio si falta: `mkdir -p src/data`
- Revisar logs de SQLite

---

## 📊 Monitoreo y Logs

### Ver Logs del Servidor

```bash
tail -f /tmp/warp-server.log
```

### Base de Datos de Historial

```bash
# Consultar historial
sqlite3 src/data/warp-history.db "SELECT * FROM history LIMIT 10;"

# Estadísticas
sqlite3 src/data/warp-history.db \
  "SELECT COUNT(*) as total, SUM(success) as successful FROM history;"
```

---

## 🔄 Flujo Típico de Uso

```
1. npm start
   └─ Servidor levanta en :3333

2. Obtener Token
   └─ POST /warp/auth/login
   └─ Guardar token en localStorage (UI hace esto auto)

3. Crear Sesión
   └─ POST /warp/terminal/session
   └─ Guardar sessionId

4. Seleccionar Modelo Local
   └─ GET /local-models
   └─ Elegir modelo (Ollama o LM Studio)

5. Ejecutar Comando o Inference
   └─ WebSocket: /warp/terminal/ws
   └─ O REST: POST /local-models/{name}/infer

6. Ver Historial
   └─ GET /warp/terminal/history
   └─ Consultado desde SQLite
```

---

## 🎯 Casos de Uso

### 1. Control Remoto desde Móvil
```
Teléfono → Tailscale VPN → SynOS → Warp Terminal
```

### 2. Inference Local en Máquina Remota
```
Navegador → API /local-models → Ollama Local
```

### 3. Automatización desde Web
```
Dashboard SynOS → Botón "Run Command" → Warp Agent
```

---

## 📚 Más Información

- Documentación Warp: https://docs.warp.dev
- Ollama: https://ollama.ai
- LM Studio: https://lmstudio.ai
- Tailscale: https://tailscale.com
- Cloudflare: https://cloudflare.com

---

**¡Disfruta de Warp desde cualquier lugar!** 🚀
