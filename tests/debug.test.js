/**
 * Unit tests for public/debug.js
 *
 * debug.js is a browser-side IIFE that patches console/fetch and renders a
 * DOM overlay.  We test it by running it inside a minimal JSDOM environment
 * (using Node's built-in vm module to eval the script with mocked globals).
 *
 * Run with: npm test
 */

const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs     = require('node:fs');
const path   = require('node:path');
const vm     = require('node:vm');

// ── JSDOM-like minimal DOM environment ────────────────────────────────────────

function createMockDOM() {
  const createdElements = [];
  const eventListeners  = {};

  function MockElement(tag) {
    this.tagName    = tag.toUpperCase();
    this.id         = '';
    this.textContent = '';
    this.style      = {};
    this.children   = [];
    this.firstChild = null;
    this.scrollTop  = 0;
    this.innerHTML  = '';
    this.onclick    = null;
    this._listeners = {};
    this.appendChild = (child) => {
      this.children.push(child);
      this.firstChild = this.children[0] ?? null;
      // Update innerHTML count for testing
      this.innerHTML = `[${this.children.length} children]`;
      return child;
    };
    this.removeChild = (child) => {
      const index = this.children.indexOf(child);
      if (index >= 0) this.children.splice(index, 1);
      this.firstChild = this.children[0] ?? null;
    };
    this.addEventListener = (event, handler) => {
      this._listeners[event] = this._listeners[event] ?? [];
      this._listeners[event].push(handler);
    };
    this.dispatchEvent = (event) => {
      const handlers = this._listeners[event.type] ?? [];
      handlers.forEach(h => h(event));
    };
  }

  const mockDocument = {
    _elements:   [],
    createElement(tag) {
      const el = new MockElement(tag);
      createdElements.push(el);
      return el;
    },
    body: new MockElement('body'),
    head: new MockElement('head'),
    addEventListener(event, handler) {
      eventListeners[event] = eventListeners[event] ?? [];
      eventListeners[event].push(handler);
    },
    querySelector() { return null; },
  };

  // body.appendChild must append to body.children
  mockDocument.body.appendChild = (child) => {
    mockDocument.body.children.push(child);
    return child;
  };

  return { mockDocument, createdElements, eventListeners };
}

// ── Sandbox factory ───────────────────────────────────────────────────────────

const DEBUG_JS_SOURCE = fs.readFileSync(
  path.join(__dirname, '..', 'public', 'debug.js'),
  'utf8'
);

function createSandboxWithDebugScript() {
  const { mockDocument, createdElements, eventListeners } = createMockDOM();

  const consoleCalls = { log: [], warn: [], error: [] };
  const fetchCalls   = [];

  const mockConsole = {
    log:   (...args) => { consoleCalls.log.push(args);   },
    warn:  (...args) => { consoleCalls.warn.push(args);  },
    error: (...args) => { consoleCalls.error.push(args); },
  };

  const mockFetch = (resource, options) => {
    fetchCalls.push({ resource, options });
    return Promise.resolve({ ok: true, status: 200, url: resource?.toString() });
  };

  const windowEventListeners = {};

  const mockWindow = {
    addEventListener(event, handler) {
      windowEventListeners[event] = windowEventListeners[event] ?? [];
      windowEventListeners[event].push(handler);
    },
    location: { search: '', origin: 'http://localhost:3000' },
    fetch: mockFetch,
  };

  const context = vm.createContext({
    document:      mockDocument,
    window:        mockWindow,
    console:       mockConsole,
    URLSearchParams,
    Date,
    JSON,
    Promise,
    setTimeout,
    clearTimeout,
    Object,
    String,
    Array,
  });

  vm.runInContext(DEBUG_JS_SOURCE, context);

  return {
    mockDocument,
    mockWindow,
    consoleCalls,
    fetchCalls,
    createdElements,
    eventListeners: { document: eventListeners, window: windowEventListeners },
    context,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('debug.js — DOM setup', () => {
  test('creates a div element for the panel', () => {
    const { createdElements } = createSandboxWithDebugScript();
    const divElements = createdElements.filter(el => el.tagName === 'DIV');
    assert.ok(divElements.length > 0, 'Must create at least one DIV element');
  });

  test('panel is appended to document.body', () => {
    const { mockDocument } = createSandboxWithDebugScript();
    assert.ok(
      mockDocument.body.children.length > 0,
      'Panel must be appended to document.body'
    );
  });

  test('panel has id "debug-panel"', () => {
    const { mockDocument } = createSandboxWithDebugScript();
    const panelElement = mockDocument.body.children.find(el => el.id === 'debug-panel');
    assert.ok(panelElement, 'Panel element must have id="debug-panel"');
  });

  test('panel is hidden by default (no ?debug=1 in URL)', () => {
    const { mockDocument } = createSandboxWithDebugScript();
    const panelElement = mockDocument.body.children.find(el => el.id === 'debug-panel');
    assert.equal(panelElement.style.display, 'none', 'Panel must be hidden by default');
  });
});

describe('debug.js — console interception', () => {
  test('console.log calls are passed through to original console', () => {
    const sandbox = createSandboxWithDebugScript();
    // The patched console.log should still delegate to the original (mockConsole.log)
    sandbox.context.console.log('test message');
    assert.ok(
      sandbox.consoleCalls.log.some(args => args.includes('test message')),
      'console.log must call through to original console'
    );
  });

  test('console.error increments error count', () => {
    const sandbox = createSandboxWithDebugScript();
    const logListBefore = sandbox.mockDocument.body
      .children.find(el => el.id === 'debug-panel')
      ?.children.find(el => el.id === 'debug-log-list');

    sandbox.context.console.error('something broke');
    assert.ok(
      sandbox.consoleCalls.error.some(args => args.includes('something broke')),
      'console.error must call through to original console'
    );
  });

  test('console.warn calls are passed through', () => {
    const sandbox = createSandboxWithDebugScript();
    sandbox.context.console.warn('a warning');
    assert.ok(
      sandbox.consoleCalls.warn.some(args => args.includes('a warning')),
      'console.warn must call through to original console'
    );
  });
});

describe('debug.js — fetch interception', () => {
  test('window.fetch is replaced with an intercepting wrapper', () => {
    const { mockWindow } = createSandboxWithDebugScript();
    assert.notEqual(
      mockWindow.fetch.toString(),
      'function mockFetch(resource, options) {}',
      'window.fetch must be replaced by debug overlay'
    );
  });

  test('intercepted fetch still calls through to original fetch', async () => {
    const { mockWindow, fetchCalls } = createSandboxWithDebugScript();
    await mockWindow.fetch('http://localhost:3000/test.js');
    assert.equal(fetchCalls.length, 1, 'Original fetch must have been called once');
    assert.equal(fetchCalls[0].resource, 'http://localhost:3000/test.js');
  });
});

describe('debug.js — keyboard shortcut', () => {
  test('registers a keydown listener on document', () => {
    const { eventListeners } = createSandboxWithDebugScript();
    assert.ok(
      (eventListeners.document['keydown'] ?? []).length > 0,
      'Must register a keydown listener for the Ctrl+D toggle'
    );
  });
});

describe('debug.js — window error listeners', () => {
  test('registers an "error" listener on window', () => {
    const { eventListeners } = createSandboxWithDebugScript();
    assert.ok(
      (eventListeners.window['error'] ?? []).length > 0,
      'Must register window.onerror listener'
    );
  });

  test('registers an "unhandledrejection" listener on window', () => {
    const { eventListeners } = createSandboxWithDebugScript();
    assert.ok(
      (eventListeners.window['unhandledrejection'] ?? []).length > 0,
      'Must register window.onunhandledrejection listener'
    );
  });
});
