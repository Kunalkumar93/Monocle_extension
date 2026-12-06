// Monocle In-Page Content Script
(function () {
  // Prevent duplicate injection
  if (window.__monocleInitialized || window.__omniAiInitialized) return;
  window.__monocleInitialized = true;
  window.__omniAiInitialized = true;
  console.log('[Monocle] In-Page Reading Companion active');

  // Ignore tiny/hidden iframes (e.g. ads, tracking pixels, 0x0 frames)
  if (window.top !== window.self && (window.innerWidth < 150 || window.innerHeight < 150)) {
    return;
  }

  let currentSelectedText = '';
  let shadowRoot = null;
  let pillElement = null;
  let popoverElement = null;
  let hostElement = null;
  let selectionDebounceTimer = null;
  let currentTargetLanguage = 'English';
  let currentUiTheme = 'horizon';
  let activeStreamPort = null;
  let currentIsTranslation = false;
  let currentPromptPrefix = '';
  let popoverHistory = [];

  const THEME_ALIASES = {
    nebula: 'horizon',
    ocean: 'lagoon',
    emerald: 'matcha',
    sunset: 'crimson'
  };
  const VALID_THEMES = new Set(['horizon', 'lagoon', 'champagne', 'matcha', 'crimson', 'daylight']);

  function normalizeThemeName(name) {
    if (!name) return 'horizon';
    if (VALID_THEMES.has(name)) return name;
    return THEME_ALIASES[name] || 'horizon';
  }

  function applyHostTheme(themeName) {
    currentUiTheme = normalizeThemeName(themeName);
    if (hostElement) {
      hostElement.setAttribute('data-theme', currentUiTheme);
    }
  }

  // Trusted Types policy for YouTube & strict CSP compatibility
  let trustedPolicy = null;
  function getTrustedPolicy() {
    if (trustedPolicy !== null) return trustedPolicy;
    try {
      if (typeof window !== 'undefined' && window.trustedTypes && window.trustedTypes.createPolicy) {
        trustedPolicy = window.trustedTypes.createPolicy('monoclePolicy', {
          createHTML: (string) => string
        });
      }
    } catch (e) {
      try {
        trustedPolicy = window.trustedTypes.defaultPolicy || { createHTML: (s) => s };
      } catch (e2) {
        trustedPolicy = { createHTML: (s) => s };
      }
    }
    return trustedPolicy;
  }

  function setElementHTML(element, htmlString) {
    if (!element) return;
    try {
      const policy = getTrustedPolicy();
      if (policy && typeof policy.createHTML === 'function') {
        element.innerHTML = policy.createHTML(htmlString);
        return;
      }
    } catch (e) {}

    try {
      element.innerHTML = htmlString;
    } catch (err) {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlString, 'text/html');
        element.replaceChildren(...doc.body.childNodes);
      } catch (e3) {
        element.textContent = htmlString;
      }
    }
  }

  // Load user language & color theme preferences
  function handleStorageChange(changes, area) {
    if (area !== 'local') return;
    if (changes.targetLanguage?.newValue) {
      currentTargetLanguage = changes.targetLanguage.newValue;
    }
    if (changes.uiTheme?.newValue) {
      applyHostTheme(changes.uiTheme.newValue);
    }
  }

  try {
    if (chrome?.storage?.local) {
      chrome.storage.local.get(['targetLanguage', 'uiTheme'], (data) => {
        if (data && data.targetLanguage) {
          currentTargetLanguage = data.targetLanguage;
        }
        if (data && data.uiTheme) {
          applyHostTheme(data.uiTheme);
        }
      });
      if (chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener(handleStorageChange);
      }
    }
  } catch (e) {}

  // Safe Extension Context Checker (detects if extension was reloaded in chrome://extensions)
  function isContextValid() {
    try {
      return typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.id;
    } catch (e) {
      return false;
    }
  }

  // Safe Message Dispatcher (guards against "Extension context invalidated")
  function safeSendMessage(payload, callback) {
    if (!isContextValid()) {
      cleanupOrphanedScript();
      return false;
    }
    try {
      chrome.runtime.sendMessage(payload, (response) => {
        if (chrome.runtime.lastError) {
          // Extension context or connection closed; suppress uncaught errors
          return;
        }
        if (callback) callback(response);
      });
      return true;
    } catch (err) {
      cleanupOrphanedScript();
      return false;
    }
  }

  // Cleanup orphaned event listeners when extension is reloaded
  function cleanupOrphanedScript() {
    window.removeEventListener('mouseup', handleMouseUp, true);
    document.removeEventListener('mouseup', handleMouseUp, true);
    window.removeEventListener('mousedown', handleMouseDown, true);
    document.removeEventListener('mousedown', handleMouseDown, true);
    window.removeEventListener('copy', handleCopy, true);
    document.removeEventListener('copy', handleCopy, true);
    window.removeEventListener('keyup', handleKeyUp, true);
    document.removeEventListener('keyup', handleKeyUp, true);
    document.removeEventListener('selectionchange', handleSelectionChange);
    try { chrome?.storage?.onChanged?.removeListener(handleStorageChange); } catch (e) {}
    hidePill();
    hidePopover();
  }

  // Initialize or ensure Isolated Shadow DOM is ready
  function ensureHost() {
    if (hostElement && pillElement && popoverElement && shadowRoot && hostElement.isConnected) {
      hostElement.setAttribute('data-theme', currentUiTheme);
      return true;
    }

    let host = document.getElementById('monocle-companion-root') || document.getElementById('omni-ai-companion-root');
    if (!host) {
      host = document.createElement('div');
      host.id = 'monocle-companion-root';
      host.style.cssText = 'position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; z-index: 2147483647 !important; border: none !important; margin: 0 !important; padding: 0 !important;';
      const parent = document.body || document.documentElement;
      if (!parent) return false;
      parent.appendChild(host);
    }
    hostElement = host;
    hostElement.setAttribute('data-theme', currentUiTheme);

    if (!hostElement.shadowRoot) {
      try {
        shadowRoot = hostElement.attachShadow({ mode: 'open' });
        injectStyles();
        createElements();
        return true;
      } catch (err) {
        console.warn('[Monocle] shadowRoot attach error:', err);
        return false;
      }
    } else {
      shadowRoot = hostElement.shadowRoot;
      pillElement = shadowRoot.querySelector('.omni-floating-pill');
      popoverElement = shadowRoot.querySelector('.omni-popover');
      if (!pillElement || !popoverElement) {
        injectStyles();
        createElements();
      }
      return true;
    }
  }

  // Inject CSS directly into Shadow DOM (100% inline, zero network requests, immune to page CSP/CORS)
  function injectStyles() {
    if (!shadowRoot) return;

    const coreStyle = document.createElement('style');
    coreStyle.textContent = `
      :host {
        all: initial;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        z-index: 2147483647;
        --m-surface: linear-gradient(155deg, rgba(28, 12, 46, 0.94), rgba(14, 7, 26, 0.97));
        --m-pill-bg: linear-gradient(135deg, rgba(27, 13, 46, 0.94), rgba(13, 6, 26, 0.96));
        --m-header-bg: linear-gradient(135deg, rgba(244, 63, 94, 0.16), rgba(34, 211, 238, 0.08));
        --m-border: rgba(251, 113, 133, 0.44);
        --m-glow: rgba(244, 63, 94, 0.34);
        --m-accent-grad: linear-gradient(135deg, #f43f5e 0%, #ec4899 52%, #f59e0b 100%);
        --m-beam-grad: linear-gradient(90deg, #f43f5e, #f59e0b, #22d3ee);
        --m-accent: #fb7185;
        --m-cyan: #22d3ee;
        --m-text: #fdf4ff;
        --m-body-text: #f1d5eb;
        --m-muted: #c4a7c8;
        --m-input-bg: rgba(255, 255, 255, 0.07);
        --m-chip-bg: rgba(255, 255, 255, 0.07);
      }
      :host([data-theme="lagoon"]) {
        --m-surface: linear-gradient(155deg, rgba(6, 33, 45, 0.95), rgba(3, 18, 26, 0.97));
        --m-pill-bg: linear-gradient(135deg, rgba(6, 33, 45, 0.94), rgba(3, 18, 26, 0.97));
        --m-header-bg: linear-gradient(135deg, rgba(6, 182, 212, 0.16), rgba(52, 211, 153, 0.08));
        --m-border: rgba(34, 211, 238, 0.46);
        --m-glow: rgba(6, 182, 212, 0.34);
        --m-accent-grad: linear-gradient(135deg, #0d9488 0%, #06b6d4 52%, #38bdf8 100%);
        --m-beam-grad: linear-gradient(90deg, #0d9488, #06b6d4, #34d399);
        --m-accent: #22d3ee;
        --m-cyan: #34d399;
        --m-text: #ecfeff;
        --m-body-text: #bae6fd;
        --m-muted: #7dd3fc;
      }
      :host([data-theme="champagne"]) {
        --m-surface: linear-gradient(155deg, rgba(31, 22, 13, 0.95), rgba(16, 11, 6, 0.98));
        --m-pill-bg: linear-gradient(135deg, rgba(31, 22, 13, 0.95), rgba(16, 11, 6, 0.97));
        --m-header-bg: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(96, 165, 250, 0.08));
        --m-border: rgba(251, 191, 36, 0.46);
        --m-glow: rgba(245, 158, 11, 0.32);
        --m-accent-grad: linear-gradient(135deg, #d97706 0%, #f59e0b 52%, #fb7185 100%);
        --m-beam-grad: linear-gradient(90deg, #d97706, #fbbf24, #60a5fa);
        --m-accent: #fbbf24;
        --m-cyan: #60a5fa;
        --m-text: #fefce8;
        --m-body-text: #fde68a;
        --m-muted: #d6bc8b;
      }
      :host([data-theme="matcha"]) {
        --m-surface: linear-gradient(155deg, rgba(10, 32, 23, 0.95), rgba(5, 17, 12, 0.97));
        --m-pill-bg: linear-gradient(135deg, rgba(10, 32, 23, 0.95), rgba(5, 17, 12, 0.97));
        --m-header-bg: linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(251, 146, 60, 0.08));
        --m-border: rgba(52, 211, 153, 0.46);
        --m-glow: rgba(16, 185, 129, 0.32);
        --m-accent-grad: linear-gradient(135deg, #059669 0%, #10b981 55%, #84cc16 100%);
        --m-beam-grad: linear-gradient(90deg, #059669, #a3e635, #fb923c);
        --m-accent: #34d399;
        --m-cyan: #fb923c;
        --m-text: #ecfdf5;
        --m-body-text: #a7f3d0;
        --m-muted: #86c7aa;
      }
      :host([data-theme="crimson"]) {
        --m-surface: linear-gradient(155deg, rgba(24, 11, 21, 0.95), rgba(11, 5, 10, 0.98));
        --m-pill-bg: linear-gradient(135deg, rgba(24, 11, 21, 0.95), rgba(11, 5, 10, 0.98));
        --m-header-bg: linear-gradient(135deg, rgba(225, 29, 72, 0.18), rgba(34, 211, 238, 0.08));
        --m-border: rgba(244, 63, 94, 0.48);
        --m-glow: rgba(225, 29, 72, 0.36);
        --m-accent-grad: linear-gradient(135deg, #e11d48 0%, #f43f5e 52%, #06b6d4 100%);
        --m-beam-grad: linear-gradient(90deg, #e11d48, #f43f5e, #22d3ee);
        --m-accent: #fb7185;
        --m-cyan: #22d3ee;
        --m-text: #fff1f2;
        --m-body-text: #fecdd3;
        --m-muted: #cca1ac;
      }
      :host([data-theme="daylight"]) {
        --m-surface: linear-gradient(155deg, rgba(255, 249, 247, 0.96), rgba(245, 242, 255, 0.97));
        --m-pill-bg: linear-gradient(135deg, rgba(255, 250, 248, 0.95), rgba(243, 240, 255, 0.96));
        --m-header-bg: linear-gradient(135deg, rgba(251, 113, 133, 0.14), rgba(56, 189, 248, 0.12));
        --m-border: rgba(225, 29, 72, 0.32);
        --m-glow: rgba(147, 51, 234, 0.18);
        --m-accent-grad: linear-gradient(135deg, #e11d48 0%, #9333ea 55%, #0284c7 100%);
        --m-beam-grad: linear-gradient(90deg, #fb7185, #a855f7, #38bdf8);
        --m-accent: #e11d48;
        --m-cyan: #0284c7;
        --m-text: #17122b;
        --m-body-text: #2e2449;
        --m-muted: #6b5f86;
        --m-input-bg: rgba(109, 40, 217, 0.06);
        --m-chip-bg: rgba(109, 40, 217, 0.07);
      }
      .omni-floating-pill {
        position: fixed;
        display: flex;
        align-items: center;
        gap: 5px;
        background: var(--m-pill-bg);
        backdrop-filter: blur(22px) saturate(165%);
        -webkit-backdrop-filter: blur(22px) saturate(165%);
        border: 1px solid var(--m-border);
        box-shadow: 0 16px 40px -6px rgba(0, 0, 0, 0.56), 0 0 24px -4px var(--m-glow), inset 0 1px 0 rgba(255, 255, 255, 0.18);
        border-radius: 9999px;
        padding: 4px 6px;
        z-index: 2147483647;
        opacity: 0;
        transform: translateY(6px) scale(0.96);
        pointer-events: none;
        transition: opacity 0.18s cubic-bezier(0.16, 1, 0.3, 1), transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        color: var(--m-text);
        user-select: none;
      }
      .omni-floating-pill.visible {
        opacity: 1;
        transform: translateY(0) scale(1);
        pointer-events: auto;
      }
      .omni-pill-brand {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 0 7px 0 3px;
        border-right: 1px solid var(--m-border);
        cursor: pointer;
      }
      .omni-pill-icon {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--m-accent-grad);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        box-shadow: 0 2px 10px var(--m-glow), inset 0 1px 0 rgba(255, 255, 255, 0.4);
      }
      .omni-pill-title {
        font-size: 12px;
        font-weight: 700;
        color: var(--m-text);
      }
      .omni-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: var(--m-chip-bg);
        border: 1px solid rgba(148, 163, 184, 0.22);
        color: var(--m-text);
        padding: 5px 10px;
        border-radius: 9999px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      }
      .omni-btn:hover {
        background: var(--m-header-bg);
        border-color: var(--m-border);
        transform: translateY(-1px);
      }
      .omni-btn-primary {
        background: var(--m-accent-grad);
        border: 1px solid rgba(255, 255, 255, 0.24);
        color: #ffffff;
        box-shadow: 0 2px 10px var(--m-glow);
      }
      .omni-btn-primary:hover {
        box-shadow: 0 4px 14px var(--m-glow);
        color: #ffffff;
      }
      .omni-btn-translate {
        background: rgba(56, 189, 248, 0.14);
        border: 1px solid rgba(56, 189, 248, 0.35);
        color: #bae6fd;
      }
      .omni-btn-translate:hover {
        background: rgba(56, 189, 248, 0.28);
        border-color: #38bdf8;
        color: #ffffff;
      }
      .omni-btn-custom {
        background: rgba(168, 85, 247, 0.16);
        border: 1px solid rgba(192, 132, 252, 0.36);
        color: #f3e8ff;
      }
      .omni-btn-custom:hover {
        background: rgba(168, 85, 247, 0.32);
        border-color: #c084fc;
        color: #ffffff;
      }
      .omni-pill-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .omni-pill-custom-bar {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .omni-pill-custom-input {
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(168, 85, 247, 0.4);
        border-radius: 9999px;
        padding: 5px 12px;
        font-size: 12px;
        color: #ffffff;
        outline: none;
        width: 250px;
        max-width: 60vw;
        transition: all 0.15s ease;
        font-family: inherit;
      }
      .omni-pill-custom-input:focus {
        border-color: #c084fc;
        background: rgba(255, 255, 255, 0.16);
        box-shadow: 0 0 10px rgba(168, 85, 247, 0.35);
      }
      .omni-pill-custom-input::placeholder {
        color: #9ca3af;
      }
      .omni-lang-badge {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #c7d2fe;
        font-size: 11px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 4px;
        outline: none;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .omni-lang-badge:hover {
        background: rgba(255, 255, 255, 0.15);
        border-color: #818cf8;
      }
      .omni-lang-badge option {
        background: #131620;
        color: #f3f4f6;
      }
      .omni-cursor {
        display: inline-block;
        width: 6px;
        height: 14px;
        background-color: var(--m-cyan);
        margin-left: 3px;
        vertical-align: middle;
        border-radius: 1px;
        animation: omni-blink 0.8s infinite;
      }
      @keyframes omni-blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0; }
      }
      .omni-btn-icon {
        font-size: 13px;
        line-height: 1;
      }
      .omni-popover {
        position: fixed;
        width: 396px;
        max-width: 92vw;
        background: var(--m-surface);
        backdrop-filter: blur(26px) saturate(165%);
        -webkit-backdrop-filter: blur(26px) saturate(165%);
        border: 1px solid var(--m-border);
        box-shadow: 0 26px 60px -10px rgba(0, 0, 0, 0.65), 0 0 36px -8px var(--m-glow), inset 0 1px 0 rgba(255, 255, 255, 0.16);
        border-radius: 16px;
        overflow: hidden;
        z-index: 2147483647;
        opacity: 0;
        transform: translateY(8px) scale(0.97);
        pointer-events: none;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        color: var(--m-body-text);
      }
      .omni-popover::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 2.5px;
        background: var(--m-beam-grad);
        opacity: 0.95;
        pointer-events: none;
      }
      .omni-popover.visible {
        opacity: 1;
        transform: translateY(0) scale(1);
        pointer-events: auto;
      }
      .omni-popover-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 11px 14px;
        background: var(--m-header-bg);
        border-bottom: 1px solid var(--m-border);
        cursor: move;
        user-select: none;
      }
      .omni-popover-error-actions {
        display: flex;
        gap: 6px;
        margin-top: 10px;
      }
      .omni-mini-btn {
        background: var(--m-chip-bg);
        border: 1px solid var(--m-border);
        color: var(--m-text);
        padding: 4px 10px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .omni-mini-btn:hover {
        background: var(--m-header-bg);
        border-color: var(--m-accent);
        color: var(--m-text);
      }
      .omni-popover-body blockquote {
        border-left: 3px solid var(--m-accent);
        background: var(--m-chip-bg);
        padding: 4px 10px;
        margin: 6px 0;
        border-radius: 0 6px 6px 0;
        color: var(--m-body-text);
      }
      .omni-popover-body a {
        color: var(--m-cyan);
        text-decoration: underline;
      }
      .omni-popover-header-left {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        font-weight: 600;
        color: var(--m-text);
      }
      .omni-popover-actions {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .omni-icon-btn {
        background: transparent;
        border: none;
        color: var(--m-muted);
        width: 26px;
        height: 26px;
        border-radius: 6px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        transition: all 0.15s ease;
      }
      .omni-icon-btn:hover {
        background: var(--m-header-bg);
        color: var(--m-text);
      }
      .omni-popover-body {
        padding: 14px;
        max-height: 260px;
        overflow-y: auto;
        font-size: 13.5px;
        line-height: 1.6;
        color: var(--m-body-text);
      }
      .omni-popover-body::-webkit-scrollbar {
        width: 5px;
      }
      .omni-popover-body::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.15);
        border-radius: 4px;
      }
      .omni-popover-body p {
        margin: 0 0 10px 0;
      }
      .omni-popover-body ul {
        margin: 0 0 10px 0;
        padding-left: 20px;
      }
      .omni-popover-body li {
        margin-bottom: 5px;
      }
      .omni-popover-body strong {
        color: var(--m-text);
      }
      .omni-popover-footer {
        padding: 8px 12px;
        background: var(--m-chip-bg);
        border-top: 1px solid var(--m-border);
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .omni-quick-input {
        flex: 1;
        background: var(--m-input-bg);
        border: 1px solid var(--m-border);
        border-radius: 8px;
        padding: 6px 10px;
        font-size: 12px;
        color: var(--m-text);
        outline: none;
        transition: border-color 0.15s;
      }
      .omni-quick-input:focus {
        border-color: var(--m-accent);
      }
      .omni-quick-input::placeholder {
        color: var(--m-muted);
      }
      .omni-spinner {
        width: 18px;
        height: 18px;
        border: 2px solid rgba(148, 163, 184, 0.25);
        border-top-color: var(--m-accent);
        border-radius: 50%;
        animation: omni-spin 0.8s linear infinite;
        display: inline-block;
        margin-right: 6px;
        vertical-align: middle;
      }
      @keyframes omni-spin {
        to { transform: rotate(360deg); }
      }
      .omni-toast {
        position: absolute;
        bottom: 50px;
        left: 50%;
        transform: translateX(-50%);
        background: #10b981;
        color: white;
        padding: 4px 10px;
        font-size: 11px;
        font-weight: 600;
        border-radius: 6px;
        opacity: 0;
        transition: opacity 0.2s ease;
        pointer-events: none;
      }
      .omni-toast.show {
        opacity: 1;
      }
      .omni-snip-overlay {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        z-index: 2147483646;
        cursor: crosshair;
        background: rgba(0, 0, 0, 0.32);
        user-select: none;
        animation: omni-fade-in 0.15s ease-out;
      }
      @keyframes omni-fade-in {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .omni-snip-banner {
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
        background: var(--m-pill-bg);
        backdrop-filter: blur(14px);
        border: 1px solid var(--m-border);
        padding: 8px 18px;
        border-radius: 9999px;
        color: var(--m-text);
        font-size: 13px;
        font-weight: 600;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), 0 0 18px var(--m-glow);
        pointer-events: none;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .omni-snip-box {
        position: fixed;
        border: 2px dashed var(--m-cyan);
        background: var(--m-header-bg);
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45);
        pointer-events: none;
        border-radius: 4px;
      }
      .omni-snip-dims {
        position: absolute;
        bottom: -22px;
        right: 0;
        background: var(--m-accent-grad);
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 4px;
        letter-spacing: 0.3px;
      }
      .monocle-code-block {
        margin: 10px 0;
        background: #0d1117;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 8px;
        overflow: hidden;
        font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
        text-align: left;
      }
      .monocle-code-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 5px 10px;
        background: rgba(255, 255, 255, 0.05);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        font-size: 11px;
        color: #9ca3af;
      }
      .monocle-code-lang {
        font-weight: 700;
        text-transform: lowercase;
        color: var(--m-cyan);
        letter-spacing: 0.5px;
      }
      .monocle-code-copy-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #e5e7eb;
        padding: 1px 7px;
        border-radius: 4px;
        font-size: 10.5px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .monocle-code-copy-btn:hover {
        background: var(--m-header-bg);
        border-color: var(--m-accent);
        color: #ffffff;
      }
      .monocle-code-pre {
        margin: 0;
        padding: 10px 12px;
        overflow-x: auto;
        font-size: 12px;
        line-height: 1.5;
        color: #e6edf3;
        white-space: pre !important;
        tab-size: 2;
        background: transparent !important;
      }
      .monocle-code-pre code {
        font-family: inherit;
        background: transparent !important;
        padding: 0 !important;
        border: none !important;
        color: inherit !important;
        white-space: pre !important;
      }
      .monocle-inline-code {
        background: rgba(255, 255, 255, 0.1);
        padding: 1px 5px;
        border-radius: 4px;
        font-size: 11.5px;
        font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
        color: #fca5a5;
      }
    `;
    shadowRoot.appendChild(coreStyle);
  }

  // Create UI Elements inside Shadow DOM using 100% native DOM APIs (zero Trusted Types or CSP issues)
  function createElements() {
    // 1. Floating Pill
    pillElement = document.createElement('div');
    pillElement.className = 'omni-floating-pill';

    const brandDiv = document.createElement('div');
    brandDiv.className = 'omni-pill-brand';
    brandDiv.title = 'Monocle Companion';
    const brandIcon = document.createElement('div');
    brandIcon.className = 'omni-pill-icon';
    try {
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('width', '12');
      svg.setAttribute('height', '12');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2.5');
      svg.setAttribute('stroke-linecap', 'round');
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', '11');
      circle.setAttribute('cy', '11');
      circle.setAttribute('r', '7');
      const line = document.createElementNS(svgNS, 'path');
      line.setAttribute('d', 'M21 21l-4.35-4.35');
      svg.appendChild(circle);
      svg.appendChild(line);
      brandIcon.appendChild(svg);
    } catch (e) {
      brandIcon.textContent = '◈';
    }
    const brandTitle = document.createElement('span');
    brandTitle.className = 'omni-pill-title';
    brandTitle.textContent = 'Monocle';
    brandDiv.appendChild(brandIcon);
    brandDiv.appendChild(brandTitle);
    pillElement.appendChild(brandDiv);

    function createPillBtn(id, className, icon, label, title) {
      const btn = document.createElement('button');
      btn.id = id;
      btn.className = className;
      btn.title = title;
      const iconSpan = document.createElement('span');
      iconSpan.className = 'omni-btn-icon';
      iconSpan.textContent = icon;
      btn.appendChild(iconSpan);
      btn.appendChild(document.createTextNode(' ' + label));
      return btn;
    }

    // Pill standard action buttons wrapper
    const actionsWrapper = document.createElement('div');
    actionsWrapper.className = 'omni-pill-actions';
    actionsWrapper.id = 'omni-pill-actions';

    actionsWrapper.appendChild(createPillBtn('omni-quick-explain-btn', 'omni-btn omni-btn-primary', '⚡', 'Explain', 'Get fast explanation'));
    actionsWrapper.appendChild(createPillBtn('omni-custom-prompt-btn', 'omni-btn omni-btn-custom', '✨', 'Custom', 'Give custom prompt for this content in first go'));
    actionsWrapper.appendChild(createPillBtn('omni-translate-btn', 'omni-btn omni-btn-translate', '🌐', 'Translate', 'Translate & explain vocabulary'));
    actionsWrapper.appendChild(createPillBtn('omni-open-panel-btn', 'omni-btn', '💬', 'Side Panel', 'Open in docked Side Panel'));
    actionsWrapper.appendChild(createPillBtn('omni-summarize-btn', 'omni-btn', '📋', 'Summary', 'Summarize in bullets'));
    pillElement.appendChild(actionsWrapper);

    // Pill custom prompt inline input bar (initially hidden)
    const customBar = document.createElement('div');
    customBar.className = 'omni-pill-custom-bar';
    customBar.id = 'omni-pill-custom-bar';
    customBar.style.display = 'none';

    const customInput = document.createElement('input');
    customInput.type = 'text';
    customInput.className = 'omni-pill-custom-input';
    customInput.id = 'omni-pill-custom-input';
    customInput.placeholder = 'Type custom prompt (e.g. Write working code)...';

    const customSendBtn = document.createElement('button');
    customSendBtn.className = 'omni-btn omni-btn-custom';
    customSendBtn.id = 'omni-pill-custom-send-btn';
    customSendBtn.textContent = '➤';
    customSendBtn.title = 'Run Prompt (Enter)';

    const customCancelBtn = document.createElement('button');
    customCancelBtn.className = 'omni-icon-btn';
    customCancelBtn.id = 'omni-pill-custom-cancel-btn';
    customCancelBtn.textContent = '✕';
    customCancelBtn.title = 'Cancel';

    customBar.appendChild(customInput);
    customBar.appendChild(customSendBtn);
    customBar.appendChild(customCancelBtn);
    pillElement.appendChild(customBar);

    shadowRoot.appendChild(pillElement);

    // 2. Popover Card
    popoverElement = document.createElement('div');
    popoverElement.className = 'omni-popover';

    const header = document.createElement('div');
    header.className = 'omni-popover-header';

    const headerLeft = document.createElement('div');
    headerLeft.className = 'omni-popover-header-left';
    headerLeft.style.cssText = 'display: flex; align-items: center; gap: 6px;';
    const hIcon = document.createElement('span');
    hIcon.style.fontSize = '15px';
    hIcon.textContent = '🧐';
    const hTitle = document.createElement('span');
    hTitle.id = 'omni-popover-title';
    hTitle.textContent = 'Monocle Quick Insight';
    headerLeft.appendChild(hIcon);
    headerLeft.appendChild(hTitle);

    const headerActions = document.createElement('div');
    headerActions.className = 'omni-popover-actions';

    const langSelect = document.createElement('select');
    langSelect.className = 'omni-lang-badge';
    langSelect.id = 'omni-popover-lang-select';
    langSelect.title = 'Target Language';
    const languages = [
      ['English', 'EN'],
      ['Spanish', 'ES'],
      ['French', 'FR'],
      ['German', 'DE'],
      ['Chinese (Simplified)', 'ZH'],
      ['Japanese', 'JA'],
      ['Korean', 'KO'],
      ['Hindi', 'HI'],
      ['Portuguese', 'PT'],
      ['Italian', 'IT'],
      ['Russian', 'RU'],
      ['Arabic', 'AR']
    ];
    languages.forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      langSelect.appendChild(opt);
    });

    function createIconBtn(id, icon, title) {
      const btn = document.createElement('button');
      btn.className = 'omni-icon-btn';
      btn.id = id;
      btn.title = title;
      btn.textContent = icon;
      return btn;
    }

    headerActions.appendChild(langSelect);
    headerActions.appendChild(createIconBtn('omni-popover-copy-btn', '📋', 'Copy answer'));
    headerActions.appendChild(createIconBtn('omni-popover-expand-btn', '↗', 'Expand into Side Panel'));
    headerActions.appendChild(createIconBtn('omni-popover-close-btn', '✕', 'Close (Esc)'));

    header.appendChild(headerLeft);
    header.appendChild(headerActions);
    popoverElement.appendChild(header);

    const body = document.createElement('div');
    body.className = 'omni-popover-body';
    body.id = 'omni-popover-content';
    const spinnerP = document.createElement('p');
    const spinnerSpan = document.createElement('span');
    spinnerSpan.className = 'omni-spinner';
    spinnerP.appendChild(spinnerSpan);
    spinnerP.appendChild(document.createTextNode('Analyzing selected text...'));
    body.appendChild(spinnerP);
    popoverElement.appendChild(body);

    const footer = document.createElement('div');
    footer.className = 'omni-popover-footer';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'omni-quick-input';
    input.id = 'omni-followup-input';
    input.placeholder = 'Ask follow-up question (Enter)...';
    const askBtn = document.createElement('button');
    askBtn.className = 'omni-btn omni-btn-primary';
    askBtn.id = 'omni-followup-send-btn';
    askBtn.textContent = 'Ask';
    footer.appendChild(input);
    footer.appendChild(askBtn);
    popoverElement.appendChild(footer);

    const toast = document.createElement('div');
    toast.className = 'omni-toast';
    toast.id = 'omni-toast';
    toast.textContent = 'Copied to clipboard!';
    popoverElement.appendChild(toast);

    shadowRoot.appendChild(popoverElement);

    bindEvents();
  }

  // Bind Listeners
  function bindEvents() {
    // Pill Brand Click (Open Side Panel)
    const brandEl = shadowRoot.querySelector('.omni-pill-brand');
    if (brandEl) {
      brandEl.addEventListener('click', (e) => {
        e.stopPropagation();
        openInSidePanel(currentSelectedText);
        hidePill();
      });
    }
    // Pill Explain Button
    shadowRoot.getElementById('omni-quick-explain-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openPopover('Explain this simply and concisely:');
    });

    // Pill Custom Prompt Toggle & Handlers
    const actionsWrapper = shadowRoot.getElementById('omni-pill-actions');
    const customBar = shadowRoot.getElementById('omni-pill-custom-bar');
    const customInput = shadowRoot.getElementById('omni-pill-custom-input');
    const customSendBtn = shadowRoot.getElementById('omni-pill-custom-send-btn');
    const customCancelBtn = shadowRoot.getElementById('omni-pill-custom-cancel-btn');

    function showPillCustomMode() {
      if (actionsWrapper) actionsWrapper.style.display = 'none';
      if (customBar) customBar.style.display = 'flex';
      if (customInput) {
        customInput.value = '';
        setTimeout(() => customInput.focus(), 30);
      }
    }

    function hidePillCustomMode() {
      if (customBar) customBar.style.display = 'none';
      if (actionsWrapper) actionsWrapper.style.display = 'flex';
    }

    const customBtn = shadowRoot.getElementById('omni-custom-prompt-btn');
    if (customBtn) {
      customBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showPillCustomMode();
      });
    }

    const handleCustomPromptSubmit = () => {
      const prompt = customInput.value.trim();
      if (!prompt) return;
      hidePillCustomMode();
      openPopover(prompt);
    };

    if (customSendBtn) {
      customSendBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleCustomPromptSubmit();
      });
    }

    if (customInput) {
      customInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          handleCustomPromptSubmit();
        } else if (e.key === 'Escape') {
          e.stopPropagation();
          hidePillCustomMode();
        }
      });
    }

    if (customCancelBtn) {
      customCancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hidePillCustomMode();
      });
    }

    function safeCopyText(str) {
      if (!str) return Promise.resolve(false);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(str).then(() => true).catch(() => legacyCopy(str));
      }
      return Promise.resolve(legacyCopy(str));
    }

    function legacyCopy(str) {
      try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) {
        return false;
      }
    }

    // Delegated clicks inside shadowRoot (Copy code, Retry, Open Settings)
    shadowRoot.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('.monocle-code-copy-btn');
      if (copyBtn) {
        e.stopPropagation();
        const encoded = copyBtn.getAttribute('data-code');
        const code = encoded ? decodeURIComponent(encoded) : (copyBtn.closest('.monocle-code-block')?.querySelector('code')?.innerText || '');
        safeCopyText(code).then((ok) => {
          if (ok) {
            copyBtn.textContent = '✓ Copied!';
            copyBtn.style.color = '#34d399';
            setTimeout(() => {
              copyBtn.textContent = '📋 Copy';
              copyBtn.style.color = '';
            }, 2000);
          }
        });
        return;
      }

      if (e.target.closest('.omni-retry-btn')) {
        e.stopPropagation();
        if (currentSelectedText) {
          executeStreamingAiQuery(currentPromptPrefix, currentIsTranslation);
        }
        return;
      }

      if (e.target.closest('.omni-open-settings-btn')) {
        e.stopPropagation();
        safeSendMessage({ type: 'OPEN_SIDE_PANEL_SETTINGS', text: currentSelectedText }, (res) => {
          if (!res || !res.success) {
            showToast('Click the Monocle icon in browser toolbar → ⚙️ Settings');
          }
        });
      }
    });

    // Make popover draggable by its header
    const popoverHeaderEl = shadowRoot.querySelector('.omni-popover-header');
    if (popoverHeaderEl) {
      let draggingPopover = false;
      let dragOffsetX = 0;
      let dragOffsetY = 0;
      popoverHeaderEl.addEventListener('mousedown', (e) => {
        if (e.target.closest('button, select, option')) return;
        draggingPopover = true;
        const rect = popoverElement.getBoundingClientRect();
        dragOffsetX = e.clientX - rect.left;
        dragOffsetY = e.clientY - rect.top;
        e.preventDefault();
        e.stopPropagation();
      });
      window.addEventListener('mousemove', (e) => {
        if (!draggingPopover || !popoverElement) return;
        const newLeft = Math.max(8, Math.min(window.innerWidth - popoverElement.offsetWidth - 8, e.clientX - dragOffsetX));
        const newTop = Math.max(8, Math.min(window.innerHeight - 60, e.clientY - dragOffsetY));
        popoverElement.style.left = `${Math.round(newLeft)}px`;
        popoverElement.style.top = `${Math.round(newTop)}px`;
      }, true);
      window.addEventListener('mouseup', () => {
        draggingPopover = false;
      }, true);
    }

    // Pill Translate Button
    shadowRoot.getElementById('omni-translate-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openPopover(null, true);
    });

    // Pill Summarize Button
    shadowRoot.getElementById('omni-summarize-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openPopover('Summarize the key points of this in 3 concise bullet points:');
    });

    // Pill Side Panel Button
    shadowRoot.getElementById('omni-open-panel-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openInSidePanel(currentSelectedText);
      hidePill();
    });

    // Popover Close Button
    shadowRoot.getElementById('omni-popover-close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      hidePopover();
    });

    // Popover Copy Button
    shadowRoot.getElementById('omni-popover-copy-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const content = shadowRoot.getElementById('omni-popover-content').innerText;
      safeCopyText(content).then((ok) => {
        if (ok) showToast('Copied to clipboard!');
      });
    });

    // Popover Language Select Change
    const langSelect = shadowRoot.getElementById('omni-popover-lang-select');
    if (langSelect) {
      if (currentTargetLanguage) langSelect.value = currentTargetLanguage;
      langSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        currentTargetLanguage = langSelect.value;
        try {
          if (chrome?.storage?.local) {
            chrome.storage.local.set({ targetLanguage: currentTargetLanguage });
          }
        } catch (err) {}
        if (currentSelectedText) {
          popoverHistory = [];
          executeStreamingAiQuery(currentPromptPrefix, currentIsTranslation);
        }
      });
    }

    // Popover Expand into Side Panel
    shadowRoot.getElementById('omni-popover-expand-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openInSidePanel(currentSelectedText);
      hidePopover();
    });

    // Popover Follow-up Input
    const followupInput = shadowRoot.getElementById('omni-followup-input');
    const followupSendBtn = shadowRoot.getElementById('omni-followup-send-btn');

    const handleFollowup = () => {
      const q = followupInput.value.trim();
      if (!q) return;
      followupInput.value = '';
      executeStreamingAiQuery(q, false, true);
    };

    followupSendBtn.addEventListener('click', handleFollowup);
    followupInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleFollowup();
      e.stopPropagation();
    });
  }

  // Open Popover and query AI (with real-time streaming)
  function openPopover(promptPrefix, isTranslation = false) {
    if (!currentSelectedText) return;
    if (!ensureHost()) return;
    hidePill();

    currentPromptPrefix = promptPrefix || '';
    currentIsTranslation = isTranslation;
    popoverHistory = [];

    const titleEl = shadowRoot.getElementById('omni-popover-title');
    if (titleEl) {
      if (isTranslation) {
        titleEl.textContent = '🌐 Monocle Translation';
      } else if (promptPrefix && promptPrefix !== 'Explain this simply and concisely:') {
        const shortPrompt = promptPrefix.length > 25 ? promptPrefix.slice(0, 24) + '...' : promptPrefix;
        titleEl.textContent = `✨ ${shortPrompt}`;
        titleEl.title = promptPrefix;
      } else {
        titleEl.textContent = '🧐 Monocle Quick Insight';
      }
    }

    const langSelect = shadowRoot.getElementById('omni-popover-lang-select');
    if (langSelect && currentTargetLanguage) {
      langSelect.value = currentTargetLanguage;
    }

    // Position popover near selection using viewport coordinates
    const selection = window.getSelection();
    let rect = null;
    if (selection && selection.rangeCount > 0) {
      try {
        const range = selection.getRangeAt(0);
        rect = range.getBoundingClientRect();
        if ((!rect || (rect.width === 0 && rect.height === 0)) && range.getClientRects) {
          const clientRects = range.getClientRects();
          if (clientRects.length > 0) rect = clientRects[0];
        }
      } catch (err) {}
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      try {
        const node = selection ? selection.anchorNode : null;
        const el = node ? (node.nodeType === 1 ? node : (node.parentElement || node.parentNode)) : null;
        if (el && el.getBoundingClientRect) {
          rect = el.getBoundingClientRect();
        }
      } catch (err) {}
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
        rect = activeEl.getBoundingClientRect();
      }
    }

    const popoverWidth = 380;
    const popoverHeight = 320;
    let top = 100;
    let left = Math.max(10, Math.round((window.innerWidth - popoverWidth) / 2));

    if (rect && (rect.width > 0 || rect.height > 0 || rect.top > 0 || rect.left > 0)) {
      top = rect.bottom + 10;
      left = rect.left;

      // Flip above if too close to bottom
      if (top + popoverHeight > window.innerHeight && rect.top > popoverHeight + 20) {
        top = rect.top - popoverHeight - 10;
      }

      // Prevent overflow horizontally
      const maxLeft = window.innerWidth - popoverWidth - 16;
      if (left > maxLeft) left = Math.max(10, maxLeft);
      if (left < 10) left = 10;

      // Ensure inside viewport vertically
      if (top < 10) top = 10;
      if (top + popoverHeight > window.innerHeight - 10) {
        top = Math.max(10, window.innerHeight - popoverHeight - 10);
      }
    }

    popoverElement.style.top = `${Math.round(top)}px`;
    popoverElement.style.left = `${Math.round(left)}px`;

    popoverElement.classList.add('visible');
    executeStreamingAiQuery(promptPrefix, isTranslation, false);
  }

  function renderPopoverErrorHtml(errMsg) {
    const safeMsg = (errMsg || 'Failed to get answer')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    return `
      <p style="color: #f87171;">⚠️ ${safeMsg}</p>
      <div class="omni-popover-error-actions">
        <button type="button" class="omni-mini-btn omni-retry-btn">🔄 Retry</button>
        <button type="button" class="omni-mini-btn omni-open-settings-btn">⚙️ Settings / API Key</button>
      </div>
    `;
  }

  // Execute Streaming AI Query via Long-Lived Background Port
  function executeStreamingAiQuery(promptPrefix, isTranslation = false, isFollowup = false) {
    const contentEl = shadowRoot.getElementById('omni-popover-content');
    setElementHTML(contentEl, `<p><span class="omni-spinner"></span>${isTranslation ? `Translating to ${currentTargetLanguage}...` : 'Analyzing selected text...'}</p>`);

    if (activeStreamPort) {
      try { activeStreamPort.disconnect(); } catch (e) {}
      activeStreamPort = null;
    }

    const requestPrompt = isFollowup
      ? promptPrefix
      : (promptPrefix || 'Explain this simply and concisely:');
    const historyToSend = isFollowup ? popoverHistory.slice(-6) : [];

    let port;
    try {
      port = chrome.runtime.connect({ name: 'monocle-stream' });
      activeStreamPort = port;
    } catch (e) {
      // Fallback if port creation failed
      safeSendMessage(
        {
          type: 'FETCH_GEMINI_EXPLANATION',
          prompt: isTranslation ? `Translate into ${currentTargetLanguage}` : requestPrompt,
          text: currentSelectedText,
          history: historyToSend
        },
        (response) => {
          if (response && response.success) {
            setElementHTML(contentEl, renderMarkdown(response.text));
            recordPopoverTurn(requestPrompt, response.text, isFollowup);
          } else {
            setElementHTML(contentEl, renderPopoverErrorHtml(response?.error));
          }
        }
      );
      return;
    }

    let accumulatedText = '';
    let receivedFirstChunk = false;
    let streamSettled = false;

    function recordPopoverTurn(uPrompt, mReply, followupFlag) {
      if (!mReply) return;
      const userText = followupFlag ? uPrompt : `${uPrompt}\n\n"${currentSelectedText}"`;
      popoverHistory.push({ role: 'user', text: userText });
      popoverHistory.push({ role: 'model', text: mReply });
      if (popoverHistory.length > 8) popoverHistory = popoverHistory.slice(-8);
    }

    port.onMessage.addListener((msg) => {
      if (msg.type === 'PING') return; // Service worker keepalive
      if (msg.type === 'CHUNK') {
        if (!receivedFirstChunk) {
          receivedFirstChunk = true;
          setElementHTML(contentEl, '');
        }
        accumulatedText += msg.text;
        setElementHTML(contentEl, renderMarkdown(accumulatedText) + '<span class="omni-cursor"></span>');
        contentEl.scrollTop = contentEl.scrollHeight;
      } else if (msg.type === 'DONE') {
        streamSettled = true;
        setElementHTML(contentEl, renderMarkdown(accumulatedText));
        contentEl.scrollTop = contentEl.scrollHeight;
        recordPopoverTurn(requestPrompt, accumulatedText, isFollowup);
        try { port.disconnect(); } catch (e) {}
        activeStreamPort = null;
      } else if (msg.type === 'ERROR') {
        streamSettled = true;
        setElementHTML(contentEl, renderPopoverErrorHtml(msg.error || 'Failed to stream response'));
        try { port.disconnect(); } catch (e) {}
        activeStreamPort = null;
      }
    });

    port.onDisconnect.addListener(() => {
      activeStreamPort = null;
      if (!streamSettled && !receivedFirstChunk) {
        // Fallback to non-streaming call ONLY if stream dropped before settling
        safeSendMessage(
          {
            type: 'FETCH_GEMINI_EXPLANATION',
            prompt: isTranslation ? `Translate into ${currentTargetLanguage}` : requestPrompt,
            text: currentSelectedText,
            history: historyToSend
          },
          (response) => {
            if (response && response.success && response.text) {
              setElementHTML(contentEl, renderMarkdown(response.text));
              recordPopoverTurn(requestPrompt, response.text, isFollowup);
            } else {
              const errMsg = (response && response.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || 'Stream disconnected. Check settings or refresh.';
              setElementHTML(contentEl, renderPopoverErrorHtml(errMsg));
            }
          }
        );
      }
    });

    port.postMessage({
      type: 'START_STREAM',
      prompt: requestPrompt,
      text: isFollowup ? '' : currentSelectedText,
      history: historyToSend,
      isTranslation: isTranslation,
      targetLanguage: currentTargetLanguage
    });
  }

  // Resilient Markdown & Code Block Formatter
  function renderMarkdown(md) {
    if (!md) return '';

    const codeBlocks = [];
    let text = md.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)(?:```|$)/g, (match, lang, code) => {
      const placeholder = `\u0000MONOCLECB${codeBlocks.length}\u0000`;
      codeBlocks.push({
        lang: (lang || 'code').trim().toLowerCase(),
        code: code
      });
      return placeholder;
    });

    text = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    text = text
      .replace(/^#### (.*$)/gim, '<h5 style="margin: 6px 0 3px 0; color: #cbd5e1; font-weight: 600;">$1</h5>')
      .replace(/^### (.*$)/gim, '<h4 style="margin: 8px 0 4px 0; color: #a5b4fc; font-weight: 700;">$1</h4>')
      .replace(/^## (.*$)/gim, '<h3 style="margin: 10px 0 6px 0; color: #c7d2fe; font-weight: 700;">$1</h3>')
      .replace(/^# (.*$)/gim, '<h3 style="margin: 10px 0 6px 0; color: #e0e7ff; font-weight: 800;">$1</h3>')
      .replace(/^&gt;\s?(.*$)/gim, '<blockquote>$1</blockquote>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/gim, '$1<em>$2</em>')
      .replace(/`([^`\n]+)`/gim, '<code class="monocle-inline-code">$1</code>')
      .replace(/^\s*[-•*]\s+(.*$)/gim, '<li>$1</li>')
      .replace(/^\s*\d+\.\s+(.*$)/gim, '<li>$1</li>');

    if (text.includes('<li>')) {
      text = text.replace(/((?:<li>.*<\/li>\s*)+)/gim, '<ul style="margin: 6px 0; padding-left: 20px;">$1</ul>');
    }

    text = text.replace(/\n\n/g, '<p style="margin: 6px 0;"></p>');
    text = text.replace(/\n/g, '<br>');

    codeBlocks.forEach((cb, idx) => {
      const escapedCode = cb.code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      const blockHtml = `
        <div class="monocle-code-block">
          <div class="monocle-code-header">
            <span class="monocle-code-lang">${cb.lang || 'code'}</span>
            <button class="monocle-code-copy-btn" data-code="${encodeURIComponent(cb.code)}" type="button">📋 Copy</button>
          </div>
          <pre class="monocle-code-pre"><code class="language-${cb.lang || 'text'}">${escapedCode}</code></pre>
        </div>
      `.trim();

      text = text.replace(`\u0000MONOCLECB${idx}\u0000`, blockHtml);
    });

    return text;
  }

  // Send selected text to background worker to open side panel
  function openInSidePanel(text) {
    if (!text) return;
    safeSendMessage({
      type: 'OPEN_SIDE_PANEL_WITH_TEXT',
      text: text
    });
  }

  function showToast(msg) {
    const toast = shadowRoot.getElementById('omni-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
  }

  function hidePill() {
    if (pillElement) {
      pillElement.classList.remove('visible');
      const actionsWrapper = shadowRoot?.getElementById('omni-pill-actions');
      const customBar = shadowRoot?.getElementById('omni-pill-custom-bar');
      if (customBar) customBar.style.display = 'none';
      if (actionsWrapper) actionsWrapper.style.display = 'flex';
    }
  }

  function hidePopover() {
    if (activeStreamPort) {
      try { activeStreamPort.disconnect(); } catch (e) {}
      activeStreamPort = null;
    }
    if (popoverElement) popoverElement.classList.remove('visible');
  }

  // Sync selection to background worker & side panel in real-time
  function syncSelectionToSidePanel(text) {
    if (!text || text.length < 2) return;
    currentSelectedText = text;
    safeSendMessage({
      type: 'SELECTION_CHANGED',
      text: text,
      title: document.title,
      url: window.location.href
    });
  }

  // Named mouseup handler with context invalidation protection
  function handleMouseUp(e) {
    if (!isContextValid()) {
      cleanupOrphanedScript();
      return;
    }

    // If click originated inside our Shadow DOM, ignore completely so UI controls work
    const isInsideHost = e.composedPath
      ? (hostElement && e.composedPath().includes(hostElement))
      : (e.target === hostElement || (hostElement && hostElement.contains(e.target)));
    if (isInsideHost) return;

    const mousePos = (e && typeof e.clientX === 'number') ? { clientX: e.clientX, clientY: e.clientY } : null;

    setTimeout(() => {
      if (!isContextValid()) return;
      ensureHost();
      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : '';

      if (text.length >= 2 && !isSelectionInInput(selection)) {
        currentSelectedText = text;
        showPillNearSelection(selection, mousePos);
        syncSelectionToSidePanel(text);
      } else {
        hidePill();
      }
    }, 20);
  }

  // Named selectionchange handler with debounce and context invalidation protection
  function handleSelectionChange() {
    if (!isContextValid()) {
      cleanupOrphanedScript();
      return;
    }

    clearTimeout(selectionDebounceTimer);
    selectionDebounceTimer = setTimeout(() => {
      if (!isContextValid()) return;
      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : '';
      if (text.length >= 2 && !isSelectionInInput(selection)) {
        currentSelectedText = text;
        syncSelectionToSidePanel(text);
      }
    }, 150);
  }

  // Check if selection is inside pure input fields (exclude search/password inputs from popup clutter)
  function isSelectionInInput(selection) {
    if (!selection || !selection.anchorNode) return false;
    try {
      const parent = selection.anchorNode.nodeType === 1
        ? selection.anchorNode
        : (selection.anchorNode.parentElement || selection.anchorNode.parentNode);
      if (!parent) return false;
      if (parent.tagName === 'INPUT' || parent.tagName === 'TEXTAREA') return true;
      if (parent.closest && parent.closest('input, textarea')) return true;
    } catch (e) {}
    return false;
  }

  // Position floating pill near selection using viewport coordinates
  function showPillNearSelection(selection, mousePos) {
    if (!ensureHost()) return;
    if (!pillElement) return;

    let rect = null;
    if (selection && selection.rangeCount > 0) {
      try {
        const range = selection.getRangeAt(0);
        rect = range.getBoundingClientRect();
        if ((!rect || (rect.width === 0 && rect.height === 0)) && range.getClientRects) {
          const clientRects = range.getClientRects();
          if (clientRects.length > 0) rect = clientRects[0];
        }
      } catch (err) {}
    }

    // Fallback 1: Anchor element's bounding rect (crucial for YouTube/Shadow DOM text)
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      try {
        const node = selection ? selection.anchorNode : null;
        const el = node ? (node.nodeType === 1 ? node : (node.parentElement || node.parentNode)) : null;
        if (el && el.getBoundingClientRect) {
          rect = el.getBoundingClientRect();
        }
      } catch (err) {}
    }

    // Fallback 2: Active element if input/textarea
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
        rect = activeEl.getBoundingClientRect();
      }
    }

    const pillWidth = pillElement.offsetWidth || 440;
    const pillHeight = pillElement.offsetHeight || 38;

    let left = 0;
    let top = 0;

    if (rect && (rect.width > 0 || rect.height > 0 || rect.top > 0 || rect.left > 0)) {
      left = rect.left + (rect.width / 2) - (pillWidth / 2);
      top = rect.top - pillHeight - 10;
      if (top < 10) {
        top = rect.bottom + 10;
      }
    } else if (mousePos && typeof mousePos.clientX === 'number') {
      // Fallback 3: Mouse cursor position
      left = mousePos.clientX - (pillWidth / 2);
      top = mousePos.clientY - pillHeight - 15;
      if (top < 10) {
        top = mousePos.clientY + 20;
      }
    } else {
      // Fallback 4: Center top of viewport
      left = (window.innerWidth - pillWidth) / 2;
      top = 80;
    }

    // Keep within horizontal viewport bounds with 10px margin
    const maxLeft = window.innerWidth - pillWidth - 10;
    if (left > maxLeft) left = Math.max(10, maxLeft);
    if (left < 10) left = 10;

    // Keep within vertical viewport bounds
    if (top + pillHeight > window.innerHeight - 10) {
      top = Math.max(10, window.innerHeight - pillHeight - 10);
    }
    if (top < 10) top = 10;

    pillElement.style.top = `${Math.round(top)}px`;
    pillElement.style.left = `${Math.round(left)}px`;
    pillElement.classList.add('visible');
  }

  // Handle copy event (Ctrl+C, Cmd+C, or context-menu copy)
  function handleCopy(e) {
    if (!isContextValid()) return;
    setTimeout(() => {
      if (!isContextValid()) return;
      ensureHost();
      let text = '';
      const selection = window.getSelection();
      if (selection) {
        text = selection.toString().trim();
      }
      if (!text) {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
          const s = active.selectionStart;
          const e = active.selectionEnd;
          if (s !== null && e !== null && e > s) {
            text = active.value.substring(s, e).trim();
          }
        }
      }
      if (text.length >= 2) {
        currentSelectedText = text;
        showPillNearSelection(selection, null);
        syncSelectionToSidePanel(text);
      }
    }, 25);
  }

  // Handle keyboard selection (Shift + Arrows, Ctrl+A)
  function handleKeyUp(e) {
    if (!isContextValid()) return;
    if (e.shiftKey || ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A'))) {
      setTimeout(() => {
        if (!isContextValid()) return;
        ensureHost();
        const selection = window.getSelection();
        const text = selection ? selection.toString().trim() : '';
        if (text.length >= 2 && !isSelectionInInput(selection)) {
          currentSelectedText = text;
          showPillNearSelection(selection, null);
          syncSelectionToSidePanel(text);
        }
      }, 40);
    }
  }

  // Handle mousedown outside to dismiss pill
  function handleMouseDown(e) {
    const isInsideHost = e.composedPath
      ? (hostElement && e.composedPath().includes(hostElement))
      : (e.target === hostElement || (hostElement && hostElement.contains(e.target)));
    if (!isInsideHost) {
      hidePill();
    }
  }

  // Register listeners with CAPTURE phase (true)
  // Guarantees listeners fire even on YouTube, Twitter/X, Google, etc. where frameworks call stopPropagation()
  window.addEventListener('mouseup', handleMouseUp, true);
  document.addEventListener('mouseup', handleMouseUp, true);

  window.addEventListener('mousedown', handleMouseDown, true);
  document.addEventListener('mousedown', handleMouseDown, true);

  window.addEventListener('copy', handleCopy, true);
  document.addEventListener('copy', handleCopy, true);

  window.addEventListener('keyup', handleKeyUp, true);
  document.addEventListener('keyup', handleKeyUp, true);

  document.addEventListener('selectionchange', handleSelectionChange);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hidePill();
      hidePopover();
    }
    // Alt + A shortcut to send current selection to side panel
    if (e.altKey && (e.key === 'a' || e.key === 'A')) {
      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : '';
      if (text) {
        openInSidePanel(text);
      } else {
        openInSidePanel(document.title);
      }
    }
    // Alt + S shortcut to snip diagram or formula
    if (e.altKey && (e.key === 's' || e.key === 'S')) {
      startSnippingTool();
    }
  });

  // Snipping Tool Implementation
  let snipOverlay = null;

  function startSnippingTool() {
    if (!ensureHost()) return;
    if (snipOverlay) return;

    snipOverlay = document.createElement('div');
    snipOverlay.className = 'omni-snip-overlay';
    setElementHTML(snipOverlay, `
      <div class="omni-snip-banner">
        <span>📸 Drag to snip diagram, chart, or formula • Press <strong>Esc</strong> to cancel</span>
      </div>
      <div class="omni-snip-box" id="omni-snip-box" style="display: none;">
        <span class="omni-snip-dims" id="omni-snip-dims"></span>
      </div>
    `);

    shadowRoot.appendChild(snipOverlay);

    const snipBox = snipOverlay.querySelector('#omni-snip-box');
    const snipDims = snipOverlay.querySelector('#omni-snip-dims');

    let isDragging = false;
    let startX = 0;
    let startY = 0;

    const onMouseDown = (e) => {
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      snipBox.style.left = `${startX}px`;
      snipBox.style.top = `${startY}px`;
      snipBox.style.width = '0px';
      snipBox.style.height = '0px';
      snipBox.style.display = 'block';
    };

    const onMouseMove = (e) => {
      if (!isDragging) return;
      const currentX = e.clientX;
      const currentY = e.clientY;

      const left = Math.min(startX, currentX);
      const top = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      snipBox.style.left = `${left}px`;
      snipBox.style.top = `${top}px`;
      snipBox.style.width = `${width}px`;
      snipBox.style.height = `${height}px`;
      snipDims.textContent = `${Math.round(width)} × ${Math.round(height)} px`;
    };

    const onMouseUp = (e) => {
      if (!isDragging) return;
      isDragging = false;

      const currentX = e.clientX;
      const currentY = e.clientY;

      const left = Math.min(startX, currentX);
      const top = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      cleanupSnip();

      if (width >= 20 && height >= 20) {
        safeSendMessage({
          type: 'PROCESS_SNIP_AREA',
          area: {
            x: left,
            y: top,
            width,
            height,
            dpr: window.devicePixelRatio || 1,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight
          }
        });
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        cleanupSnip();
      }
    };

    function cleanupSnip() {
      if (snipOverlay) {
        snipOverlay.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('keydown', onKeyDown);
        snipOverlay.remove();
        snipOverlay = null;
      }
    }

    snipOverlay.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('keydown', onKeyDown);
  }

  // Clean Page Content Extraction for Full Page TL;DR & Chat
  function extractPageContent() {
    const articleElem = document.querySelector('article') || document.querySelector('main') || document.querySelector('[role="main"]');
    const container = articleElem ? articleElem.cloneNode(true) : document.body.cloneNode(true);

    // Remove noise elements
    const unwanted = container.querySelectorAll('nav, header, footer, aside, script, style, noscript, svg, iframe, form, button, [aria-hidden="true"]');
    unwanted.forEach(el => el.remove());

    // Clean text
    let text = container.innerText || container.textContent || '';
    text = text.replace(/\n\s*\n\s*\n/g, '\n\n').replace(/[ \t]+/g, ' ').trim();

    // Cap text to ~60,000 characters for optimal response speed
    if (text.length > 60000) {
      text = text.slice(0, 60000) + '\n\n[... Remaining content truncated for performance ...]';
    }

    const words = text ? text.split(/\s+/).filter(Boolean) : [];
    const wordCount = words.length;
    const readingTime = Math.max(1, Math.ceil(wordCount / 220));

    return {
      title: document.title || document.querySelector('h1')?.innerText || 'Current Page',
      url: window.location.href,
      wordCount,
      readingTime,
      text
    };
  }

  // Listen to messages from background worker and side panel
  if (isContextValid() && chrome.runtime.onMessage) {
    try {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (!isContextValid()) return;

        if (message.type === 'GET_SELECTION') {
          const selection = window.getSelection();
          const text = selection ? selection.toString().trim() : currentSelectedText;
          sendResponse({ text: text || currentSelectedText });
          return true;
        }

        if (message.type === 'GET_PAGE_CONTENT') {
          const pageData = extractPageContent();
          sendResponse({ success: true, data: pageData });
          return true;
        }

        if (message.type === 'START_SNIP') {
          startSnippingTool();
          sendResponse({ success: true });
          return true;
        }

        if (message.type === 'TRIGGER_QUICK_EXPLAIN') {
          currentSelectedText = message.text || window.getSelection()?.toString() || '';
          if (currentSelectedText) {
            openPopover('Explain this clearly and concisely:');
          }
        }

        if (message.type === 'OPEN_CUSTOM_PROMPT') {
          currentSelectedText = message.text || window.getSelection()?.toString() || '';
          if (currentSelectedText) {
            const selection = window.getSelection();
            showPillNearSelection(selection, null);
            const customBtn = shadowRoot?.getElementById('omni-custom-prompt-btn');
            if (customBtn) customBtn.click();
          }
        }

        if (message.type === 'TRIGGER_QUICK_TRANSLATE') {
          currentSelectedText = message.text || window.getSelection()?.toString() || '';
          if (currentSelectedText) {
            openPopover(null, true);
          }
        }
      });
    } catch (e) {
      // Ignore if context is tearing down
    }
  }

  // Initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureHost);
  } else {
    ensureHost();
  }
})();
