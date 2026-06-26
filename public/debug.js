/**
 * Debug overlay for the Messenger offline build.
 * Shows all fetch requests, console errors, and unhandled promise rejections
 * in a collapsible panel so issues are visible without opening DevTools.
 *
 * Activated automatically when ?debug=1 is in the URL, or when a fatal
 * error is detected.  Press Ctrl+D to toggle visibility at any time.
 */

(function initDebugOverlay() {
  const LOG_LIMIT = 200;
  const PANEL_Z   = 99999;

  // ── DOM setup ─────────────────────────────────────────────────────────────

  const panel = document.createElement('div');
  panel.id = 'debug-panel';
  Object.assign(panel.style, {
    position:        'fixed',
    top:             '0',
    right:           '0',
    width:           '420px',
    maxHeight:       '100vh',
    overflowY:       'auto',
    background:      'rgba(0,0,0,0.88)',
    color:           '#d4d4d4',
    fontFamily:      'monospace',
    fontSize:        '11px',
    lineHeight:      '1.5',
    zIndex:          PANEL_Z,
    padding:         '8px',
    boxSizing:       'border-box',
    display:         'none',
    borderLeft:      '2px solid #444',
  });

  const header = document.createElement('div');
  Object.assign(header.style, { display: 'flex', justifyContent: 'space-between', marginBottom: '6px' });

  const title = document.createElement('strong');
  title.textContent = '⬛ Debug log';
  title.style.color = '#fff';

  const clearBtn = document.createElement('button');
  clearBtn.textContent = 'Clear';
  Object.assign(clearBtn.style, { background: '#333', color: '#ccc', border: 'none', cursor: 'pointer', padding: '2px 6px' });
  clearBtn.onclick = () => { logList.innerHTML = ''; logCount = 0; };

  header.appendChild(title);
  header.appendChild(clearBtn);

  const statsBar = document.createElement('div');
  statsBar.id = 'debug-stats';
  Object.assign(statsBar.style, {
    marginBottom: '6px',
    padding:      '4px',
    background:   '#1a1a2e',
    borderRadius: '3px',
    color:        '#7fdbca',
  });

  const logList = document.createElement('div');
  logList.id = 'debug-log-list';

  panel.appendChild(header);
  panel.appendChild(statsBar);
  panel.appendChild(logList);

  // Defer DOM insertion — this script runs in <head> before <body> exists
  if (document.body) {
    document.body.appendChild(panel);
  } else {
    document.addEventListener('DOMContentLoaded', () => document.body.appendChild(panel));
  }

  // ── State ──────────────────────────────────────────────────────────────────

  let logCount          = 0;
  let pendingFetchCount = 0;
  let failedFetchCount  = 0;
  let errorCount        = 0;

  const urlParams = new URLSearchParams(window.location.search);
  let isVisible   = urlParams.get('debug') === '1';
  if (isVisible) panel.style.display = 'block';

  // ── Helpers ────────────────────────────────────────────────────────────────

  function updateStats() {
    statsBar.textContent =
      `pending: ${pendingFetchCount}  failed: ${failedFetchCount}  errors: ${errorCount}  logs: ${logCount}`;
  }

  function appendLogEntry(level, message) {
    if (logCount >= LOG_LIMIT) {
      const oldest = logList.firstChild;
      if (oldest) logList.removeChild(oldest);
    }

    const entry = document.createElement('div');
    const timestamp = new Date().toISOString().slice(11, 23);

    const COLOR_BY_LEVEL = { error: '#ff6b6b', warn: '#ffd93d', info: '#74c0fc', fetch: '#a9e34b', ok: '#69db7c' };
    const color = COLOR_BY_LEVEL[level] || '#d4d4d4';

    entry.style.cssText = `color:${color};border-bottom:1px solid #222;padding:2px 0;word-break:break-all`;
    entry.textContent   = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    logList.appendChild(entry);
    logList.scrollTop = logList.scrollHeight;
    logCount++;

    // Auto-show panel on any error
    if ((level === 'error' || level === 'warn') && !isVisible) {
      isVisible = true;
      panel.style.display = 'block';
    }

    updateStats();
  }

  // ── Console interception ───────────────────────────────────────────────────

  const originalConsole = {
    log:   console.log.bind(console),
    warn:  console.warn.bind(console),
    error: console.error.bind(console),
  };

  console.log = (...args) => {
    originalConsole.log(...args);
    const message = args.map(a => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
    appendLogEntry('info', message);
  };

  console.warn = (...args) => {
    originalConsole.warn(...args);
    const message = args.map(a => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
    appendLogEntry('warn', message);
  };

  console.error = (...args) => {
    originalConsole.error(...args);
    errorCount++;
    const message = args.map(a => (a instanceof Error ? `${a.message}\n${a.stack}` : typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
    appendLogEntry('error', message);
    updateStats();
  };

  // ── Fetch interception ─────────────────────────────────────────────────────

  const originalFetch = window.fetch.bind(window);

  window.fetch = function interceptedFetch(resource, options) {
    const url = typeof resource === 'string' ? resource : resource?.url ?? String(resource);
    const shortUrl = url.replace(window.location.origin, '');

    pendingFetchCount++;
    updateStats();
    appendLogEntry('fetch', `→ ${shortUrl}`);

    return originalFetch(resource, options).then(response => {
      pendingFetchCount--;
      if (!response.ok) {
        failedFetchCount++;
        appendLogEntry('error', `✗ ${response.status} ${shortUrl}`);
      } else {
        appendLogEntry('ok', `✓ ${response.status} ${shortUrl}`);
      }
      updateStats();
      return response;
    }).catch(networkError => {
      pendingFetchCount--;
      failedFetchCount++;
      appendLogEntry('error', `✗ network error: ${shortUrl} — ${networkError.message}`);
      updateStats();
      throw networkError;
    });
  };

  // ── Unhandled errors ───────────────────────────────────────────────────────

  window.addEventListener('error', event => {
    errorCount++;
    appendLogEntry('error', `Uncaught: ${event.message} (${event.filename}:${event.lineno})`);
    updateStats();
  });

  window.addEventListener('unhandledrejection', event => {
    errorCount++;
    const reason = event.reason instanceof Error
      ? `${event.reason.message}\n${event.reason.stack}`
      : JSON.stringify(event.reason);
    appendLogEntry('error', `Unhandled rejection: ${reason}`);
    updateStats();
  });

  // ── Keyboard toggle ────────────────────────────────────────────────────────

  document.addEventListener('keydown', event => {
    if (event.ctrlKey && event.key === 'd') {
      event.preventDefault();
      isVisible = !isVisible;
      panel.style.display = isVisible ? 'block' : 'none';
    }
  });

  appendLogEntry('info', 'Debug overlay ready. Press Ctrl+D to toggle, or add ?debug=1 to URL.');
})();
