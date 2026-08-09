/**
 * Unified Trend Aggregator v1.0
 * Multi-source AI discovery pipeline:
 * - GitHub Trending (models, tools, libraries)
 * - HuggingFace Daily Papers  
 * - Reddit (r/LocalLLaMA, r/MachineLearning)
 * - ArXiv AI papers
 * 
 * Feeds: SynOS dashboard, Obsidian vault, Orchestrator learning, GPI
 */

import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Logger from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logger = new Logger('TrendAggregator');

const OBSIDIAN_VAULT = process.env.OBSIDIAN_VAULT_PATH || path.join(process.env.HOME, 'ObsidianVault');
const DISCOVERIES_DIR = path.join(OBSIDIAN_VAULT, 'Discoveries');
const CACHE_FILE = path.join(__dirname, '../../data/trends-cache.json');

// Relevance keywords for our stack
const STACK_KEYWORDS = [
  'ollama', 'llama', 'mistral', 'qwen', 'gemma', 'deepseek',
  'openclaw', 'claude', 'mcp', 'agent', 'orchestrat',
  'python', 'node', 'typescript', 'docker', 'kubernetes',
  'rag', 'vector', 'embedding', 'qdrant', 'chroma',
  'whisper', 'tts', 'vision', 'multimodal',
  'finetune', 'lora', 'quantize', 'gguf',
  'workflow', 'n8n', 'automation', 'pipeline',
  'free', 'local', 'self-host', 'open-source',
];

function computeRelevanceScore(item) {
  const text = `${item.title || ''} ${item.description || ''} ${item.tags?.join(' ') || ''}`.toLowerCase();
  let score = 0;
  for (const kw of STACK_KEYWORDS) {
    if (text.includes(kw)) score += 2;
    // Bonus for exact matches
    const regex = new RegExp(`\\b${kw}\\b`, 'i');
    const matches = (text.match(regex) || []).length;
    score += matches * 3;
  }
  // Bonus for high engagement
  if (item.stars > 5000) score += 5;
  if (item.stars > 10000) score += 10;
  if (item.upvotes > 50) score += 3;
  
  return Math.min(score, 100);
}

export class UnifiedTrendAggregator {
  constructor(config = {}) {
    this.config = {
      githubToken: process.env.GITHUB_TOKEN,
      redditUserAgent: 'SynK-IA-TrendBot/1.0',
      updateInterval: config.updateInterval || 3600000, // 1 hour
      maxItemsPerSource: config.maxItemsPerSource || 25,
      ...config,
    };
    this.cache = this._loadCache();
    this.isRunning = false;
  }

  _loadCache() {
    try {
      if (fs.existsSync(CACHE_FILE)) {
        return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      }
    } catch (e) { /* ignore */ }
    return { lastScan: null, items: [], stats: { total: 0, bySource: {}, byCategory: {} } };
  }

  _saveCache() {
    try {
      const dir = path.dirname(CACHE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(CACHE_FILE, JSON.stringify(this.cache, null, 2));
    } catch (e) {
      logger.error('Failed to save cache:', e.message);
    }
  }

  // ─── GITHUB TRENDING ─────────────────────────────────────────
  async fetchGitHubTrending() {
    const results = [];
    const gh = axios.create({
      baseURL: 'https://api.github.com',
      headers: this.config.githubToken
        ? { Authorization: `token ${this.config.githubToken}`, Accept: 'application/vnd.github.v3+json' }
        : { Accept: 'application/vnd.github.v3+json' },
    });

    const queries = [
      { q: 'topic:llm+stars:>500', label: 'LLM Models' },
      { q: 'topic:ai-agent+stars:>200', label: 'AI Agents' },
      { q: 'topic:mcp+stars:>100', label: 'MCP Tools' },
      { q: 'topic:ollama+stars:>50', label: 'Ollama Ecosystem' },
      { q: 'topic:rag+stars:>200', label: 'RAG Systems' },
      { q: 'language:python+topic:machine-learning+stars:>1000+created:>2026-01-01', label: 'New ML Tools' },
    ];

    for (const { q, label } of queries) {
      try {
        const res = await gh.get('/search/repositories', {
          params: { q, sort: 'stars', order: 'desc', per_page: 10 },
        });
        for (const repo of (res.data?.items || [])) {
          const item = {
            source: 'github',
            category: label,
            title: repo.full_name,
            description: repo.description || '',
            url: repo.html_url,
            stars: repo.stargazers_count,
            forks: repo.forks_count,
            language: repo.language,
            topics: repo.topics || [],
            updatedAt: repo.updated_at,
            fetchedAt: new Date().toISOString(),
          };
          item.relevance = computeRelevanceScore(item);
          results.push(item);
        }
        logger.info(`GitHub ${label}: ${Math.min(res.data?.items?.length || 0, 10)} items`);
      } catch (e) {
        logger.warn(`GitHub ${label} failed: ${e.message}`);
      }
    }
    return results;
  }

  // ─── HUGGINGFACE DAILY PAPERS ────────────────────────────────
  async fetchHuggingFacePapers() {
    const results = [];
    try {
      const res = await axios.get('https://huggingface.co/api/daily_papers', { timeout: 10000 });
      for (const paper of (res.data || []).slice(0, 15)) {
        const item = {
          source: 'huggingface',
          category: 'Research Paper',
          title: paper.title,
          description: paper.paper?.summary || '',
          url: `https://huggingface.co/papers/${paper.paper?.id || ''}`,
          upvotes: paper.upvotes || 0,
          paperId: paper.paper?.id,
          authors: paper.paper?.authors?.slice(0, 3) || [],
          publishedAt: paper.paper?.publishedAt,
          fetchedAt: new Date().toISOString(),
        };
        item.relevance = computeRelevanceScore(item);
        results.push(item);
      }
      logger.info(`HuggingFace papers: ${results.length}`);
    } catch (e) {
      logger.warn(`HuggingFace failed: ${e.message}`);
    }
    return results;
  }

  // ─── REDDIT ──────────────────────────────────────────────────
  async fetchReddit(subreddit) {
    const results = [];
    try {
      const res = await axios.get(`https://www.reddit.com/r/${subreddit}/hot.json`, {
        headers: { 'User-Agent': this.config.redditUserAgent },
        params: { limit: 15 },
        timeout: 10000,
      });
      for (const post of (res.data?.data?.children || [])) {
        const d = post.data;
        if (d.stickied) continue;
        const item = {
          source: 'reddit',
          category: `r/${subreddit}`,
          title: d.title,
          description: d.selftext?.substring(0, 300) || '',
          url: `https://reddit.com${d.permalink}`,
          upvotes: d.ups,
          comments: d.num_comments,
          author: d.author,
          flair: d.link_flair_text || '',
          createdAt: new Date(d.created_utc * 1000).toISOString(),
          fetchedAt: new Date().toISOString(),
        };
        item.relevance = computeRelevanceScore(item);
        results.push(item);
      }
      logger.info(`Reddit r/${subreddit}: ${results.length} items`);
    } catch (e) {
      logger.warn(`Reddit r/${subreddit} failed: ${e.message}`);
    }
    return results;
  }

  // ─── ARXIV AI PAPERS ────────────────────────────────────────
  async fetchArxiv(category = 'cs.AI', maxResults = 10) {
    const results = [];
    try {
      const res = await axios.get('http://export.arxiv.org/api/query', {
        params: {
          search_query: `cat:${category}`,
          sortBy: 'submittedDate',
          sortOrder: 'descending',
          max_results: maxResults,
        },
        timeout: 15000,
      });
      // Simple XML parsing for ArXiv Atom feed
      const entries = res.data.split('<entry>').slice(1);
      for (const entry of entries) {
        const title = (entry.match(/<title[^>]*>(.*?)<\/title>/s) || [])[1]?.replace(/\s+/g, ' ').trim();
        const summary = (entry.match(/<summary[^>]*>(.*?)<\/summary>/s) || [])[1]?.replace(/\s+/g, ' ').trim();
        const id = (entry.match(/<id[^>]*>(.*?)<\/id>/) || [])[1]?.trim();
        const published = (entry.match(/<published[^>]*>(.*?)<\/published>/) || [])[1]?.trim();
        const authors = [...entry.matchAll(/<name[^>]*>(.*?)<\/name>/g)].map(m => m[1]);
        
        if (title) {
          const item = {
            source: 'arxiv',
            category: `ArXiv ${category}`,
            title: title?.substring(0, 200),
            description: summary?.substring(0, 500) || '',
            url: id || '',
            authors: authors.slice(0, 3),
            publishedAt: published,
            fetchedAt: new Date().toISOString(),
          };
          item.relevance = computeRelevanceScore(item);
          results.push(item);
        }
      }
      logger.info(`ArXiv ${category}: ${results.length} papers`);
    } catch (e) {
      logger.warn(`ArXiv ${category} failed: ${e.message}`);
    }
    return results;
  }

  // ─── AGGREGATE ALL ──────────────────────────────────────────
  async aggregateAll() {
    if (this.isRunning) {
      logger.info('Scan already in progress, skipping');
      return this.cache;
    }
    this.isRunning = true;
    logger.info('🌐 Starting multi-source trend aggregation...');
    const startTime = Date.now();

    const [github, hf, redditMLA, redditLLaMA, arxivAI, arxivCL] = await Promise.all([
      this.fetchGitHubTrending(),
      this.fetchHuggingFacePapers(),
      this.fetchReddit('MachineLearning'),
      this.fetchReddit('LocalLLaMA'),
      this.fetchArxiv('cs.AI', 10),
      this.fetchArxiv('cs.CL', 5),
    ]);

    const allItems = [...github, ...hf, ...redditMLA, ...redditLLaMA, ...arxivAI, ...arxivCL];

    // Deduplicate by URL
    const seen = new Set();
    const unique = allItems.filter(item => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });

    // Sort by relevance (high to low)
    unique.sort((a, b) => (b.relevance || 0) - (a.relevance || 0));

    // Update cache
    this.cache = {
      lastScan: new Date().toISOString(),
      scanDurationMs: Date.now() - startTime,
      items: unique,
      stats: {
        total: unique.length,
        highRelevance: unique.filter(i => i.relevance >= 30).length,
        bySource: {},
        byCategory: {},
        topKeywords: this._extractTopKeywords(unique),
      },
    };

    // Compute stats
    for (const item of unique) {
      this.cache.stats.bySource[item.source] = (this.cache.stats.bySource[item.source] || 0) + 1;
      this.cache.stats.byCategory[item.category] = (this.cache.stats.byCategory[item.category] || 0) + 1;
    }

    this._saveCache();
    await this._syncToObsidian(unique.filter(i => i.relevance >= 40));
    
    logger.info(`✅ Aggregation complete: ${unique.length} items in ${this.cache.scanDurationMs}ms`);
    logger.info(`   High relevance (≥30): ${this.cache.stats.highRelevance}`);
    logger.info(`   Sources: ${JSON.stringify(this.cache.stats.bySource)}`);
    
    this.isRunning = false;
    return this.cache;
  }

  _extractTopKeywords(items) {
    const freq = {};
    for (const item of items) {
      const words = `${item.title} ${item.description}`.toLowerCase().split(/\W+/);
      for (const w of words) {
        if (w.length > 3 && !['this', 'that', 'with', 'from', 'have', 'been', 'they', 'will'].includes(w)) {
          freq[w] = (freq[w] || 0) + 1;
        }
      }
    }
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([k, v]) => ({ keyword: k, count: v }));
  }

  // ─── OBSIDIAN SYNC ──────────────────────────────────────────
  async _syncToObsidian(highRelevanceItems) {
    if (highRelevanceItems.length === 0) return;
    
    try {
      if (!fs.existsSync(DISCOVERIES_DIR)) {
        fs.mkdirSync(DISCOVERIES_DIR, { recursive: true });
      }

      const today = new Date().toISOString().split('T')[0];
      const notePath = path.join(DISCOVERIES_DIR, `Trends-${today}.md`);

      let content = `# 🔥 AI Trends — ${today}\n\n`;
      content += `> Auto-generated by SynOS Unified Trend Aggregator\n`;
      content += `> Sources: GitHub, HuggingFace, Reddit, ArXiv\n`;
      content += `> High relevance items (score ≥ 40)\n\n---\n\n`;

      for (const item of highRelevanceItems) {
        const sourceEmoji = { github: '🐙', huggingface: '🤗', reddit: '👽', arxiv: '📄' };
        content += `## ${sourceEmoji[item.source] || '📌'} ${item.title}\n`;
        content += `- **Source**: ${item.source} | ${item.category}\n`;
        content += `- **Relevance**: ${item.relevance}/100\n`;
        if (item.stars) content += `- **Stars**: ⭐ ${item.stars.toLocaleString()}\n`;
        if (item.upvotes) content += `- **Upvotes**: 👍 ${item.upvotes}\n`;
        if (item.url) content += `- **Link**: ${item.url}\n`;
        if (item.description) content += `- **Summary**: ${item.description.substring(0, 300)}\n`;
        if (item.topics?.length) content += `- **Tags**: ${item.topics.slice(0, 5).join(', ')}\n`;
        content += '\n---\n\n';
      }

      fs.writeFileSync(notePath, content, 'utf8');
      logger.info(`📝 Obsidian note created: ${notePath} (${highRelevanceItems.length} items)`);
    } catch (e) {
      logger.error('Obsidian sync failed:', e.message);
    }
  }

  getCache() {
    return this.cache;
  }

  getStats() {
    return this.cache.stats;
  }
}

export default UnifiedTrendAggregator;
