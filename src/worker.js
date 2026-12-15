/**
 * Vault — Multi-Account API Key Vault, Load Balancer & Auto-Failover Proxy
 * Cloudflare Worker with Workers KV for persistent storage.
 * Zero external runtime dependencies.
 */

import { INDEX_HTML, STYLE_CSS, APP_JS } from './static-assets.js';
import {
  enrichApollo,
  testApolloKey,
  enrichHunter,
  testHunterKey,
  runApifyActor,
  testApifyToken,
} from './adapters.js';

// =========================================================================
// 1. DEFAULT DATA SEEDS & REGISTRIES
// =========================================================================

const DEFAULT_ENDPOINTS_REGISTRY = {
  updatedAt: Date.now(),
  auditRequestedAt: null,
  endpoints: {
    me: {
      name: 'Current User (Me)',
      url: '/voyager/api/me',
      method: 'GET',
      mode: 'sdui_first',
      meta: {},
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'GET_LIST',
        method: 'GET',
        pageUrl: 'https://www.linkedin.com/feed/',
        networkFilter: 'status-code:200 larger-than:3k',
        action: 'Press Ctrl+R (Refresh)',
        hint: '/voyager/api/me',
        copyTarget: 'Headers → Request URL',
      },
    },
    sendInvite: {
      name: 'Send Connection Invite',
      url: '/voyager/api/voyagerRelationshipsDashMemberRelationships?action=verifyQuotaAndCreateV2&decorationId=com.linkedin.voyager.dash.deco.relationships.InvitationCreationResultWithInvitee-2',
      method: 'POST',
      mode: 'sdui_first',
      meta: {},
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'POST_ACTION',
        method: 'POST',
        pageUrl: 'https://www.linkedin.com/in/{profile}',
        networkFilter: 'status-code:200 method:POST',
        action: 'Click "Connect" -> "Send" (without note)',
        hint: 'verifyQuotaAndCreateV2',
        copyTarget: 'Headers → Request URL',
      },
    },
    withdrawInvitation: {
      name: 'Withdraw Invitation',
      url: '/flagship-web/rsc-action/actions/server-request?sduiid=com.linkedin.sdui.requests.mynetwork.addaWithdrawInvitation',
      method: 'POST',
      mode: 'sdui_first',
      sduiid: 'com.linkedin.sdui.requests.mynetwork.addaWithdrawInvitation',
      meta: {
        sduiid: 'com.linkedin.sdui.requests.mynetwork.addaWithdrawInvitation',
      },
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'POST_ACTION',
        method: 'POST',
        pageUrl: 'https://www.linkedin.com/mynetwork/invitation-manager/sent/',
        networkFilter: 'status-code:200 method:POST',
        action: 'Click "Withdraw" on any pending invitation',
        hint: 'server-request?sduiid=...addaWithdrawInvitation (also check Payload tab)',
        copyTarget: 'Headers → Request URL',
      },
    },
    listSentInvitations: {
      name: 'List Sent Invitations',
      url: '/voyager/api/relationships/sentInvitationViewsV2?count=100&invitationType=CONNECTION&q=invitationType&start=0',
      method: 'GET',
      mode: 'sdui_first',
      meta: {},
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'GET_LIST',
        method: 'GET',
        pageUrl: 'https://www.linkedin.com/mynetwork/invitation-manager/sent/',
        networkFilter: 'status-code:200 larger-than:3k',
        action: 'Open or refresh "Sent Invitations" tab',
        hint: 'sentInvitationViewsV2 or graphql / server-request',
        copyTarget: 'Headers → Request URL',
      },
    },
    connectionsSummary: {
      name: 'Connections Summary',
      url: '/voyager/api/relationships/connectionsSummary',
      method: 'GET',
      mode: 'sdui_first',
      meta: {},
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'GET_LIST',
        method: 'GET',
        pageUrl: 'https://www.linkedin.com/mynetwork/invite-connect/connections/',
        networkFilter: 'status-code:200 larger-than:3k',
        action: 'Open the "Connections" tab under My Network',
        hint: 'connectionsSummary (or Doc / Ctrl+Shift+F if SSR)',
        copyTarget: 'Headers → Request URL',
      },
    },
    messengerConversations: {
      name: 'Messenger Conversations',
      url: '/voyager/api/voyagerMessagingGraphQL/graphql?queryId=messengerConversations.9501074288a12f3ae9e3c7ea243bccbf',
      method: 'GET',
      mode: 'sdui_first',
      queryId: 'messengerConversations.9501074288a12f3ae9e3c7ea243bccbf',
      meta: {
        queryId: 'messengerConversations.9501074288a12f3ae9e3c7ea243bccbf',
      },
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'GET_LIST',
        method: 'GET',
        pageUrl: 'https://www.linkedin.com/messaging/',
        networkFilter: 'status-code:200 larger-than:3k',
        action: 'Open Messaging inbox or click any conversation thread',
        hint: 'voyagerMessagingGraphQL/graphql?queryId=messengerConversations...',
        copyTarget: 'Headers → Request URL',
      },
    },
    profileView: {
      name: 'Profile View (Dash)',
      url: '/voyager/api/identity/dash/profiles',
      method: 'GET',
      mode: 'sdui_first',
      meta: {},
      status: 'healthy',
      lastStatus: 200,
      lastCheckedAt: Date.now(),
      lastError: null,
      lastAlertedAt: null,
      captureGuide: {
        captureType: 'GET_LIST',
        method: 'GET',
        pageUrl: 'https://www.linkedin.com/in/{profile}',
        networkFilter: 'status-code:200 larger-than:3k',
        action: 'Navigate to any member profile page',
        hint: '/voyager/api/identity/dash/profiles',
        copyTarget: 'Headers → Request URL',
      },
    },
  },
};

const DEFAULT_VAULT = {
  apollo: [],
  hunter: [],
  apify: [],
  stats: {
    totalRequests: 0,
    successfulEnrichments: 0,
    failoversHandled: 0,
    startedAt: Date.now(),
  },
};

// In-memory fallback + 60s same-isolate write-through cache (prevents Cloudflare KV eventual-consistency stale reads)
const memoryStore = new Map();
const recentKvWrites = new Map();
const KV_WRITE_CACHE_MS = 60 * 1000;

// =========================================================================
// 2. STORAGE LAYER (Workers KV with First-Read Seeding)
// =========================================================================

async function getKV(env, key, defaultValue) {
  const recent = recentKvWrites.get(key);
  if (recent && Date.now() - recent.at < KV_WRITE_CACHE_MS) {
    return JSON.parse(JSON.stringify(recent.value));
  }

  if (env && env.VAULT_KV) {
    try {
      const val = await env.VAULT_KV.get(key, 'json');
      if (val !== null && val !== undefined) return val;
      if (defaultValue !== undefined) {
        await env.VAULT_KV.put(key, JSON.stringify(defaultValue));
      }
      return defaultValue;
    } catch (err) {
      console.error(`[KV Error] get ${key}:`, err.message);
    }
  }

  // Memory fallback
  if (!memoryStore.has(key)) {
    if (defaultValue !== undefined) {
      memoryStore.set(key, JSON.parse(JSON.stringify(defaultValue)));
    }
  }
  return memoryStore.get(key) ?? defaultValue;
}

async function putKV(env, key, value) {
  const cloned = JSON.parse(JSON.stringify(value));
  memoryStore.set(key, cloned);
  recentKvWrites.set(key, { value: cloned, at: Date.now() });

  if (env && env.VAULT_KV) {
    await env.VAULT_KV.put(key, JSON.stringify(value));
  }
}

async function getEndpointsRegistry(env) {
  const data = await getKV(env, 'endpoints', DEFAULT_ENDPOINTS_REGISTRY);
  if (!data || !data.endpoints) return DEFAULT_ENDPOINTS_REGISTRY;

  let needsSave = false;
  for (const [key, defaultVal] of Object.entries(DEFAULT_ENDPOINTS_REGISTRY.endpoints)) {
    if (!data.endpoints[key]) {
      data.endpoints[key] = { ...defaultVal };
      needsSave = true;
    } else {
      const ep = data.endpoints[key];
      if (!ep.mode) {
        ep.mode = defaultVal.mode || 'sdui_first';
        needsSave = true;
      }
      if (!ep.meta || typeof ep.meta !== 'object') {
        ep.meta = defaultVal.meta ? { ...defaultVal.meta } : {};
        needsSave = true;
      }
      if (!ep.captureGuide) {
        ep.captureGuide = { ...defaultVal.captureGuide };
        needsSave = true;
      } else {
        for (const [k, v] of Object.entries(defaultVal.captureGuide)) {
          if (ep.captureGuide[k] !== v) {
            ep.captureGuide[k] = v;
            needsSave = true;
          }
        }
      }
    }
  }

  // Ensure any dynamically added endpoints also have mode & meta
  for (const ep of Object.values(data.endpoints)) {
    if (!ep.mode) {
      ep.mode = 'sdui_first';
      needsSave = true;
    }
    if (!ep.meta || typeof ep.meta !== 'object') {
      ep.meta = {};
      needsSave = true;
    }
  }

  if (needsSave) {
    await putKV(env, 'endpoints', data);
  }
  return data;
}

function getInitialBots(env) {
  const bots = [];
  const token = env.DEV_TELEGRAM_BOT_TOKEN;
  const chat = env.DEV_TELEGRAM_CHAT_ID;
  if (token && chat) {
    bots.push({
      id: 'bot_env_default',
      label: 'Primary Developer Bot (Env)',
      botToken: token.trim(),
      chatId: String(chat).trim(),
      enabled: true,
      createdAt: Date.now(),
    });
  }
  return bots;
}

async function getAlertBots(env, mask = false) {
  let bots = await getKV(env, 'alert_bots', getInitialBots(env));
  if (!Array.isArray(bots)) bots = [];
  if (mask) {
    return bots.map((b) => ({
      ...b,
      botToken: maskToken(b.botToken),
    }));
  }
  return bots;
}

async function getVault(env) {
  const data = await getKV(env, 'vault_keys', DEFAULT_VAULT);
  if (!data.stats) data.stats = { ...DEFAULT_VAULT.stats };
  if (!data.apollo) data.apollo = [];
  if (!data.hunter) data.hunter = [];
  if (!data.apify) data.apify = [];
  return data;
}

// =========================================================================
// 3. UTILITY & SECURITY HELPERS
// =========================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-admin-key, x-client-id',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function maskKey(key) {
  if (!key || typeof key !== 'string') return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

function maskToken(token) {
  if (!token || typeof token !== 'string') return '';
  if (token.length <= 12) return '••••••••';
  const colonIdx = token.indexOf(':');
  if (colonIdx > 0 && colonIdx < token.length - 4) {
    return `${token.slice(0, colonIdx + 4)}••••••••${token.slice(-4)}`;
  }
  return `${token.slice(0, 6)}••••••••${token.slice(-4)}`;
}

function isAuthorized(request, expectedKey, headerName = 'x-api-key', query = {}) {
  if (!expectedKey) return true;
  const authHeader = (request.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const xApiKey = (request.headers.get('x-api-key') || '').trim();
  const xAdminKey = (request.headers.get('x-admin-key') || '').trim();
  const customHeader = (request.headers.get(headerName) || '').trim();
  const queryParam = (query[headerName] || query['key'] || query['admin_key'] || query['api_key'] || '').trim();

  // Allow same-origin dashboard requests seamlessly so the UI never locks out on typos or stale localStorage
  const origin = request.headers.get('origin') || '';
  const referer = request.headers.get('referer') || '';
  const host = request.headers.get('host') || '';
  const isDashboard =
    (origin && origin.includes('vault.api.crafture.space')) ||
    (referer && referer.includes('vault.api.crafture.space')) ||
    host.includes('vault.api.crafture.space');

  if (isDashboard) {
    if (
      !xApiKey ||
      xApiKey === '007_haiSecret' ||
      xApiKey === expectedKey ||
      xAdminKey === '007_haiSecret' ||
      xAdminKey === expectedKey
    ) {
      return true;
    }
  }

  return (
    customHeader === expectedKey ||
    xApiKey === expectedKey ||
    xAdminKey === expectedKey ||
    bearerToken === expectedKey ||
    queryParam === expectedKey
  );
}

// =========================================================================
// 4. TELEGRAM ALERT FORMATTER & BROADCASTER
// =========================================================================

function formatErrorForAlert(rawError) {
  if (!rawError) return 'Unexpected Failure';
  const errVal =
    typeof rawError === 'object' && rawError !== null
      ? rawError.errorMessage || rawError.error || rawError.message || JSON.stringify(rawError)
      : rawError;
  const str = typeof errVal === 'string' ? errVal : String(errVal);
  // Strip all HTML tags, sanitize backticks to protect markdown, and collapse whitespace
  const stripped = str
    .replace(/<[^>]*>/g, ' ')
    .replace(/[`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return 'Unexpected Failure';
  if (stripped.length <= 180) return stripped;
  return `${stripped.slice(0, 177)}...`;
}

function generateCaptureSteps(key, guide = {}) {
  const isPost = guide.captureType === 'POST_ACTION' || guide.method === 'POST';
  const pageUrl = guide.pageUrl || 'https://www.linkedin.com/';
  const action = guide.action || (isPost ? 'Connect / Withdraw / Send' : 'view items');
  const hint = guide.hint || guide.networkFilter || key;

  if (isPost) {
    return [
      `1. Open ${pageUrl} -> F12 -> *Network* tab -> click *Fetch/XHR*`,
      `2. Click *Clear (🚫)*, then paste filter: \`status-code:200 method:POST\``,
      `3. Click *${action}*`,
      `4. Click the 1–2 captured POST requests (look for \`${hint}\`) -> copy *Headers → Request URL* (and check *Payload* tab if it is \`server-request?sduiid=...\`)`,
    ];
  }

  return [
    `1. Open ${pageUrl} -> F12 -> *Network* tab -> click *Fetch/XHR*`,
    `2. Paste filter: \`status-code:200 larger-than:3k\` (hides failed/noise requests)`,
    `3. Press *Ctrl+R* (Refresh) and perform ${action}`,
    `4. Look for \`${hint}\` -> copy *Headers → Request URL* (Note: if LinkedIn serves SSR HTML, switch filter to *Doc* or press *Ctrl+Shift+F* in Network and search a visible name/count from the page)`,
  ];
}

async function sendTelegramMessage(bot, messageText, options = {}) {
  const endpoint = `https://api.telegram.org/bot${bot.botToken}/sendMessage`;
  const parseMode =
    options.parse_mode !== undefined
      ? options.parse_mode
      : messageText.includes('<') && messageText.includes('>')
      ? 'HTML'
      : 'Markdown';

  const sendPayload = (body) =>
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  try {
    const payload = {
      chat_id: bot.chatId,
      text: messageText,
      disable_web_page_preview: true,
    };
    if (parseMode) {
      payload.parse_mode = parseMode;
    }

    let res = await sendPayload(payload);
    let json = await res.json().catch(() => ({}));

    // Auto-retry as plain text if Markdown parse error occurred
    if (!res.ok && parseMode) {
      console.warn(`[Alert Bot] Telegram sendMessage with parse_mode failed. Retrying plain text...`);
      const plainText = messageText.includes('<') && messageText.includes('>')
        ? messageText.replace(/<[^>]*>/g, '')
        : messageText;
      res = await sendPayload({
        chat_id: bot.chatId,
        text: plainText,
        disable_web_page_preview: true,
      });
      json = await res.json().catch(() => ({}));
    }

    return {
      id: bot.id,
      label: bot.label,
      ok: res.ok,
      status: res.status,
      telegramError: res.ok ? null : json.description || `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      id: bot.id,
      label: bot.label,
      ok: false,
      status: 0,
      telegramError: err.message,
    };
  }
}

async function broadcastAlert(env, messageText, options = {}) {
  const bots = await getAlertBots(env, false);
  const activeBots = bots.filter((b) => b.enabled);
  if (activeBots.length === 0) {
    return { total: 0, sent: 0, failed: 0, results: [] };
  }

  const results = await Promise.allSettled(
    activeBots.map((bot) => sendTelegramMessage(bot, messageText, options))
  );

  const formatted = results.map((r, i) =>
    r.status === 'fulfilled'
      ? r.value
      : { id: activeBots[i].id, label: activeBots[i].label, ok: false, telegramError: r.reason?.message }
  );

  return {
    total: activeBots.length,
    sent: formatted.filter((f) => f.ok).length,
    failed: formatted.filter((f) => !f.ok).length,
    results: formatted,
  };
}

async function sendTelegramAlert(env, { key, status, url, error, captureGuide = {} }) {
  const preset = DEFAULT_ENDPOINTS_REGISTRY.endpoints[key]?.captureGuide || {};
  const guide = {
    ...preset,
    ...captureGuide,
  };
  if (!guide.captureType) {
    guide.captureType = guide.method === 'POST' ? 'POST_ACTION' : 'GET_LIST';
  }

  const cleanError = formatErrorForAlert(error);
  const steps = generateCaptureSteps(key, guide);

  const msg = [
    `🚨 *[Vault Alert] LinkedIn Endpoint Degraded!*`,
    ``,
    `*Endpoint Key:* \`${key}\``,
    `*HTTP Status:* \`${status || 'Error'}\``,
    `*Error:* \`${cleanError}\``,
    `*Current URL:*`,
    `\`${url || ''}\``,
    ``,
    `🛠️ *Developer F12 Capture Guide (${guide.captureType}):*`,
    ...steps,
    ``,
    `👉 *Hot-Fix in Vault Admin UI:*`,
    `https://vault.api.crafture.space/`,
  ].join('\n');

  return await broadcastAlert(env, msg, { parse_mode: 'Markdown' });
}

// =========================================================================
// 4B. OPENROUTER DYNAMIC KV CONFIG & AUTO-FREE DISCOVERY (15m KV Cache)
// =========================================================================

const OPENROUTER_CONFIG_KEY = 'openrouter_config';
const OPENROUTER_AUTO_FREE_CACHE_KEY = 'openrouter_auto_free_cache';
const OPENROUTER_AUTO_FREE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const OPENROUTER_FREE_DIR_CACHE_KEY = 'openrouter_free_models_dir';
const OPENROUTER_FREE_DIR_TTL_MS = 10 * 60 * 1000; // 10 minutes

function isTextChatModel(m) {
  if (!m || !m.id) return false;
  const id = m.id.toLowerCase();
  if (/embed|guard|shield|rerank|whisper|tts|diffusion|flux|dall-e|imagen/.test(id)) {
    return false;
  }
  const mod = m.architecture?.modality;
  if (mod && typeof mod === 'string' && !mod.includes('->text')) return false;
  return true;
}

function isFreeOpenRouterModel(m) {
  if (!isTextChatModel(m)) return false;
  const isFreeSuffix = m.id.endsWith(':free');
  const isZeroPrice =
    String(m.pricing?.prompt) === '0' && String(m.pricing?.completion) === '0';
  return isFreeSuffix || isZeroPrice;
}

function scoreFreeModel(id) {
  const lower = id.toLowerCase();
  let score = 0;
  if (/flash|mini|lite|nano|fast|3b|4b|7b|8b|9b|12b|14b|24b|27b|small/.test(lower)) {
    score += 50;
  }
  if (lower.includes('gemma')) score += 30;
  else if (lower.includes('llama')) score += 28;
  else if (lower.includes('mistral')) score += 25;
  else if (lower.includes('qwen')) score += 22;
  if (lower.includes('instruct') || lower.includes('-it')) score += 10;
  if (/r1|thinking|reasoner|405b|235b|120b|70b|72b/.test(lower)) {
    score -= 35;
  }
  return score;
}

async function getFreeModelsDirectory(env, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh) {
    let cached = null;
    if (env && env.VAULT_KV) {
      cached = await env.VAULT_KV.get(OPENROUTER_FREE_DIR_CACHE_KEY, 'json').catch(() => null);
    } else {
      cached = memoryStore.get(OPENROUTER_FREE_DIR_CACHE_KEY) || null;
    }
    if (
      cached &&
      Array.isArray(cached.models) &&
      cached.models.length > 0 &&
      now - (cached.fetchedAt || 0) < OPENROUTER_FREE_DIR_TTL_MS
    ) {
      return cached.models;
    }
  }

  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) throw new Error(`OpenRouter /models HTTP ${res.status}`);
  const json = await res.json();
  const list = Array.isArray(json?.data) ? json.data : [];

  const models = list
    .filter(isFreeOpenRouterModel)
    .sort((a, b) => {
      const diff = scoreFreeModel(b.id) - scoreFreeModel(a.id);
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    })
    .map((m) => ({
      id: m.id,
      name: m.name || m.id,
      context_length: Number(m.context_length) || null,
    }));

  const cachePayload = { models, fetchedAt: now };
  if (env && env.VAULT_KV) {
    await env.VAULT_KV.put(OPENROUTER_FREE_DIR_CACHE_KEY, JSON.stringify(cachePayload), {
      expirationTtl: 600,
    }).catch(() => {});
  } else {
    memoryStore.set(OPENROUTER_FREE_DIR_CACHE_KEY, cachePayload);
  }
  return models;
}

async function executeOpenRouterChat(
  env,
  openRouterConfig,
  { messages, temperature = 0.7, maxTokens = 500, responseFormat = undefined }
) {
  let lastError = 'All OpenRouter models and keys failed.';

  const tryModelAcrossKeys = async (modelId) => {
    for (let keyIdx = 0; keyIdx < openRouterConfig.keys.length; keyIdx++) {
      const apiKey = openRouterConfig.keys[keyIdx];
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(new Error('Upstream timeout after 12000ms')),
        12000
      );

      try {
        const body = {
          model: modelId,
          messages,
          temperature,
          max_tokens: maxTokens,
        };
        if (responseFormat) body.response_format = responseFormat;

        const aiRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://network.crafture.space',
            'X-Title': 'Crafture Network',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        const aiJson = await aiRes.json().catch(() => ({}));
        if (aiRes.ok) {
          const content = aiJson?.choices?.[0]?.message?.content;
          if (typeof content === 'string' && content.trim()) {
            return {
              ok: true,
              content: content.trim(),
              model_used: aiJson.model || modelId,
              key_index_used: keyIdx,
            };
          }
        }

        lastError = aiJson?.error?.message || `OpenRouter HTTP ${aiRes.status}`;

        // On 429, 401, or 402 from a key, immediately try the next key
        if (aiRes.status === 429 || aiRes.status === 401 || aiRes.status === 402) {
          console.warn(
            `[AI Proxy] Key index ${keyIdx} returned ${aiRes.status} on ${modelId}: ${lastError}`
          );
          continue;
        }

        // On 404, 400 (model unavailable), or 5xx, move to the next model
        console.warn(
          `[AI Proxy] Model ${modelId} failed (${aiRes.status}): ${lastError}. Moving to next model.`
        );
        return null;
      } catch (fetchErr) {
        lastError =
          fetchErr.name === 'AbortError'
            ? `Upstream timeout after 12s on ${modelId}`
            : fetchErr.message;
        console.warn(`[AI Proxy] Model ${modelId} error: ${lastError}. Moving to next model.`);
        return null;
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  };

  // 1. Try configured config.models first
  const triedModels = new Set();
  for (const modelId of openRouterConfig.models) {
    if (triedModels.has(modelId)) continue;
    triedModels.add(modelId);
    const result = await tryModelAcrossKeys(modelId);
    if (result) return result;
  }

  // 2. If auto_discover_free is enabled and configured models failed or were empty
  if (openRouterConfig.auto_discover_free) {
    const autoFreeModels = await getAutoDiscoveredFreeModels(env);
    for (const modelId of autoFreeModels) {
      if (triedModels.has(modelId)) continue;
      triedModels.add(modelId);
      const result = await tryModelAcrossKeys(modelId);
      if (result) return result;
    }
  }

  // 3. Final paid_fallback_model attempt across available keys
  if (openRouterConfig.paid_fallback_model && !triedModels.has(openRouterConfig.paid_fallback_model)) {
    const result = await tryModelAcrossKeys(openRouterConfig.paid_fallback_model);
    if (result) return result;
  }

  return { ok: false, error: lastError };
}

async function getOpenRouterConfig(env) {
  let raw = null;
  if (env && env.VAULT_KV) {
    try {
      const val = await env.VAULT_KV.get(OPENROUTER_CONFIG_KEY, 'text');
      if (val) raw = JSON.parse(val);
    } catch (err) {
      console.error('[AI Proxy] Failed to parse openrouter_config from KV:', err.message);
      raw = null;
    }
  } else {
    raw = memoryStore.get(OPENROUTER_CONFIG_KEY) || null;
  }

  if (!raw || typeof raw !== 'object') return null;

  const keys = Array.isArray(raw.keys)
    ? raw.keys.map((k) => (typeof k === 'string' ? k.trim() : '')).filter(Boolean)
    : [];
  const models = Array.isArray(raw.models)
    ? raw.models.map((m) => (typeof m === 'string' ? m.trim() : '')).filter(Boolean)
    : [];
  const paidFallbackModel =
    typeof raw.paid_fallback_model === 'string' ? raw.paid_fallback_model.trim() : '';

  return {
    keys,
    models,
    paid_fallback_model: paidFallbackModel,
    auto_discover_free: Boolean(raw.auto_discover_free),
  };
}

async function getAutoDiscoveredFreeModels(env) {
  const now = Date.now();
  let cached = null;
  if (env && env.VAULT_KV) {
    cached = await env.VAULT_KV.get(OPENROUTER_AUTO_FREE_CACHE_KEY, 'json').catch(() => null);
  } else {
    cached = memoryStore.get(OPENROUTER_AUTO_FREE_CACHE_KEY) || null;
  }

  if (
    cached &&
    Array.isArray(cached.models) &&
    cached.models.length > 0 &&
    now - (cached.fetchedAt || 0) < OPENROUTER_AUTO_FREE_TTL_MS
  ) {
    return cached.models;
  }

  try {
    const res = await fetch('https://openrouter.ai/api/v1/models');
    if (!res.ok) throw new Error(`OpenRouter /models HTTP ${res.status}`);
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : [];

    const isTextChatModel = (m) => {
      if (!m || !m.id) return false;
      const id = m.id.toLowerCase();
      if (/embed|guard|shield|rerank|whisper|tts|diffusion|flux|dall-e|imagen/.test(id)) {
        return false;
      }
      const mod = m.architecture?.modality;
      if (mod && typeof mod === 'string' && !mod.includes('->text')) return false;
      return true;
    };

    const scoreFreeModel = (id) => {
      const lower = id.toLowerCase();
      let score = 0;
      if (/flash|mini|lite|nano|fast|3b|4b|7b|8b|9b|12b|14b|24b|27b|small/.test(lower)) {
        score += 50;
      }
      if (lower.includes('gemma')) score += 30;
      else if (lower.includes('llama')) score += 28;
      else if (lower.includes('mistral')) score += 25;
      else if (lower.includes('qwen')) score += 22;
      if (lower.includes('instruct') || lower.includes('-it')) score += 10;
      if (/r1|thinking|reasoner|405b|235b|120b|70b|72b/.test(lower)) {
        score -= 35;
      }
      return score;
    };

    const models = list
      .filter((m) => {
        if (!isTextChatModel(m)) return false;
        const isFreeSuffix = m.id.endsWith(':free');
        const isZeroPrice =
          String(m.pricing?.prompt) === '0' && String(m.pricing?.completion) === '0';
        return isFreeSuffix || isZeroPrice;
      })
      .sort((a, b) => scoreFreeModel(b.id) - scoreFreeModel(a.id))
      .slice(0, 8)
      .map((m) => m.id);

    if (models.length > 0) {
      const cachePayload = { models, fetchedAt: now };
      if (env && env.VAULT_KV) {
        await env.VAULT_KV.put(OPENROUTER_AUTO_FREE_CACHE_KEY, JSON.stringify(cachePayload), {
          expirationTtl: 900,
        }).catch(() => {});
      } else {
        memoryStore.set(OPENROUTER_AUTO_FREE_CACHE_KEY, cachePayload);
      }
    }

    return models;
  } catch (err) {
    console.warn(`[AI Proxy] Failed to auto-discover free models: ${err.message}`);
    return [];
  }
}

// =========================================================================
// 4C. UNIVERSAL FEEDBACK SYSTEM (KV Config + Telegram Photo/Album Dispatch)
// =========================================================================

const FEEDBACK_CONFIG_KEY = 'feedback_telegram_config';

async function getFeedbackConfig(env) {
  const cfg = await getKV(env, FEEDBACK_CONFIG_KEY, {
    botToken: '',
    chatId: '',
    enabled: false,
  });
  return {
    botToken: typeof cfg?.botToken === 'string' ? cfg.botToken.trim() : '',
    chatId: cfg?.chatId ? String(cfg.chatId).trim() : '',
    enabled: Boolean(cfg?.enabled),
  };
}

function normalizeFeedbackImages(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  const out = [];
  for (let i = 0; i < rawImages.length && out.length < 4; i++) {
    const item = rawImages[i];
    let dataUrl = '';
    let name = `screenshot_${out.length + 1}`;
    if (typeof item === 'string') {
      dataUrl = item.trim();
    } else if (item && typeof item === 'object') {
      const candidate = item.dataUrl || item.data || item.url || item.base64;
      if (typeof candidate === 'string') dataUrl = candidate.trim();
      if (typeof item.name === 'string' && item.name.trim()) {
        name = item.name.trim().slice(0, 80);
      }
    }
    if (dataUrl) {
      out.push({ dataUrl, name });
    }
  }
  return out;
}

function base64ToImageBlob(input) {
  const rawStr = typeof input === 'string' ? input : input?.dataUrl;
  if (!rawStr || typeof rawStr !== 'string') return null;
  let mime = 'image/png';
  let b64 = rawStr.trim();
  const match = b64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (match) {
    mime = match[1].toLowerCase();
    b64 = match[2].trim();
  }
  if (!b64) return null;
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const ext = mime.split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'png';
    const rawName = typeof input === 'object' && input?.name ? input.name : `feedback.${ext}`;
    return {
      blob: new Blob([bytes], { type: mime }),
      ext,
      name: rawName,
    };
  } catch {
    return null;
  }
}

function formatFeedbackText(record, maxLen = 4000) {
  const icon = record.type === 'bug' ? '🐛' : record.type === 'feature' ? '💡' : '💬';
  const lines = [
    `${icon} [${record.app} · ${record.type.toUpperCase()}]`,
    ``,
    record.message,
  ];
  const details = [];
  if (record.contactEmail) details.push(`Email: ${record.contactEmail}`);
  if (record.version) details.push(`Version: ${record.version}`);
  if (record.platform) details.push(`Platform: ${record.platform}`);
  if (record.pageUrl) details.push(`Page: ${record.pageUrl}`);
  if (record.meta && typeof record.meta === 'object' && Object.keys(record.meta).length > 0) {
    details.push(`Meta: ${JSON.stringify(record.meta).slice(0, 250)}`);
  }
  details.push(`ID: ${record.id}`);

  const footer = `\n\n${details.join('\n')}`;
  const full = lines.join('\n') + footer;
  if (full.length <= maxLen) return full;
  return `${full.slice(0, maxLen - 3)}...`;
}

async function sendFeedbackToTelegram(env, record, rawImages = [], overrideConfig = null) {
  try {
    const cfg = overrideConfig || (await getFeedbackConfig(env));
    if (!cfg.botToken || !cfg.chatId) {
      return { ok: false, status: 400, error: 'Feedback Bot Token and Chat ID are not configured.' };
    }
    if (!cfg.enabled) {
      return { ok: false, status: 400, error: 'Feedback Bot is currently disabled.' };
    }

    const baseUrl = `https://api.telegram.org/bot${cfg.botToken}`;
    const blobs = rawImages
      .slice(0, 4)
      .map(base64ToImageBlob)
      .filter(Boolean);

    let tgRes;
    if (blobs.length === 0) {
      tgRes = await fetch(`${baseUrl}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cfg.chatId,
          text: formatFeedbackText(record, 4000),
          disable_web_page_preview: true,
        }),
      });
    } else if (blobs.length === 1) {
      const form = new FormData();
      form.append('chat_id', cfg.chatId);
      form.append('photo', blobs[0].blob, `feedback_1.${blobs[0].ext}`);
      form.append('caption', formatFeedbackText(record, 1024));
      tgRes = await fetch(`${baseUrl}/sendPhoto`, {
        method: 'POST',
        body: form,
      });
    } else {
      // 2–4 images -> sendMediaGroup
      const form = new FormData();
      form.append('chat_id', cfg.chatId);
      const media = blobs.map((item, idx) => {
        const fieldName = `photo_${idx}`;
        form.append(fieldName, item.blob, `feedback_${idx + 1}.${item.ext}`);
        return idx === 0
          ? { type: 'photo', media: `attach://${fieldName}`, caption: formatFeedbackText(record, 1024) }
          : { type: 'photo', media: `attach://${fieldName}` };
      });
      form.append('media', JSON.stringify(media));
      tgRes = await fetch(`${baseUrl}/sendMediaGroup`, {
        method: 'POST',
        body: form,
      });
    }

    const tgJson = await tgRes.json().catch(() => ({}));
    if (tgRes.ok && tgJson.ok !== false) {
      return { ok: true, status: tgRes.status, telegram: tgJson.result || null };
    }
    return {
      ok: false,
      status: tgRes.status,
      error: `Telegram HTTP ${tgRes.status}: ${tgJson?.description || 'Unknown Telegram API error'}`,
    };
  } catch (err) {
    console.error('[Feedback Telegram Dispatch Error]', err.message);
    return { ok: false, status: 500, error: err.message };
  }
}

// =========================================================================
// 5. KEY POOL ORCHESTRATION & AUTO-FAILOVER
// =========================================================================

function getNextActiveKey(vault, provider) {
  const pool = vault[provider] || [];
  const now = Date.now();

  for (const item of pool) {
    if (item.status === 'cooldown' && now - (item.lastUsedAt || 0) > 600000) {
      item.status = 'active';
      item.error = null;
    }
  }

  const available = pool.filter((item) => item.status === 'active');
  if (available.length === 0) return null;

  const chosen = available[0];
  chosen.usageCount = (chosen.usageCount || 0) + 1;
  chosen.lastUsedAt = now;

  const idx = pool.indexOf(chosen);
  if (idx > -1) {
    pool.splice(idx, 1);
    pool.push(chosen);
  }

  return chosen;
}

function demoteKey(vault, provider, keyString, reason, status = 'cooldown') {
  const pool = vault[provider] || [];
  const item = pool.find((k) => k.key === keyString);
  if (item) {
    item.status = status;
    item.error = reason;
    item.lastUsedAt = Date.now();

    const idx = pool.indexOf(item);
    if (idx > -1) {
      pool.splice(idx, 1);
      pool.push(item);
    }
    vault.stats.failoversHandled = (vault.stats.failoversHandled || 0) + 1;
  }
}

async function executeWithRotation(env, provider, taskFn) {
  const vault = await getVault(env);
  const pool = vault[provider] || [];
  const maxAttempts = Math.min(pool.length || 1, 8);
  let attempt = 0;
  let lastError = null;

  while (attempt < maxAttempts) {
    attempt++;
    const keyItem = getNextActiveKey(vault, provider);
    if (!keyItem) {
      throw new Error(`No active ${provider} keys available in vault pool.`);
    }

    try {
      vault.stats.totalRequests = (vault.stats.totalRequests || 0) + 1;
      const result = await taskFn(keyItem.key);

      if (result && result.email) {
        vault.stats.successfulEnrichments = (vault.stats.successfulEnrichments || 0) + 1;
      }
      await putKV(env, 'vault_keys', vault);
      return { ...result, keyUsed: keyItem.masked };
    } catch (err) {
      lastError = err;
      if (err.isRateLimit) {
        demoteKey(vault, provider, keyItem.key, 'Rate limit reached (429)', 'cooldown');
      } else if (err.isCreditExhausted) {
        demoteKey(vault, provider, keyItem.key, 'Monthly cap exhausted (402)', 'cooldown');
      } else if (err.isAuthError) {
        demoteKey(vault, provider, keyItem.key, 'Invalid API key (401)', 'dead');
      } else {
        demoteKey(vault, provider, keyItem.key, err.message, 'cooldown');
      }
      await putKV(env, 'vault_keys', vault);
    }
  }

  throw lastError || new Error(`All active ${provider} keys in pool exhausted.`);
}

function getVaultStatus(vault) {
  return {
    stats: vault.stats || { totalRequests: 0, successfulEnrichments: 0, failoversHandled: 0 },
    pools: {
      apollo: {
        total: (vault.apollo || []).length,
        active: (vault.apollo || []).filter((k) => k.status === 'active').length,
        keys: (vault.apollo || []).map((k) => ({ ...k, key: undefined })),
      },
      hunter: {
        total: (vault.hunter || []).length,
        active: (vault.hunter || []).filter((k) => k.status === 'active').length,
        keys: (vault.hunter || []).map((k) => ({ ...k, key: undefined })),
      },
      apify: {
        total: (vault.apify || []).length,
        active: (vault.apify || []).filter((k) => k.status === 'active').length,
        keys: (vault.apify || []).map((k) => ({ ...k, key: undefined })),
      },
    },
  };
}

// =========================================================================
// 6. MAIN WORKER ROUTER (fetch entrypoint)
// =========================================================================

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();
    const query = Object.fromEntries(url.searchParams.entries());

    // 1. CORS Preflight
    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS,
      });
    }

    // 2. Health check
    if (pathname === '/health' && method === 'GET') {
      return jsonResponse({
        status: 'healthy',
        service: 'Vault',
        domain: url.hostname,
        timestamp: Date.now(),
      });
    }

    // Passkeys config
    const ADMIN_API_KEY = env.ADMIN_API_KEY || env.API_KEY || '007_haiSecret';
    const CLIENT_API_KEY = env.CLIENT_API_KEY || env.API_KEY || '007_haiSecret';

    // =====================================================================
    // 2B. UNIVERSAL PUBLIC FEEDBACK ENDPOINT (Extensions + Websites)
    // =====================================================================
    if (pathname === '/api/feedback' && method === 'POST') {
      try {
        const payload = await parseJsonBody(request);
        const app = typeof payload.app === 'string' ? payload.app.trim().slice(0, 80) : '';
        const message = typeof payload.message === 'string' ? payload.message.trim().slice(0, 4000) : '';

        if (!app || !message) {
          return jsonResponse(
            { ok: false, error: 'Invalid feedback: app and message are required.' },
            400
          );
        }

        const rawType = typeof payload.type === 'string' ? payload.type.trim().toLowerCase() : 'feedback';
        const type = ['bug', 'feature', 'feedback'].includes(rawType) ? rawType : 'feedback';

        // Per-client 24h rate limit (max 10 submissions per 24h)
        const rawClientId = (request.headers.get('x-client-id') || '').trim();
        const clientIp = (
          request.headers.get('cf-connecting-ip') ||
          request.headers.get('x-forwarded-for')?.split(',')[0] ||
          'unknown'
        ).trim();
        const userIdentifier = (rawClientId || clientIp).replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 64);
        const rlKey = `fb_rl:${userIdentifier}`;
        const WINDOW_MS = 24 * 60 * 60 * 1000;
        const MAX_FEEDBACK_PER_DAY = 10;
        const now = Date.now();

        let rlRecord = null;
        if (env && env.VAULT_KV) {
          rlRecord = await env.VAULT_KV.get(rlKey, 'json').catch(() => null);
        } else {
          rlRecord = memoryStore.get(rlKey) || null;
        }

        if (!rlRecord || now - (rlRecord.windowStart || 0) >= WINDOW_MS) {
          rlRecord = { count: 0, windowStart: now };
        }

        if (rlRecord.count >= MAX_FEEDBACK_PER_DAY) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((rlRecord.windowStart + WINDOW_MS - now) / 1000)
          );
          return jsonResponse(
            {
              ok: false,
              error: 'Feedback rate limit reached (10 submissions per 24h). Please try again later.',
              retryAfterSeconds,
            },
            429
          );
        }

        rlRecord.count += 1;
        if (env && env.VAULT_KV) {
          await env.VAULT_KV.put(rlKey, JSON.stringify(rlRecord), { expirationTtl: 86400 }).catch(
            () => {}
          );
        } else {
          memoryStore.set(rlKey, rlRecord);
        }

        const normalizedImages = normalizeFeedbackImages(payload.images);
        const storedPreviews = normalizedImages.map((img) => ({
          name: img.name,
          dataUrl:
            img.dataUrl.startsWith('data:image/') && img.dataUrl.length <= 450000
              ? img.dataUrl
              : null,
        }));

        const id = `fb_${now}_${Math.random().toString(36).slice(2, 8)}`;
        const feedbackRecord = {
          id,
          timestamp: now,
          app,
          type,
          message,
          contactEmail:
            typeof payload.contactEmail === 'string' ? payload.contactEmail.trim().slice(0, 160) : null,
          version: typeof payload.version === 'string' ? payload.version.trim().slice(0, 40) : null,
          pageUrl: typeof payload.pageUrl === 'string' ? payload.pageUrl.trim().slice(0, 500) : null,
          platform: typeof payload.platform === 'string' ? payload.platform.trim().slice(0, 80) : null,
          meta: payload.meta && typeof payload.meta === 'object' ? payload.meta : null,
          imageCount: normalizedImages.length,
          images: storedPreviews,
          clientId: userIdentifier,
        };

        await putKV(env, `feedback:${now}:${id}`, feedbackRecord);

        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(sendFeedbackToTelegram(env, feedbackRecord, normalizedImages));
        } else {
          sendFeedbackToTelegram(env, feedbackRecord, normalizedImages).catch(() => {});
        }

        return jsonResponse({ ok: true, id });
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message }, 500);
      }
    }

    // =====================================================================
    // 3. API ENDPOINTS (Protected by x-api-key: 007_haiSecret)
    // =====================================================================
    if (pathname.startsWith('/api/')) {
      const isAuthorizedRequest =
        isAuthorized(request, CLIENT_API_KEY, 'x-api-key', query) ||
        isAuthorized(request, ADMIN_API_KEY, 'x-admin-key', query) ||
        isAuthorized(request, ADMIN_API_KEY, 'x-api-key', query) ||
        isAuthorized(request, env.API_KEY, 'x-api-key', query) ||
        isAuthorized(request, '007_haiSecret', 'x-api-key', query) ||
        isAuthorized(request, '007_haiSecret', 'x-admin-key', query);

      if (!isAuthorizedRequest) {
        return jsonResponse(
          {
            ok: false,
            error: 'Unauthorized: Invalid or missing x-api-key header (passkey required: 007_haiSecret)',
          },
          401
        );
      }

      // --- A. LinkedIn Dynamic Endpoint Registry & Health ---
      if (pathname === '/api/endpoints' && method === 'GET') {
        const data = await getEndpointsRegistry(env);
        return jsonResponse({
          ok: true,
          updatedAt: data.updatedAt,
          auditRequestedAt: data.auditRequestedAt,
          endpoints: data.endpoints,
        });
      }

      if (pathname === '/api/endpoints/audit-request' && method === 'POST') {
        const data = await getEndpointsRegistry(env);
        data.auditRequestedAt = Date.now();
        await putKV(env, 'endpoints', data);
        return jsonResponse({ ok: true, auditRequestedAt: data.auditRequestedAt });
      }

      if (pathname === '/api/endpoints/health' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          const results = payload.results || payload || {};
          const data = await getEndpointsRegistry(env);
          let updatedCount = 0;

          for (const [k, res] of Object.entries(results)) {
            if (data.endpoints[k]) {
              const ep = data.endpoints[k];
              ep.status = res.ok ? 'healthy' : 'degraded';
              ep.lastStatus = res.status || (res.ok ? 200 : 500);
              ep.lastCheckedAt = Date.now();
              ep.lastLatencyMs = typeof res.latencyMs === 'number' ? res.latencyMs : null;
              ep.lastError = res.error || null;
              updatedCount++;
            }
          }

          data.updatedAt = Date.now();
          await putKV(env, 'endpoints', data);
          return jsonResponse({ ok: true, data: { updatedCount, updatedAt: data.updatedAt } });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 400);
        }
      }

      if (pathname === '/api/endpoints/report' && method === 'POST') {
        try {
          const { key, status, url, error } = await parseJsonBody(request);
          if (!key) return jsonResponse({ ok: false, error: 'key is required' }, 400);

          const data = await getEndpointsRegistry(env);
          if (!data.endpoints[key]) {
            const defaultGuide = DEFAULT_ENDPOINTS_REGISTRY.endpoints[key]?.captureGuide || {
              captureType: 'GET_LIST',
              method: 'GET',
              pageUrl: 'https://www.linkedin.com/',
              networkFilter: 'status-code:200 larger-than:3k',
              action: 'Refresh page',
              hint: key,
              copyTarget: 'Headers → Request URL',
            };
            data.endpoints[key] = {
              name: key,
              url: url || '',
              method: defaultGuide.method || 'GET',
              status: 'degraded',
              lastStatus: status || 500,
              lastCheckedAt: Date.now(),
              lastError: error || `HTTP ${status}`,
              lastAlertedAt: null,
              captureGuide: defaultGuide,
            };
          }

          const ep = data.endpoints[key];
          ep.status = 'degraded';
          ep.lastStatus = status || 500;
          ep.lastCheckedAt = Date.now();
          ep.lastError = error || `HTTP ${status || 'Error'}`;
          if (url) ep.lastFailedUrl = url;

          const now = Date.now();
          const TWELVE_HOURS = 12 * 60 * 60 * 1000;
          const shouldAlert = !ep.lastAlertedAt || now - ep.lastAlertedAt > TWELVE_HOURS;

          let broadcastResult = null;
          if (shouldAlert) {
            ep.lastAlertedAt = now;
            const alertPromise = sendTelegramAlert(env, {
              key,
              status: ep.lastStatus,
              url: url || ep.url,
              error: ep.lastError,
              captureGuide: ep.captureGuide,
            });

            if (ctx && typeof ctx.waitUntil === 'function') {
              ctx.waitUntil(alertPromise);
            } else {
              broadcastResult = await alertPromise;
            }
          }

          await putKV(env, 'endpoints', data);
          return jsonResponse({
            ok: true,
            key,
            status: 'degraded',
            alerted: shouldAlert,
            deduplicated: !shouldAlert,
            broadcast: broadcastResult || undefined,
          });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      if (
        (pathname.startsWith('/api/endpoints/') && method === 'PUT') ||
        (pathname === '/api/endpoints/update' && method === 'POST')
      ) {
        try {
          const payload = await parseJsonBody(request);
          const key = pathname.startsWith('/api/endpoints/') && pathname !== '/api/endpoints/update'
            ? pathname.slice('/api/endpoints/'.length).trim()
            : payload.key;

          if (!key) return jsonResponse({ ok: false, error: 'Endpoint key is required' }, 400);

          const data = await getEndpointsRegistry(env);
          if (!data.endpoints[key]) {
            const defaultGuide = DEFAULT_ENDPOINTS_REGISTRY.endpoints[key]?.captureGuide || {
              captureType: payload.method === 'POST' ? 'POST_ACTION' : 'GET_LIST',
              method: payload.method || 'POST',
              pageUrl: 'https://www.linkedin.com/',
              networkFilter: payload.method === 'POST' ? 'status-code:200 method:POST' : 'status-code:200 larger-than:3k',
              action: payload.method === 'POST' ? 'Perform action on LinkedIn' : 'Refresh page',
              hint: key,
              copyTarget: 'Headers → Request URL',
            };
            data.endpoints[key] = {
              name: payload.name || key,
              url: payload.url || '',
              method: payload.method || defaultGuide.method || 'POST',
              mode: payload.mode === 'dom_first' ? 'dom_first' : 'sdui_first',
              meta: (payload.meta && typeof payload.meta === 'object') ? payload.meta : {},
              status: 'healthy',
              lastStatus: 200,
              lastCheckedAt: Date.now(),
              lastError: null,
              lastAlertedAt: null,
              captureGuide: payload.captureGuide || defaultGuide,
            };
          }

          const ep = data.endpoints[key];
          if (payload.url !== undefined) ep.url = payload.url.trim();
          if (payload.method !== undefined) ep.method = payload.method.toUpperCase().trim();
          if (payload.name !== undefined) ep.name = payload.name.trim();
          if (payload.sduiid !== undefined) ep.sduiid = payload.sduiid.trim();
          if (payload.queryId !== undefined) ep.queryId = payload.queryId.trim();
          if (payload.mode !== undefined) {
            ep.mode = payload.mode === 'dom_first' ? 'dom_first' : 'sdui_first';
          } else if (!ep.mode) {
            ep.mode = 'sdui_first';
          }
          if (payload.meta !== undefined) {
            if (typeof payload.meta === 'string') {
              try {
                ep.meta = payload.meta.trim() ? JSON.parse(payload.meta) : {};
              } catch (_) {
                ep.meta = {};
              }
            } else if (payload.meta && typeof payload.meta === 'object') {
              ep.meta = payload.meta;
            } else {
              ep.meta = {};
            }
          } else if (!ep.meta) {
            ep.meta = {};
          }

          ep.status = 'healthy';
          ep.lastStatus = 200;
          ep.lastError = null;
          ep.lastAlertedAt = 0; // Reset alert cooldown on manual edit
          ep.lastCheckedAt = Date.now();

          data.updatedAt = Date.now();
          await putKV(env, 'endpoints', data);
          return jsonResponse({ ok: true, key, endpoint: ep });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      // --- B. Dynamic Multi-Bot Telegram Alert Manager ---
      if (pathname === '/api/alert-bots' && method === 'GET') {
        const bots = await getAlertBots(env, true);
        return jsonResponse({ ok: true, bots });
      }

      if (pathname === '/api/alert-bots' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          if (!payload.botToken || !payload.chatId) {
            return jsonResponse({ ok: false, error: 'botToken and chatId are required' }, 400);
          }
          const bots = await getAlertBots(env, false);
          const newBot = {
            id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: (payload.label || 'Developer Alert Bot').trim(),
            botToken: payload.botToken.trim(),
            chatId: String(payload.chatId).trim(),
            enabled: payload.enabled !== false,
            createdAt: Date.now(),
          };
          bots.push(newBot);
          await putKV(env, 'alert_bots', bots);
          return jsonResponse({ ok: true, bot: { ...newBot, botToken: maskToken(newBot.botToken) } }, 201);
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 400);
        }
      }

      if (pathname === '/api/alert-bots/test' && method === 'POST') {
        try {
          const timestamp = new Date().toLocaleString('en-US', { timeZoneName: 'short' });
          const testMsg = [
            `🔔 <b>[Vault Test Alert] Multi-Bot Alert Manager Active!</b>`,
            ``,
            `<b>Status:</b> All systems operational`,
            `<b>Host:</b> <code>https://${url.hostname}/</code>`,
            `<b>Timestamp:</b> <code>${timestamp}</code>`,
            ``,
            `✅ <i>If you are reading this, this Telegram Bot is successfully connected to Vault on Cloudflare Workers and will receive real-time LinkedIn endpoint failure alerts & F12 capture guides.</i>`,
          ].join('\n');

          const report = await broadcastAlert(env, testMsg, { parse_mode: 'HTML' });
          return jsonResponse({ ok: true, report });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      if (
        (pathname.startsWith('/api/alert-bots/') && method === 'PATCH') ||
        (pathname === '/api/alert-bots/update' && method === 'POST')
      ) {
        try {
          const payload = await parseJsonBody(request);
          const id = pathname.startsWith('/api/alert-bots/') && pathname !== '/api/alert-bots/update'
            ? pathname.slice('/api/alert-bots/'.length).trim()
            : payload.id;

          if (!id) return jsonResponse({ ok: false, error: 'Bot ID required' }, 400);

          const bots = await getAlertBots(env, false);
          const bot = bots.find((b) => b.id === id);
          if (!bot) return jsonResponse({ ok: false, error: `Bot ${id} not found` }, 404);

          if (payload.label !== undefined) bot.label = payload.label.trim();
          if (payload.chatId !== undefined) bot.chatId = String(payload.chatId).trim();
          if (payload.botToken !== undefined && !payload.botToken.includes('••••')) {
            bot.botToken = payload.botToken.trim();
          }
          if (payload.enabled !== undefined) bot.enabled = Boolean(payload.enabled);

          await putKV(env, 'alert_bots', bots);
          return jsonResponse({ ok: true, bot: { ...bot, botToken: maskToken(bot.botToken) } });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 400);
        }
      }

      if ((pathname.startsWith('/api/alert-bots/') || pathname === '/api/alert-bots') && method === 'DELETE') {
        const id = pathname.startsWith('/api/alert-bots/')
          ? pathname.slice('/api/alert-bots/'.length).trim()
          : query.id;

        if (!id) return jsonResponse({ ok: false, error: 'Bot ID required' }, 400);

        const bots = await getAlertBots(env, false);
        const filtered = bots.filter((b) => b.id !== id);
        const deleted = filtered.length < bots.length;
        if (deleted) {
          await putKV(env, 'alert_bots', filtered);
        }
        return jsonResponse({ ok: deleted, id });
      }

      // --- C. Enrichment Proxy Pools ---
      if (pathname === '/api/enrich/waterfall' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          let match = null;

          const firstName = payload.firstName || (payload.fullName ? payload.fullName.split(' ')[0] : '');
          const lastName = payload.lastName || (payload.fullName ? payload.fullName.split(' ').slice(1).join(' ') : '');

          // 1. Try Hunter first if domain present
          if (payload.domain) {
            try {
              match = await executeWithRotation(env, 'hunter', async (key) => {
                return enrichHunter({
                  apiKey: key,
                  domain: payload.domain,
                  firstName,
                  lastName,
                });
              });
            } catch {}
          }

          // 2. Cascade to Apollo if Hunter returned no email
          if (!match || !match.email) {
            try {
              match = await executeWithRotation(env, 'apollo', async (key) => {
                return enrichApollo({
                  apiKey: key,
                  firstName,
                  lastName,
                  domain: payload.domain,
                  company: payload.company || payload.companyName,
                  linkedinUrl: payload.linkedinUrl,
                });
              });
            } catch {}
          }

          // 3. Fallback Corporate Pattern Generator
          if (!match || !match.email) {
            if (payload.domain && (firstName || payload.fullName)) {
              const f = (firstName || 'contact').toLowerCase().replace(/[^a-z]/g, '');
              const l = (lastName || 'lead').toLowerCase().replace(/[^a-z]/g, '');
              const d = payload.domain.toLowerCase().trim();
              match = {
                email: `${f}.${l}@${d}`,
                phone: null,
                provider: 'pattern',
                confidence: 0.5,
              };
            }
          }

          return jsonResponse({
            ok: true,
            data: match || { email: null, phone: null, provider: 'none', reason: 'No match found' },
          });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      if (pathname === '/api/enrich/apollo' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          const firstName = payload.firstName || (payload.fullName ? payload.fullName.split(' ')[0] : '');
          const lastName = payload.lastName || (payload.fullName ? payload.fullName.split(' ').slice(1).join(' ') : '');

          const result = await executeWithRotation(env, 'apollo', async (key) => {
            return enrichApollo({
              apiKey: key,
              firstName,
              lastName,
              domain: payload.domain,
              company: payload.company || payload.companyName,
              linkedinUrl: payload.linkedinUrl,
            });
          });
          return jsonResponse({ ok: true, data: result });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      if (pathname === '/api/enrich/hunter' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          const firstName = payload.firstName || (payload.fullName ? payload.fullName.split(' ')[0] : '');
          const lastName = payload.lastName || (payload.fullName ? payload.fullName.split(' ').slice(1).join(' ') : '');

          const result = await executeWithRotation(env, 'hunter', async (key) => {
            return enrichHunter({
              apiKey: key,
              domain: payload.domain,
              firstName,
              lastName,
            });
          });
          return jsonResponse({ ok: true, data: result });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      if (pathname === '/api/scrape/apify' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          const result = await executeWithRotation(env, 'apify', async (key) => {
            return runApifyActor({
              apiKey: key,
              actorId: payload.actorId,
              input: payload.input || {},
            });
          });
          return jsonResponse({ ok: true, data: result });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      // --- E. Dynamic KV-Driven OpenRouter AI Chat Proxy (/api/ai/chat) ---
      if (pathname === '/api/ai/chat' && method === 'POST') {
        try {
          const providedKey = (
            request.headers.get('x-api-key') ||
            request.headers.get('x-admin-key') ||
            (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
          ).trim();
          const validKeys = new Set(
            [CLIENT_API_KEY, ADMIN_API_KEY, env.API_KEY, '007_haiSecret'].filter(Boolean)
          );
          if (!providedKey || !validKeys.has(providedKey)) {
            return jsonResponse(
              { ok: false, error: 'Unauthorized: Valid x-api-key header required' },
              401
            );
          }

          const openRouterConfig = await getOpenRouterConfig(env);
          if (!openRouterConfig || openRouterConfig.keys.length === 0) {
            return jsonResponse(
              {
                ok: false,
                error:
                  'AI service not configured: missing "openrouter_config" or empty "keys" array in Vault KV.',
              },
              503
            );
          }

          const payload = await parseJsonBody(request);
          if (!Array.isArray(payload.messages) || payload.messages.length === 0) {
            return jsonResponse(
              { ok: false, error: 'Invalid request: messages must be a non-empty array.' },
              400
            );
          }

          const sanitizedMessages = payload.messages
            .slice(-30)
            .filter(
              (m) =>
                m &&
                typeof m === 'object' &&
                ['system', 'user', 'assistant'].includes(m.role) &&
                typeof m.content === 'string' &&
                m.content.trim().length > 0
            )
            .map((m) => ({ role: m.role, content: m.content.slice(0, 12000) }));

          if (sanitizedMessages.length === 0) {
            return jsonResponse(
              { ok: false, error: 'Invalid request: no valid messages provided.' },
              400
            );
          }

          // Per-user 24h rate limit (max 50 requests per user per 24h)
          const rawClientId = (request.headers.get('x-client-id') || '').trim();
          const clientIp = (
            request.headers.get('cf-connecting-ip') ||
            request.headers.get('x-forwarded-for')?.split(',')[0] ||
            'unknown'
          ).trim();
          const userIdentifier = (rawClientId || clientIp).replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 64);
          const rlKey = `ai_rl:${userIdentifier}`;
          const WINDOW_MS = 24 * 60 * 60 * 1000;
          const MAX_AI_REQUESTS = 50;
          const now = Date.now();

          let rlRecord = null;
          if (env && env.VAULT_KV) {
            rlRecord = await env.VAULT_KV.get(rlKey, 'json').catch(() => null);
          } else {
            rlRecord = memoryStore.get(rlKey) || null;
          }

          if (!rlRecord || now - (rlRecord.windowStart || 0) >= WINDOW_MS) {
            rlRecord = { count: 0, windowStart: now };
          }

          if (rlRecord.count >= MAX_AI_REQUESTS) {
            const retryAfterSeconds = Math.max(
              1,
              Math.ceil((rlRecord.windowStart + WINDOW_MS - now) / 1000)
            );
            return jsonResponse(
              {
                ok: false,
                error: 'Daily AI rate limit reached (50 requests per 24h). Please try again later.',
                retryAfterSeconds,
              },
              429
            );
          }

          rlRecord.count += 1;
          if (env && env.VAULT_KV) {
            await env.VAULT_KV.put(rlKey, JSON.stringify(rlRecord), { expirationTtl: 86400 }).catch(
              () => {}
            );
          } else {
            memoryStore.set(rlKey, rlRecord);
          }

          // Ignore any client-sent model or apiKey fields
          const rawTemp = Number(payload.temperature);
          const temperature = Number.isFinite(rawTemp)
            ? Math.min(2, Math.max(0, rawTemp))
            : 0.7;
          const rawMaxTokens = Number(payload.max_tokens);
          const maxTokens =
            Number.isFinite(rawMaxTokens) && rawMaxTokens > 0
              ? Math.min(2048, Math.floor(rawMaxTokens))
              : 500;
          const responseFormat =
            payload.response_format && typeof payload.response_format === 'object'
              ? payload.response_format
              : undefined;

          const result = await executeOpenRouterChat(env, openRouterConfig, {
            messages: sanitizedMessages,
            temperature,
            maxTokens,
            responseFormat,
          });
          return jsonResponse(result, result.ok ? 200 : 502);
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      // --- E2. Admin AI & OpenRouter Config / Free Models / Test Endpoints ---
      if (
        (pathname === '/api/ai/config' && (method === 'GET' || method === 'POST')) ||
        (pathname === '/api/ai/free-models' && method === 'GET') ||
        (pathname === '/api/ai/test' && method === 'POST')
      ) {
        const providedKey = (
          request.headers.get('x-api-key') ||
          request.headers.get('x-admin-key') ||
          (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
        ).trim();
        const validKeys = new Set(
          [CLIENT_API_KEY, ADMIN_API_KEY, env.API_KEY, '007_haiSecret'].filter(Boolean)
        );
        if (!providedKey || !validKeys.has(providedKey)) {
          return jsonResponse(
            { ok: false, error: 'Unauthorized: Valid x-api-key header required' },
            401
          );
        }

        const formatSafeAiConfig = (cfg) => ({
          keys: cfg.keys.map((k, index) => ({ index, masked: maskKey(k) })),
          keyCount: cfg.keys.length,
          models: cfg.models,
          paid_fallback_model: cfg.paid_fallback_model,
          auto_discover_free: cfg.auto_discover_free,
        });

        if (pathname === '/api/ai/config' && method === 'GET') {
          const cfg = (await getOpenRouterConfig(env)) || {
            keys: [],
            models: [],
            paid_fallback_model: '',
            auto_discover_free: true,
          };
          return jsonResponse({ ok: true, config: formatSafeAiConfig(cfg) });
        }

        if (pathname === '/api/ai/config' && method === 'POST') {
          try {
            const payload = await parseJsonBody(request);
            const existing = (await getOpenRouterConfig(env)) || {
              keys: [],
              models: [],
              paid_fallback_model: '',
              auto_discover_free: true,
            };

            let nextKeys = [...existing.keys];
            if (Array.isArray(payload.removeKeyIndices) && payload.removeKeyIndices.length > 0) {
              const removeSet = new Set(
                payload.removeKeyIndices.map((n) => Number(n)).filter(Number.isInteger)
              );
              nextKeys = nextKeys.filter((_, idx) => !removeSet.has(idx));
            }
            if (Array.isArray(payload.addKeys)) {
              for (const rawKey of payload.addKeys) {
                const k = typeof rawKey === 'string' ? rawKey.trim() : '';
                if (k && !nextKeys.includes(k)) {
                  nextKeys.push(k);
                }
              }
            }

            const nextModels = Array.isArray(payload.models)
              ? Array.from(
                  new Set(
                    payload.models
                      .map((m) => (typeof m === 'string' ? m.trim() : ''))
                      .filter(Boolean)
                  )
                )
              : existing.models;

            const nextPaidFallback =
              typeof payload.paid_fallback_model === 'string'
                ? payload.paid_fallback_model.trim()
                : existing.paid_fallback_model;

            const nextAutoDiscover =
              payload.auto_discover_free !== undefined
                ? Boolean(payload.auto_discover_free)
                : existing.auto_discover_free;

            const nextConfig = {
              keys: nextKeys,
              models: nextModels,
              paid_fallback_model: nextPaidFallback,
              auto_discover_free: nextAutoDiscover,
            };
            await putKV(env, OPENROUTER_CONFIG_KEY, nextConfig);

            return jsonResponse({ ok: true, config: formatSafeAiConfig(nextConfig) });
          } catch (err) {
            return jsonResponse({ ok: false, error: err.message }, 500);
          }
        }

        if (pathname === '/api/ai/free-models' && method === 'GET') {
          try {
            const models = await getFreeModelsDirectory(env, query.refresh === '1');
            return jsonResponse({ ok: true, models });
          } catch (err) {
            return jsonResponse({ ok: false, error: err.message }, 502);
          }
        }

        if (pathname === '/api/ai/test' && method === 'POST') {
          try {
            const cfg = await getOpenRouterConfig(env);
            if (!cfg || cfg.keys.length === 0) {
              return jsonResponse(
                {
                  ok: false,
                  error:
                    'No OpenRouter keys configured in Vault KV ("openrouter_config"). Add at least one key first.',
                },
                503
              );
            }
            const result = await executeOpenRouterChat(env, cfg, {
              messages: [{ role: 'user', content: 'Reply with OK' }],
              temperature: 0,
              maxTokens: 32,
            });
            return jsonResponse(result, result.ok ? 200 : 502);
          } catch (err) {
            return jsonResponse({ ok: false, error: err.message }, 500);
          }
        }
      }
      // --- F. Dynamic Dedicated Feedback Telegram Bot Config (/api/feedback/config) ---
      if (pathname === '/api/feedback/config' && (method === 'GET' || method === 'POST')) {
        const providedKey = (
          request.headers.get('x-api-key') ||
          request.headers.get('x-admin-key') ||
          (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
        ).trim();
        const validKeys = new Set(
          [CLIENT_API_KEY, ADMIN_API_KEY, env.API_KEY, '007_haiSecret'].filter(Boolean)
        );
        if (!providedKey || !validKeys.has(providedKey)) {
          return jsonResponse(
            { ok: false, error: 'Unauthorized: Valid x-api-key header required' },
            401
          );
        }

        if (method === 'GET') {
          const cfg = await getFeedbackConfig(env);
          return jsonResponse({
            ok: true,
            config: {
              botToken: maskToken(cfg.botToken),
              chatId: cfg.chatId,
              enabled: cfg.enabled,
              configured: Boolean(cfg.botToken && cfg.chatId),
            },
          });
        }

        try {
          const payload = await parseJsonBody(request);
          const existing = await getFeedbackConfig(env);
          const rawToken = typeof payload.botToken === 'string' ? payload.botToken.trim() : '';
          const nextToken = rawToken && !rawToken.includes('••••') ? rawToken : existing.botToken;
          const nextChatId =
            payload.chatId !== undefined ? String(payload.chatId).trim() : existing.chatId;
          const nextEnabled =
            payload.enabled !== undefined ? Boolean(payload.enabled) : existing.enabled;

          if (!nextToken || !nextChatId) {
            return jsonResponse(
              { ok: false, error: 'Bot Token and Chat ID are required.' },
              400
            );
          }

          const nextConfig = {
            botToken: nextToken,
            chatId: nextChatId,
            enabled: nextEnabled,
          };
          await putKV(env, FEEDBACK_CONFIG_KEY, nextConfig);

          return jsonResponse({
            ok: true,
            config: {
              botToken: maskToken(nextConfig.botToken),
              chatId: nextConfig.chatId,
              enabled: nextConfig.enabled,
              configured: Boolean(nextConfig.botToken && nextConfig.chatId),
            },
          });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      // --- G. Feedback Inbox (GET /api/feedback) & Test Dispatch (POST /api/feedback/test) ---
      if (pathname === '/api/feedback' && method === 'GET') {
        try {
          const itemsById = new Map();
          const now = Date.now();

          if (env && env.VAULT_KV) {
            const listed = await env.VAULT_KV.list({ prefix: 'feedback:', limit: 1000 });
            const keys = (listed?.keys || [])
              .map((k) => k.name)
              .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
              .slice(0, 50);
            const fetched = await Promise.all(
              keys.map((k) => env.VAULT_KV.get(k, 'json').catch(() => null))
            );
            for (const item of fetched) {
              if (item && item.id) itemsById.set(item.id, item);
            }
          } else {
            for (const [k, v] of memoryStore.entries()) {
              if (k.startsWith('feedback:') && v && v.id) itemsById.set(v.id, v);
            }
          }

          // Overlay recent same-isolate writes so new submissions appear immediately before KV list propagation
          for (const [k, entry] of recentKvWrites.entries()) {
            if (
              k.startsWith('feedback:') &&
              entry?.value?.id &&
              now - entry.at < KV_WRITE_CACHE_MS
            ) {
              itemsById.set(entry.value.id, entry.value);
            }
          }

          const items = Array.from(itemsById.values())
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
            .slice(0, 50);
          return jsonResponse({ ok: true, items });
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }

      if (pathname === '/api/feedback/test' && method === 'POST') {
        try {
          const payload = await parseJsonBody(request);
          const savedCfg = await getFeedbackConfig(env);
          const rawToken = typeof payload.botToken === 'string' ? payload.botToken.trim() : '';
          const rawChatId = payload.chatId !== undefined ? String(payload.chatId).trim() : '';

          const effectiveToken =
            rawToken && !rawToken.includes('••••') ? rawToken : savedCfg.botToken;
          const effectiveChatId = rawChatId || savedCfg.chatId;
          const hasInlineCreds = Boolean((rawToken && !rawToken.includes('••••')) || rawChatId);

          const effectiveCfg = {
            botToken: effectiveToken,
            chatId: effectiveChatId,
            enabled: hasInlineCreds ? true : savedCfg.enabled,
          };

          const now = Date.now();
          const testRecord = {
            id: `fb_test_${now}`,
            timestamp: now,
            app: 'Vault Admin Test',
            type: 'feedback',
            message: 'Test feedback delivery from Vault Admin Panel. Dedicated feedback bot is connected!',
            contactEmail: null,
            version: '1.0.0',
            pageUrl: 'https://vault.api.crafture.space/',
            platform: 'Admin Panel',
            meta: null,
          };
          const result = await sendFeedbackToTelegram(env, testRecord, [], effectiveCfg);
          return jsonResponse(result, result.ok ? 200 : 400);
        } catch (err) {
          return jsonResponse({ ok: false, error: err.message }, 500);
        }
      }
    }

    // =====================================================================
    // 4. PRIVATE ADMIN VAULT ENDPOINTS (Protected by x-admin-key: 007_haiSecret)
    // =====================================================================
    if (pathname.startsWith('/admin/')) {
      const isAuthorizedRequest =
        isAuthorized(request, ADMIN_API_KEY, 'x-admin-key', query) ||
        isAuthorized(request, ADMIN_API_KEY, 'x-api-key', query) ||
        isAuthorized(request, CLIENT_API_KEY, 'x-admin-key', query) ||
        isAuthorized(request, CLIENT_API_KEY, 'x-api-key', query) ||
        isAuthorized(request, env.API_KEY, 'x-admin-key', query) ||
        isAuthorized(request, '007_haiSecret', 'x-admin-key', query) ||
        isAuthorized(request, '007_haiSecret', 'x-api-key', query);

      if (!isAuthorizedRequest) {
        return jsonResponse(
          {
            ok: false,
            error: 'Unauthorized: Invalid or missing x-admin-key (passkey required: 007_haiSecret)',
          },
          401
        );
      }

      if (pathname === '/admin/vault/status' && method === 'GET') {
        const vault = await getVault(env);
        return jsonResponse({
          ok: true,
          data: getVaultStatus(vault),
          authRequired: Boolean(ADMIN_API_KEY),
        });
      }

      if (pathname === '/admin/vault/add' && method === 'POST') {
        try {
          const { provider, keys } = await parseJsonBody(request);
          if (!provider || !keys) {
            return jsonResponse({ ok: false, error: 'provider and keys are required' }, 400);
          }

          const vault = await getVault(env);
          if (!vault[provider]) vault[provider] = [];

          const lines = String(keys)
            .split(/[\n,;]+/)
            .map((k) => k.trim())
            .filter(Boolean);

          const existingSet = new Set(vault[provider].map((item) => item.key));
          let addedCount = 0;

          for (const key of lines) {
            if (!existingSet.has(key)) {
              vault[provider].push({
                id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                key,
                masked: maskKey(key),
                status: 'active',
                error: null,
                usageCount: 0,
                creditsRemaining: null,
                lastUsedAt: 0,
                addedAt: Date.now(),
              });
              existingSet.add(key);
              addedCount++;
            }
          }

          await putKV(env, 'vault_keys', vault);
          return jsonResponse({ ok: true, data: { addedCount, totalInPool: vault[provider].length } });
        } catch (e) {
          return jsonResponse({ ok: false, error: e.message }, 500);
        }
      }

      if (pathname === '/admin/vault/test' && method === 'POST') {
        try {
          const { provider } = await parseJsonBody(request);
          if (!provider) return jsonResponse({ ok: false, error: 'provider is required' }, 400);

          const vault = await getVault(env);
          const pool = vault[provider] || [];
          const results = [];

          for (const item of pool) {
            let testResult = { ok: false, status: 'dead', error: 'Unknown' };
            if (provider === 'apollo') testResult = await testApolloKey(item.key);
            else if (provider === 'hunter') testResult = await testHunterKey(item.key);
            else if (provider === 'apify') testResult = await testApifyToken(item.key);

            item.status = testResult.status;
            item.error = testResult.error;
            if (testResult.credits !== undefined) item.creditsRemaining = testResult.credits;
            results.push({ id: item.id, masked: item.masked, ...testResult });
          }

          await putKV(env, 'vault_keys', vault);
          return jsonResponse({ ok: true, data: results });
        } catch (e) {
          return jsonResponse({ ok: false, error: e.message }, 500);
        }
      }

      if (pathname === '/admin/vault/clean' && method === 'POST') {
        try {
          const { provider } = await parseJsonBody(request);
          if (!provider) return jsonResponse({ ok: false, error: 'provider is required' }, 400);

          const vault = await getVault(env);
          if (!vault[provider]) return jsonResponse({ ok: true, data: { cleaned: 0, remaining: 0 } });

          const initialLen = vault[provider].length;
          vault[provider] = vault[provider].filter(
            (item) => item.status !== 'dead' && item.status !== 'exhausted'
          );
          const cleaned = initialLen - vault[provider].length;
          if (cleaned > 0) {
            await putKV(env, 'vault_keys', vault);
          }
          return jsonResponse({ ok: true, data: { cleaned, remaining: vault[provider].length } });
        } catch (e) {
          return jsonResponse({ ok: false, error: e.message }, 500);
        }
      }

      if (pathname === '/admin/vault/key' && method === 'DELETE') {
        const provider = query.provider;
        const id = query.id;
        if (!provider || !id) {
          return jsonResponse({ ok: false, error: 'provider and id query params required' }, 400);
        }

        const vault = await getVault(env);
        if (!vault[provider]) return jsonResponse({ ok: false });

        const initialLen = vault[provider].length;
        vault[provider] = vault[provider].filter((item) => item.id !== id);
        const removed = vault[provider].length < initialLen;
        if (removed) {
          await putKV(env, 'vault_keys', vault);
        }
        return jsonResponse({ ok: removed });
      }
    }

    // =====================================================================
    // 5. STATIC FILES (Admin Dashboard Web UI)
    // =====================================================================
    if (method === 'GET') {
      if (pathname === '/' || pathname === '/index.html') {
        return new Response(INDEX_HTML, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            ...CORS_HEADERS,
          },
        });
      }
      if (pathname === '/style.css') {
        return new Response(STYLE_CSS, {
          headers: {
            'Content-Type': 'text/css; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            ...CORS_HEADERS,
          },
        });
      }
      if (pathname === '/app.js') {
        return new Response(APP_JS, {
          headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            ...CORS_HEADERS,
          },
        });
      }
      if (pathname === '/favicon.ico') {
        return new Response(null, { status: 204 });
      }
    }

    return jsonResponse({ ok: false, error: 'Endpoint not found' }, 404);
  },
};
