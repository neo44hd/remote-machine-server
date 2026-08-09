/**
 * Secrets Vault v1.0 — Encrypted credential store with REST API
 * 
 * Features:
 * - AES-256-GCM encryption with master key from macOS Keychain
 * - Categorizes secrets (cloud, local, tokens, config)
 * - Auto-discovers from env files and credential files
 * - REST API for agents to query without searching files
 * - Never returns secrets in plaintext via API (tokens masked)
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import express from 'express';
import Logger from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logger = new Logger('SecretsVault');

const VAULT_DIR = path.join(process.env.HOME, '.synkia', 'vault');
const VAULT_FILE = path.join(VAULT_DIR, 'secrets.enc');
const KEY_FILE = path.join(VAULT_DIR, '.master-key');
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

class SecretsVault {
  constructor() {
    this.secrets = {};
    this._ensureDir();
    this._loadOrInit();
  }

  _ensureDir() {
    if (!fs.existsSync(VAULT_DIR)) {
      fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
    }
  }

  _getMasterKey() {
    // Try macOS Keychain first
    try {
      const key = execSync('security find-generic-password -s "synkia-vault" -w 2>/dev/null', 
        { encoding: 'utf8' }).trim();
      if (key) return crypto.createHash('sha256').update(key).digest();
    } catch (e) { /* not in keychain */ }

    // Fallback: file-based key
    try {
      if (fs.existsSync(KEY_FILE)) {
        return Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'hex');
      }
    } catch (e) { /* no key file */ }

    // Generate new key
    const newKey = crypto.randomBytes(32);
    fs.writeFileSync(KEY_FILE, newKey.toString('hex'), { mode: 0o600 });
    return newKey;
  }

  _encrypt(data) {
    const key = this._getMasterKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return Buffer.concat([iv, authTag, encrypted]).toString('base64');
  }

  _decrypt(encryptedData) {
    const key = this._getMasterKey();
    const buffer = Buffer.from(encryptedData, 'base64');
    const iv = buffer.subarray(0, IV_LENGTH);
    const authTag = buffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const encrypted = buffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return JSON.parse(decipher.update(encrypted) + decipher.final('utf8'));
  }

  _loadOrInit() {
    try {
      if (fs.existsSync(VAULT_FILE)) {
        const enc = fs.readFileSync(VAULT_FILE, 'utf8');
        this.secrets = this._decrypt(enc);
        logger.info('Vault loaded');
        return;
      }
    } catch (e) {
      logger.warn('Could not load vault, initializing new:', e.message);
    }
    this.secrets = { items: {}, meta: { created: new Date().toISOString(), version: '1.0' } };
    this._autoDiscover();
  }

  save() {
    const enc = this._encrypt(this.secrets);
    fs.writeFileSync(VAULT_FILE, enc, { mode: 0o600 });
  }

  // Auto-discover secrets from known locations
  _autoDiscover() {
    const locations = [
      { file: path.join(process.env.HOME, '.openclaw/credentials/providers.json'), category: 'cloud', format: 'json' },
      { file: path.join(process.env.HOME, '.openclaw/credentials/providers.env'), category: 'cloud', format: 'env' },
      { file: path.join(process.env.HOME, 'synkia/ai-provider-hub/.env'), category: 'hub', format: 'env' },
      { file: path.join(process.env.HOME, '.hermes/.env'), category: 'hermes', format: 'env' },
      { file: path.join(process.env.HOME, '.hermes/.env.local'), category: 'hermes', format: 'env' },
      { file: path.join(process.env.HOME, 'local-claude-code/.env'), category: 'claude-code', format: 'env' },
    ];

    for (const loc of locations) {
      try {
        if (!fs.existsSync(loc.file)) continue;
        
        if (loc.format === 'json') {
          const data = JSON.parse(fs.readFileSync(loc.file, 'utf8'));
          for (const [name, value] of Object.entries(data)) {
            if (typeof value === 'string' && value.length > 10) {
              this.set(name, value, { category: loc.category, source: loc.file, discovered: true });
            }
          }
        } else if (loc.format === 'env') {
          const content = fs.readFileSync(loc.file, 'utf8');
          for (const line of content.split('\n')) {
            const match = line.match(/^([A-Z_][A-Z0-9_]*)\s*=\s*(.+)/);
            if (match && match[2].length > 5 && !match[2].includes('{{')) {
              this.set(match[1], match[2], { category: loc.category, source: loc.file, discovered: true });
            }
          }
        }
      } catch (e) {
        // Silently skip unreadable files
      }
    }
    logger.info(`Auto-discovered ${Object.keys(this.secrets.items).length} secrets`);
    this.save();
  }

  set(name, value, meta = {}) {
    this.secrets.items[name] = {
      value,
      masked: value.substring(0, 6) + '...' + value.substring(value.length - 4),
      category: meta.category || 'misc',
      description: meta.description || '',
      source: meta.source || 'manual',
      addedAt: meta.addedAt || new Date().toISOString(),
      lastUsed: meta.lastUsed || null,
      tags: meta.tags || [],
    };
    this.save();
    return this.secrets.items[name];
  }

  get(name) {
    return this.secrets.items[name] || null;
  }

  getValue(name) {
    return this.secrets.items[name]?.value || null;
  }

  list(filter = {}) {
    let items = Object.entries(this.secrets.items);
    if (filter.category) {
      items = items.filter(([, v]) => v.category === filter.category);
    }
    if (filter.tag) {
      items = items.filter(([, v]) => (v.tags || []).includes(filter.tag));
    }
    return items.map(([name, info]) => ({
      name,
      category: info.category,
      masked: info.masked,
      description: info.description,
      source: info.source,
      addedAt: info.addedAt,
      lastUsed: info.lastUsed,
    }));
  }

  stats() {
    const categories = {};
    let total = 0;
    for (const [, info] of Object.entries(this.secrets.items)) {
      categories[info.category] = (categories[info.category] || 0) + 1;
      total++;
    }
    return { total, categories, meta: this.secrets.meta };
  }
}

// ─── Express Router ──────────────────────────────────────────
const router = express.Router();
const vault = new SecretsVault();
logger.info(`Vault ready: ${Object.keys(vault.secrets.items).length} secrets`);

// GET /api/vault — list all secrets (masked)
router.get('/', (req, res) => {
  try {
    const { category, tag } = req.query;
    const items = vault.list({ category, tag });
    res.json({ success: true, items, stats: vault.stats(), timestamp: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/vault/:name — get masked info for a specific secret
router.get('/:name', (req, res) => {
  try {
    const item = vault.get(req.params.name);
    if (!item) return res.status(404).json({ success: false, error: 'Not found' });
    res.json({
      success: true,
      name: req.params.name,
      category: item.category,
      masked: item.masked,
      description: item.description,
      source: item.source,
      addedAt: item.addedAt,
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/vault — add or update a secret
router.post('/', (req, res) => {
  try {
    const { name, value, category, description, tags } = req.body;
    if (!name || !value) {
      return res.status(400).json({ success: false, error: 'name and value required' });
    }
    const item = vault.set(name, value, { category, description, tags });
    res.status(201).json({
      success: true,
      name,
      category: item.category,
      masked: item.masked,
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/vault/rescan — re-discover secrets from files
router.post('/rescan', (req, res) => {
  try {
    vault._autoDiscover();
    res.json({ success: true, stats: vault.stats(), timestamp: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

export { vault, router as vaultRouter };
export default vault;
