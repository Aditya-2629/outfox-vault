/**
 * Vault — Admin Panel Controller
 * Pure white & fox orange theme, sidebar navigation, responsive mobile drawer,
 * multi-account key pools, LinkedIn Voyager/SDUI endpoint control plane,
 * Telegram alert bot manager, and inline API docs.
 */

let activeSection = 'overview';
let activeProvider = 'apollo';
let vaultState = null;
let endpointsData = null;
let alertBots = [];
let activeDocsLang = 'curl';
let isAuditing = false;
let endpointSearchQuery = '';
let endpointStatusFilter = 'all';
let aiConfigState = {
  keys: [],
  keyCount: 0,
  models: [],
  paid_fallback_model: '',
  auto_discover_free: true,
};
let aiFreeModelsList = [];
let aiFreeSearchQuery = '';

const SECTION_META = {
  overview: {
    title: 'Overview & KPIs',
    subtitle: 'Real-time multi-account pool metrics and integration endpoint',
  },
  pools: {
    title: 'API Key Pools',
    subtitle: 'Load-balanced Apollo.io, Hunter.io, and Apify account pools',
  },
  linkedin: {
    title: 'LinkedIn Endpoints',
    subtitle: 'Hot-swap Voyager & SDUI endpoints, strategy modes, and JSON metadata',
  },
  bots: {
    title: 'Telegram Alert Bots',
    subtitle: 'Broadcast degradation alerts & F12 capture guides simultaneously',
  },
  feedback: {
    title: 'Feedback Bot & Inbox',
    subtitle: 'Dedicated Telegram bot config & incoming multi-app feedback submissions',
  },
  ai: {
    title: 'AI & OpenRouter',
    subtitle: 'Manage OpenRouter API keys, model fallback priority, and free model discovery',
  },
  docs: {
    title: 'API Docs & Reference',
    subtitle: 'Integration snippets and control-plane endpoints for vault.api.crafture.space',
  },
};

const PROVIDER_NAMES = {
  apollo: 'Apollo.io',
  hunter: 'Hunter.io',
  apify: 'Apify',
};

const CODE_TEMPLATES = {
  curl: `curl -X POST "https://vault.api.crafture.space/api/enrich/waterfall" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: 007_haiSecret" \\
  -d '{
    "firstName": "Satya",
    "lastName": "Nadella",
    "domain": "microsoft.com",
    "company": "Microsoft",
    "linkedinUrl": "https://www.linkedin.com/in/satyanadella"
  }'`,

  js: `// Enrichment via Vault Waterfall Proxy (Browser & Node.js)
const response = await fetch('https://vault.api.crafture.space/api/enrich/waterfall', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': '007_haiSecret'
  },
  body: JSON.stringify({
    firstName: 'Satya',
    lastName: 'Nadella',
    domain: 'microsoft.com',
    company: 'Microsoft',
    linkedinUrl: 'https://www.linkedin.com/in/satyanadella'
  })
});

const result = await response.json();
console.log('Enrichment Result:', result.data);`,

  python: `import requests

url = "https://vault.api.crafture.space/api/enrich/waterfall"
headers = {
    "Content-Type": "application/json",
    "x-api-key": "007_haiSecret"
}
payload = {
    "firstName": "Satya",
    "lastName": "Nadella",
    "domain": "microsoft.com",
    "company": "Microsoft",
    "linkedinUrl": "https://www.linkedin.com/in/satyanadella"
}

response = requests.post(url, json=payload, headers=headers)
data = response.json()
print("Enrichment Result:", data.get("data"))`,

  extension: `// Crafture Network Extension — Direct Vault Proxy Dispatcher
async function enrichLeadViaVault(lead) {
  const VAULT_ENDPOINT = 'https://vault.api.crafture.space/api/enrich/waterfall';
  const VAULT_KEY = '007_haiSecret';

  try {
    const res = await fetch(VAULT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': VAULT_KEY
      },
      body: JSON.stringify({
        firstName: lead.firstName,
        lastName: lead.lastName,
        fullName: lead.fullName,
        domain: lead.domain,
        company: lead.company,
        linkedinUrl: lead.linkedinUrl
      })
    });

    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Vault enrichment failed');
    return json.data; // { email, phone, provider, confidence }
  } catch (err) {
    console.error('[Vault] Failover error:', err);
    return null;
  }
}`,
};

const LANG_TITLES = {
  curl: 'cURL — Master Waterfall Request',
  js: 'JavaScript (Fetch API) — Master Waterfall',
  python: 'Python (Requests) — Master Waterfall',
  extension: 'Extension — Native Lead Dispatcher',
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =========================================================================
// 1. AUTH & PASSKEY MANAGEMENT
// =========================================================================
function getAdminPasskey() {
  const val = localStorage.getItem('vault_admin_passkey');
  if (val && typeof val === 'string' && val.trim() && val !== 'null' && val !== 'undefined') {
    return val.trim();
  }
  return '007_haiSecret';
}

function setAdminPasskey(key) {
  const clean = (key || '007_haiSecret').trim();
  localStorage.setItem('vault_admin_passkey', clean);
  updatePasskeyDisplay();
}

function clearAdminPasskey() {
  localStorage.removeItem('vault_admin_passkey');
  updatePasskeyDisplay();
}

function updatePasskeyDisplay() {
  const pill = document.getElementById('nav-passkey-display');
  if (pill) {
    pill.textContent = getAdminPasskey();
  }
}

async function authFetch(url, options = {}) {
  const passkey = getAdminPasskey();
  const headers = {
    'x-api-key': passkey,
    'x-admin-key': passkey,
    ...(options.headers || {}),
  };

  let res = await fetch(url, { ...options, headers });
  if (res.status === 401 && passkey !== '007_haiSecret') {
    console.warn('[Vault Auth] 401 received with passkey. Auto-resetting to 007_haiSecret...');
    setAdminPasskey('007_haiSecret');
    headers['x-api-key'] = '007_haiSecret';
    headers['x-admin-key'] = '007_haiSecret';
    res = await fetch(url, { ...options, headers });
  }
  return res;
}

function showAuthOverlay(msg = '') {
  const overlay = document.getElementById('auth-lock-overlay');
  const errorBox = document.getElementById('auth-error-msg');
  const input = document.getElementById('auth-passkey-input');

  if (overlay) overlay.style.display = 'flex';
  if (errorBox) {
    if (msg) {
      errorBox.textContent = msg;
      errorBox.style.display = 'block';
    } else {
      errorBox.style.display = 'none';
    }
  }
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 100);
  }
}

function hideAuthOverlay() {
  const overlay = document.getElementById('auth-lock-overlay');
  if (overlay) overlay.style.display = 'none';
}

async function verifyAndUnlock(passkey) {
  try {
    const res = await authFetch('/admin/vault/status', {
      headers: {
        'x-admin-key': passkey,
        'x-api-key': passkey,
      },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.ok) {
        setAdminPasskey(passkey);
        hideAuthOverlay();
        vaultState = json.data;
        renderUI();
        fetchEndpoints();
        fetchAlertBots();
        return true;
      }
    }
    showAuthOverlay('Invalid Admin Passkey. Please verify your credentials or click "Use Default Passkey".');
    return false;
  } catch (err) {
    showAuthOverlay(`Connection error: ${err.message}`);
    return false;
  }
}

// =========================================================================
// 2. NAVIGATION & SIDEBAR DRAWER
// =========================================================================
function openSidebar() {
  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.add('open');
  if (backdrop) backdrop.classList.add('open');
}

function closeSidebar() {
  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.remove('open');
  if (backdrop) backdrop.classList.remove('open');
}

function switchSection(section) {
  if (!SECTION_META[section]) return;
  activeSection = section;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.section === section);
  });

  Object.keys(SECTION_META).forEach((key) => {
    const el = document.getElementById(`section-${key}`);
    if (el) {
      el.style.display = key === section ? 'block' : 'none';
    }
  });

  const meta = SECTION_META[section];
  const titleEl = document.getElementById('topbar-section-title');
  const subEl = document.getElementById('topbar-section-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.subtitle;

  if (section === 'linkedin') {
    if (!endpointsData) fetchEndpoints();
    else renderLinkedInWorkspace();
  } else if (section === 'bots') {
    fetchAlertBots();
  } else if (section === 'feedback') {
    fetchFeedbackConfig();
    fetchFeedbackSubmissions();
  } else if (section === 'ai') {
    fetchAiConfig();
  } else if (section === 'docs') {
    updateDocsCode(activeDocsLang);
  } else if (section === 'pools') {
    renderKeyPool();
  }

  closeSidebar();
}

// =========================================================================
// 3. DATA FETCHING & UI RENDERING
// =========================================================================
async function fetchVaultStatus() {
  try {
    const res = await authFetch('/admin/vault/status');

    if (res.status === 401) {
      showAuthOverlay('Session expired or passkey invalid. Please re-authenticate.');
      return;
    }

    const json = await res.json();
    if (json.ok) {
      hideAuthOverlay();
      vaultState = json.data;
      renderUI();
    }
  } catch (err) {
    console.error('Failed to fetch vault status:', err);
  }
}

async function fetchEndpoints() {
  try {
    const res = await authFetch('/api/endpoints');
    if (res.ok) {
      const json = await res.json();
      if (json.ok) {
        endpointsData = json;
        renderLinkedInWorkspace();
      }
    }
  } catch (err) {
    console.error('Failed to fetch endpoints registry:', err);
  }
}

async function fetchAlertBots() {
  try {
    const res = await authFetch('/api/alert-bots');
    if (res.ok) {
      const json = await res.json();
      if (json.ok) {
        alertBots = json.bots || [];
        renderBotsGrid();
      }
    }
  } catch (err) {
    console.error('Failed to fetch alert bots:', err);
  }
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Never';
  const diff = Math.floor((Date.now() - timestamp) / 1000);
  if (diff < 10) return 'Just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

function renderUI() {
  if (!vaultState) return;

  const stats = vaultState.stats || {};
  const pools = vaultState.pools || {};

  const totalKeys = (pools.apollo?.total || 0) + (pools.hunter?.total || 0) + (pools.apify?.total || 0);
  const activeKeys = (pools.apollo?.active || 0) + (pools.hunter?.active || 0) + (pools.apify?.active || 0);

  const setElText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setElText('stat-total-keys', totalKeys);
  setElText('stat-active-keys', activeKeys);
  setElText('stat-total-requests', stats.totalRequests || 0);
  setElText('stat-failovers', stats.failoversHandled || 0);

  setElText('badge-apollo', pools.apollo?.active || 0);
  setElText('badge-hunter', pools.hunter?.active || 0);
  setElText('badge-apify', pools.apify?.active || 0);
  setElText('nav-badge-pools', `${activeKeys}/${totalKeys}`);

  renderKeyPool();
}

function renderKeyPool() {
  if (!vaultState) return;

  const pools = vaultState.pools || {};
  const currentPool = pools[activeProvider] || { total: 0, active: 0, keys: [] };
  const provName = PROVIDER_NAMES[activeProvider] || activeProvider;

  const ingestTitle = document.getElementById('ingest-title');
  const tableTitle = document.getElementById('pool-table-title');
  const activeSummary = document.getElementById('pool-active-summary');
  if (ingestTitle) ingestTitle.textContent = `Add ${provName} Keys`;
  if (tableTitle) tableTitle.textContent = `${provName} Keys Pool`;
  if (activeSummary) {
    activeSummary.textContent = `${currentPool.active} Active · ${currentPool.total - currentPool.active} Inactive/Exhausted`;
  }

  const tbody = document.getElementById('keys-table-body');
  if (!tbody) return;
  const keys = currentPool.keys || [];

  if (keys.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-row">No keys loaded in the ${escapeHtml(provName)} pool yet. Paste accounts in the left box to begin load-balancing.</td></tr>`;
    return;
  }

  tbody.innerHTML = keys
    .map((k, idx) => {
      let statusClass = 'status-active';
      let statusLabel = '🟢 Active';

      if (k.status === 'cooldown') {
        statusClass = 'status-cooldown';
        statusLabel = '🟡 Cooldown (429)';
      } else if (k.status === 'exhausted') {
        statusClass = 'status-exhausted';
        statusLabel = '⚠️ Monthly Cap (402)';
      } else if (k.status === 'dead') {
        statusClass = 'status-dead';
        statusLabel = '🔴 Dead / Invalid';
      }

      const details = k.error
        ? `<span class="diag-error">${escapeHtml(k.error)}</span>`
        : `<span class="diag-ok">${escapeHtml(k.creditsRemaining || 'Verified & Ready')}</span>`;

      return `
      <tr>
        <td>
          <div class="key-cell-wrap">
            <span class="key-code">${escapeHtml(k.masked)}</span>
            <span class="key-idx">#${idx + 1}</span>
          </div>
        </td>
        <td><span class="status-pill ${statusClass}">${statusLabel}</span></td>
        <td>${details}</td>
        <td><span class="usage-count">${Number(k.usageCount) || 0}</span> reqs</td>
        <td style="text-align: right;">
          <div class="row-actions">
            <button type="button" class="action-btn-mini btn-test-single" data-key="${escapeHtml(k.masked)}" data-id="${escapeHtml(k.id)}">⚡ Test</button>
            <button type="button" class="action-btn-mini action-btn-del" data-id="${escapeHtml(k.id)}" title="Remove Key">🗑️</button>
          </div>
        </td>
      </tr>
    `;
    })
    .join('');

  tbody.querySelectorAll('.action-btn-del').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (confirm('Are you sure you want to remove this account key from the pool?')) {
        await authFetch(`/admin/vault/key?provider=${encodeURIComponent(activeProvider)}&id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        fetchVaultStatus();
      }
    });
  });

  tbody.querySelectorAll('.btn-test-single').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.textContent = 'Testing...';
      btn.disabled = true;
      await authFetch('/admin/vault/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: activeProvider }),
      });
      fetchVaultStatus();
    });
  });
}

// =========================================================================
// 4. LINKEDIN ENDPOINTS WORKSPACE & SCORECARD
// =========================================================================
function renderLinkedInWorkspace() {
  if (!endpointsData) return;

  const endpoints = endpointsData.endpoints || {};
  const keys = Object.keys(endpoints);

  let healthyCount = 0;
  let degradedCount = 0;

  keys.forEach((k) => {
    if (endpoints[k].status === 'healthy') healthyCount++;
    else degradedCount++;
  });

  const badge = document.getElementById('badge-linkedin');
  if (badge) {
    if (degradedCount > 0) {
      badge.textContent = `${degradedCount} Degraded`;
      badge.className = 'nav-badge text-danger';
    } else {
      badge.textContent = `${healthyCount} Healthy`;
      badge.className = 'nav-badge text-green';
    }
  }

  const summary = document.getElementById('linkedin-scorecard-summary');
  if (summary) {
    summary.textContent = `${keys.length} Endpoints · ${healthyCount} Healthy · ${degradedCount} Degraded · Updated ${formatRelativeTime(endpointsData.updatedAt)}`;
  }

  const auditTag = document.getElementById('audit-status-indicator');
  if (auditTag && !isAuditing) {
    if (endpointsData.auditRequestedAt) {
      auditTag.textContent = `Audited ${formatRelativeTime(endpointsData.auditRequestedAt)}`;
      auditTag.className = 'audit-status-tag';
    } else {
      auditTag.textContent = 'Audit Idle';
      auditTag.className = 'audit-status-tag';
    }
  }

  const grid = document.getElementById('endpoints-grid');
  if (!grid) return;

  const queryLower = endpointSearchQuery.trim().toLowerCase();
  const filteredKeys = keys.filter((k) => {
    const ep = endpoints[k];
    const isHealthy = ep.status === 'healthy';
    if (endpointStatusFilter === 'healthy' && !isHealthy) return false;
    if (endpointStatusFilter === 'degraded' && isHealthy) return false;
    if (queryLower) {
      const hay = `${k} ${ep.name || ''} ${ep.url || ''}`.toLowerCase();
      if (!hay.includes(queryLower)) return false;
    }
    return true;
  });

  if (filteredKeys.length === 0) {
    grid.innerHTML = `<div class="empty-bots-note">No endpoints match the current filter.</div>`;
    return;
  }

  grid.innerHTML = filteredKeys
    .map((k) => {
      const ep = endpoints[k];
      const isHealthy = ep.status === 'healthy';
      const statusClass = isHealthy ? 'status-active' : 'status-dead';
      const statusLabel = isHealthy ? `🟢 Healthy (${ep.lastStatus || 200})` : `🔴 Degraded (${ep.lastStatus || 404})`;
      const methodBadgeClass = ep.method === 'POST' ? 'post' : ep.method === 'GET' ? 'get' : 'put';

      const sduiTag = ep.sduiid ? `<span class="tag-meta">SDUI: <code>${escapeHtml(ep.sduiid)}</code></span>` : '';
      const queryIdTag = ep.queryId ? `<span class="tag-meta">QueryID: <code>${escapeHtml(ep.queryId)}</code></span>` : '';
      const latencyTag = ep.lastLatencyMs ? `<span class="tag-meta">⏱️ ${ep.lastLatencyMs}ms</span>` : '';
      const errorTag = ep.lastError ? `<span class="diag-error">${escapeHtml(ep.lastError)}</span>` : `<span class="diag-ok">Healthy</span>`;
      const metaCount = ep.meta && typeof ep.meta === 'object' ? Object.keys(ep.meta).length : 0;

      return `
      <div class="endpoint-card" data-key="${escapeHtml(k)}">
        <div class="endpoint-card-head">
          <div class="ep-title-group">
            <span class="http-badge ${methodBadgeClass}">${escapeHtml(ep.method || 'GET')}</span>
            <span class="ep-name">${escapeHtml(ep.name || k)}</span>
            <span class="key-code">${escapeHtml(k)}</span>
          </div>
          <div class="btn-group">
            <span class="status-pill ${statusClass}">${statusLabel}</span>
            <button type="button" class="btn-secondary btn-sm btn-edit-ep" data-key="${escapeHtml(k)}">
              ✏️ Edit & Hot-Swap
            </button>
          </div>
        </div>

        <div class="endpoint-url-box">
          <code>${escapeHtml(ep.url)}</code>
          <button type="button" class="btn-copy-mini btn-copy-ep-url" data-url="${escapeHtml(ep.url)}">
            📋 Copy URL
          </button>
        </div>

        <div class="ep-meta-row">
          <span>Checked: <b>${formatRelativeTime(ep.lastCheckedAt)}</b></span>
          <span>Status: ${errorTag}</span>
          ${latencyTag}
          ${sduiTag}
          ${queryIdTag}
          <span class="ep-strategy-badges">
            ${ep.mode === 'dom_first' ? '<span class="strategy-pill dom">DOM First</span>' : '<span class="strategy-pill sdui">SDUI First</span>'}
            ${metaCount > 0 ? `<span class="strategy-pill meta">JSON Meta (${metaCount})</span>` : ''}
          </span>
        </div>

        <div class="capture-guide-box">
          <div class="guide-title">🛠️ Developer F12 Capture Guide (${escapeHtml(ep.captureGuide?.captureType || (ep.method === 'POST' ? 'POST_ACTION' : 'GET_LIST'))})</div>
          <div class="guide-grid">
            <div><b>Page:</b> <a href="${escapeHtml(ep.captureGuide?.pageUrl || 'https://www.linkedin.com/')}" target="_blank" rel="noopener noreferrer">${escapeHtml(ep.captureGuide?.pageUrl || 'LinkedIn Page')}</a></div>
            <div><b>Network Filter:</b> <code>${escapeHtml(ep.captureGuide?.networkFilter || (ep.method === 'POST' ? 'status-code:200 method:POST' : 'status-code:200 larger-than:3k'))}</code></div>
            <div><b>Action:</b> ${escapeHtml(ep.captureGuide?.action || 'Perform action')}</div>
            <div><b>Hint / Target:</b> <code>${escapeHtml(ep.captureGuide?.hint || ep.captureGuide?.copyTarget || 'Request URL')}</code></div>
          </div>
        </div>
      </div>
    `;
    })
    .join('');

  grid.querySelectorAll('.btn-copy-ep-url').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      navigator.clipboard.writeText(url);
      btn.textContent = '✓ Copied';
      setTimeout(() => {
        btn.textContent = '📋 Copy URL';
      }, 1500);
    });
  });

  grid.querySelectorAll('.btn-edit-ep').forEach((btn) => {
    btn.addEventListener('click', () => {
      openEditModal(btn.dataset.key);
    });
  });
}

// =========================================================================
// 5. DYNAMIC MULTI-BOT TELEGRAM MANAGER
// =========================================================================
function renderBotsGrid() {
  const container = document.getElementById('bots-grid');
  const countSummary = document.getElementById('bots-count-summary');
  const navBadge = document.getElementById('nav-badge-bots');

  const activeCount = alertBots.filter((b) => b.enabled !== false).length;
  if (navBadge) {
    navBadge.textContent = `${activeCount}/${alertBots.length}`;
  }
  if (countSummary) {
    countSummary.textContent = `${activeCount} of ${alertBots.length} Active · Simultaneous broadcast on failure`;
  }
  if (!container) return;

  if (alertBots.length === 0) {
    container.innerHTML = `
      <div class="empty-bots-note">
        No alert bots registered yet. Click <b>"➕ Add Telegram Bot"</b> above to connect your bot token and chat ID.
      </div>
    `;
    return;
  }

  container.innerHTML = alertBots
    .map((bot) => {
      const isEnabled = bot.enabled !== false;
      const statusPill = isEnabled
        ? `<span class="status-pill status-active">🟢 Active</span>`
        : `<span class="status-pill status-dead">⚪ Disabled</span>`;
      const toggleLabel = isEnabled ? '⏸️ Disable' : '▶️ Enable';

      return `
      <div class="bot-card ${isEnabled ? '' : 'disabled'}" data-id="${escapeHtml(bot.id)}">
        <div class="bot-card-head">
          <span class="bot-name">${escapeHtml(bot.label || 'Telegram Bot')}</span>
          ${statusPill}
        </div>
        <div class="bot-details">
          <span>Token: <code>${escapeHtml(bot.botToken)}</code></span>
          <span>Chat ID: <code>${escapeHtml(bot.chatId)}</code></span>
          <span style="color: var(--text-muted); font-size: 11px;">Added ${formatRelativeTime(bot.createdAt)}</span>
        </div>
        <div class="bot-actions-row">
          <button type="button" class="action-btn-mini btn-toggle-bot" data-id="${escapeHtml(bot.id)}" data-enabled="${!isEnabled}">
            ${toggleLabel}
          </button>
          <button type="button" class="action-btn-mini action-btn-del btn-delete-bot" data-id="${escapeHtml(bot.id)}" title="Remove Bot">
            🗑️ Delete
          </button>
        </div>
      </div>
    `;
    })
    .join('');

  container.querySelectorAll('.btn-toggle-bot').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const shouldEnable = btn.dataset.enabled === 'true';
      btn.disabled = true;
      try {
        const res = await authFetch(`/api/alert-bots/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: shouldEnable }),
        });
        const json = await res.json();
        if (json.ok) {
          fetchAlertBots();
        } else {
          alert(`Error toggling bot: ${json.error}`);
          btn.disabled = false;
        }
      } catch (err) {
        alert(`Request failed: ${err.message}`);
        btn.disabled = false;
      }
    });
  });

  container.querySelectorAll('.btn-delete-bot').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (confirm('Are you sure you want to remove this Telegram Alert Bot?')) {
        try {
          const res = await authFetch(`/api/alert-bots/${encodeURIComponent(id)}`, {
            method: 'DELETE',
          });
          const json = await res.json();
          if (json.ok) {
            fetchAlertBots();
          } else {
            alert(`Error deleting bot: ${json.error}`);
          }
        } catch (err) {
          alert(`Request failed: ${err.message}`);
        }
      }
    });
  });
}

function openAddBotModal() {
  const modal = document.getElementById('modal-add-bot');
  const errorBox = document.getElementById('add-bot-error');
  if (errorBox) errorBox.style.display = 'none';

  const labelEl = document.getElementById('add-bot-label');
  const tokenEl = document.getElementById('add-bot-token');
  const chatEl = document.getElementById('add-bot-chatid');
  if (labelEl) labelEl.value = '';
  if (tokenEl) tokenEl.value = '';
  if (chatEl) chatEl.value = '';

  if (modal) modal.style.display = 'flex';
}

function closeAddBotModal() {
  const modal = document.getElementById('modal-add-bot');
  if (modal) modal.style.display = 'none';
}

// =========================================================================
// 5B. DEDICATED FEEDBACK BOT & INBOX
// =========================================================================
function showFeedbackConfigStatus(msg, isOk) {
  const el = document.getElementById('fb-config-status');
  if (!el) return;
  if (!msg) {
    el.style.display = 'none';
    return;
  }
  el.textContent = msg;
  el.className = `fb-config-status ${isOk ? 'ok' : 'err'}`;
  el.style.display = 'block';
}

function applyFeedbackConfigUI(cfg = {}) {
  const tokenEl = document.getElementById('fb-bot-token');
  const chatEl = document.getElementById('fb-bot-chatid');
  const enabledEl = document.getElementById('fb-bot-enabled');
  const pill = document.getElementById('fb-bot-status-pill');

  if (tokenEl) tokenEl.value = cfg.botToken || '';
  if (chatEl) chatEl.value = cfg.chatId || '';
  if (enabledEl) enabledEl.checked = Boolean(cfg.enabled);

  if (pill) {
    if (cfg.configured && cfg.enabled) {
      pill.textContent = '🟢 Active';
      pill.className = 'status-pill status-active';
    } else if (cfg.configured) {
      pill.textContent = '⏸️ Configured (Disabled)';
      pill.className = 'status-pill status-cooldown';
    } else {
      pill.textContent = '⚪ Not Configured';
      pill.className = 'status-pill status-dead';
    }
  }
}

async function fetchFeedbackConfig() {
  try {
    const res = await authFetch('/api/feedback/config');
    if (res.ok) {
      const json = await res.json();
      if (json.ok && json.config) {
        applyFeedbackConfigUI(json.config);
      }
    }
  } catch (err) {
    console.error('Failed to fetch feedback config:', err);
  }
}

async function fetchFeedbackSubmissions() {
  try {
    const res = await authFetch('/api/feedback');
    if (res.ok) {
      const json = await res.json();
      if (json.ok) {
        renderFeedbackInbox(json.items || []);
      }
    }
  } catch (err) {
    console.error('Failed to fetch feedback submissions:', err);
  }
}

function renderFeedbackInbox(items) {
  const listEl = document.getElementById('feedback-list');
  const summaryEl = document.getElementById('fb-inbox-summary');
  const navBadge = document.getElementById('nav-badge-feedback');

  if (navBadge) navBadge.textContent = items.length;
  if (summaryEl) {
    summaryEl.textContent = `${items.length} recent submission${items.length === 1 ? '' : 's'} (newest first)`;
  }
  if (!listEl) return;

  if (items.length === 0) {
    listEl.innerHTML = `<div class="empty-bots-note">No feedback submissions received yet.</div>`;
    return;
  }

  listEl.innerHTML = items
    .map((item) => {
      const type = ['bug', 'feature', 'feedback'].includes(item.type) ? item.type : 'feedback';
      const typeLabel = type === 'bug' ? '🐛 bug' : type === 'feature' ? '💡 feature' : '💬 feedback';
      const timeStr = item.timestamp
        ? `${formatRelativeTime(item.timestamp)} (${new Date(item.timestamp).toLocaleString()})`
        : 'Unknown time';

      const metaParts = [];
      if (item.contactEmail) metaParts.push(`<span>📧 <b>${escapeHtml(item.contactEmail)}</b></span>`);
      if (item.version) metaParts.push(`<span>🏷️ v${escapeHtml(item.version)}</span>`);
      if (item.platform) metaParts.push(`<span>💻 ${escapeHtml(item.platform)}</span>`);
      if (item.imageCount > 0) metaParts.push(`<span>🖼️ ${item.imageCount} image${item.imageCount > 1 ? 's' : ''}</span>`);
      if (item.pageUrl) {
        metaParts.push(
          `<span>🔗 <a href="${escapeHtml(item.pageUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.pageUrl)}</a></span>`
        );
      }

      const thumbsHtml =
        Array.isArray(item.images) && item.images.length > 0
          ? `<div class="feedback-thumbs-row">${item.images
              .map((img, idx) => {
                const src = typeof img === 'string' ? img : img?.dataUrl;
                const label = (typeof img === 'object' && img?.name) || `Screenshot ${idx + 1}`;
                if (typeof src === 'string' && src.startsWith('data:image/')) {
                  return `<a href="${escapeHtml(src)}" target="_blank" rel="noopener noreferrer" class="feedback-thumb-link" title="${escapeHtml(label)}"><img src="${escapeHtml(src)}" alt="${escapeHtml(label)}" class="feedback-thumb-img" /></a>`;
                }
                return `<span class="tag-meta">🖼️ ${escapeHtml(label)}</span>`;
              })
              .join('')}</div>`
          : '';

      return `
      <div class="feedback-item">
        <div class="feedback-item-head">
          <div class="feedback-item-badges">
            <span class="feedback-app-name">${escapeHtml(item.app || 'Unknown App')}</span>
            <span class="fb-type-badge ${type}">${typeLabel}</span>
          </div>
          <span class="feedback-time">${escapeHtml(timeStr)}</span>
        </div>
        <div class="feedback-message">${escapeHtml(item.message || '')}</div>
        ${thumbsHtml}
        ${metaParts.length > 0 ? `<div class="feedback-meta-row">${metaParts.join('')}</div>` : ''}
      </div>
    `;
    })
    .join('');
}

// =========================================================================
// 5C. AI & OPENROUTER MANAGEMENT
// =========================================================================
function showAiConfigStatus(msg, isOk) {
  const el = document.getElementById('ai-config-status');
  if (!el) return;
  if (!msg) {
    el.style.display = 'none';
    return;
  }
  el.textContent = msg;
  el.className = `fb-config-status ${isOk ? 'ok' : 'err'}`;
  el.style.display = 'block';
}

function applyAiConfigUI(cfg) {
  aiConfigState = {
    keys: Array.isArray(cfg?.keys) ? cfg.keys : [],
    keyCount: Number(cfg?.keyCount) || 0,
    models: Array.isArray(cfg?.models) ? [...cfg.models] : [],
    paid_fallback_model: cfg?.paid_fallback_model || '',
    auto_discover_free: cfg?.auto_discover_free !== undefined ? Boolean(cfg.auto_discover_free) : true,
  };

  const navBadge = document.getElementById('nav-badge-ai');
  if (navBadge) navBadge.textContent = aiConfigState.keyCount;

  const summary = document.getElementById('ai-keys-summary');
  if (summary) {
    summary.textContent = `${aiConfigState.keyCount} key${aiConfigState.keyCount === 1 ? '' : 's'} configured in Vault KV`;
  }

  const paidInput = document.getElementById('ai-paid-fallback-input');
  if (paidInput) paidInput.value = aiConfigState.paid_fallback_model;

  const autoCheck = document.getElementById('ai-auto-discover-checkbox');
  if (autoCheck) autoCheck.checked = aiConfigState.auto_discover_free;

  renderAiKeys();
  renderAiModels();
  renderAiFreeChecklist();
}

async function fetchAiConfig() {
  try {
    const res = await authFetch('/api/ai/config');
    if (res.ok) {
      const json = await res.json();
      if (json.ok && json.config) {
        applyAiConfigUI(json.config);
      }
    }
  } catch (err) {
    console.error('Failed to fetch AI config:', err);
  }
}

function renderAiKeys() {
  const listEl = document.getElementById('ai-keys-list');
  if (!listEl) return;

  if (!aiConfigState.keys.length) {
    listEl.innerHTML = `<div class="empty-bots-note">No OpenRouter keys configured yet.</div>`;
    return;
  }

  listEl.innerHTML = aiConfigState.keys
    .map(
      (k) => `
      <div class="ai-list-row">
        <div class="ai-list-row-main">
          <span class="key-idx">#${k.index}</span>
          <code>${escapeHtml(k.masked)}</code>
        </div>
        <button type="button" class="action-btn-mini action-btn-del btn-ai-del-key" data-index="${k.index}" title="Delete Key">
          🗑️ Delete
        </button>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('.btn-ai-del-key').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.index);
      if (!confirm(`Remove OpenRouter key #${idx}?`)) return;
      btn.disabled = true;
      try {
        const res = await authFetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ removeKeyIndices: [idx] }),
        });
        const json = await res.json();
        if (json.ok && json.config) {
          applyAiConfigUI(json.config);
          showAiConfigStatus('✅ Key removed.', true);
        } else {
          showAiConfigStatus(`❌ ${json.error || 'Failed to remove key'}`, false);
        }
      } catch (err) {
        showAiConfigStatus(`❌ Network error: ${err.message}`, false);
      }
    });
  });
}

function renderAiModels() {
  const listEl = document.getElementById('ai-models-list');
  if (!listEl) return;

  if (!aiConfigState.models.length) {
    listEl.innerHTML = `<div class="empty-bots-note">No models selected. Pick from Free Models below or add a custom ID.</div>`;
    return;
  }

  listEl.innerHTML = aiConfigState.models
    .map(
      (modelId, idx) => `
      <div class="ai-list-row">
        <div class="ai-list-row-main">
          <span class="key-idx">#${idx + 1}</span>
          <code>${escapeHtml(modelId)}</code>
        </div>
        <div class="row-actions">
          <button type="button" class="action-btn-mini btn-ai-model-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move Up">▲</button>
          <button type="button" class="action-btn-mini btn-ai-model-down" data-idx="${idx}" ${idx === aiConfigState.models.length - 1 ? 'disabled' : ''} title="Move Down">▼</button>
          <button type="button" class="action-btn-mini action-btn-del btn-ai-model-rm" data-idx="${idx}" title="Remove">✕</button>
        </div>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('.btn-ai-model-up').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.idx);
      if (i > 0) {
        const arr = aiConfigState.models;
        [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        renderAiModels();
      }
    });
  });

  listEl.querySelectorAll('.btn-ai-model-down').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.idx);
      const arr = aiConfigState.models;
      if (i < arr.length - 1) {
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
        renderAiModels();
      }
    });
  });

  listEl.querySelectorAll('.btn-ai-model-rm').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.idx);
      aiConfigState.models.splice(i, 1);
      renderAiModels();
      renderAiFreeChecklist();
    });
  });
}

async function fetchAiFreeModels(forceRefresh = false) {
  const btn = document.getElementById('btn-ai-fetch-free');
  const summary = document.getElementById('ai-free-models-summary');
  if (btn) {
    btn.textContent = '🔄 Fetching...';
    btn.disabled = true;
  }
  try {
    const url = forceRefresh ? '/api/ai/free-models?refresh=1' : '/api/ai/free-models';
    const res = await authFetch(url);
    const json = await res.json();
    if (json.ok && Array.isArray(json.models)) {
      aiFreeModelsList = json.models;
      if (summary) {
        summary.textContent = `${aiFreeModelsList.length} live free models available on OpenRouter`;
      }
      renderAiFreeChecklist();
    } else if (summary) {
      summary.textContent = `Error: ${json.error || 'Failed to fetch free models'}`;
    }
  } catch (err) {
    if (summary) summary.textContent = `Network error: ${err.message}`;
  } finally {
    if (btn) {
      btn.textContent = '🔄 Fetch Free Models';
      btn.disabled = false;
    }
  }
}

function renderAiFreeChecklist() {
  const container = document.getElementById('ai-free-models-list');
  if (!container) return;

  if (!aiFreeModelsList.length) return;

  const q = aiFreeSearchQuery.trim().toLowerCase();
  const filtered = aiFreeModelsList.filter((m) => {
    if (!q) return true;
    return `${m.name || ''} ${m.id || ''}`.toLowerCase().includes(q);
  });

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-bots-note">No free models match "${escapeHtml(aiFreeSearchQuery)}".</div>`;
    return;
  }

  const selectedSet = new Set(aiConfigState.models);
  container.innerHTML = filtered
    .map((m) => {
      const checked = selectedSet.has(m.id) ? 'checked' : '';
      const ctxStr = m.context_length ? `${Math.round(m.context_length / 1000)}k ctx` : 'ctx n/a';
      return `
      <label class="ai-free-item">
        <input type="checkbox" class="ai-free-checkbox" data-model-id="${escapeHtml(m.id)}" ${checked} />
        <div class="ai-free-item-info">
          <span class="ai-free-item-name">${escapeHtml(m.name || m.id)}</span>
          <span class="ai-free-item-meta">${escapeHtml(m.id)} · ${ctxStr}</span>
        </div>
      </label>
    `;
    })
    .join('');

  container.querySelectorAll('.ai-free-checkbox').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.dataset.modelId;
      if (!id) return;
      if (cb.checked) {
        if (!aiConfigState.models.includes(id)) {
          aiConfigState.models.push(id);
        }
      } else {
        aiConfigState.models = aiConfigState.models.filter((m) => m !== id);
      }
      renderAiModels();
    });
  });
}

// =========================================================================
// 6. EDIT ENDPOINT MODAL
// =========================================================================
function openEditModal(key) {
  if (!endpointsData?.endpoints?.[key]) return;
  const ep = endpointsData.endpoints[key];

  document.getElementById('edit-endpoint-key').value = key;
  document.getElementById('edit-endpoint-name').value = ep.name || key;
  document.getElementById('edit-endpoint-method').value = ep.method || 'POST';
  document.getElementById('edit-endpoint-url').value = ep.url || '';
  document.getElementById('edit-endpoint-sduiid').value = ep.sduiid || '';
  document.getElementById('edit-endpoint-queryid').value = ep.queryId || '';

  const modeSelect = document.getElementById('edit-endpoint-mode');
  if (modeSelect) modeSelect.value = ep.mode === 'dom_first' ? 'dom_first' : 'sdui_first';

  const metaInput = document.getElementById('edit-endpoint-meta');
  if (metaInput) {
    metaInput.value =
      ep.meta && typeof ep.meta === 'object' && Object.keys(ep.meta).length > 0
        ? JSON.stringify(ep.meta, null, 2)
        : '';
    metaInput.style.borderColor = '';
  }

  const metaError = document.getElementById('edit-meta-error');
  if (metaError) {
    metaError.style.display = 'none';
    metaError.textContent = '';
  }

  const saveBtn = document.getElementById('btn-save-endpoint');
  const saveBtnHeader = document.getElementById('btn-save-endpoint-header');
  if (saveBtn) saveBtn.disabled = false;
  if (saveBtnHeader) saveBtnHeader.disabled = false;

  const resetHealthy = document.getElementById('edit-reset-healthy');
  if (resetHealthy) resetHealthy.checked = true;

  const modal = document.getElementById('modal-edit-endpoint');
  if (modal) modal.style.display = 'flex';
}

function closeEditModal() {
  const modal = document.getElementById('modal-edit-endpoint');
  if (modal) modal.style.display = 'none';
}

// =========================================================================
// 7. INTERACTIVE API DOCS
// =========================================================================
function updateDocsCode(lang) {
  activeDocsLang = lang;
  const codeElem = document.getElementById('docs-code-content');
  const labelElem = document.getElementById('docs-code-lang-label');

  if (codeElem) codeElem.textContent = CODE_TEMPLATES[lang] || '';
  if (labelElem) labelElem.textContent = LANG_TITLES[lang] || lang;

  document.querySelectorAll('.docs-tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
}

// =========================================================================
// 8. EVENT LISTENERS & INITIALIZATION
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Sidebar & Mobile Drawer
  const btnSidebarToggle = document.getElementById('btn-sidebar-toggle');
  if (btnSidebarToggle) btnSidebarToggle.addEventListener('click', openSidebar);

  const btnSidebarClose = document.getElementById('btn-sidebar-close');
  if (btnSidebarClose) btnSidebarClose.addEventListener('click', closeSidebar);

  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeSidebar);

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchSection(btn.dataset.section);
    });
  });

  document.querySelectorAll('.btn-jump-section').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchSection(btn.dataset.target);
    });
  });

  // Passkey Unlock Form
  const authForm = document.getElementById('auth-form');
  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('auth-passkey-input');
      const passkey = (input ? input.value : '').trim();
      if (!passkey) return;

      const btn = document.getElementById('btn-auth-unlock');
      if (btn) {
        btn.textContent = 'Verifying...';
        btn.disabled = true;
      }
      await verifyAndUnlock(passkey);
      if (btn) {
        btn.textContent = 'Unlock Vault';
        btn.disabled = false;
      }
    });
  }

  // Passkey Default Reset Button in Overlay
  const btnAuthDefault = document.getElementById('btn-auth-default');
  if (btnAuthDefault) {
    btnAuthDefault.addEventListener('click', async () => {
      setAdminPasskey('007_haiSecret');
      await verifyAndUnlock('007_haiSecret');
    });
  }

  // Top Navbar Passkey Pill
  const btnNavPasskey = document.getElementById('btn-nav-passkey');
  if (btnNavPasskey) {
    btnNavPasskey.addEventListener('click', async () => {
      const current = getAdminPasskey();
      const entered = prompt('Admin Passkey (default: 007_haiSecret):', current);
      if (entered !== null) {
        const clean = entered.trim() || '007_haiSecret';
        await verifyAndUnlock(clean);
      }
    });
  }

  // Lock Vault Button
  const btnLock = document.getElementById('btn-lock-vault');
  if (btnLock) {
    btnLock.addEventListener('click', () => {
      clearAdminPasskey();
      showAuthOverlay('Vault locked. Enter passkey to unlock.');
    });
  }

  // Edit Modal Close Listeners
  const btnCloseEdit = document.getElementById('btn-close-edit');
  if (btnCloseEdit) btnCloseEdit.addEventListener('click', closeEditModal);

  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  if (btnCancelEdit) btnCancelEdit.addEventListener('click', closeEditModal);

  const backdropEdit = document.getElementById('modal-edit-backdrop');
  if (backdropEdit) backdropEdit.addEventListener('click', closeEditModal);

  // Header Save Button for Edit Endpoint Modal
  const btnSaveEndpointHeader = document.getElementById('btn-save-endpoint-header');
  if (btnSaveEndpointHeader) {
    btnSaveEndpointHeader.addEventListener('click', () => {
      const form = document.getElementById('form-edit-endpoint');
      if (form) {
        if (typeof form.requestSubmit === 'function') {
          form.requestSubmit();
        } else {
          form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
      }
    });
  }

  // Add Bot Modal Listeners
  const btnOpenAddBot = document.getElementById('btn-open-add-bot');
  if (btnOpenAddBot) btnOpenAddBot.addEventListener('click', openAddBotModal);

  const btnCloseAddBot = document.getElementById('btn-close-add-bot');
  if (btnCloseAddBot) btnCloseAddBot.addEventListener('click', closeAddBotModal);

  const btnCancelAddBot = document.getElementById('btn-cancel-add-bot');
  if (btnCancelAddBot) btnCancelAddBot.addEventListener('click', closeAddBotModal);

  const backdropAddBot = document.getElementById('modal-add-bot-backdrop');
  if (backdropAddBot) backdropAddBot.addEventListener('click', closeAddBotModal);

  const btnSaveBotHeader = document.getElementById('btn-save-bot-header');
  if (btnSaveBotHeader) {
    btnSaveBotHeader.addEventListener('click', () => {
      const form = document.getElementById('form-add-bot');
      if (form) {
        if (typeof form.requestSubmit === 'function') {
          form.requestSubmit();
        } else {
          form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
      }
    });
  }

  // Escape closes open modals & mobile drawer
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeEditModal();
      closeAddBotModal();
      closeSidebar();
    }
  });

  // Add Bot Form Submit
  const formAddBot = document.getElementById('form-add-bot');
  if (formAddBot) {
    formAddBot.addEventListener('submit', async (e) => {
      e.preventDefault();
      const label = document.getElementById('add-bot-label').value.trim();
      const botToken = document.getElementById('add-bot-token').value.trim();
      const chatId = document.getElementById('add-bot-chatid').value.trim();
      const errorBox = document.getElementById('add-bot-error');

      if (!botToken || !chatId) {
        if (errorBox) {
          errorBox.textContent = 'Bot Token and Chat ID are both required.';
          errorBox.style.display = 'block';
        }
        return;
      }

      const saveBtn = document.getElementById('btn-save-bot');
      const saveBtnHeader = document.getElementById('btn-save-bot-header');
      if (saveBtn) {
        saveBtn.textContent = 'Registering...';
        saveBtn.disabled = true;
      }
      if (saveBtnHeader) saveBtnHeader.disabled = true;

      try {
        const res = await authFetch('/api/alert-bots', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label, botToken, chatId }),
        });

        const json = await res.json();
        if (json.ok) {
          closeAddBotModal();
          fetchAlertBots();
          alert(`Successfully registered alert bot: "${json.bot.label}"!`);
        } else if (errorBox) {
          errorBox.textContent = json.error || 'Failed to add bot';
          errorBox.style.display = 'block';
        }
      } catch (err) {
        if (errorBox) {
          errorBox.textContent = `Network error: ${err.message}`;
          errorBox.style.display = 'block';
        }
      } finally {
        if (saveBtn) {
          saveBtn.textContent = '➕ Add Alert Bot';
          saveBtn.disabled = false;
        }
        if (saveBtnHeader) saveBtnHeader.disabled = false;
      }
    });
  }

  // Send Test Alert Button
  const btnTestAlerts = document.getElementById('btn-test-alert-bots');
  if (btnTestAlerts) {
    btnTestAlerts.addEventListener('click', async () => {
      btnTestAlerts.textContent = '🔔 Broadcasting...';
      btnTestAlerts.disabled = true;

      try {
        const res = await authFetch('/api/alert-bots/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        const json = await res.json();
        if (json.ok && json.report) {
          const report = json.report;
          if (report.total === 0) {
            alert('No enabled Telegram bots registered in Vault yet! Please click "➕ Add Telegram Bot" first.');
          } else {
            const summaryLines = (report.results || []).map(
              (r) => `${r.ok ? '✅' : '❌'} ${r.label} (Chat: ${r.chatId}): ${r.ok ? 'Delivered' : r.error}`
            );
            alert(
              `Simultaneous Broadcast Report:\n${report.sent}/${report.total} Bots Delivered Successfully!\n\n${summaryLines.join('\n')}`
            );
          }
        } else {
          alert(`Test broadcast error: ${json.error || 'Unknown error'}`);
        }
      } catch (err) {
        alert(`Failed to send test alert: ${err.message}`);
      } finally {
        btnTestAlerts.textContent = '🔔 Send Test Alert';
        btnTestAlerts.disabled = false;
      }
    });
  }

  // Live JSON validation for Edit Endpoint Payload Meta
  const metaInput = document.getElementById('edit-endpoint-meta');
  const metaError = document.getElementById('edit-meta-error');
  const saveBtn = document.getElementById('btn-save-endpoint');

  function validateMetaJson() {
    if (!metaInput) return true;
    const val = metaInput.value.trim();
    const saveBtnHdr = document.getElementById('btn-save-endpoint-header');
    if (!val) {
      if (metaError) metaError.style.display = 'none';
      metaInput.style.borderColor = '';
      if (saveBtn) saveBtn.disabled = false;
      if (saveBtnHdr) saveBtnHdr.disabled = false;
      return true;
    }
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('Meta must be a valid JSON object {...}');
      }
      if (metaError) metaError.style.display = 'none';
      metaInput.style.borderColor = '#16a34a';
      if (saveBtn) saveBtn.disabled = false;
      if (saveBtnHdr) saveBtnHdr.disabled = false;
      return true;
    } catch (err) {
      if (metaError) {
        metaError.textContent = '⚠️ Invalid JSON: ' + err.message;
        metaError.style.display = 'block';
      }
      metaInput.style.borderColor = '#dc2626';
      if (saveBtn) saveBtn.disabled = true;
      if (saveBtnHdr) saveBtnHdr.disabled = true;
      return false;
    }
  }

  if (metaInput) {
    metaInput.addEventListener('input', validateMetaJson);
  }

  // Edit Endpoint Form Submit
  const formEdit = document.getElementById('form-edit-endpoint');
  if (formEdit) {
    formEdit.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validateMetaJson()) {
        alert('Cannot save: Payload Meta contains invalid JSON.');
        return;
      }
      const key = document.getElementById('edit-endpoint-key').value;
      const name = document.getElementById('edit-endpoint-name').value;
      const method = document.getElementById('edit-endpoint-method').value;
      const url = document.getElementById('edit-endpoint-url').value;
      const sduiid = document.getElementById('edit-endpoint-sduiid').value;
      const queryId = document.getElementById('edit-endpoint-queryid').value;
      const mode = document.getElementById('edit-endpoint-mode')?.value || 'sdui_first';
      const metaRaw = (document.getElementById('edit-endpoint-meta')?.value || '').trim();
      let meta = {};
      if (metaRaw) {
        try {
          meta = JSON.parse(metaRaw);
        } catch (parseErr) {
          alert('Invalid JSON in Payload Metadata: ' + parseErr.message);
          return;
        }
      }

      const saveBtnEl = document.getElementById('btn-save-endpoint');
      const saveBtnHeader = document.getElementById('btn-save-endpoint-header');
      if (saveBtnEl) {
        saveBtnEl.textContent = 'Saving...';
        saveBtnEl.disabled = true;
      }
      if (saveBtnHeader) saveBtnHeader.disabled = true;

      try {
        const res = await authFetch(`/api/endpoints/${encodeURIComponent(key)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, method, url, sduiid, queryId, mode, meta }),
        });

        const json = await res.json();
        if (json.ok) {
          closeEditModal();
          await fetchEndpoints();
          alert(`Successfully updated and reset ${key} to Healthy!`);
        } else {
          alert(`Error saving endpoint: ${json.error}`);
        }
      } catch (err) {
        alert(`Update request failed: ${err.message}`);
      } finally {
        if (saveBtnEl) {
          saveBtnEl.textContent = '💾 Save & Hot-Update';
          saveBtnEl.disabled = false;
        }
        if (saveBtnHeader) saveBtnHeader.disabled = false;
      }
    });
  }

  // LinkedIn Endpoints Search & Status Filter
  const epSearchInput = document.getElementById('endpoint-search-input');
  if (epSearchInput) {
    epSearchInput.addEventListener('input', () => {
      endpointSearchQuery = epSearchInput.value || '';
      renderLinkedInWorkspace();
    });
  }

  document.querySelectorAll('.ep-filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      endpointStatusFilter = btn.dataset.epFilter || 'all';
      document.querySelectorAll('.ep-filter-pill').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderLinkedInWorkspace();
    });
  });

  // Audit Request Trigger Button
  const btnAudit = document.getElementById('btn-audit-request');
  if (btnAudit) {
    btnAudit.addEventListener('click', async () => {
      btnAudit.textContent = '🩺 Triggering Audit...';
      btnAudit.disabled = true;
      isAuditing = true;

      const auditTag = document.getElementById('audit-status-indicator');
      if (auditTag) {
        auditTag.textContent = 'Auditing Live...';
        auditTag.className = 'audit-status-tag active';
      }

      try {
        const res = await authFetch('/api/endpoints/audit-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const json = await res.json();
        if (json.ok) {
          btnAudit.textContent = '🩺 Waiting for Extension...';

          let pollCount = 0;
          const pollInterval = setInterval(async () => {
            pollCount++;
            await fetchEndpoints();
            if (pollCount >= 8) {
              clearInterval(pollInterval);
              isAuditing = false;
              btnAudit.textContent = '🩺 Test All Endpoints';
              btnAudit.disabled = false;
              if (auditTag) {
                auditTag.textContent = 'Audited Just now';
                auditTag.className = 'audit-status-tag';
              }
            }
          }, 2000);
        } else {
          alert(`Audit request error: ${json.error}`);
          btnAudit.textContent = '🩺 Test All Endpoints';
          btnAudit.disabled = false;
          isAuditing = false;
        }
      } catch (err) {
        alert(`Failed to trigger audit: ${err.message}`);
        btnAudit.textContent = '🩺 Test All Endpoints';
        btnAudit.disabled = false;
        isAuditing = false;
      }
    });
  }

  // Refresh Endpoints Button
  const btnRefresh = document.getElementById('btn-refresh-endpoints');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', async () => {
      btnRefresh.textContent = '🔄...';
      await fetchEndpoints();
      btnRefresh.textContent = '🔄 Refresh';
    });
  }

  // Docs Language Tabs Switcher
  document.querySelectorAll('.docs-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateDocsCode(btn.dataset.lang);
    });
  });

  // Copy Docs Code Button
  const btnCopyCode = document.getElementById('btn-copy-code');
  if (btnCopyCode) {
    btnCopyCode.addEventListener('click', () => {
      const code = CODE_TEMPLATES[activeDocsLang] || '';
      navigator.clipboard.writeText(code);

      const icon = document.getElementById('copy-btn-icon');
      const text = document.getElementById('copy-btn-text');
      if (icon) icon.textContent = '✓';
      if (text) text.textContent = 'Copied!';

      setTimeout(() => {
        if (icon) icon.textContent = '📋';
        if (text) text.textContent = 'Copy Code';
      }, 2000);
    });
  }

  // Copy Endpoint Button on Overview Card
  const btnCopyEndpoint = document.getElementById('btn-copy-endpoint');
  if (btnCopyEndpoint) {
    btnCopyEndpoint.addEventListener('click', () => {
      navigator.clipboard.writeText('https://vault.api.crafture.space/api/enrich/waterfall');
      btnCopyEndpoint.textContent = '✓ Copied!';
      setTimeout(() => {
        btnCopyEndpoint.textContent = 'Copy Endpoint';
      }, 2000);
    });
  }

  // Provider Sub-Tab Switching (Apollo, Hunter, Apify)
  document.querySelectorAll('.subtabs-bar .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.subtabs-bar .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeProvider = btn.dataset.provider;
      renderKeyPool();
    });
  });

  // Bulk Key Addition
  const btnAddKeys = document.getElementById('btn-add-keys');
  if (btnAddKeys) {
    btnAddKeys.addEventListener('click', async () => {
      const textarea = document.getElementById('input-bulk-keys');
      const raw = (textarea ? textarea.value : '').trim();
      if (!raw) {
        alert('Please paste one or more keys.');
        return;
      }

      btnAddKeys.textContent = 'Adding to Pool...';
      btnAddKeys.disabled = true;

      try {
        const res = await authFetch('/admin/vault/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: activeProvider, keys: raw }),
        });
        const json = await res.json();
        if (json.ok) {
          if (textarea) textarea.value = '';
          alert(`Success! Added ${json.data.addedCount} account keys to ${PROVIDER_NAMES[activeProvider]} pool.`);
          fetchVaultStatus();
        } else {
          alert(`Error: ${json.error}`);
        }
      } catch (e) {
        alert(`Request error: ${e.message}`);
      } finally {
        btnAddKeys.textContent = '➕ Add Keys to Pool';
        btnAddKeys.disabled = false;
      }
    });
  }

  // Live Test All Keys
  const btnTestAll = document.getElementById('btn-test-all');
  if (btnTestAll) {
    btnTestAll.addEventListener('click', async () => {
      btnTestAll.textContent = '⚡ Running Live Tests...';
      btnTestAll.disabled = true;

      try {
        const res = await authFetch('/admin/vault/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: activeProvider }),
        });
        const json = await res.json();
        if (json.ok) {
          fetchVaultStatus();
          alert(`Diagnostic complete: Tested ${json.data.length} keys in ${PROVIDER_NAMES[activeProvider]} pool.`);
        }
      } catch (e) {
        alert(`Testing failed: ${e.message}`);
      } finally {
        btnTestAll.textContent = '⚡ Live Test All';
        btnTestAll.disabled = false;
      }
    });
  }

  // Clean Dead / Exhausted Keys
  const btnCleanPool = document.getElementById('btn-clean-pool');
  if (btnCleanPool) {
    btnCleanPool.addEventListener('click', async () => {
      if (confirm(`Remove all dead, invalid, and exhausted accounts from ${PROVIDER_NAMES[activeProvider]} pool?`)) {
        const res = await authFetch('/admin/vault/clean', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: activeProvider }),
        });
        const json = await res.json();
        if (json.ok) {
          alert(`Cleaned ${json.data.cleaned} inactive keys.`);
          fetchVaultStatus();
        }
      }
    });
  }

  // Dedicated Feedback Bot Config Form & Test Button
  const formFeedbackCfg = document.getElementById('form-feedback-config');
  if (formFeedbackCfg) {
    formFeedbackCfg.addEventListener('submit', async (e) => {
      e.preventDefault();
      const botToken = (document.getElementById('fb-bot-token')?.value || '').trim();
      const chatId = (document.getElementById('fb-bot-chatid')?.value || '').trim();
      const enabled = Boolean(document.getElementById('fb-bot-enabled')?.checked);
      const saveBtnFb = document.getElementById('btn-save-fb-config');

      if (!botToken || !chatId) {
        showFeedbackConfigStatus('❌ Bot Token and Chat ID are both required.', false);
        return;
      }

      if (saveBtnFb) {
        saveBtnFb.textContent = 'Saving...';
        saveBtnFb.disabled = true;
      }
      showFeedbackConfigStatus('', true);

      try {
        const res = await authFetch('/api/feedback/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ botToken, chatId, enabled }),
        });
        const json = await res.json();
        if (json.ok && json.config) {
          applyFeedbackConfigUI(json.config);
          showFeedbackConfigStatus('✅ Feedback Bot configuration saved to Vault KV.', true);
        } else {
          showFeedbackConfigStatus(`❌ ${json.error || 'Failed to save config'}`, false);
        }
      } catch (err) {
        showFeedbackConfigStatus(`❌ Network error: ${err.message}`, false);
      } finally {
        if (saveBtnFb) {
          saveBtnFb.textContent = '💾 Save Config';
          saveBtnFb.disabled = false;
        }
      }
    });
  }

  const btnTestFbBot = document.getElementById('btn-test-fb-bot');
  if (btnTestFbBot) {
    btnTestFbBot.addEventListener('click', async () => {
      const botToken = (document.getElementById('fb-bot-token')?.value || '').trim();
      const chatId = (document.getElementById('fb-bot-chatid')?.value || '').trim();

      btnTestFbBot.textContent = '🔔 Sending...';
      btnTestFbBot.disabled = true;
      showFeedbackConfigStatus('', true);

      try {
        const res = await authFetch('/api/feedback/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ botToken, chatId }),
        });
        const json = await res.json();
        if (json.ok) {
          showFeedbackConfigStatus('✅ Test feedback delivered to Telegram successfully!', true);
        } else {
          showFeedbackConfigStatus(`❌ Telegram error: ${json.error || 'Failed to deliver test message'}`, false);
        }
      } catch (err) {
        showFeedbackConfigStatus(`❌ Network error: ${err.message}`, false);
      } finally {
        btnTestFbBot.textContent = '🔔 Send Test Feedback';
        btnTestFbBot.disabled = false;
      }
    });
  }

  const btnRefreshFeedback = document.getElementById('btn-refresh-feedback');
  if (btnRefreshFeedback) {
    btnRefreshFeedback.addEventListener('click', async () => {
      btnRefreshFeedback.textContent = '🔄...';
      await fetchFeedbackSubmissions();
      btnRefreshFeedback.textContent = '🔄 Refresh';
    });
  }

  // AI & OpenRouter Management Controls
  const btnAiAddKeys = document.getElementById('btn-ai-add-keys');
  if (btnAiAddKeys) {
    btnAiAddKeys.addEventListener('click', async () => {
      const textarea = document.getElementById('ai-bulk-keys');
      const raw = (textarea ? textarea.value : '').trim();
      const addKeys = raw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (addKeys.length === 0) {
        alert('Please paste one or more OpenRouter keys.');
        return;
      }

      btnAiAddKeys.textContent = 'Adding...';
      btnAiAddKeys.disabled = true;
      showAiConfigStatus('', true);

      try {
        const res = await authFetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ addKeys }),
        });
        const json = await res.json();
        if (json.ok && json.config) {
          if (textarea) textarea.value = '';
          applyAiConfigUI(json.config);
          showAiConfigStatus(`✅ Added ${addKeys.length} OpenRouter key(s) to Vault KV.`, true);
        } else {
          showAiConfigStatus(`❌ ${json.error || 'Failed to add keys'}`, false);
        }
      } catch (err) {
        showAiConfigStatus(`❌ Network error: ${err.message}`, false);
      } finally {
        btnAiAddKeys.textContent = '➕ Add OpenRouter Keys';
        btnAiAddKeys.disabled = false;
      }
    });
  }

  const btnAiAddCustomModel = document.getElementById('btn-ai-add-custom-model');
  if (btnAiAddCustomModel) {
    btnAiAddCustomModel.addEventListener('click', () => {
      const input = document.getElementById('ai-custom-model-input');
      const id = (input ? input.value : '').trim();
      if (!id) return;
      if (!aiConfigState.models.includes(id)) {
        aiConfigState.models.push(id);
        renderAiModels();
        renderAiFreeChecklist();
      }
      if (input) input.value = '';
    });
  }

  const btnAiSaveConfig = document.getElementById('btn-ai-save-config');
  if (btnAiSaveConfig) {
    btnAiSaveConfig.addEventListener('click', async () => {
      const paidFallback = (document.getElementById('ai-paid-fallback-input')?.value || '').trim();
      const autoDiscover = Boolean(document.getElementById('ai-auto-discover-checkbox')?.checked);

      btnAiSaveConfig.textContent = 'Saving...';
      btnAiSaveConfig.disabled = true;
      showAiConfigStatus('', true);

      try {
        const res = await authFetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            models: aiConfigState.models,
            paid_fallback_model: paidFallback,
            auto_discover_free: autoDiscover,
          }),
        });
        const json = await res.json();
        if (json.ok && json.config) {
          applyAiConfigUI(json.config);
          showAiConfigStatus('✅ OpenRouter config saved to Vault KV.', true);
        } else {
          showAiConfigStatus(`❌ ${json.error || 'Failed to save config'}`, false);
        }
      } catch (err) {
        showAiConfigStatus(`❌ Network error: ${err.message}`, false);
      } finally {
        btnAiSaveConfig.textContent = '💾 Save OpenRouter Config';
        btnAiSaveConfig.disabled = false;
      }
    });
  }

  const btnAiTestProxy = document.getElementById('btn-ai-test-proxy');
  if (btnAiTestProxy) {
    btnAiTestProxy.addEventListener('click', async () => {
      btnAiTestProxy.textContent = '⚡ Testing...';
      btnAiTestProxy.disabled = true;
      showAiConfigStatus('', true);

      try {
        const res = await authFetch('/api/ai/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const json = await res.json();
        if (json.ok) {
          showAiConfigStatus(
            `✅ Success via ${json.model_used} (Key #${json.key_index_used}): "${json.content}"`,
            true
          );
        } else {
          showAiConfigStatus(`❌ Test failed: ${json.error || 'Unknown error'}`, false);
        }
      } catch (err) {
        showAiConfigStatus(`❌ Network error: ${err.message}`, false);
      } finally {
        btnAiTestProxy.textContent = '⚡ Test AI Proxy';
        btnAiTestProxy.disabled = false;
      }
    });
  }

  const btnAiFetchFree = document.getElementById('btn-ai-fetch-free');
  if (btnAiFetchFree) {
    btnAiFetchFree.addEventListener('click', () => fetchAiFreeModels(true));
  }

  const aiFreeSearchInput = document.getElementById('ai-free-search-input');
  if (aiFreeSearchInput) {
    aiFreeSearchInput.addEventListener('input', () => {
      aiFreeSearchQuery = aiFreeSearchInput.value || '';
      renderAiFreeChecklist();
    });
  }

  // Initial Fetch & Periodic Sync
  updatePasskeyDisplay();
  updateDocsCode(activeDocsLang);
  fetchVaultStatus();
  fetchEndpoints();
  fetchAlertBots();
  fetchFeedbackConfig();
  fetchFeedbackSubmissions();
  fetchAiConfig();
  setInterval(() => {
    fetchVaultStatus();
    if (activeSection === 'linkedin') {
      fetchEndpoints();
    } else if (activeSection === 'bots') {
      fetchAlertBots();
    } else if (activeSection === 'feedback') {
      fetchFeedbackSubmissions();
    }
  }, 10000);
});
