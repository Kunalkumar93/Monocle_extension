// Monocle Side Panel Core Controller
document.addEventListener('DOMContentLoaded', async () => {
  // Elements
  const engineTabs = document.querySelectorAll('.tab-btn');
  const viewFastAi = document.getElementById('view-fast-ai');
  const viewWebApp = document.getElementById('view-web-app');
  const webIframe = document.getElementById('web-iframe');
  const webAppStatus = document.getElementById('web-app-status');
  const currentEngineBadge = document.getElementById('current-engine-badge');

  // Context bar elements
  const contextBar = document.getElementById('context-bar');
  const contextSnippet = document.getElementById('context-snippet');
  const btnDismissContext = document.getElementById('btn-dismiss-context');
  const btnCopyContext = document.getElementById('btn-copy-context');
  const chipButtons = document.querySelectorAll('.chip-btn[data-prompt]');
  const btnPasteToWeb = document.getElementById('btn-paste-to-web');
  const fileAccessBanner = document.getElementById('file-access-banner');
  const btnOpenFileSettings = document.getElementById('btn-open-file-settings');
  const btnSyncClipboard = document.getElementById('btn-sync-clipboard');
  const pdfCompanionBanner = document.getElementById('pdf-companion-banner');
  const btnPdfGrab = document.getElementById('btn-pdf-grab');
  const btnChipCustom = document.getElementById('btn-chip-custom');
  const contextCustomPromptBox = document.getElementById('context-custom-prompt-box');
  const customPromptInput = document.getElementById('custom-prompt-input');
  const btnCustomPromptSubmit = document.getElementById('btn-custom-prompt-submit');
  const btnCustomPromptClose = document.getElementById('btn-custom-prompt-close');
  const promptHintModelName = document.getElementById('prompt-hint-model-name');

  // Page Intelligence Elements
  const pageTitleDisplay = document.getElementById('page-title-display');
  const pageReadTime = document.getElementById('page-read-time');
  const btnTldrPage = document.getElementById('btn-tldr-page');
  const btnTranslatePage = document.getElementById('btn-translate-page');
  const btnDeepSummary = document.getElementById('btn-deep-summary');
  const btnChatPageMode = document.getElementById('btn-chat-page-mode');
  const btnChipTranslate = document.getElementById('btn-chip-translate');
  let currentPageData = null;

  // Chat elements
  const chatMessages = document.getElementById('chat-messages');
  const chatInput = document.getElementById('chat-input');
  const chatSendBtn = document.getElementById('chat-send-btn');

  // Snip Tool Elements
  const btnSnipTool = document.getElementById('btn-snip-tool');
  const snipPreviewContainer = document.getElementById('snip-preview-container');
  const snipPreviewImg = document.getElementById('snip-preview-img');
  const btnDismissSnip = document.getElementById('btn-dismiss-snip');
  const btnExplainDiagram = document.getElementById('btn-explain-diagram');
  const btnExplainFormula = document.getElementById('btn-explain-formula');
  const btnOcrText = document.getElementById('btn-ocr-text');
  const snipActionsFastAi = document.getElementById('snip-actions-fast-ai');
  const snipActionsWebApp = document.getElementById('snip-actions-web-app');
  const snipHintBanner = document.getElementById('snip-hint-banner');
  const snipHintAppName = document.getElementById('snip-hint-app-name');
  const btnCopySnipImg = document.getElementById('btn-copy-snip-img');
  const btnDownloadSnip = document.getElementById('btn-download-snip');
  const btnCopyWebImg = document.getElementById('btn-copy-web-img');
  const btnCopyImgPrompt = document.getElementById('btn-copy-img-prompt');
  const btnSnipSwitchFast = document.getElementById('btn-snip-switch-fast');
  const btnDownloadSnipWeb = document.getElementById('btn-download-snip-web');
  const btnWebSnip = document.getElementById('btn-web-snip');
  let currentCroppedBase64 = null;
  let currentCroppedBlob = null;

  // Header, Studio Theme & Telemetry Elements
  const workspaceTray = document.getElementById('workspace-tray');
  const btnToggleContext = document.getElementById('btn-toggle-context');
  const btnThemeCycle = document.getElementById('btn-theme-cycle');
  const themeGalleryPopover = document.getElementById('theme-gallery-popover');
  const btnCloseThemeGallery = document.getElementById('btn-close-theme-gallery');
  const themeSwatchCards = document.querySelectorAll('.theme-swatch-card');
  const selectUiTheme = document.getElementById('select-ui-theme');
  const activeModelLabel = document.getElementById('active-model-label');
  const modelStatusPill = document.getElementById('model-status-pill');
  const profileSwitcherPopover = document.getElementById('profile-switcher-popover');
  const btnCloseProfileSwitcher = document.getElementById('btn-close-profile-switcher');
  const profileSwitcherList = document.getElementById('profile-switcher-list');
  const btnOpenManageKeys = document.getElementById('btn-open-manage-keys');
  const btnNewApiProfile = document.getElementById('btn-new-api-profile');
  const keyVaultList = document.getElementById('key-vault-list');
  const inputProfileName = document.getElementById('input-profile-name');
  const btnSaveProfileVault = document.getElementById('btn-save-profile-vault');
  const contextSizePill = document.getElementById('context-size-pill');
  const composerContextChip = document.getElementById('composer-context-chip');
  const btnPopout = document.getElementById('btn-popout');
  const btnRefresh = document.getElementById('btn-refresh');
  const btnSettings = document.getElementById('btn-settings');
  const btnOpenExternal = document.getElementById('btn-open-external');

  const STUDIO_THEMES = ['slate', 'daylight', 'midnight', 'sage', 'warm'];
  const LEGACY_THEME_MAP = {
    nebula: 'slate',
    horizon: 'slate',
    crimson: 'slate',
    ocean: 'midnight',
    lagoon: 'midnight',
    emerald: 'sage',
    matcha: 'sage',
    champagne: 'warm',
    sunset: 'warm',
    daylight: 'daylight'
  };
  const ALL_THEME_CLASSES = [...STUDIO_THEMES, ...Object.keys(LEGACY_THEME_MAP)];
  const THEME_LABELS = {
    slate: '🌑 Dark Slate',
    daylight: '☀️ Clean Paper',
    midnight: '🌌 Midnight Navy',
    sage: '🌲 Pine Dark',
    warm: '☕ Espresso'
  };
  const CURRENT_THEME_VERSION = 3;
  let currentUiTheme = 'slate';
  let currentApiProvider = 'gemini';
  let currentHasApiKey = false;
  let currentActiveModelName = 'auto';
  let currentActiveProfileName = '';
  let savedApiProfiles = [];
  let activeProfileId = '';
  let editingProfileId = null;
  let savedProviderConfigs = {};
  let draftProviderConfigs = {};
  let editingProviderId = 'gemini';

  const PROVIDER_META = {
    gemini: { label: 'Gemini', icon: '✨' },
    nvidia: {
      label: 'NVIDIA NIM',
      icon: '🟢',
      keyTitle: 'NVIDIA NIM API Key',
      helpDesc: 'Generate at build.nvidia.com/settings/api-keys with "Public API Endpoints" enabled (secret starts with "nvapi-...").',
      keyPlaceholder: 'nvapi-...',
      baseUrl: 'https://integrate.api.nvidia.com/v1',
      defaultModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      presets: [
        'nvidia/nemotron-3.5-lightning-30b-a3b',
        'nvidia/nemotron-3.5-super-vl-120b-a12b',
        'nvidia/nemotron-3-nano-30b-a3b',
        'meta/llama-3.3-70b-instruct',
        'meta/llama-3.1-70b-instruct',
        'meta/llama-3.1-8b-instruct',
        'qwen/qwen3-coder-480b-a35b-instruct',
        'deepseek-ai/deepseek-r1',
        'meta/llama-3.2-90b-vision-instruct'
      ],
      keyLinkUrl: 'https://build.nvidia.com/settings/api-keys',
      keyLinkText: '🔑 Generate Key (Enable "Public API Endpoints") on build.nvidia.com ↗'
    },
    openai: {
      label: 'OpenAI',
      icon: '⚡',
      keyTitle: 'OpenAI API Key',
      helpDesc: 'Use GPT-4o mini, GPT-4o, GPT-4.1, or o4-mini with live streaming & vision.',
      keyPlaceholder: 'sk-...',
      baseUrl: 'https://api.openai.com/v1',
      defaultModel: 'gpt-4o-mini',
      presets: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'o4-mini'],
      keyLinkUrl: 'https://platform.openai.com/api-keys',
      keyLinkText: '🔑 Get OpenAI API Key ↗'
    },
    anthropic: {
      label: 'Claude',
      icon: '🧠',
      keyTitle: 'Anthropic Claude API Key',
      helpDesc: 'Use Claude Sonnet 4 / 3.7 / Haiku with streaming & vision support.',
      keyPlaceholder: 'sk-ant-...',
      baseUrl: 'https://api.anthropic.com/v1',
      defaultModel: 'claude-sonnet-4-20250514',
      presets: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
      keyLinkUrl: 'https://console.anthropic.com/settings/keys',
      keyLinkText: '🔑 Get Anthropic API Key ↗'
    },
    groq: {
      label: 'Groq',
      icon: '🚀',
      keyTitle: 'Groq API Key',
      helpDesc: 'Ultra-fast inference with generous free tier (Llama 3.3, Llama 4 Scout).',
      keyPlaceholder: 'gsk_...',
      baseUrl: 'https://api.groq.com/openai/v1',
      defaultModel: 'llama-3.3-70b-versatile',
      presets: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'meta-llama/llama-4-scout-17b-16e-instruct'],
      keyLinkUrl: 'https://console.groq.com/keys',
      keyLinkText: '🔑 Get Free Groq API Key ↗'
    },
    openrouter: {
      label: 'OpenRouter',
      icon: '🌐',
      keyTitle: 'OpenRouter API Key',
      helpDesc: 'Single key unlocks 200+ free & frontier models (DeepSeek, Claude, Llama, GPT).',
      keyPlaceholder: 'sk-or-v1-...',
      baseUrl: 'https://openrouter.ai/api/v1',
      defaultModel: 'openrouter/auto',
      presets: ['openrouter/auto', 'deepseek/deepseek-chat-v3-0324:free', 'google/gemini-2.5-flash', 'anthropic/claude-sonnet-4'],
      keyLinkUrl: 'https://openrouter.ai/keys',
      keyLinkText: '🔑 Get OpenRouter API Key ↗'
    },
    deepseek: {
      label: 'DeepSeek',
      icon: '🔥',
      keyTitle: 'DeepSeek API Key',
      helpDesc: 'Fast reasoning & coding via DeepSeek Chat / Reasoner.',
      keyPlaceholder: 'sk-...',
      baseUrl: 'https://api.deepseek.com/v1',
      defaultModel: 'deepseek-chat',
      presets: ['deepseek-chat', 'deepseek-reasoner'],
      keyLinkUrl: 'https://platform.deepseek.com/api_keys',
      keyLinkText: '🔑 Get DeepSeek API Key ↗'
    },
    'custom-api': {
      label: 'Custom API',
      icon: '🔧',
      keyTitle: 'Custom OpenAI-Compatible API Key',
      helpDesc: 'Connect Together, Mistral, xAI Grok, Perplexity API, vLLM, LM Studio, or Ollama.',
      keyPlaceholder: 'API key (optional for local Ollama)',
      baseUrl: 'http://localhost:11434/v1',
      defaultModel: 'llama3.2',
      presets: ['llama3.2', 'qwen2.5-coder:7b', 'mistral-small-latest', 'grok-3-mini'],
      keyLinkUrl: 'https://ollama.com',
      keyLinkText: '📘 Local Ollama URL: http://localhost:11434/v1 ↗'
    }
  };

  function normalizeUiTheme(themeName) {
    if (!themeName) return 'slate';
    if (STUDIO_THEMES.includes(themeName)) return themeName;
    if (LEGACY_THEME_MAP[themeName]) return LEGACY_THEME_MAP[themeName];
    return 'slate';
  }

  function applyUiTheme(themeName) {
    const normalized = normalizeUiTheme(themeName);
    currentUiTheme = normalized;
    ALL_THEME_CLASSES.forEach(t => document.body.classList.remove(`theme-${t}`));
    document.body.classList.add(`theme-${normalized}`);
    if (selectUiTheme) selectUiTheme.value = normalized;
    themeSwatchCards.forEach((card) => {
      card.classList.toggle('active', card.getAttribute('data-theme') === normalized);
    });
    if (btnThemeCycle) {
      btnThemeCycle.title = `Theme: ${THEME_LABELS[normalized]} (click to choose)`;
    }
  }

  function maskApiKeyShort(key) {
    const k = (key || '').trim();
    if (!k) return 'Local / No key';
    if (k.length <= 8) return '••••';
    return `${k.slice(0, 4)}…${k.slice(-4)}`;
  }

  function isLocalUrlString(url) {
    return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::|\/|$)/i.test(url || '');
  }

  function bootstrapLegacyProfilesIfNeeded(stateObj) {
    const existing = Array.isArray(stateObj?.apiProfiles) ? stateObj.apiProfiles : [];
    if (existing.length > 0) {
      savedApiProfiles = existing.map(p => ({ ...p }));
      activeProfileId = savedApiProfiles.some(p => p.id === stateObj.activeProfileId)
        ? stateObj.activeProfileId
        : savedApiProfiles[0].id;
      return false;
    }

    const bootstrapped = [];
    if (stateObj?.geminiApiKey && stateObj.geminiApiKey.trim()) {
      bootstrapped.push({
        id: 'prof_gemini_1',
        name: 'Gemini Primary',
        provider: 'gemini',
        apiKey: stateObj.geminiApiKey.trim(),
        baseUrl: '',
        model: stateObj.geminiModel || 'auto',
        thinkingLevel: stateObj.thinkingLevel || 'LOW',
        usageCount: 0,
        lastError: ''
      });
    }
    if (stateObj?.providerConfigs && typeof stateObj.providerConfigs === 'object') {
      for (const [provId, cfg] of Object.entries(stateObj.providerConfigs)) {
        if (!PROVIDER_META[provId] || provId === 'gemini' || !cfg) continue;
        const base = (cfg.baseUrl || PROVIDER_META[provId].baseUrl || '').trim();
        const key = (cfg.apiKey || '').trim();
        if (!key && !(provId === 'custom-api' && isLocalUrlString(base))) continue;
        bootstrapped.push({
          id: `prof_${provId}_1`,
          name: PROVIDER_META[provId].label,
          provider: provId,
          apiKey: key,
          baseUrl: base,
          model: (cfg.model || PROVIDER_META[provId].defaultModel || '').trim(),
          thinkingLevel: 'LOW',
          usageCount: 0,
          lastError: ''
        });
      }
    }

    savedApiProfiles = bootstrapped;
    if (bootstrapped.length > 0) {
      const prefProv = stateObj?.activeApiProvider || 'gemini';
      const matching = bootstrapped.find(p => p.provider === prefProv) || bootstrapped[0];
      activeProfileId = matching.id;
      return true;
    }
    activeProfileId = '';
    return false;
  }

  function syncActiveProviderTelemetry(stateObj) {
    const profiles = Array.isArray(stateObj?.apiProfiles) ? stateObj.apiProfiles : savedApiProfiles;
    const targetProfId = stateObj?.activeProfileId !== undefined ? stateObj.activeProfileId : activeProfileId;
    const activeProf = (profiles || []).find(p => p && p.id === targetProfId);

    if (activeProf) {
      const provId = PROVIDER_META[activeProf.provider] ? activeProf.provider : 'gemini';
      const meta = PROVIDER_META[provId];
      currentApiProvider = provId;
      currentActiveProfileName = activeProf.name || meta.label;
      if (provId === 'gemini') {
        currentHasApiKey = Boolean(activeProf.apiKey && activeProf.apiKey.trim());
        currentActiveModelName = activeProf.model || stateObj?.workingGeminiModel || stateObj?.geminiModel || 'auto';
      } else {
        const baseUrl = (activeProf.baseUrl || meta.baseUrl || '').trim();
        currentHasApiKey = Boolean((activeProf.apiKey && activeProf.apiKey.trim()) || isLocalUrlString(baseUrl));
        currentActiveModelName = (activeProf.model || meta.defaultModel || '').trim();
      }
      return;
    }

    currentActiveProfileName = '';
    const rawProv = stateObj?.activeApiProvider || 'gemini';
    currentApiProvider = PROVIDER_META[rawProv] ? rawProv : 'gemini';
    if (currentApiProvider === 'gemini') {
      currentHasApiKey = Boolean(stateObj?.geminiApiKey && stateObj.geminiApiKey.trim());
      currentActiveModelName = stateObj?.workingGeminiModel || stateObj?.geminiModel || 'auto';
    } else {
      const cfg = (stateObj?.providerConfigs && stateObj.providerConfigs[currentApiProvider]) || {};
      const meta = PROVIDER_META[currentApiProvider];
      const baseUrl = (cfg.baseUrl || meta.baseUrl || '').trim();
      currentHasApiKey = Boolean((cfg.apiKey && cfg.apiKey.trim()) || isLocalUrlString(baseUrl));
      currentActiveModelName = (cfg.model || meta.defaultModel || '').trim();
    }
  }

  function updateStatusIndicators() {
    const meta = PROVIDER_META[currentApiProvider] || PROVIDER_META.gemini;
    const displayModel = (!currentActiveModelName || currentActiveModelName === 'auto')
      ? (currentApiProvider === 'gemini' ? 'Auto-Discovery' : (meta.defaultModel || 'Model'))
      : currentActiveModelName;
    if (activeModelLabel) {
      activeModelLabel.textContent = currentHasApiKey
        ? `⚡ ${displayModel} • ${meta.label}`
        : `🔑 Add ${meta.label} Key`;
    }
    if (currentEngineBadge && typeof activeEngine !== 'undefined' && activeEngine === 'fast-ai') {
      currentEngineBadge.textContent = currentActiveProfileName || (currentHasApiKey ? `${meta.label}` : 'Fast Free AI');
    }
    const keyLabelEl = document.getElementById('welcome-key-label');
    if (keyLabelEl) {
      const labelTag = currentActiveProfileName ? `${currentActiveProfileName}` : `${meta.label} API`;
      keyLabelEl.textContent = currentHasApiKey
        ? `${labelTag} Connected • ${displayModel}`
        : 'Add AI Keys (Gemini, NVIDIA, OpenAI, Claude, Groq...)';
    }
  }

  async function activateApiProfile(profileId) {
    const target = savedApiProfiles.find(p => p && p.id === profileId);
    if (!target) return;
    activeProfileId = target.id;
    const provId = PROVIDER_META[target.provider] ? target.provider : 'gemini';
    const meta = PROVIDER_META[provId];
    const updates = {
      activeProfileId: target.id,
      activeApiProvider: provId
    };
    if (provId === 'gemini') {
      updates.geminiApiKey = target.apiKey || '';
      updates.geminiModel = target.model || 'auto';
      updates.thinkingLevel = target.thinkingLevel || 'LOW';
      updates.workingGeminiModel = '';
      if (inputGeminiKey) inputGeminiKey.value = target.apiKey || '';
      populateModelOptions(null, target.model || 'auto');
      if (selectThinkingLevel) selectThinkingLevel.value = target.thinkingLevel || 'LOW';
    } else {
      const nextConfigs = {
        ...(savedProviderConfigs || {}),
        [provId]: {
          apiKey: target.apiKey || '',
          baseUrl: target.baseUrl || meta.baseUrl || '',
          model: target.model || meta.defaultModel || ''
        }
      };
      savedProviderConfigs = nextConfigs;
      updates.providerConfigs = nextConfigs;
    }

    await chrome.storage.local.set(updates);
    syncActiveProviderTelemetry({
      ...updates,
      apiProfiles: savedApiProfiles
    });
    updateStatusIndicators();
    renderProfileQuickSwitcher();
    renderKeyVaultList();
  }

  function renderProfileQuickSwitcher() {
    if (!profileSwitcherList) return;
    profileSwitcherList.innerHTML = '';
    if (!savedApiProfiles || savedApiProfiles.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'setting-desc';
      empty.style.padding = '8px 4px';
      empty.textContent = 'No saved API keys yet. Add Gemini, NVIDIA NIM, Groq, OpenAI, or Claude keys in Settings.';
      profileSwitcherList.appendChild(empty);
      return;
    }

    for (const prof of savedApiProfiles) {
      const meta = PROVIDER_META[prof.provider] || PROVIDER_META.gemini;
      const isActive = prof.id === activeProfileId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `profile-quick-item${isActive ? ' active' : ''}`;

      const left = document.createElement('div');
      left.className = 'profile-quick-left';

      const nameEl = document.createElement('span');
      nameEl.className = 'profile-quick-name';
      nameEl.textContent = `${meta.icon || '🔑'} ${prof.name || meta.label}`;

      const metaEl = document.createElement('span');
      metaEl.className = 'profile-quick-meta';
      const modText = (!prof.model || prof.model === 'auto') ? 'Auto-detect' : prof.model;
      metaEl.textContent = `${meta.label} • ${modText} • ${maskApiKeyShort(prof.apiKey)}`;

      left.appendChild(nameEl);
      left.appendChild(metaEl);

      const badges = document.createElement('div');
      badges.className = 'profile-quick-badges';

      if (prof.lastError) {
        const errB = document.createElement('span');
        errB.className = 'profile-badge-mini profile-badge-limit';
        errB.textContent = `⚠️ ${prof.lastError}`;
        badges.appendChild(errB);
      } else if (prof.usageCount > 0) {
        const useB = document.createElement('span');
        useB.className = 'profile-badge-mini';
        useB.textContent = `${prof.usageCount} reqs`;
        badges.appendChild(useB);
      }

      if (isActive) {
        const actB = document.createElement('span');
        actB.className = 'profile-badge-mini profile-badge-active';
        actB.textContent = '✓ Active';
        badges.appendChild(actB);
      }

      btn.appendChild(left);
      btn.appendChild(badges);

      btn.addEventListener('click', async () => {
        await activateApiProfile(prof.id);
        if (profileSwitcherPopover) profileSwitcherPopover.classList.remove('open');
        showToast(`Switched key → ${prof.name || meta.label}`);
      });

      profileSwitcherList.appendChild(btn);
    }
  }

  function isInvalidOrRetiredProviderModel(providerId, rawModel) {
    const clean = (rawModel || '').trim();
    if (!clean) return false;
    if (providerId === 'nvidia') {
      if (/^(nvidiabuild-|nvapi-)/i.test(clean)) return true;
      if (clean.toLowerCase() === 'nvidia/llama-3.3-nemotron-super-49b-v1.5') return true;
    }
    return false;
  }

  function sanitizeProviderModelInput(providerId, rawModel, fallbackModel = '') {
    const clean = (rawModel || '').trim();
    if (!clean || isInvalidOrRetiredProviderModel(providerId, clean)) return fallbackModel;
    return clean;
  }

  function loadProfileIntoEditor(profile) {
    if (!profile) {
      editingProfileId = null;
      if (inputProfileName) inputProfileName.value = '';
      renderProviderSettingsSection('nvidia');
      if (inputGeminiKey) inputGeminiKey.value = '';
      if (inputProviderApiKey) inputProviderApiKey.value = '';
      if (geminiKeyStatus) geminiKeyStatus.style.display = 'none';
      if (providerKeyStatus) providerKeyStatus.style.display = 'none';
      renderKeyVaultList();
      return;
    }

    editingProfileId = profile.id;
    const provId = PROVIDER_META[profile.provider] ? profile.provider : 'gemini';
    if (inputProfileName) inputProfileName.value = profile.name || '';
    if (provId === 'gemini') {
      if (inputGeminiKey) inputGeminiKey.value = profile.apiKey || '';
      populateModelOptions(null, profile.model || 'auto');
      if (selectThinkingLevel) selectThinkingLevel.value = profile.thinkingLevel || 'LOW';
      renderProviderSettingsSection('gemini');
    } else {
      const meta = PROVIDER_META[provId];
      const cleanModel = sanitizeProviderModelInput(provId, profile.model, meta.defaultModel || '');
      draftProviderConfigs[provId] = {
        ...(draftProviderConfigs[provId] || {}),
        apiKey: profile.apiKey || '',
        baseUrl: profile.baseUrl || meta.baseUrl || '',
        model: cleanModel
      };
      renderProviderSettingsSection(provId);
    }
    renderKeyVaultList();
  }

  function renderKeyVaultList() {
    if (!keyVaultList) return;
    keyVaultList.innerHTML = '';

    if (!savedApiProfiles || savedApiProfiles.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'setting-desc';
      empty.style.padding = '4px';
      empty.textContent = 'No keys saved yet. Configure a source below & click Save Key Profile or Save & Activate.';
      keyVaultList.appendChild(empty);
      return;
    }

    for (const prof of savedApiProfiles) {
      const meta = PROVIDER_META[prof.provider] || PROVIDER_META.gemini;
      const isActive = prof.id === activeProfileId;
      const isEditing = prof.id === editingProfileId;

      const row = document.createElement('div');
      row.className = `vault-item${isActive ? ' active' : ''}${isEditing ? ' editing' : ''}`;

      const info = document.createElement('div');
      info.className = 'vault-item-info';

      const title = document.createElement('span');
      title.className = 'vault-item-title';
      title.textContent = `${meta.icon || '🔑'} ${prof.name || meta.label}`;

      const sub = document.createElement('span');
      sub.className = 'vault-item-sub';
      const usageTxt = prof.lastError ? ` • ⚠️ ${prof.lastError}` : (prof.usageCount > 0 ? ` • ${prof.usageCount} reqs` : '');
      const modTxt = (!prof.model || prof.model === 'auto') ? 'Auto' : prof.model;
      sub.textContent = `${meta.label} (${modTxt}) • ${maskApiKeyShort(prof.apiKey)}${usageTxt}`;

      info.appendChild(title);
      info.appendChild(sub);

      const actions = document.createElement('div');
      actions.className = 'vault-item-actions';

      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = `vault-mini-btn use-btn${isActive ? ' active' : ''}`;
      useBtn.textContent = isActive ? 'Active' : 'Use';
      useBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await activateApiProfile(prof.id);
        loadProfileIntoEditor(prof);
        showToast(`Using key: ${prof.name || meta.label}`);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'vault-mini-btn del-btn';
      delBtn.title = 'Delete saved key';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        savedApiProfiles = savedApiProfiles.filter(p => p.id !== prof.id);
        if (activeProfileId === prof.id) {
          activeProfileId = savedApiProfiles[0]?.id || '';
        }
        if (editingProfileId === prof.id) {
          editingProfileId = savedApiProfiles[0]?.id || null;
        }
        await chrome.storage.local.set({ apiProfiles: savedApiProfiles, activeProfileId });
        if (activeProfileId) {
          await activateApiProfile(activeProfileId);
        } else {
          await chrome.storage.local.set({ geminiApiKey: '', activeApiProvider: 'gemini' });
          syncActiveProviderTelemetry({ apiProfiles: [], activeProfileId: '', activeApiProvider: 'gemini', geminiApiKey: '' });
          updateStatusIndicators();
        }
        renderKeyVaultList();
        renderProfileQuickSwitcher();
        if (editingProfileId) {
          const nextEdit = savedApiProfiles.find(p => p.id === editingProfileId);
          if (nextEdit) loadProfileIntoEditor(nextEdit);
        } else {
          loadProfileIntoEditor(null);
        }
        showToast('Saved key removed.');
      });

      actions.appendChild(useBtn);
      actions.appendChild(delBtn);

      row.appendChild(info);
      row.appendChild(actions);
      row.addEventListener('click', () => loadProfileIntoEditor(prof));

      keyVaultList.appendChild(row);
    }
  }

  if (modelStatusPill && profileSwitcherPopover) {
    modelStatusPill.addEventListener('click', (e) => {
      e.stopPropagation();
      if (themeGalleryPopover) themeGalleryPopover.classList.remove('open');
      renderProfileQuickSwitcher();
      profileSwitcherPopover.classList.toggle('open');
    });
  }

  if (btnCloseProfileSwitcher && profileSwitcherPopover) {
    btnCloseProfileSwitcher.addEventListener('click', () => {
      profileSwitcherPopover.classList.remove('open');
    });
  }

  if (btnOpenManageKeys) {
    btnOpenManageKeys.addEventListener('click', () => {
      if (profileSwitcherPopover) profileSwitcherPopover.classList.remove('open');
      openSettingsModal();
    });
  }

  if (btnThemeCycle) {
    btnThemeCycle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (profileSwitcherPopover) profileSwitcherPopover.classList.remove('open');
      if (themeGalleryPopover) {
        themeGalleryPopover.classList.toggle('open');
      } else {
        const idx = STUDIO_THEMES.indexOf(currentUiTheme);
        const nextTheme = STUDIO_THEMES[(idx + 1) % STUDIO_THEMES.length];
        applyUiTheme(nextTheme);
        chrome.storage.local.set({ uiTheme: nextTheme, uiThemeVersion: CURRENT_THEME_VERSION });
        showToast(`Theme: ${THEME_LABELS[nextTheme]}`);
      }
    });
  }

  if (btnCloseThemeGallery && themeGalleryPopover) {
    btnCloseThemeGallery.addEventListener('click', () => {
      themeGalleryPopover.classList.remove('open');
    });
  }

  themeSwatchCards.forEach((card) => {
    card.addEventListener('click', () => {
      const nextTheme = normalizeUiTheme(card.getAttribute('data-theme'));
      applyUiTheme(nextTheme);
      chrome.storage.local.set({ uiTheme: nextTheme, uiThemeVersion: CURRENT_THEME_VERSION });
      if (themeGalleryPopover) themeGalleryPopover.classList.remove('open');
      showToast(`Theme: ${THEME_LABELS[nextTheme]}`);
    });
  });

  document.addEventListener('click', (e) => {
    if (themeGalleryPopover && themeGalleryPopover.classList.contains('open')) {
      if (!themeGalleryPopover.contains(e.target) && !btnThemeCycle?.contains(e.target)) {
        themeGalleryPopover.classList.remove('open');
      }
    }
    if (profileSwitcherPopover && profileSwitcherPopover.classList.contains('open')) {
      if (!profileSwitcherPopover.contains(e.target) && !modelStatusPill?.contains(e.target)) {
        profileSwitcherPopover.classList.remove('open');
      }
    }
  });

  if (selectUiTheme) {
    selectUiTheme.addEventListener('change', () => {
      applyUiTheme(selectUiTheme.value);
    });
  }

  if (btnToggleContext && workspaceTray) {
    btnToggleContext.addEventListener('click', () => {
      const collapsed = workspaceTray.classList.toggle('collapsed');
      btnToggleContext.classList.toggle('collapsed', collapsed);
    });
  }

  // Welcome hero studio shortcuts (delegated inside chatMessages so they keep working after Clear Chat)
  const welcomeHeroTemplate = chatMessages?.querySelector('#welcome-hero')?.outerHTML || '';
  chatMessages.addEventListener('click', (e) => {
    if (e.target.closest('#btn-welcome-tldr')) {
      btnTldrPage?.click();
    } else if (e.target.closest('#btn-welcome-translate')) {
      btnTranslatePage?.click();
    } else if (e.target.closest('#btn-welcome-outline')) {
      btnDeepSummary?.click();
    } else if (e.target.closest('#btn-welcome-snip')) {
      btnSnipTool?.click();
    } else if (e.target.closest('#btn-welcome-settings')) {
      openSettingsModal();
    }
  });

  // Settings modal elements
  const settingsModal = document.getElementById('settings-modal');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const btnSaveSettings = document.getElementById('btn-save-settings');
  const selectApiProvider = document.getElementById('select-api-provider');
  const geminiSettingsSection = document.getElementById('gemini-settings-section');
  const customProviderSection = document.getElementById('custom-provider-section');
  const providerKeyTitle = document.getElementById('provider-key-title');
  const providerHelpDesc = document.getElementById('provider-help-desc');
  const inputProviderApiKey = document.getElementById('input-provider-api-key');
  const btnToggleProviderKey = document.getElementById('btn-toggle-provider-key');
  const btnTestProviderKey = document.getElementById('btn-test-provider-key');
  const providerKeyStatus = document.getElementById('provider-key-status');
  const providerKeyLink = document.getElementById('provider-key-link');
  const inputProviderBaseUrl = document.getElementById('input-provider-base-url');
  const selectProviderModel = document.getElementById('select-provider-model');
  const inputProviderCustomModel = document.getElementById('input-provider-custom-model');
  const inputGeminiKey = document.getElementById('input-gemini-key');
  const inputCustomUrl = document.getElementById('input-custom-url');
  const selectDefaultEngine = document.getElementById('select-default-engine');
  const selectGeminiModel = document.getElementById('select-gemini-model');
  const selectThinkingLevel = document.getElementById('select-thinking-level');
  const selectTargetLanguage = document.getElementById('select-target-language');
  const btnToggleKey = document.getElementById('btn-toggle-key-visibility');
  const btnTestKey = document.getElementById('btn-test-key');
  const geminiKeyStatus = document.getElementById('gemini-key-status');
  const sideToast = document.getElementById('side-toast');

  function populateCustomProviderModels(providerId, discoveredList, selectedModel) {
    if (!selectProviderModel) return;
    const meta = PROVIDER_META[providerId] || PROVIDER_META['custom-api'];
    const presets = Array.isArray(meta.presets) ? meta.presets : [];
    const safeDiscovered = Array.isArray(discoveredList)
      ? discoveredList.filter(m => m && !isInvalidOrRetiredProviderModel(providerId, m))
      : [];
    const merged = [...new Set([...presets, ...safeDiscovered].filter(Boolean))];

    selectProviderModel.innerHTML = '';
    for (const m of merged) {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      selectProviderModel.appendChild(opt);
    }
    const customOpt = document.createElement('option');
    customOpt.value = '__custom__';
    customOpt.textContent = '✏️ Enter Custom Model ID...';
    selectProviderModel.appendChild(customOpt);

    const targetModel = sanitizeProviderModelInput(providerId, selectedModel, meta.defaultModel || '');
    if (targetModel && merged.includes(targetModel)) {
      selectProviderModel.value = targetModel;
      if (inputProviderCustomModel) {
        inputProviderCustomModel.style.display = 'none';
        inputProviderCustomModel.value = '';
      }
    } else if (targetModel) {
      selectProviderModel.value = '__custom__';
      if (inputProviderCustomModel) {
        inputProviderCustomModel.style.display = 'block';
        inputProviderCustomModel.value = targetModel;
      }
    } else if (merged.length > 0) {
      selectProviderModel.value = merged[0];
      if (inputProviderCustomModel) {
        inputProviderCustomModel.style.display = 'none';
        inputProviderCustomModel.value = '';
      }
    }
  }

  function getSelectedProviderModelValue() {
    if (!selectProviderModel) return '';
    if (selectProviderModel.value === '__custom__') {
      return (inputProviderCustomModel?.value || '').trim();
    }
    return (selectProviderModel.value || '').trim();
  }

  function sanitizeKeyInput(rawKey) {
    return (rawKey || '')
      .replace(/[\u200B-\u200D\uFEFF\r\n]/g, '')
      .trim()
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/^Bearer\s+/i, '')
      .trim();
  }

  function flushCurrentProviderDraft() {
    if (!editingProviderId || editingProviderId === 'gemini') return;
    const meta = PROVIDER_META[editingProviderId] || PROVIDER_META['custom-api'];
    const prev = draftProviderConfigs[editingProviderId] || {};
    draftProviderConfigs[editingProviderId] = {
      ...prev,
      apiKey: sanitizeKeyInput(inputProviderApiKey?.value),
      baseUrl: (inputProviderBaseUrl?.value || meta.baseUrl || '').trim(),
      model: getSelectedProviderModelValue() || meta.defaultModel || ''
    };
  }

  function renderProviderSettingsSection(providerId) {
    const normalized = PROVIDER_META[providerId] ? providerId : 'gemini';
    editingProviderId = normalized;
    if (selectApiProvider) selectApiProvider.value = normalized;

    if (normalized === 'gemini') {
      if (geminiSettingsSection) geminiSettingsSection.style.display = 'flex';
      if (customProviderSection) customProviderSection.style.display = 'none';
      return;
    }

    if (geminiSettingsSection) geminiSettingsSection.style.display = 'none';
    if (customProviderSection) customProviderSection.style.display = 'flex';

    const meta = PROVIDER_META[normalized];
    const saved = draftProviderConfigs[normalized] || savedProviderConfigs[normalized] || {};
    if (providerKeyTitle) providerKeyTitle.textContent = meta.keyTitle;
    if (providerHelpDesc) providerHelpDesc.textContent = meta.helpDesc;
    if (inputProviderApiKey) {
      inputProviderApiKey.placeholder = meta.keyPlaceholder;
      inputProviderApiKey.value = saved.apiKey || '';
      inputProviderApiKey.type = 'password';
    }
    if (inputProviderBaseUrl) {
      inputProviderBaseUrl.placeholder = meta.baseUrl;
      inputProviderBaseUrl.value = saved.baseUrl || meta.baseUrl || '';
    }
    if (providerKeyLink) {
      providerKeyLink.href = meta.keyLinkUrl;
      providerKeyLink.textContent = meta.keyLinkText;
    }
    if (providerKeyStatus) {
      providerKeyStatus.style.display = 'none';
      providerKeyStatus.textContent = '';
    }
    populateCustomProviderModels(normalized, saved.discoveredModels, saved.model || meta.defaultModel);
  }

  if (selectApiProvider) {
    selectApiProvider.addEventListener('change', () => {
      flushCurrentProviderDraft();
      const nextProv = selectApiProvider.value;
      const editingProf = editingProfileId ? savedApiProfiles.find(p => p.id === editingProfileId) : null;
      if (editingProf && editingProf.provider !== nextProv) {
        if (inputProfileName && inputProfileName.value.trim() === (editingProf.name || '').trim()) {
          inputProfileName.value = '';
        }
        editingProfileId = null;
        renderKeyVaultList();
      }
      renderProviderSettingsSection(nextProv);
    });
  }

  if (selectProviderModel && inputProviderCustomModel) {
    selectProviderModel.addEventListener('change', () => {
      if (selectProviderModel.value === '__custom__') {
        inputProviderCustomModel.style.display = 'block';
        inputProviderCustomModel.focus();
      } else {
        inputProviderCustomModel.style.display = 'none';
      }
    });
  }

  // In-Panel PDF Cropper Elements
  const pdfCropModal = document.getElementById('pdf-crop-modal');
  const pdfCropCanvasWrap = document.getElementById('pdf-crop-canvas-wrap');
  const pdfCropSourceImg = document.getElementById('pdf-crop-source-img');
  const pdfCropRect = document.getElementById('pdf-crop-rect');
  const btnClosePdfCrop = document.getElementById('btn-close-pdf-crop');

  // App URLs configuration
  const APP_URLS = {
    'chatgpt': 'https://chatgpt.com',
    'claude': 'https://claude.ai',
    'gemini': 'https://gemini.google.com/app',
    'perplexity': 'https://www.perplexity.ai',
    'custom': 'http://localhost:3000'
  };

  const ENGINE_NAMES = {
    'fast-ai': 'Fast Free AI',
    'chatgpt': 'ChatGPT (Web)',
    'claude': 'Claude (Web)',
    'gemini': 'Gemini (Web)',
    'perplexity': 'Perplexity (Web)',
    'custom': 'Custom App'
  };

  let activeEngine = 'fast-ai';
  let currentContextText = '';
  let lastContextCustomLabel = null;
  let chatHistory = [];
  let activeStreamPort = null;
  let isStreaming = false;
  let lastRequestArgs = null;
  let lastHandledActionId = null;

  const RETIRED_OR_INVALID_MODELS = new Set([
    'gemini-3-flash',
    'gemini-3.8-pro',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-1.0-pro',
    'gemini-pro',
    'gemini-2.0-flash',
    'gemini-2.0-flash-exp',
    'gemini-2.5-flash',
    'gemini-2.5-pro'
  ]);

  function normalizeGeminiModelName(name) {
    if (!name) return 'auto';
    const cleaned = name.trim().toLowerCase().replace(/^models\//, '').replace(/\s+/g, '-');
    if (cleaned === 'auto' || cleaned === 'auto-detect') return 'auto';
    if (RETIRED_OR_INVALID_MODELS.has(cleaned)) return 'auto';
    return cleaned;
  }

  // 1. Cleanly migrate only broken/retired model aliases (preserve 'auto' and active model IDs)
  const modelCheck = await chrome.storage.local.get(['geminiModel', 'workingGeminiModel']);
  const modelUpdates = {};
  if (!modelCheck.geminiModel || RETIRED_OR_INVALID_MODELS.has(modelCheck.geminiModel.trim().toLowerCase().replace(/^models\//, ''))) {
    modelUpdates.geminiModel = 'auto';
  }
  if (modelCheck.workingGeminiModel && RETIRED_OR_INVALID_MODELS.has(modelCheck.workingGeminiModel.trim().toLowerCase().replace(/^models\//, ''))) {
    modelUpdates.workingGeminiModel = '';
  }
  if (Object.keys(modelUpdates).length > 0) {
    await chrome.storage.local.set(modelUpdates);
  }

  // Load User Settings & Initial State
  const storage = await chrome.storage.local.get([
    'activeProfileId',
    'apiProfiles',
    'activeApiProvider',
    'providerConfigs',
    'geminiApiKey',
    'geminiModel',
    'workingGeminiModel',
    'thinkingLevel',
    'discoveredModelsCache',
    'geminiWebUrl',
    'customEndpoint',
    'defaultEngine',
    'lastEngine',
    'currentContext',
    'lastSnipPayload',
    'pendingPdfCrop',
    'targetLanguage',
    'uiTheme',
    'uiThemeVersion'
  ]);

  if (storage.geminiApiKey) inputGeminiKey.value = storage.geminiApiKey;
  if (selectThinkingLevel) selectThinkingLevel.value = storage.thinkingLevel || 'LOW';
  savedProviderConfigs = (storage.providerConfigs && typeof storage.providerConfigs === 'object')
    ? JSON.parse(JSON.stringify(storage.providerConfigs))
    : {};
  draftProviderConfigs = JSON.parse(JSON.stringify(savedProviderConfigs));

  const didMigrateProfiles = bootstrapLegacyProfilesIfNeeded(storage);
  if (didMigrateProfiles) {
    await chrome.storage.local.set({ apiProfiles: savedApiProfiles, activeProfileId });
  }
  editingProfileId = activeProfileId || savedApiProfiles[0]?.id || null;

  const initialTheme = normalizeUiTheme(
    !storage.uiThemeVersion || storage.uiThemeVersion < CURRENT_THEME_VERSION
      ? 'slate'
      : (storage.uiTheme || 'slate')
  );
  applyUiTheme(initialTheme);
  if (!storage.uiThemeVersion || storage.uiThemeVersion < CURRENT_THEME_VERSION) {
    chrome.storage.local.set({ uiTheme: initialTheme, uiThemeVersion: CURRENT_THEME_VERSION });
  }
  syncActiveProviderTelemetry({ ...storage, apiProfiles: savedApiProfiles, activeProfileId });
  const initialActiveProfile = savedApiProfiles.find(p => p.id === activeProfileId);
  if (initialActiveProfile) {
    loadProfileIntoEditor(initialActiveProfile);
  } else {
    renderProviderSettingsSection(currentApiProvider);
    renderKeyVaultList();
  }
  updateStatusIndicators();

  function populateModelOptions(modelsList, selectedValue) {
    if (!selectGeminiModel) return;
    const baseOptions = [
      { value: 'auto', label: '✨ Auto-detect Best Available (Recommended)' },
      { value: 'gemini-3.8-flash', label: '⚡ Gemini 3.8 Flash' },
      { value: 'gemini-4-hydrogen', label: '🧪 Gemini 4 Hydrogen' },
      { value: 'gemini-3.5-flash-lite', label: '🚀 Gemini 3.5 Flash-Lite (Ultra Fast)' }
    ];
    selectGeminiModel.innerHTML = '';
    for (const item of baseOptions) {
      const opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      selectGeminiModel.appendChild(opt);
    }
    if (Array.isArray(modelsList)) {
      modelsList.forEach((m) => {
        const clean = normalizeGeminiModelName(m);
        if (!clean || clean === 'auto') return;
        const exists = Array.from(selectGeminiModel.options).some((o) => o.value === clean);
        if (!exists) {
          const opt = document.createElement('option');
          opt.value = clean;
          opt.textContent = clean;
          selectGeminiModel.appendChild(opt);
        }
      });
    }
    const targetVal = normalizeGeminiModelName(selectedValue || 'auto');
    let matched = false;
    for (const opt of selectGeminiModel.options) {
      if (opt.value === targetVal) {
        opt.selected = true;
        matched = true;
        break;
      }
    }
    if (!matched && targetVal && targetVal !== 'auto') {
      const opt = document.createElement('option');
      opt.value = targetVal;
      opt.textContent = `⚡ ${targetVal}`;
      opt.selected = true;
      selectGeminiModel.appendChild(opt);
    }
  }

  populateModelOptions(storage.discoveredModelsCache?.models, storage.geminiModel || 'auto');
  if (storage.targetLanguage && selectTargetLanguage) selectTargetLanguage.value = storage.targetLanguage;
  if (storage.geminiWebUrl) APP_URLS.gemini = storage.geminiWebUrl;
  if (storage.customEndpoint) {
    inputCustomUrl.value = storage.customEndpoint;
    APP_URLS.custom = storage.customEndpoint;
  }
  if (storage.defaultEngine) selectDefaultEngine.value = storage.defaultEngine;

  // Set initial engine
  const initialEngine = storage.lastEngine || storage.defaultEngine || 'fast-ai';
  switchEngine(initialEngine);

  // Check if context text or pending action is available
  if (storage.currentContext) {
    if (storage.currentContext.text) {
      updateContextDisplay(storage.currentContext.text);
    }

    if (storage.currentContext.pendingAction) {
      const action = storage.currentContext.pendingAction;
      lastHandledActionId = storage.currentContext.actionId || null;
      chrome.storage.local.set({
        currentContext: { ...storage.currentContext, pendingAction: null }
      });

      if (action === 'OPEN_SETTINGS') {
        openSettingsModal();
      } else if (action === 'EXPLAIN' && storage.currentContext.text) {
        switchEngine('fast-ai');
        const prompt = `Please provide a crystal-clear, structured explanation of the following excerpt.\n\nStructure your answer as:\n### 💡 Plain-English Summary\n1 to 2 clear, accessible sentences anyone can understand.\n\n### 🔍 Key Concepts & Takeaways\n• 2 to 3 bullet points breaking down what it means and how it works.\n\nExcerpt:\n"""\n${storage.currentContext.text}\n"""`;
        sendMessage(prompt, false, `⚡ Quick Explanation of selected excerpt`, false, null, false, '');
      } else if (action === 'TRANSLATE' && storage.currentContext.text) {
        switchEngine('fast-ai');
        const targetLang = selectTargetLanguage ? selectTargetLanguage.value : 'English';
        sendMessage('', false, `🌐 Translation to ${targetLang}`, false, null, true);
      } else if (action === 'CUSTOM_PROMPT') {
        if (activeEngine === 'fast-ai') {
          if (chatInput) {
            chatInput.focus();
            chatInput.placeholder = 'Type custom prompt for selection...';
            chatInput.classList.add('input-highlight-pulse');
            setTimeout(() => chatInput.classList.remove('input-highlight-pulse'), 1500);
          }
        } else {
          showContextCustomPromptBox();
        }
      } else if (action === 'TLDR') {
        setTimeout(() => {
          if (btnTldrPage) btnTldrPage.click();
        }, 300);
      }
    }
  }

  // Check if there is a fresh unhandled snip or PDF crop request (< 2 minutes old)
  if (storage.pendingPdfCrop && storage.pendingPdfCrop.dataUrl) {
    const cropAge = Date.now() - (storage.pendingPdfCrop.timestamp || 0);
    chrome.storage.local.remove('pendingPdfCrop');
    if (cropAge < 120000) {
      openPdfCropModal(storage.pendingPdfCrop);
    }
  } else if (storage.lastSnipPayload && storage.lastSnipPayload.dataUrl) {
    const age = Date.now() - (storage.lastSnipPayload.timestamp || 0);
    if (age < 120000) {
      handleNewSnipPayload(storage.lastSnipPayload);
    }
  }

  // 2. Tab Switching Logic
  engineTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const engine = tab.getAttribute('data-engine');
      switchEngine(engine);
    });
  });

  function switchEngine(engine) {
    activeEngine = engine;
    chrome.storage.local.set({ lastEngine: engine });

    // Update Tab UI
    engineTabs.forEach(t => {
      t.classList.toggle('active', t.getAttribute('data-engine') === engine);
    });

    // Update Badge
    currentEngineBadge.textContent = ENGINE_NAMES[engine] || 'AI';
    if (promptHintModelName) {
      promptHintModelName.textContent = ENGINE_NAMES[engine] || 'AI';
    }

    updateSnipActionBars();

    if (engine === 'fast-ai') {
      viewFastAi.classList.add('active');
      viewWebApp.classList.remove('active');
      updateStatusIndicators();
    } else {
      viewFastAi.classList.remove('active');
      viewWebApp.classList.add('active');

      const url = APP_URLS[engine] || APP_URLS.custom;
      webAppStatus.textContent = `Active: ${ENGINE_NAMES[engine]}`;
      btnOpenExternal.href = url;

      if (webIframe.src !== url) {
        webIframe.src = url;
      }
    }
  }

  // 3. Context Bar Handling
  function refreshComposerChip() {
    if (!composerContextChip) return;
    if (currentContextText) {
      if (lastContextCustomLabel && lastContextCustomLabel.startsWith('📄 Whole Webpage:')) {
        composerContextChip.textContent = '📄 Whole Page attached';
      } else {
        const words = currentContextText.split(/\s+/).filter(Boolean).length;
        composerContextChip.textContent = `📌 Selection (${words} word${words === 1 ? '' : 's'})`;
      }
    } else if (currentCroppedBase64) {
      composerContextChip.textContent = '📸 Snip visual attached';
    } else {
      composerContextChip.textContent = '💬 Asking about general / page';
    }
  }

  function updateContextDisplay(text, customDisplayLabel = null) {
    currentContextText = text ? text.trim() : '';
    lastContextCustomLabel = customDisplayLabel || null;
    if (currentContextText) {
      const words = currentContextText.split(/\s+/).filter(Boolean).length;
      contextSnippet.textContent = customDisplayLabel || `"${currentContextText.slice(0, 180)}${currentContextText.length > 180 ? '...' : ''}"`;
      if (contextSizePill) {
        contextSizePill.textContent = `${words} word${words === 1 ? '' : 's'}`;
        contextSizePill.style.display = 'inline-flex';
      }
      contextBar.classList.add('has-selection');
      contextBar.style.display = 'flex';
      if (workspaceTray && workspaceTray.classList.contains('collapsed')) {
        workspaceTray.classList.remove('collapsed');
        if (btnToggleContext) btnToggleContext.classList.remove('collapsed');
      }
      if (chatInput) {
        chatInput.placeholder = 'Ask custom prompt about selection (e.g. Write code)...';
      }
    } else {
      contextSnippet.textContent = 'Highlight any sentence on the page to explain, translate, or ask custom questions.';
      if (contextSizePill) {
        contextSizePill.style.display = 'none';
      }
      contextBar.classList.remove('has-selection');
      contextBar.style.display = 'flex';
      if (chatInput) {
        chatInput.placeholder = 'Ask about selection or this page... (Enter to send)';
      }
    }
    refreshComposerChip();
  }

  // Custom Prompt Box Controllers
  function showContextCustomPromptBox() {
    if (!contextCustomPromptBox) return;
    contextCustomPromptBox.style.display = 'block';
    if (promptHintModelName) {
      promptHintModelName.textContent = ENGINE_NAMES[activeEngine] || 'AI';
    }
    if (customPromptInput) {
      customPromptInput.focus();
      customPromptInput.select();
    }
  }

  function hideContextCustomPromptBox() {
    if (!contextCustomPromptBox) return;
    contextCustomPromptBox.style.display = 'none';
    if (customPromptInput) customPromptInput.value = '';
  }

  function handleContextCustomPromptSubmit() {
    const customQuery = customPromptInput ? customPromptInput.value.trim() : '';
    if (!customQuery) return;

    if (activeEngine === 'fast-ai') {
      hideContextCustomPromptBox();
      const userHtml = `
        <div class="user-prompt-text">${escapeHtml(customQuery)}</div>
        <div class="user-context-quote" title="Referenced Selection">
          <span class="context-quote-badge">📌 Selected Context</span>
          <div class="context-quote-body">"${escapeHtml(currentContextText.slice(0, 180))}${currentContextText.length > 180 ? '...' : ''}"</div>
        </div>
      `;
      sendMessage(customQuery, false, userHtml);
    } else {
      const formatted = currentContextText
        ? `${customQuery}\n\nContext excerpt:\n"""\n${currentContextText}\n"""`
        : customQuery;

      navigator.clipboard.writeText(formatted).then(() => {
        showToast(`📋 Prompt & context copied! Press Ctrl+V in ${ENGINE_NAMES[activeEngine]}.`);
        hideContextCustomPromptBox();
      }).catch(() => {
        showToast('Could not copy to clipboard.');
      });
    }
  }

  // Wire Custom Prompt chip button
  if (btnChipCustom) {
    btnChipCustom.addEventListener('click', () => {
      if (activeEngine === 'fast-ai') {
        if (chatInput) {
          chatInput.focus();
          chatInput.placeholder = 'Type custom prompt (e.g. "Write working Python code for this")...';
          chatInput.classList.add('input-highlight-pulse');
          setTimeout(() => chatInput.classList.remove('input-highlight-pulse'), 1500);
        }
      } else {
        showContextCustomPromptBox();
      }
    });
  }

  if (btnCustomPromptSubmit) {
    btnCustomPromptSubmit.addEventListener('click', handleContextCustomPromptSubmit);
  }

  if (btnCustomPromptClose) {
    btnCustomPromptClose.addEventListener('click', hideContextCustomPromptBox);
  }

  if (customPromptInput) {
    customPromptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleContextCustomPromptSubmit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        hideContextCustomPromptBox();
      }
    });
  }

  // Wire File Access Settings button
  if (btnOpenFileSettings) {
    btnOpenFileSettings.addEventListener('click', () => {
      chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
    });
  }

  // Wire PDF Grab Selection button
  if (btnPdfGrab) {
    btnPdfGrab.addEventListener('click', async () => {
      try {
        const clipText = await navigator.clipboard.readText();
        if (clipText && clipText.trim()) {
          const trimmed = clipText.trim();
          updateContextDisplay(trimmed);
          if (currentPageData && currentPageData.isPdf) {
            currentPageData.text = trimmed;
          }
          chrome.storage.local.set({
            currentContext: {
              text: trimmed,
              title: currentPageData?.title || 'PDF Document Text',
              url: currentPageData?.url || '',
              timestamp: Date.now()
            }
          });
          showToast(`📋 Grabbed ${trimmed.length} characters from PDF!`);
        } else {
          showToast('Clipboard is empty. Highlight text in PDF & press Ctrl+C first.');
        }
      } catch (err) {
        showToast('Highlight text in PDF & press Ctrl+C, then click Grab Selection.');
      }
    });
  }
  if (btnSyncClipboard) {
    btnSyncClipboard.addEventListener('click', async () => {
      try {
        const clipText = await navigator.clipboard.readText();
        if (clipText && clipText.trim()) {
          const trimmed = clipText.trim();
          updateContextDisplay(trimmed);
          if (currentPageData && currentPageData.isPdf) {
            currentPageData.text = trimmed;
          }
          chrome.storage.local.set({
            currentContext: {
              text: trimmed,
              title: currentPageData?.title || 'Copied Document Text',
              url: currentPageData?.url || '',
              timestamp: Date.now()
            }
          });
          showToast(`📋 Synced ${trimmed.length} characters from clipboard!`);
        } else {
          showToast('Clipboard is empty. Copy text from your document (Ctrl+C) first.');
        }
      } catch (err) {
        console.warn('Clipboard read error:', err);
        showToast('Could not read clipboard. Please paste directly into chat.');
      }
    });
  }

  // Proactive sync with current active tab
  async function syncWithActiveTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) return;

      // 0. Check File Scheme Access for local file:/// URLs
      if (tab.url && tab.url.startsWith('file:///')) {
        chrome.extension.isAllowedFileSchemeAccess((isAllowed) => {
          if (fileAccessBanner) {
            fileAccessBanner.style.display = isAllowed ? 'none' : 'block';
          }
        });
      } else {
        if (fileAccessBanner) {
          fileAccessBanner.style.display = 'none';
        }
      }

      // Check if current tab is a PDF document
      const isPdf = tab.url && (
        tab.url.toLowerCase().endsWith('.pdf') ||
        tab.url.toLowerCase().includes('.pdf?') ||
        tab.url.toLowerCase().includes('.pdf#') ||
        (tab.title && tab.title.toLowerCase().endsWith('.pdf'))
      );

      if (isPdf) {
        let docName = 'Downloaded PDF Document';
        try {
          const u = new URL(tab.url);
          const parts = u.pathname.split('/').filter(Boolean);
          if (parts.length > 0) {
            docName = decodeURIComponent(parts[parts.length - 1]);
          }
        } catch (e) {
          if (tab.title) docName = tab.title;
        }

        currentPageData = {
          title: docName,
          url: tab.url,
          wordCount: 0,
          readingTime: 1,
          isPdf: true,
          text: currentContextText || ''
        };

        const shortTitle = docName.length > 25 ? docName.slice(0, 24) + '...' : docName;
        pageTitleDisplay.textContent = `📕 ${shortTitle}`;
        pageTitleDisplay.title = `${docName} (Chrome Native PDF Viewer)`;
        pageReadTime.textContent = '📕 PDF Document';
        pageReadTime.style.display = 'inline-block';

        if (pdfCompanionBanner) {
          pdfCompanionBanner.style.display = 'flex';
        }

        // Auto-check clipboard for PDF selection
        try {
          const clipText = await navigator.clipboard.readText();
          if (clipText && clipText.trim()) {
            const trimmed = clipText.trim();
            if (trimmed.length > 1 && trimmed.length < 50000 && trimmed !== currentContextText) {
              updateContextDisplay(trimmed);
              currentPageData.text = trimmed;
              chrome.storage.local.set({
                currentContext: {
                  text: trimmed,
                  title: docName,
                  url: tab.url,
                  timestamp: Date.now()
                }
              });
            }
          }
        } catch (clipErr) {
          // Clipboard read not permitted yet or empty
        }

        return;
      } else {
        if (pdfCompanionBanner) {
          pdfCompanionBanner.style.display = 'none';
        }
      }

      // 1. Sync highlighted selection
      chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' }, (res) => {
        if (!chrome.runtime.lastError && res && res.text) {
          updateContextDisplay(res.text);
          return;
        }

        // Direct script fallback if content script hasn't reported
        const isInjectableUrl = tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://') || tab.url.startsWith('file://'));
        if (isInjectableUrl) {
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => window.getSelection() ? window.getSelection().toString().trim() : ''
          }).then((results) => {
            if (results && results[0] && results[0].result) {
              updateContextDisplay(results[0].result);
            }
          }).catch(() => {});
        }
      });

      // 2. Sync full page intelligence
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_CONTENT' }, (res) => {
        if (!chrome.runtime.lastError && res && res.success && res.data) {
          currentPageData = res.data;
          updatePageIntelUI(res.data);
          return;
        }

        // Fallback for page content extraction
        const isInjectableUrl = tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://') || tab.url.startsWith('file://'));
        if (isInjectableUrl) {
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => {
              const article = document.querySelector('article') || document.querySelector('main') || document.body;
              const text = (article?.innerText || '').replace(/\s+/g, ' ').trim();
              const words = text ? text.split(/\s+/).filter(Boolean) : [];
              return {
                title: document.title || 'Current Webpage',
                url: window.location.href,
                wordCount: words.length,
                readingTime: Math.max(1, Math.ceil(words.length / 220)),
                text: text.slice(0, 60000)
              };
            }
          }).then((results) => {
            if (results && results[0] && results[0].result) {
              currentPageData = results[0].result;
              updatePageIntelUI(currentPageData);
            }
          }).catch(() => {});
        }
      });
    } catch (e) {
      console.warn('Sync with active tab notice:', e);
    }
  }

  function updatePageIntelUI(data) {
    if (!data) return;
    const shortTitle = data.title.length > 25 ? data.title.slice(0, 24) + '...' : data.title;
    pageTitleDisplay.textContent = `📄 ${shortTitle}`;
    pageTitleDisplay.title = data.title;
    pageReadTime.textContent = `📖 ~${data.readingTime} min (${data.wordCount} words)`;
    pageReadTime.style.display = 'inline-block';
  }

  // Trigger immediate tab sync on sidepanel open and focus
  syncWithActiveTab();
  window.addEventListener('focus', syncWithActiveTab);
  chrome.tabs.onActivated.addListener(syncWithActiveTab);

  // 30-Second Page TL;DR
  btnTldrPage.addEventListener('click', async () => {
    if (!currentPageData || !currentPageData.text) {
      await syncWithActiveTab();
    }
    if ((!currentPageData || !currentPageData.text) && currentContextText) {
      if (!currentPageData) {
        currentPageData = { title: 'Selected Excerpt', text: currentContextText };
      } else {
        currentPageData.text = currentContextText;
      }
    }
    if (!currentPageData || !currentPageData.text) {
      if (currentPageData?.isPdf) {
        showToast('Tip: In PDF, highlight text & right-click to Explain, or press Ctrl+C and click "Sync Copied"!');
        return;
      }
      showToast('Could not extract page text from this tab.');
      return;
    }

    const prompt = `Please provide a 30-Second Executive Summary of this article ("${currentPageData.title}").\n\nStructure your response as:\n### ⚡ 30-Second TL;DR\n2 to 3 concise, high-impact sentences capturing the core thesis.\n\n### 🎯 Key Takeaways\n• 3 to 4 crisp bullet points highlighting the most crucial conclusions.\n\nArticle Text:\n"""\n${currentPageData.text}\n"""`;

    if (activeEngine === 'fast-ai') {
      sendMessage(prompt, true, `⚡ Executive 30s TL;DR of: "${currentPageData.title}"`, false, null, false, '');
    } else {
      navigator.clipboard.writeText(prompt).then(() => {
        showToast('30s TL;DR prompt copied! Press Ctrl+V in the chat.');
      });
    }
  });

  // Multilingual Page Summary & Key Takeaways
  if (btnTranslatePage) {
    btnTranslatePage.addEventListener('click', async () => {
      if (!currentPageData || !currentPageData.text) {
        await syncWithActiveTab();
      }
      if ((!currentPageData || !currentPageData.text) && currentContextText) {
        if (!currentPageData) {
          currentPageData = { title: 'Selected Excerpt', text: currentContextText };
        } else {
          currentPageData.text = currentContextText;
        }
      }
      if (!currentPageData || !currentPageData.text) {
        if (currentPageData?.isPdf) {
          showToast('Tip: In PDF, highlight text & right-click to Translate, or press Ctrl+C and click "Sync Copied"!');
          return;
        }
        showToast('Could not extract page text from this tab.');
        return;
      }

      const targetLang = selectTargetLanguage ? selectTargetLanguage.value : 'English';
      const prompt = `Please provide an Executive Summary and Key Takeaways of this article ("${currentPageData.title}") translated into ${targetLang}.\n\nStructure your response cleanly as:\n### 🌐 30-Second TL;DR (${targetLang})\n2 to 3 concise, high-impact sentences capturing the core thesis.\n\n### 🎯 Key Takeaways (${targetLang})\n• 3 to 4 crisp bullet points highlighting the conclusions.\n\n### 🔍 Key Terminology & Nuance Notes\n• 2 to 3 notable technical concepts or terms explained in ${targetLang}.\n\nArticle Text:\n"""\n${currentPageData.text}\n"""`;

      if (activeEngine === 'fast-ai') {
        sendMessage(prompt, true, `🌐 Executive Summary in ${targetLang} of: "${currentPageData.title}"`, false, null, false, '');
      } else {
        navigator.clipboard.writeText(prompt).then(() => {
          showToast(`Page translation prompt copied! Press Ctrl+V in ${ENGINE_NAMES[activeEngine]}.`);
        });
      }
    });
  }

  // Deep Outline & Key Points
  btnDeepSummary.addEventListener('click', async () => {
    if (!currentPageData || !currentPageData.text) {
      await syncWithActiveTab();
    }
    if ((!currentPageData || !currentPageData.text) && currentContextText) {
      if (!currentPageData) {
        currentPageData = { title: 'Selected Excerpt', text: currentContextText };
      } else {
        currentPageData.text = currentContextText;
      }
    }
    if (!currentPageData || !currentPageData.text) {
      if (currentPageData?.isPdf) {
        showToast('Tip: In PDF, highlight text & right-click to Outline, or press Ctrl+C and click "Sync Copied"!');
        return;
      }
      showToast('Could not extract page text from this tab.');
      return;
    }

    const prompt = `Please provide a structured, in-depth outline of this article ("${currentPageData.title}") with sections, key arguments, and takeaways:\n\nArticle Text:\n"""\n${currentPageData.text}\n"""`;

    if (activeEngine === 'fast-ai') {
      sendMessage(prompt, true, `📑 Outline & Key Points of: "${currentPageData.title}"`, false, null, false, '');
    } else {
      navigator.clipboard.writeText(prompt).then(() => {
        showToast('Outline prompt copied! Press Ctrl+V in the chat.');
      });
    }
  });

  // Chat with Entire Webpage Mode (preserves full page text inside currentContextText!)
  btnChatPageMode.addEventListener('click', async () => {
    if (!currentPageData || !currentPageData.text) {
      await syncWithActiveTab();
    }
    if ((!currentPageData || !currentPageData.text) && currentContextText) {
      if (!currentPageData) {
        currentPageData = { title: 'Selected Excerpt', text: currentContextText, wordCount: currentContextText.split(/\s+/).length };
      } else {
        currentPageData.text = currentContextText;
      }
    }
    if (!currentPageData || !currentPageData.text) {
      if (currentPageData?.isPdf) {
        showToast('Tip: Copy text from your PDF (Ctrl+C) and click "Sync Copied" to chat with it!');
        return;
      }
      showToast('Could not extract page text from this tab.');
      return;
    }

    const wc = currentPageData.wordCount || currentPageData.text.split(/\s+/).filter(Boolean).length;
    updateContextDisplay(currentPageData.text, `📄 Whole Webpage: ${currentPageData.title} (~${wc} words)`);
    chatInput.placeholder = `Ask anything about this entire page...`;
    chatInput.focus();
    showToast('💬 Whole Page Chat mode activated!');
  });

  btnDismissContext.addEventListener('click', () => {
    updateContextDisplay('');
    chrome.storage.local.remove('currentContext');
  });

  btnCopyContext.addEventListener('click', () => {
    if (!currentContextText) return;
    navigator.clipboard.writeText(currentContextText).then(() => {
      showToast('Context copied to clipboard!');
    });
  });

  btnPasteToWeb.addEventListener('click', () => {
    if (!currentContextText) return;
    navigator.clipboard.writeText(currentContextText).then(() => {
      showToast('Copied! Press Ctrl+V in the chat box.');
    });
  });

  // 1-Click Multilingual Translation Chip
  if (btnChipTranslate) {
    btnChipTranslate.addEventListener('click', async () => {
      if (!currentContextText && currentPageData?.isPdf) {
        try {
          const clip = await navigator.clipboard.readText();
          if (clip && clip.trim()) {
            const trimmed = clip.trim();
            updateContextDisplay(trimmed);
            currentPageData.text = trimmed;
          }
        } catch (e) {}
      }

      if (!currentContextText) {
        if (currentPageData?.isPdf) {
          showToast('📕 In PDF: Highlight text & press Ctrl+C, or Right-Click → Monocle: Translate!');
        } else {
          showToast('Please select text on the page first!');
        }
        return;
      }
      const targetLang = selectTargetLanguage ? selectTargetLanguage.value : 'English';
      if (activeEngine === 'fast-ai') {
        sendMessage('', false, `🌐 Translate to ${targetLang}`, false, null, true);
      } else {
        const prompt = `Please translate the following text into ${targetLang} with vocabulary notes:\n\n"${currentContextText}"`;
        navigator.clipboard.writeText(prompt).then(() => {
          showToast(`Translation prompt copied! Press Ctrl+V in ${ENGINE_NAMES[activeEngine]}.`);
        });
      }
    });
  }

  // Prompt Chips Click
  chipButtons.forEach((chip) => {
    chip.addEventListener('click', async () => {
      if (!currentContextText && currentPageData?.isPdf) {
        try {
          const clip = await navigator.clipboard.readText();
          if (clip && clip.trim()) {
            const trimmed = clip.trim();
            updateContextDisplay(trimmed);
            currentPageData.text = trimmed;
          }
        } catch (e) {}
      }

      if (!currentContextText) {
        if (currentPageData?.isPdf) {
          showToast('📕 In PDF: Highlight text & press Ctrl+C (or Right-Click → Monocle: Quick Explain)!');
        } else {
          showToast('Please highlight text in your article or document first!');
        }
        return;
      }

      const promptPrefix = chip.getAttribute('data-prompt');
      const formatted = `${promptPrefix}\n\n"${currentContextText}"`;

      if (activeEngine === 'fast-ai') {
        const snippetHtml = `
          <div class="user-prompt-text">${escapeHtml(chip.textContent.trim())}</div>
          <div class="user-context-quote">
            <span class="context-quote-badge">📌 Selected Context</span>
            <div class="context-quote-body">"${escapeHtml(currentContextText.slice(0, 140))}${currentContextText.length > 140 ? '...' : ''}"</div>
          </div>
        `;
        sendMessage(promptPrefix, false, snippetHtml);
      } else {
        navigator.clipboard.writeText(formatted).then(() => {
          showToast('Prompt copied! Press Ctrl+V in the chat window.');
        });
      }
    });
  });

  // 4. Visual Snip Cropping & Handlers
  function cropScreenshot(dataUrl, area) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = (area.viewportWidth && img.naturalWidth)
            ? (img.naturalWidth / area.viewportWidth)
            : (area.dpr || window.devicePixelRatio || 1);

          const cropX = Math.max(0, Math.round(area.x * scale));
          const cropY = Math.max(0, Math.round(area.y * scale));
          const cropW = Math.min(img.naturalWidth - cropX, Math.round(area.width * scale));
          const cropH = Math.min(img.naturalHeight - cropY, Math.round(area.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, cropW);
          canvas.height = Math.max(1, cropH);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
          const croppedDataUrl = canvas.toDataURL('image/png');
          canvas.toBlob((blob) => {
            resolve({ dataUrl: croppedDataUrl, blob: blob });
          }, 'image/png');
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = (e) => reject(e);
      img.src = dataUrl;
    });
  }

  async function copyImageBlobToClipboard(blob) {
    if (!blob) return false;
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      return true;
    } catch (err) {
      console.warn('Direct ClipboardItem write failed:', err);
      return false;
    }
  }

  function downloadCroppedImage(dataUrl) {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `monocle-snip-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('💾 Image saved as PNG!');
  }

  function updateSnipActionBars() {
    const modelName = ENGINE_NAMES[activeEngine] || 'Web Model';
    if (activeEngine === 'fast-ai') {
      if (snipActionsFastAi) snipActionsFastAi.style.display = 'flex';
      if (snipActionsWebApp) snipActionsWebApp.style.display = 'none';
      if (snipHintBanner) snipHintBanner.style.display = 'none';
    } else {
      if (snipActionsFastAi) snipActionsFastAi.style.display = 'none';
      if (snipActionsWebApp) snipActionsWebApp.style.display = 'flex';
      if (snipHintBanner) snipHintBanner.style.display = 'block';
      if (snipHintAppName) snipHintAppName.textContent = modelName;
      const webLabel = snipActionsWebApp ? snipActionsWebApp.querySelector('.active-engine-label') : null;
      if (webLabel) webLabel.textContent = modelName;
    }
  }

  async function handleNewSnipPayload(payload) {
    if (!payload || !payload.dataUrl || !payload.area) return;
    try {
      const cropResult = await cropScreenshot(payload.dataUrl, payload.area);
      currentCroppedBase64 = cropResult.dataUrl;
      currentCroppedBlob = cropResult.blob;
      if (snipPreviewImg) snipPreviewImg.src = currentCroppedBase64;
      if (snipPreviewContainer) snipPreviewContainer.style.display = 'flex';
      updateSnipActionBars();
      refreshComposerChip();

      // Automatically copy PNG blob to clipboard so user can immediately paste into ChatGPT/Claude
      if (currentCroppedBlob) {
        await copyImageBlobToClipboard(currentCroppedBlob);
      }

      if (activeEngine === 'fast-ai') {
        showToast('📸 Visual area captured! Pick an action below or ask in chat.');
      } else {
        showToast(`📸 Snip copied to clipboard! Press Ctrl+V in ${ENGINE_NAMES[activeEngine]} to attach.`);
      }
    } catch (e) {
      console.error('Failed to crop snip screenshot:', e);
    }
  }

  function dismissCurrentSnip() {
    currentCroppedBase64 = null;
    currentCroppedBlob = null;
    if (snipPreviewImg) snipPreviewImg.src = '';
    if (snipPreviewContainer) snipPreviewContainer.style.display = 'none';
    refreshComposerChip();
    chrome.storage.local.remove('lastSnipPayload');
  }

  if (btnCopySnipImg) {
    btnCopySnipImg.addEventListener('click', async () => {
      if (!currentCroppedBlob) {
        showToast('No active snip image.');
        return;
      }
      const ok = await copyImageBlobToClipboard(currentCroppedBlob);
      if (ok) {
        showToast('📋 Image copied to clipboard as PNG! (Ctrl+V to paste)');
      } else {
        showToast('Clipboard copy failed. Try saving PNG instead.');
      }
    });
  }

  if (btnDownloadSnip) {
    btnDownloadSnip.addEventListener('click', () => {
      downloadCroppedImage(currentCroppedBase64);
    });
  }

  if (btnCopyWebImg) {
    btnCopyWebImg.addEventListener('click', async () => {
      if (!currentCroppedBlob) {
        showToast('No active snip image.');
        return;
      }
      const ok = await copyImageBlobToClipboard(currentCroppedBlob);
      if (ok) {
        showToast(`📋 Copied image! Click in ${ENGINE_NAMES[activeEngine]} & press Ctrl+V.`);
      } else {
        showToast('Clipboard copy failed. Try saving PNG instead.');
      }
    });
  }

  if (btnCopyImgPrompt) {
    btnCopyImgPrompt.addEventListener('click', async () => {
      if (!currentCroppedBlob) {
        showToast('No active snip image.');
        return;
      }
      await copyImageBlobToClipboard(currentCroppedBlob);
      showToast(`📋 Image copied to clipboard! Press Ctrl+V in ${ENGINE_NAMES[activeEngine]} to attach.`);
    });
  }

  if (btnSnipSwitchFast) {
    btnSnipSwitchFast.addEventListener('click', () => {
      switchEngine('fast-ai');
      showToast('Switched to Fast Free AI with current snip.');
    });
  }

  if (btnDownloadSnipWeb) {
    btnDownloadSnipWeb.addEventListener('click', () => {
      downloadCroppedImage(currentCroppedBase64);
    });
  }

  if (btnWebSnip) {
    btnWebSnip.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'START_SNIP_REQUEST' });
      showToast('Crosshair active: Click & drag to snip diagram or formula.');
    });
  }

  if (btnSnipTool) {
    btnSnipTool.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'START_SNIP_REQUEST' });
      showToast('Crosshair active: Click & drag to snip diagram or formula.');
    });
  }

  if (btnDismissSnip) {
    btnDismissSnip.addEventListener('click', dismissCurrentSnip);
  }

  async function sendVisionRequest(prompt, label) {
    if (!currentCroppedBase64) {
      showToast('No active snip image.');
      return;
    }

    const imageToSend = currentCroppedBase64;
    dismissCurrentSnip();

    // Display user message with thumbnail
    const userHtml = `
      <div class="user-snip-preview">
        <img src="${imageToSend}" class="msg-thumbnail" alt="Snipped area" />
        <div><strong>${label}</strong></div>
      </div>
    `;

    sendMessage(prompt, false, userHtml, true, imageToSend);
  }

  if (btnExplainDiagram) {
    btnExplainDiagram.addEventListener('click', () => {
      sendVisionRequest(
        'Analyze this diagram, flowchart, or architecture chart in depth. Break down its components, data flow, arrows/relationships, labels, and core conceptual takeaways in structured markdown:',
        '📊 Explain Diagram'
      );
    });
  }

  if (btnExplainFormula) {
    btnExplainFormula.addEventListener('click', () => {
      sendVisionRequest(
        'Analyze this mathematical or scientific formula/equation. Transcribe it into standard LaTeX notation, explain what every variable and symbol represents, and explain the underlying theorem, concept, and real-world intuition:',
        '🧮 Explain Formula & Math'
      );
    });
  }

  if (btnOcrText) {
    btnOcrText.addEventListener('click', () => {
      sendVisionRequest(
        'Transcribe all text, numbers, equations, or code shown in this visual image verbatim. Then provide a concise explanation of what it represents:',
        '📝 Transcribe Text & Code'
      );
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Interactive In-Panel PDF Cropper (Used when content script cannot overlay e.g. PDF viewer)
  function openPdfCropModal(payload) {
    if (!pdfCropModal || !pdfCropSourceImg || !pdfCropCanvasWrap || !payload?.dataUrl) return;
    pdfCropSourceImg.src = payload.dataUrl;
    if (pdfCropRect) pdfCropRect.style.display = 'none';
    pdfCropModal.style.display = 'flex';
  }

  function closePdfCropModal() {
    if (pdfCropModal) pdfCropModal.style.display = 'none';
    if (pdfCropRect) pdfCropRect.style.display = 'none';
    if (pdfCropSourceImg) pdfCropSourceImg.src = '';
  }

  if (btnClosePdfCrop) {
    btnClosePdfCrop.addEventListener('click', closePdfCropModal);
  }

  if (pdfCropCanvasWrap && pdfCropSourceImg && pdfCropRect) {
    let cropDragging = false;
    let cropStartX = 0;
    let cropStartY = 0;

    pdfCropCanvasWrap.addEventListener('mousedown', (e) => {
      const wrapRect = pdfCropCanvasWrap.getBoundingClientRect();
      cropDragging = true;
      cropStartX = Math.max(0, Math.min(wrapRect.width, e.clientX - wrapRect.left));
      cropStartY = Math.max(0, Math.min(wrapRect.height, e.clientY - wrapRect.top));
      pdfCropRect.style.left = `${cropStartX}px`;
      pdfCropRect.style.top = `${cropStartY}px`;
      pdfCropRect.style.width = '0px';
      pdfCropRect.style.height = '0px';
      pdfCropRect.style.display = 'block';
    });

    window.addEventListener('mousemove', (e) => {
      if (!cropDragging) return;
      const wrapRect = pdfCropCanvasWrap.getBoundingClientRect();
      const curX = Math.max(0, Math.min(wrapRect.width, e.clientX - wrapRect.left));
      const curY = Math.max(0, Math.min(wrapRect.height, e.clientY - wrapRect.top));
      pdfCropRect.style.left = `${Math.min(cropStartX, curX)}px`;
      pdfCropRect.style.top = `${Math.min(cropStartY, curY)}px`;
      pdfCropRect.style.width = `${Math.abs(curX - cropStartX)}px`;
      pdfCropRect.style.height = `${Math.abs(curY - cropStartY)}px`;
    });

    window.addEventListener('mouseup', async (e) => {
      if (!cropDragging) return;
      cropDragging = false;

      const wrapRect = pdfCropCanvasWrap.getBoundingClientRect();
      const curX = Math.max(0, Math.min(wrapRect.width, e.clientX - wrapRect.left));
      const curY = Math.max(0, Math.min(wrapRect.height, e.clientY - wrapRect.top));

      const boxLeft = Math.min(cropStartX, curX);
      const boxTop = Math.min(cropStartY, curY);
      const boxW = Math.abs(curX - cropStartX);
      const boxH = Math.abs(curY - cropStartY);

      const sourceDataUrl = pdfCropSourceImg.src;
      const imgRect = pdfCropSourceImg.getBoundingClientRect();
      const natW = pdfCropSourceImg.naturalWidth;
      const natH = pdfCropSourceImg.naturalHeight;

      closePdfCropModal();
      if (boxW < 15 || boxH < 15 || !natW || !natH) return;

      // Compute exact rendered image bounds inside object-fit: contain box
      const imgScale = Math.min(imgRect.width / natW, imgRect.height / natH);
      const renderedW = natW * imgScale;
      const renderedH = natH * imgScale;
      const renderedLeft = (imgRect.left - wrapRect.left) + (imgRect.width - renderedW) / 2;
      const renderedTop = (imgRect.top - wrapRect.top) + (imgRect.height - renderedH) / 2;

      const relX = (boxLeft - renderedLeft) / renderedW;
      const relY = (boxTop - renderedTop) / renderedH;
      const relW = boxW / renderedW;
      const relH = boxH / renderedH;

      const sx = Math.max(0, Math.round(relX * natW));
      const sy = Math.max(0, Math.round(relY * natH));
      const sw = Math.min(natW - sx, Math.max(1, Math.round(relW * natW)));
      const sh = Math.min(natH - sy, Math.max(1, Math.round(relH * natH)));

      if (sw < 10 || sh < 10) return;

      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        currentCroppedBase64 = canvas.toDataURL('image/png');
        canvas.toBlob(async (blob) => {
          currentCroppedBlob = blob;
          if (snipPreviewImg) snipPreviewImg.src = currentCroppedBase64;
          if (snipPreviewContainer) snipPreviewContainer.style.display = 'flex';
          updateSnipActionBars();
          if (currentCroppedBlob) await copyImageBlobToClipboard(currentCroppedBlob);
          showToast(activeEngine === 'fast-ai' ? '📸 PDF snip captured!' : `📸 PDF snip copied! Press Ctrl+V in ${ENGINE_NAMES[activeEngine]}.`);
        }, 'image/png');
      };
      img.src = sourceDataUrl;
    });
  }

  // 5. Native Fast AI Chat Logic
  function setStreamingUiState(streaming) {
    isStreaming = streaming;
    if (!chatSendBtn) return;
    const span = chatSendBtn.querySelector('span');
    if (streaming) {
      chatSendBtn.classList.add('stop-mode');
      chatSendBtn.title = 'Stop generating';
      if (span) span.textContent = '⏹';
    } else {
      chatSendBtn.classList.remove('stop-mode');
      chatSendBtn.title = 'Send message';
      if (span) span.textContent = '➤';
    }
  }

  function handleChatSubmit() {
    if (isStreaming && activeStreamPort) {
      try { activeStreamPort.disconnect(); } catch (e) {}
      activeStreamPort = null;
      setStreamingUiState(false);
      showToast('Generation stopped.');
      return;
    }

    const text = chatInput.value.trim();
    if (!text) return;
    chatInput.value = '';
    chatInput.style.height = 'auto';

    if (currentCroppedBase64) {
      sendVisionRequest(text, text);
    } else if (currentContextText) {
      const userHtml = `
        <div class="user-prompt-text">${escapeHtml(text)}</div>
        <div class="user-context-quote" title="Referenced Selection">
          <span class="context-quote-badge">📌 Selected Context</span>
          <div class="context-quote-body">"${escapeHtml(currentContextText.slice(0, 180))}${currentContextText.length > 180 ? '...' : ''}"</div>
        </div>
      `;
      sendMessage(text, false, userHtml);
    } else {
      sendMessage(text);
    }
  }

  chatSendBtn.addEventListener('click', handleChatSubmit);

  chatInput.addEventListener('input', () => {
    chatInput.style.height = 'auto';
    chatInput.style.height = `${Math.min(chatInput.scrollHeight, 120)}px`;
  });

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming) handleChatSubmit();
    }
  });

  function appendMessage(sender, content, isHtml = false) {
    const hero = chatMessages.querySelector('#welcome-hero');
    if (hero) hero.remove();

    const msgEl = document.createElement('div');
    msgEl.className = `message ${sender}-message`;

    const avatar = sender === 'user' ? '👤' : '✦';
    msgEl.innerHTML = `
      <div class="msg-avatar">${avatar}</div>
      <div class="msg-content">${isHtml ? content : renderMarkdown(content)}</div>
    `;

    chatMessages.appendChild(msgEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msgEl;
  }

  function getBotHeaderHtml() {
    const meta = PROVIDER_META[currentApiProvider] || PROVIDER_META.gemini;
    const modelLabel = (!currentActiveModelName || currentActiveModelName === 'auto')
      ? (currentApiProvider === 'gemini' ? 'Gemini Auto' : (meta.defaultModel || 'Model'))
      : `${meta.label} • ${currentActiveModelName}`;
    return `<div class="bot-msg-header"><span>✦ Monocle AI</span><span>${escapeHtml(modelLabel)}</span></div>`;
  }

  function renderBotErrorHtml(errMsg) {
    return `${getBotHeaderHtml()}
      <p style="color: #f87171;">⚠️ ${escapeHtml(errMsg || 'Failed to get AI response.')}</p>
      <div class="msg-footer-actions">
        <button type="button" class="msg-mini-btn msg-mini-btn-primary msg-retry-btn">🔄 Retry</button>
        <button type="button" class="msg-mini-btn msg-open-settings-btn">⚙️ Settings / Test Key</button>
      </div>
    `;
  }

  function finalizeBotAnswer(botContent, markdownText, userPromptForHistory, allowHistory) {
    botContent.innerHTML = getBotHeaderHtml() + renderMarkdown(markdownText) + `
      <div class="msg-footer-actions">
        <button type="button" class="msg-mini-btn msg-copy-answer-btn">📋 Copy Answer</button>
      </div>
    `;
    botContent.dataset.rawAnswer = markdownText || '';
    chatMessages.scrollTop = chatMessages.scrollHeight;

    if (allowHistory && markdownText && userPromptForHistory) {
      chatHistory.push({ role: 'user', text: userPromptForHistory });
      chatHistory.push({ role: 'model', text: markdownText });
      if (chatHistory.length > 8) chatHistory = chatHistory.slice(-8);
    }
  }

  // Real-Time SSE Token Streaming Message Dispatcher
  async function sendMessage(
    promptText,
    isPageSummary = false,
    displaySnippet = null,
    isVision = false,
    base64Image = null,
    isTranslation = false,
    overrideContextText = null
  ) {
    if (activeStreamPort) {
      try { activeStreamPort.disconnect(); } catch (e) {}
      activeStreamPort = null;
    }

    lastRequestArgs = { promptText, isPageSummary, displaySnippet, isVision, base64Image, isTranslation, overrideContextText };

    appendMessage('user', displaySnippet || (isPageSummary ? '⚡ Please generate an Executive 30-Second TL;DR of this page.' : promptText));

    const botMsg = appendMessage('bot', getBotHeaderHtml() + '<span class="omni-spinner"></span>Reading and analyzing...', true);
    const botContent = botMsg.querySelector('.msg-content');

    const targetLang = selectTargetLanguage ? selectTargetLanguage.value : 'English';
    const contextToSend = overrideContextText !== null ? overrideContextText : currentContextText;
    const historyToSend = !isVision && !isPageSummary ? chatHistory.slice(-8) : [];

    setStreamingUiState(true);

    try {
      const port = chrome.runtime.connect({ name: 'monocle-stream' });
      activeStreamPort = port;
      let accumulated = '';
      let receivedFirstChunk = false;
      let streamSettled = false;

      port.onMessage.addListener((msg) => {
        if (msg.type === 'PING') return; // Background MV3 keepalive heartbeat
        if (msg.type === 'CHUNK') {
          if (!receivedFirstChunk) {
            receivedFirstChunk = true;
            botContent.innerHTML = '';
          }
          accumulated += msg.text;
          botContent.innerHTML = getBotHeaderHtml() + renderMarkdown(accumulated) + '<span class="omni-cursor"></span>';
          chatMessages.scrollTop = chatMessages.scrollHeight;
        } else if (msg.type === 'DONE') {
          streamSettled = true;
          activeStreamPort = null;
          setStreamingUiState(false);
          finalizeBotAnswer(botContent, accumulated, promptText, !isVision && !isPageSummary);
          try { port.disconnect(); } catch (e) {}
        } else if (msg.type === 'ERROR') {
          streamSettled = true;
          activeStreamPort = null;
          setStreamingUiState(false);
          botContent.innerHTML = renderBotErrorHtml(msg.error);
          chatMessages.scrollTop = chatMessages.scrollHeight;
          try { port.disconnect(); } catch (e) {}
        }
      });

      port.onDisconnect.addListener(() => {
        if (activeStreamPort === port) activeStreamPort = null;
        if (streamSettled) {
          setStreamingUiState(false);
          return;
        }
        if (receivedFirstChunk) {
          // Partial stream interrupted mid-answer: show what we got cleanly
          setStreamingUiState(false);
          finalizeBotAnswer(botContent, accumulated, promptText, !isVision && !isPageSummary);
          return;
        }
        // Only if user didn't click Stop, attempt seamless non-streaming fallback
        if (!isStreaming) return;
        const msgType = isVision ? 'FETCH_GEMINI_VISION' : 'FETCH_GEMINI_EXPLANATION';
        chrome.runtime.sendMessage(
          {
            type: msgType,
            prompt: promptText,
            text: contextToSend,
            history: historyToSend,
            base64Image
          },
          (res) => {
            setStreamingUiState(false);
            if (res && res.success && res.text) {
              finalizeBotAnswer(botContent, res.text, promptText, !isVision && !isPageSummary);
            } else {
              const errMsg = (res && res.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || 'Connection interrupted. Check settings or refresh.';
              botContent.innerHTML = renderBotErrorHtml(errMsg);
              chatMessages.scrollTop = chatMessages.scrollHeight;
            }
          }
        );
      });

      port.postMessage({
        type: 'START_STREAM',
        prompt: promptText,
        text: contextToSend,
        history: historyToSend,
        isVision,
        base64Image,
        isTranslation,
        targetLanguage: targetLang
      });
    } catch (e) {
      setStreamingUiState(false);
      botContent.innerHTML = renderBotErrorHtml(`Error connecting stream: ${e.message}`);
    }
  }

  // 5. Header Actions
  btnPopout.addEventListener('click', () => {
    const url = APP_URLS[activeEngine] || 'https://google.com';
    chrome.tabs.create({ url });
  });

  btnRefresh.addEventListener('click', () => {
    if (activeEngine === 'fast-ai') {
      if (activeStreamPort) {
        try { activeStreamPort.disconnect(); } catch (e) {}
        activeStreamPort = null;
      }
      setStreamingUiState(false);
      chatHistory = [];
      chatMessages.innerHTML = welcomeHeroTemplate || `
        <div class="welcome-hero" id="welcome-hero">
          <div class="welcome-orb">✨</div>
          <h2 class="welcome-title">Fresh Conversation</h2>
          <p class="welcome-sub">Highlight any text on the page or press <code>Alt+S</code> to snip diagrams.</p>
        </div>
      `;
      updateStatusIndicators();
    } else {
      webIframe.src = webIframe.src;
    }
  });

  // 6. Settings Modal & Multi-Key Vault Controller
  function generateProfileLabel(providerId) {
    const base = PROVIDER_META[providerId]?.label || 'API Key';
    const existingCount = savedApiProfiles.filter(p => p.provider === providerId).length;
    return existingCount > 0 ? `${base} #${existingCount + 1}` : base;
  }

  function buildProfileFromEditor(requireCredentials = false) {
    flushCurrentProviderDraft();
    const providerId = selectApiProvider ? (PROVIDER_META[selectApiProvider.value] ? selectApiProvider.value : 'gemini') : currentApiProvider;
    const meta = PROVIDER_META[providerId] || PROVIDER_META.gemini;
    const rawName = (inputProfileName?.value || '').trim();

    if (providerId === 'gemini') {
      const apiKey = (inputGeminiKey?.value || '').trim();
      const model = normalizeGeminiModelName(selectGeminiModel ? selectGeminiModel.value : 'auto');
      const thinkingLevel = selectThinkingLevel ? selectThinkingLevel.value : 'LOW';
      if (!apiKey) {
        if (requireCredentials) throw new Error('Please enter a Google Gemini API key first.');
        return null;
      }
      const existing = editingProfileId
        ? savedApiProfiles.find(p => p.id === editingProfileId && p.provider === 'gemini')
        : null;
      return {
        id: existing ? existing.id : `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: rawName || existing?.name || generateProfileLabel('gemini'),
        provider: 'gemini',
        apiKey,
        baseUrl: '',
        model,
        thinkingLevel,
        usageCount: existing?.usageCount || 0,
        lastError: ''
      };
    }

    const apiKey = sanitizeKeyInput(inputProviderApiKey?.value);
    const baseUrl = (inputProviderBaseUrl?.value || meta.baseUrl || '').trim();
    const rawEnteredModel = getSelectedProviderModelValue();
    const model = sanitizeProviderModelInput(providerId, rawEnteredModel, meta.defaultModel || '');
    const isLocal = isLocalUrlString(baseUrl);

    if (!apiKey && !(providerId === 'custom-api' && isLocal)) {
      if (requireCredentials) throw new Error(`Please enter a ${meta.label} API key first.`);
      return null;
    }

    const existing = editingProfileId
      ? savedApiProfiles.find(p => p.id === editingProfileId && p.provider === providerId)
      : null;
    return {
      id: existing ? existing.id : `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: rawName || existing?.name || generateProfileLabel(providerId),
      provider: providerId,
      apiKey,
      baseUrl,
      model,
      thinkingLevel: 'LOW',
      usageCount: existing?.usageCount || 0,
      lastError: ''
    };
  }

  function upsertProfileIntoList(profile) {
    const idx = savedApiProfiles.findIndex(p => p.id === profile.id);
    if (idx !== -1) {
      savedApiProfiles[idx] = profile;
    } else {
      savedApiProfiles.push(profile);
    }
    editingProfileId = profile.id;
  }

  function openSettingsModal() {
    draftProviderConfigs = JSON.parse(JSON.stringify(savedProviderConfigs || {}));
    const target = savedApiProfiles.find(p => p.id === activeProfileId) || savedApiProfiles[0] || null;
    if (target) {
      loadProfileIntoEditor(target);
    } else {
      editingProfileId = null;
      if (inputProfileName) inputProfileName.value = '';
      renderProviderSettingsSection(currentApiProvider);
      renderKeyVaultList();
    }
    settingsModal.classList.add('active');
  }

  if (btnNewApiProfile) {
    btnNewApiProfile.addEventListener('click', () => {
      editingProfileId = null;
      draftProviderConfigs = {};
      if (inputProfileName) inputProfileName.value = '';
      const nextDefaultProv = selectApiProvider ? selectApiProvider.value : 'nvidia';
      if (inputGeminiKey) inputGeminiKey.value = '';
      renderProviderSettingsSection(nextDefaultProv);
      renderKeyVaultList();
      if (inputProfileName) inputProfileName.focus();
      showToast('Enter label, choose API source, paste key, and Save!');
    });
  }

  if (btnSaveProfileVault) {
    btnSaveProfileVault.addEventListener('click', async () => {
      try {
        const profile = buildProfileFromEditor(true);
        upsertProfileIntoList(profile);
        if (!activeProfileId || activeProfileId === profile.id) {
          activeProfileId = profile.id;
        }
        await chrome.storage.local.set({ apiProfiles: savedApiProfiles, activeProfileId });
        if (activeProfileId === profile.id) {
          await activateApiProfile(profile.id);
        } else {
          renderKeyVaultList();
          renderProfileQuickSwitcher();
        }
        if (inputProfileName) inputProfileName.value = profile.name;
        showToast(`Saved "${profile.name}" to Key Vault!`);
      } catch (err) {
        showToast(`⚠️ ${err.message}`);
      }
    });
  }

  btnSettings.addEventListener('click', openSettingsModal);

  btnCloseSettings.addEventListener('click', () => {
    settingsModal.classList.remove('active');
  });

  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      settingsModal.classList.remove('active');
    }
  });

  btnToggleKey.addEventListener('click', () => {
    inputGeminiKey.type = inputGeminiKey.type === 'password' ? 'text' : 'password';
  });

  if (btnToggleProviderKey && inputProviderApiKey) {
    btnToggleProviderKey.addEventListener('click', () => {
      inputProviderApiKey.type = inputProviderApiKey.type === 'password' ? 'text' : 'password';
    });
  }

  if (btnTestProviderKey) {
    btnTestProviderKey.addEventListener('click', () => {
      const providerId = selectApiProvider ? selectApiProvider.value : editingProviderId;
      const meta = PROVIDER_META[providerId] || PROVIDER_META['custom-api'];
      const apiKey = sanitizeKeyInput(inputProviderApiKey?.value);
      if (inputProviderApiKey && inputProviderApiKey.value !== apiKey) {
        inputProviderApiKey.value = apiKey;
      }
      const baseUrl = (inputProviderBaseUrl?.value || meta.baseUrl || '').trim();
      const rawModel = getSelectedProviderModelValue();
      const isBadModel = isInvalidOrRetiredProviderModel(providerId, rawModel);
      if (isBadModel) {
        populateCustomProviderModels(providerId, draftProviderConfigs[providerId]?.discoveredModels || [], meta.defaultModel || '');
      }
      const model = isBadModel ? '' : rawModel;
      const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)/i.test(baseUrl);

      if (!apiKey && !(providerId === 'custom-api' && isLocal)) {
        if (providerKeyStatus) {
          providerKeyStatus.style.display = 'block';
          providerKeyStatus.style.color = '#f87171';
          providerKeyStatus.textContent = `⚠️ Please enter a ${meta.label} API key first.`;
        }
        return;
      }

      if (providerId === 'nvidia' && !/^nvapi-/i.test(apiKey)) {
        if (providerKeyStatus) {
          providerKeyStatus.style.display = 'block';
          providerKeyStatus.style.color = '#f87171';
          providerKeyStatus.textContent = `⚠️ NVIDIA secret keys start with "nvapi-...". "${apiKey}" looks like the key name on build.nvidia.com — copy the actual nvapi-... token.`;
        }
        return;
      }

      btnTestProviderKey.disabled = true;
      btnTestProviderKey.textContent = '...';
      if (providerKeyStatus) {
        providerKeyStatus.style.display = 'block';
        providerKeyStatus.style.color = '#a5b4fc';
        providerKeyStatus.textContent = `Testing ${meta.label} connection & fetching models...`;
      }

      chrome.runtime.sendMessage(
        { type: 'TEST_PROVIDER_KEY', provider: providerId, apiKey, baseUrl, model, skipGlobalSave: Boolean(editingProfileId && editingProfileId !== activeProfileId) },
        (res) => {
          btnTestProviderKey.disabled = false;
          btnTestProviderKey.textContent = '🔍 Test';

          if (chrome.runtime.lastError) {
            if (providerKeyStatus) {
              providerKeyStatus.style.color = '#f87171';
              providerKeyStatus.textContent = `⚠️ ${chrome.runtime.lastError.message}`;
            }
            return;
          }

          if (res && res.success) {
            const latencyLabel = res.latencyMs ? ` (${res.latencyMs}ms)` : '';
            const countLabel = Array.isArray(res.models) && res.models.length > 0 ? ` • ${res.models.length} models unlocked` : '';
            if (providerKeyStatus) {
              providerKeyStatus.style.color = '#34d399';
              providerKeyStatus.textContent = `✅ Verified ${meta.label}! Active model: ${res.verifiedModel}${latencyLabel}${countLabel}`;
            }
            if (res.baseUrl && inputProviderBaseUrl) inputProviderBaseUrl.value = res.baseUrl;
            const prevDraft = draftProviderConfigs[providerId] || {};
            draftProviderConfigs[providerId] = {
              ...prevDraft,
              apiKey,
              baseUrl: res.baseUrl || baseUrl,
              model: res.verifiedModel || model,
              discoveredModels: res.models || []
            };
            savedProviderConfigs[providerId] = draftProviderConfigs[providerId];
            populateCustomProviderModels(providerId, res.models, res.verifiedModel || model);
          } else {
            if (Array.isArray(res?.models) && res.models.length > 0) {
              const prevDraft = draftProviderConfigs[providerId] || {};
              draftProviderConfigs[providerId] = {
                ...prevDraft,
                apiKey,
                baseUrl,
                discoveredModels: res.models
              };
              populateCustomProviderModels(providerId, res.models, res.models[0]);
            }
            if (providerKeyStatus) {
              providerKeyStatus.style.color = '#f87171';
              providerKeyStatus.textContent = `⚠️ ${(res && res.error) || `Could not verify ${meta.label} connection.`}`;
            }
          }
        }
      );
    });
  }

  // Test Gemini Key, Verify Live Generation & Auto-Discover Models
  btnTestKey.addEventListener('click', () => {
    const key = inputGeminiKey.value.trim();
    if (!key) {
      geminiKeyStatus.style.display = 'block';
      geminiKeyStatus.style.color = '#f87171';
      geminiKeyStatus.textContent = '⚠️ Please enter an API key first.';
      return;
    }

    btnTestKey.disabled = true;
    btnTestKey.textContent = '...';
    geminiKeyStatus.style.display = 'block';
    geminiKeyStatus.style.color = '#a5b4fc';
    geminiKeyStatus.textContent = 'Testing key & running live probe...';

    chrome.runtime.sendMessage({ type: 'TEST_GEMINI_KEY', key, skipGlobalSave: Boolean(editingProfileId && editingProfileId !== activeProfileId) }, (res) => {
      btnTestKey.disabled = false;
      btnTestKey.textContent = '🔍 Test';

      if (chrome.runtime.lastError) {
        geminiKeyStatus.style.color = '#f87171';
        geminiKeyStatus.textContent = `⚠️ ${chrome.runtime.lastError.message}`;
        return;
      }

      if (res && res.success && res.models && res.models.length > 0) {
        geminiKeyStatus.style.color = '#34d399';
        const latencyLabel = res.latencyMs ? ` (${res.latencyMs}ms)` : '';
        geminiKeyStatus.textContent = `✅ Verified! Active model: ${res.verifiedModel}${latencyLabel} • ${res.models.length} models unlocked.`;

        if (currentApiProvider === 'gemini') {
          currentHasApiKey = true;
          currentActiveModelName = res.verifiedModel || currentActiveModelName;
          updateStatusIndicators();
        }

        const currentVal = selectGeminiModel ? selectGeminiModel.value : 'auto';
        populateModelOptions(res.models, currentVal || 'auto');
      } else {
        geminiKeyStatus.style.color = '#f87171';
        geminiKeyStatus.textContent = `⚠️ ${(res && res.error) || 'Could not verify API key.'}`;
      }
    });
  });

  btnSaveSettings.addEventListener('click', async () => {
    const profile = buildProfileFromEditor(false);
    let activeApiProvider = selectApiProvider ? (PROVIDER_META[selectApiProvider.value] ? selectApiProvider.value : 'gemini') : currentApiProvider;

    if (profile) {
      upsertProfileIntoList(profile);
      activeProfileId = profile.id;
      activeApiProvider = profile.provider;
    }

    const geminiApiKey = (profile?.provider === 'gemini' ? profile.apiKey : inputGeminiKey.value.trim());
    const rawModel = selectGeminiModel ? selectGeminiModel.value : 'auto';
    const geminiModel = normalizeGeminiModelName(profile?.provider === 'gemini' ? profile.model : rawModel);
    const thinkingLevel = selectThinkingLevel ? selectThinkingLevel.value : 'LOW';
    const targetLanguage = selectTargetLanguage ? selectTargetLanguage.value : 'English';
    const uiTheme = normalizeUiTheme(selectUiTheme ? selectUiTheme.value : currentUiTheme);
    const customEndpoint = inputCustomUrl.value.trim();
    const defaultEngine = selectDefaultEngine.value;

    savedProviderConfigs = JSON.parse(JSON.stringify(draftProviderConfigs || {}));
    if (profile && profile.provider !== 'gemini') {
      savedProviderConfigs[profile.provider] = {
        ...(savedProviderConfigs[profile.provider] || {}),
        apiKey: profile.apiKey,
        baseUrl: profile.baseUrl,
        model: profile.model
      };
    }

    if (customEndpoint) {
      APP_URLS.custom = customEndpoint;
    }

    await chrome.storage.local.remove(['workingGeminiModel']);

    await chrome.storage.local.set({
      apiProfiles: savedApiProfiles,
      activeProfileId,
      activeApiProvider,
      providerConfigs: savedProviderConfigs,
      geminiApiKey,
      geminiModel,
      thinkingLevel,
      targetLanguage,
      uiTheme,
      uiThemeVersion: CURRENT_THEME_VERSION,
      customEndpoint,
      defaultEngine
    });

    applyUiTheme(uiTheme);
    syncActiveProviderTelemetry({
      apiProfiles: savedApiProfiles,
      activeProfileId,
      activeApiProvider,
      providerConfigs: savedProviderConfigs,
      geminiApiKey,
      geminiModel
    });
    updateStatusIndicators();
    renderKeyVaultList();
    renderProfileQuickSwitcher();

    settingsModal.classList.remove('active');
    const activeLabel = profile?.name || PROVIDER_META[activeApiProvider]?.label || 'AI';
    showToast(`Active Fast AI: ${activeLabel}`);
  });

  // 7. Toast helper
  function showToast(text) {
    sideToast.textContent = text;
    sideToast.classList.add('show');
    setTimeout(() => sideToast.classList.remove('show'), 2400);
  }

  // 8. Listen for new context broadcasts from background/content
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'CONTEXT_UPDATED' && message.data) {
      if (message.data.actionId && message.data.actionId === lastHandledActionId) return;
      if (message.data.text) updateContextDisplay(message.data.text);
    }
    if (message.type === 'SELECTION_CHANGED' && message.text) {
      updateContextDisplay(message.text);
    }
    if (message.type === 'OPEN_SETTINGS') {
      openSettingsModal();
    }
    if (message.type === 'OPEN_PDF_CROP_MODAL' && message.payload) {
      chrome.storage.local.remove('pendingPdfCrop');
      openPdfCropModal(message.payload);
    }
    if (message.type === 'TRIGGER_PAGE_TLDR') {
      setTimeout(() => {
        if (btnTldrPage) btnTldrPage.click();
      }, 350);
    }
    if (message.type === 'TRIGGER_EXPLAIN_IN_PANEL' && message.text) {
      updateContextDisplay(message.text);
      switchEngine('fast-ai');
      const prompt = `Please provide a crystal-clear, structured explanation of the following excerpt.\n\nStructure your answer as:\n### 💡 Plain-English Summary\n1 to 2 clear, accessible sentences anyone can understand.\n\n### 🔍 Key Concepts & Takeaways\n• 2 to 3 bullet points breaking down what it means and how it works.\n\nExcerpt:\n"""\n${message.text}\n"""`;
      sendMessage(prompt, false, `⚡ Quick Explanation of selected excerpt`, false, null, false, '');
    }
    if (message.type === 'TRIGGER_TRANSLATE_IN_PANEL' && message.text) {
      updateContextDisplay(message.text);
      switchEngine('fast-ai');
      const targetLang = selectTargetLanguage ? selectTargetLanguage.value : 'English';
      sendMessage('', false, `🌐 Translation to ${targetLang}`, false, null, true);
    }
    if (message.type === 'FOCUS_CUSTOM_PROMPT') {
      if (message.text) updateContextDisplay(message.text);
      if (activeEngine === 'fast-ai') {
        if (chatInput) {
          chatInput.focus();
          chatInput.placeholder = 'Type custom prompt for selection (e.g. "Write working Python code")...';
          chatInput.classList.add('input-highlight-pulse');
          setTimeout(() => chatInput.classList.remove('input-highlight-pulse'), 1500);
        }
      } else {
        showContextCustomPromptBox();
      }
    }
    if (message.type === 'SNIP_READY_FOR_CROP' && message.payload) {
      handleNewSnipPayload(message.payload);
    }
  });

  // Delegated Chat Message Actions (Copy Code, Copy Full Answer, Retry, Open Settings)
  chatMessages.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('.monocle-code-copy-btn');
    if (copyBtn) {
      e.stopPropagation();
      const encoded = copyBtn.getAttribute('data-code');
      const code = encoded ? decodeURIComponent(encoded) : (copyBtn.closest('.monocle-code-block')?.querySelector('code')?.innerText || '');
      navigator.clipboard.writeText(code).then(() => {
        copyBtn.textContent = '✓ Copied!';
        copyBtn.style.color = '#34d399';
        setTimeout(() => {
          copyBtn.textContent = '📋 Copy';
          copyBtn.style.color = '';
        }, 2000);
      });
      return;
    }

    const copyAnswerBtn = e.target.closest('.msg-copy-answer-btn');
    if (copyAnswerBtn) {
      e.stopPropagation();
      const msgContent = copyAnswerBtn.closest('.msg-content');
      const raw = msgContent?.dataset?.rawAnswer || msgContent?.innerText || '';
      navigator.clipboard.writeText(raw).then(() => {
        copyAnswerBtn.textContent = '✓ Copied!';
        setTimeout(() => { copyAnswerBtn.textContent = '📋 Copy Answer'; }, 1800);
      });
      return;
    }

    if (e.target.closest('.msg-open-settings-btn')) {
      e.stopPropagation();
      openSettingsModal();
      return;
    }

    if (e.target.closest('.msg-retry-btn')) {
      e.stopPropagation();
      if (lastRequestArgs) {
        const a = lastRequestArgs;
        sendMessage(a.promptText, a.isPageSummary, a.displaySnippet, a.isVision, a.base64Image, a.isTranslation, a.overrideContextText);
      }
    }
  });

  // 9. Listen for local storage updates in real time
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.currentContext) {
      const nextText = changes.currentContext.newValue?.text;
      const oldText = changes.currentContext.oldValue?.text;
      if (typeof nextText === 'string' && nextText !== oldText) {
        updateContextDisplay(nextText);
      }
    }
    if (area === 'local' && changes.lastSnipPayload) {
      if (changes.lastSnipPayload.newValue) {
        handleNewSnipPayload(changes.lastSnipPayload.newValue);
      }
    }
    if (area === 'local' && changes.uiTheme?.newValue) {
      applyUiTheme(changes.uiTheme.newValue);
    }
    if (area === 'local' && (changes.apiProfiles || changes.activeProfileId || changes.activeApiProvider || changes.providerConfigs || changes.workingGeminiModel || changes.geminiModel || changes.geminiApiKey)) {
      if (Array.isArray(changes.apiProfiles?.newValue)) {
        savedApiProfiles = changes.apiProfiles.newValue.map(p => ({ ...p }));
      }
      if (typeof changes.activeProfileId?.newValue === 'string') {
        activeProfileId = changes.activeProfileId.newValue;
      }
      if (changes.providerConfigs?.newValue && typeof changes.providerConfigs.newValue === 'object') {
        savedProviderConfigs = JSON.parse(JSON.stringify(changes.providerConfigs.newValue));
      }
      chrome.storage.local.get(['apiProfiles', 'activeProfileId', 'activeApiProvider', 'providerConfigs', 'geminiApiKey', 'geminiModel', 'workingGeminiModel'], (latest) => {
        if (Array.isArray(latest?.apiProfiles)) savedApiProfiles = latest.apiProfiles.map(p => ({ ...p }));
        if (latest?.activeProfileId !== undefined) activeProfileId = latest.activeProfileId;
        syncActiveProviderTelemetry(latest);
        updateStatusIndicators();
        if (profileSwitcherPopover?.classList.contains('open')) renderProfileQuickSwitcher();
        if (settingsModal?.classList.contains('active')) renderKeyVaultList();
      });
    }
  });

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
      .replace(/^#### (.*$)/gim, '<h5 style="margin: 6px 0 3px 0; color: var(--text-secondary); font-weight: 600;">$1</h5>')
      .replace(/^### (.*$)/gim, '<h4 style="margin: 8px 0 4px 0; color: var(--accent-iris); font-weight: 700;">$1</h4>')
      .replace(/^## (.*$)/gim, '<h3 style="margin: 10px 0 6px 0; color: var(--text-primary); font-weight: 700;">$1</h3>')
      .replace(/^# (.*$)/gim, '<h3 style="margin: 10px 0 6px 0; color: var(--text-primary); font-weight: 800;">$1</h3>')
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
});
