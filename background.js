// Monocle Background Service Worker (Manifest V3)

// Enable opening side panel on extension icon click
chrome.sidePanel
  ?.setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.log('Panel behavior notice:', err));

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

const DEFAULT_GEMINI_CANDIDATES = [
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview'
];

// Auto-migrate stale or invalid model identifiers while keeping 'auto' and real model names intact
function migrateDeprecatedModels() {
  chrome.storage.local.get(['geminiModel', 'workingGeminiModel'], (data) => {
    const updates = {};
    if (data.geminiModel && RETIRED_OR_INVALID_MODELS.has(normalizeGeminiModelName(data.geminiModel, true))) {
      updates.geminiModel = 'auto';
    }
    if (data.workingGeminiModel && RETIRED_OR_INVALID_MODELS.has(normalizeGeminiModelName(data.workingGeminiModel, true))) {
      updates.workingGeminiModel = '';
    }
    if (!data.geminiModel) {
      updates.geminiModel = 'auto';
    }
    if (Object.keys(updates).length > 0) {
      chrome.storage.local.set(updates);
    }
  });
}

function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'monocle_explain_selection',
      title: '⚡ Monocle: Quick Explain "%s"',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'monocle_custom_prompt',
      title: '✨ Monocle: Custom Prompt with Selection...',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'monocle_translate_selection',
      title: '🌐 Monocle: Translate "%s"',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'monocle_send_to_sidepanel',
      title: '💬 Monocle: Open in Side Panel',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'monocle_summarize_page',
      title: '📄 Monocle: 30s TL;DR of Page',
      contexts: ['page']
    });
    chrome.contextMenus.create({
      id: 'monocle_snip_diagram',
      title: '📸 Monocle: Snip Diagram / Formula (Alt+S)',
      contexts: ['page', 'image']
    });
  });
}

migrateDeprecatedModels();
chrome.runtime.onInstalled.addListener(() => {
  migrateDeprecatedModels();
  setupContextMenus();
});
chrome.runtime.onStartup?.addListener(migrateDeprecatedModels);

// Safe broadcast to sidepanel / extension views
function safeBroadcast(message) {
  try {
    chrome.runtime.sendMessage(message, () => {
      void chrome.runtime.lastError;
    });
  } catch (e) {}
}

// Helper: Clean tab title for documents, PDFs, and local files
function getCleanTabTitle(tab) {
  if (!tab) return 'Document';
  if (tab.title && !tab.title.startsWith('file:///')) return tab.title;
  if (tab.url) {
    try {
      const pathname = new URL(tab.url).pathname;
      const filename = pathname.split('/').filter(Boolean).pop();
      if (filename) return decodeURIComponent(filename);
    } catch (e) {}
  }
  return tab.title || 'Document';
}

// Helper: Start snipping in page, or fall back to capturing tab & opening in-panel cropper (for PDFs/restricted tabs)
async function triggerSnipForTab(tab) {
  if (!tab || !tab.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'START_SNIP' });
  } catch (err) {
    // Native PDF viewer or restricted page where content script cannot overlay
    try {
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId || null, { format: 'png' });
      if (!dataUrl) return;
      const pdfCropPayload = {
        dataUrl,
        title: getCleanTabTitle(tab),
        url: tab.url || '',
        timestamp: Date.now()
      };
      await chrome.storage.local.set({ pendingPdfCrop: pdfCropPayload });
      await openSidePanelSafe(tab.id);
      setTimeout(() => {
        safeBroadcast({ type: 'OPEN_PDF_CROP_MODAL', payload: pdfCropPayload });
      }, 350);
    } catch (capErr) {
      console.warn('PDF/restricted snip capture failed:', capErr);
    }
  }
}

// Keyboard Command Listener (Alt + S)
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'snip_diagram') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) await triggerSnipForTab(tab);
  }
});

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) return;
  const selectedText = (info.selectionText || '').trim();
  const cleanTitle = getCleanTabTitle(tab);

  if (info.menuItemId === 'monocle_explain_selection' || info.menuItemId === 'omni_explain_selection') {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'TRIGGER_QUICK_EXPLAIN',
        text: selectedText
      });
    } catch (err) {
      await saveContextAndOpenPanel(tab.id, selectedText, cleanTitle, tab.url, 'EXPLAIN');
      safeBroadcast({ type: 'TRIGGER_EXPLAIN_IN_PANEL', text: selectedText });
    }
  } else if (info.menuItemId === 'monocle_custom_prompt') {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'OPEN_CUSTOM_PROMPT',
        text: selectedText
      });
    } catch (err) {
      await saveContextAndOpenPanel(tab.id, selectedText, cleanTitle, tab.url, 'CUSTOM_PROMPT');
      safeBroadcast({ type: 'FOCUS_CUSTOM_PROMPT', text: selectedText });
    }
  } else if (info.menuItemId === 'monocle_translate_selection') {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'TRIGGER_QUICK_TRANSLATE',
        text: selectedText
      });
    } catch (err) {
      await saveContextAndOpenPanel(tab.id, selectedText, cleanTitle, tab.url, 'TRANSLATE');
      safeBroadcast({ type: 'TRIGGER_TRANSLATE_IN_PANEL', text: selectedText });
    }
  } else if (info.menuItemId === 'monocle_send_to_sidepanel' || info.menuItemId === 'omni_send_to_sidepanel') {
    await saveContextAndOpenPanel(tab.id, selectedText, cleanTitle, tab.url);
  } else if (info.menuItemId === 'monocle_summarize_page' || info.menuItemId === 'omni_summarize_page') {
    await saveContextAndOpenPanel(tab.id, selectedText, cleanTitle, tab.url, 'TLDR');
    safeBroadcast({ type: 'TRIGGER_PAGE_TLDR' });
  } else if (info.menuItemId === 'monocle_snip_diagram' || info.menuItemId === 'omni_snip_diagram') {
    await triggerSnipForTab(tab);
  }
});

async function openSidePanelSafe(tabId) {
  try {
    await chrome.sidePanel.open({ tabId });
    return true;
  } catch (err) {
    try {
      const win = await chrome.windows.getCurrent();
      if (win?.id) {
        await chrome.sidePanel.open({ windowId: win.id });
        return true;
      }
    } catch (e2) {}
    return false;
  }
}

// Helper: Save context and open side panel
async function saveContextAndOpenPanel(tabId, text, title, url, pendingAction = null, preserveExistingText = false) {
  const cleanTitle = getCleanTabTitle({ title, url });
  let finalText = (text || '').trim();

  if (preserveExistingText && !finalText) {
    const existing = await chrome.storage.local.get(['currentContext']);
    finalText = existing.currentContext?.text || '';
  }

  const contextData = {
    text: finalText,
    title: cleanTitle,
    url: url || '',
    timestamp: Date.now(),
    actionId: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    pendingAction
  };

  await chrome.storage.local.set({ currentContext: contextData });
  const opened = await openSidePanelSafe(tabId);

  safeBroadcast({
    type: 'CONTEXT_UPDATED',
    data: contextData
  });

  return opened;
}

// Runtime Message Listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_SIDE_PANEL_WITH_TEXT') {
    const tabId = sender.tab ? sender.tab.id : null;
    if (tabId) {
      saveContextAndOpenPanel(tabId, message.text, sender.tab.title, sender.tab.url)
        .then((opened) => sendResponse({ success: opened }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;
    }
  }

  if (message.type === 'OPEN_SIDE_PANEL_SETTINGS') {
    const handleOpenSettings = async () => {
      let tabId = sender.tab ? sender.tab.id : null;
      if (!tabId) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        tabId = tab?.id;
      }
      if (tabId) {
        const opened = await saveContextAndOpenPanel(tabId, message.text || '', sender.tab?.title, sender.tab?.url, 'OPEN_SETTINGS', true);
        setTimeout(() => safeBroadcast({ type: 'OPEN_SETTINGS' }), 250);
        return opened;
      }
      safeBroadcast({ type: 'OPEN_SETTINGS' });
      return false;
    };
    handleOpenSettings()
      .then((opened) => sendResponse({ success: opened }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'SELECTION_CHANGED') {
    const contextData = {
      text: (message.text || '').trim(),
      title: message.title || (sender.tab ? getCleanTabTitle(sender.tab) : 'Web Page'),
      url: message.url || (sender.tab ? sender.tab.url : ''),
      timestamp: Date.now()
    };
    chrome.storage.local.set({ currentContext: contextData });
    safeBroadcast({ type: 'CONTEXT_UPDATED', data: contextData });
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'START_SNIP_REQUEST') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab) return triggerSnipForTab(tab);
    }).then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'PROCESS_SNIP_AREA') {
    const tabId = sender.tab ? sender.tab.id : null;
    chrome.tabs.captureVisibleTab(sender.tab?.windowId || null, { format: 'png' }, async (dataUrl) => {
      if (chrome.runtime.lastError || !dataUrl) {
        console.error('Failed to capture screen:', chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError?.message || 'Screen capture failed' });
        return;
      }
      const snipPayload = {
        dataUrl,
        area: message.area,
        title: getCleanTabTitle(sender.tab) || 'Diagram',
        url: sender.tab?.url || '',
        timestamp: Date.now()
      };
      await chrome.storage.local.set({ lastSnipPayload: snipPayload });
      if (tabId) {
        await saveContextAndOpenPanel(tabId, '', sender.tab.title, sender.tab.url, null, true);
      }
      setTimeout(() => {
        safeBroadcast({ type: 'SNIP_READY_FOR_CROP', payload: snipPayload });
      }, 300);
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'FETCH_GEMINI_VISION') {
    handleGeminiVision(message.prompt, message.base64Image)
      .then((result) => sendResponse({ success: true, text: result }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'FETCH_GEMINI_EXPLANATION') {
    handleGeminiExplanation(message.prompt, message.text, message.history)
      .then((result) => sendResponse({ success: true, text: result }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'TEST_GEMINI_KEY') {
    testGeminiKey(message.key, { skipGlobalSave: Boolean(message.skipGlobalSave) })
      .then((res) => sendResponse({ success: true, ...res }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'TEST_PROVIDER_KEY') {
    testProviderConnection(message)
      .then((res) => sendResponse({ success: true, ...res }))
      .catch((err) => sendResponse({
        success: false,
        error: err.message,
        models: Array.isArray(err.discoveredModels) ? err.discoveredModels : []
      }));
    return true;
  }

  if (message.type === 'CHECK_FILE_ACCESS') {
    chrome.extension.isAllowedFileSchemeAccess((isAllowed) => {
      sendResponse({ isAllowed: !!isAllowed });
    });
    return true;
  }

  if (message.type === 'PING') {
    sendResponse({ status: 'ready' });
  }
});

// Multilingual Translation Prompt Formatter
function buildTranslationPrompt(text, targetLang) {
  const language = targetLang && targetLang !== 'auto' ? targetLang : 'English';
  return `You are a professional multilingual translator and language reading companion.
Translate the following excerpt into ${language} with high precision, natural fluency, and idiomatic nuance:

Excerpt:
"""
${text}
"""

Format your response cleanly in structured markdown as follows:
### 🌐 Translation (${language})
[Provide the fluent, natural translation here]

### 🔍 Key Vocabulary & Nuance Notes
• **[Key Term 1 in original]** → **[Translation]**: [1-sentence contextual meaning, nuance, or technical definition]
• **[Key Term 2 in original]** → **[Translation]**: [1-sentence contextual meaning, nuance, or technical definition]
(List up to 3 notable keywords, idioms, or technical jargon from the excerpt. If the text is short or simple, summarize key message in 1 sentence)`;
}

// Long-lived Port Listener for Real-Time SSE Token Streaming
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'monocle-stream') {
    const abortController = new AbortController();
    let portAlive = true;

    // Periodic heartbeat keeps MV3 service worker awake while waiting for API responses
    const keepaliveInterval = setInterval(() => {
      if (!portAlive) return;
      try {
        port.postMessage({ type: 'PING' });
      } catch (e) {
        portAlive = false;
      }
    }, 15000);

    port.onDisconnect.addListener(() => {
      portAlive = false;
      clearInterval(keepaliveInterval);
      abortController.abort();
    });

    port.onMessage.addListener(async (message) => {
      if (message.type === 'START_STREAM') {
        try {
          await handleStreamingRequest(
            message,
            (chunk) => {
              if (!portAlive) return;
              try {
                port.postMessage({ type: 'CHUNK', text: chunk });
              } catch (e) {}
            },
            abortController.signal
          );
          if (portAlive) {
            try {
              port.postMessage({ type: 'DONE' });
            } catch (e) {}
          }
        } catch (err) {
          if (portAlive && !abortController.signal.aborted) {
            try {
              port.postMessage({ type: 'ERROR', error: err.message || 'Stream connection error' });
            } catch (e) {}
          }
        } finally {
          clearInterval(keepaliveInterval);
        }
      }
    });
  }
});

// Central streaming dispatcher
async function handleStreamingRequest(request, onChunk, signal) {
  const storage = await chrome.storage.local.get([
    'activeProfileId',
    'apiProfiles',
    'activeApiProvider',
    'providerConfigs',
    'geminiApiKey',
    'geminiModel',
    'thinkingLevel',
    'targetLanguage',
    'customEndpoint',
    'lastEngine',
    'defaultEngine',
    'selectedEngine'
  ]);

  const {
    geminiModel,
    thinkingLevel,
    targetLanguage,
    customEndpoint,
    lastEngine,
    defaultEngine,
    selectedEngine
  } = storage;

  const activeTargetLang = request.targetLanguage || targetLanguage || 'English';
  const providerCfg = getActiveProviderConfig(storage);
  const activeThinking = (providerCfg.thinkingLevel || thinkingLevel || 'LOW').toUpperCase();

  // Build normalized prompt text for both single-turn and multi-turn providers
  let fullPrompt = '';
  let imageDataUrl = null;
  let cleanBase64 = null;
  let mimeType = 'image/png';

  if (request.isVision && request.base64Image) {
    imageDataUrl = request.base64Image.startsWith('data:')
      ? request.base64Image
      : `data:image/png;base64,${request.base64Image}`;
    const mimeMatch = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
    if (mimeMatch) mimeType = mimeMatch[1];
    cleanBase64 = imageDataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    fullPrompt =
      request.prompt ||
      'Analyze this technical diagram, chart, or mathematical formula. Break down its components, flow, meaning, and key concepts in clear, structured markdown:';
  } else if (request.isTranslation) {
    fullPrompt = buildTranslationPrompt(request.text || '', activeTargetLang);
  } else if (request.prompt && request.text) {
    fullPrompt = request.prompt.includes(request.text)
      ? request.prompt
      : `${request.prompt}\n\nSelected text:\n"""\n${request.text}\n"""`;
  } else {
    fullPrompt = request.prompt || request.text || '';
  }

  // Route to third-party or custom API provider when selected
  if (providerCfg.providerId !== 'gemini') {
    assertProviderReady(providerCfg);
    try {
      const ok = providerCfg.protocol === 'anthropic'
        ? await executeAnthropicStream(providerCfg, {
            promptText: fullPrompt,
            history: request.isVision ? [] : request.history,
            cleanBase64,
            mimeType,
            onChunk,
            signal
          })
        : await executeOpenAICompatStream(providerCfg, {
            promptText: fullPrompt,
            history: request.isVision ? [] : request.history,
            imageDataUrl,
            onChunk,
            signal
          });
      recordProfileUsage(providerCfg.profileId, null);
      return ok;
    } catch (provErr) {
      recordProfileUsage(providerCfg.profileId, provErr);
      throw provErr;
    }
  }

  const activeGeminiKey = (providerCfg.apiKey || '').trim();
  const activeGeminiModel = providerCfg.model || geminiModel || 'auto';

  // 1. Gemini Vision Streaming
  if (request.isVision && cleanBase64) {
    if (!activeGeminiKey) {
      throw new Error('Please enter an API key (Google Gemini, NVIDIA, OpenAI, Claude, or Custom API) in ⚙️ Settings to analyze diagrams and formulas.');
    }
    const visionContents = [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: cleanBase64 } },
          { text: fullPrompt }
        ]
      }
    ];
    try {
      const ok = await executeGeminiStream(activeGeminiKey, {
        contents: visionContents,
        promptText: fullPrompt,
        imageBase64: cleanBase64,
        preferredModel: activeGeminiModel,
        thinkingLevel: activeThinking,
        onChunk,
        signal
      });
      recordProfileUsage(providerCfg.profileId, null);
      return ok;
    } catch (gemErr) {
      recordProfileUsage(providerCfg.profileId, gemErr);
      throw gemErr;
    }
  }

  // 2. Build Gemini multi-turn contents array if history is supplied
  const contents = [];
  if (Array.isArray(request.history) && request.history.length > 0) {
    for (const turn of request.history.slice(-8)) {
      if (turn && turn.text && (turn.role === 'user' || turn.role === 'model')) {
        contents.push({
          role: turn.role,
          parts: [{ text: turn.text }]
        });
      }
    }
  }
  contents.push({
    role: 'user',
    parts: [{ text: fullPrompt }]
  });

  // Format prompt with history text fallback for single-input APIs
  let promptWithHistory = fullPrompt;
  if (Array.isArray(request.history) && request.history.length > 0) {
    const histLines = request.history
      .slice(-6)
      .filter(t => t && t.text)
      .map(t => `${t.role === 'model' ? 'Assistant' : 'User'}: ${t.text}`)
      .join('\n\n');
    if (histLines) {
      promptWithHistory = `Previous conversation:\n${histLines}\n\nCurrent request:\n${fullPrompt}`;
    }
  }

  // 3. Call Google Gemini API if configured
  if (activeGeminiKey) {
    try {
      const ok = await executeGeminiStream(activeGeminiKey, {
        contents,
        promptText: promptWithHistory,
        imageBase64: null,
        preferredModel: activeGeminiModel,
        thinkingLevel: activeThinking,
        onChunk,
        signal
      });
      recordProfileUsage(providerCfg.profileId, null);
      return ok;
    } catch (gemErr) {
      recordProfileUsage(providerCfg.profileId, gemErr);
      throw gemErr;
    }
  }

  // 4. Legacy custom HTTP endpoint fallback (Ollama / local server URL in Web Custom App field)
  const isCustomPreferred =
    customEndpoint &&
    customEndpoint.trim() &&
    (selectedEngine === 'custom' || lastEngine === 'custom' || defaultEngine === 'custom' || customEndpoint.includes(':11434') || customEndpoint.includes('/v1/chat/completions') || customEndpoint.includes('/api/'));

  if (isCustomPreferred) {
    const text = await callCustomEndpoint(customEndpoint.trim(), fullPrompt, request.text || '', signal);
    onChunk(text);
    return;
  }

  // 5. Fallback smart preview when no API key is configured yet
  await streamSimulatedFallback(request.text || '', request.isTranslation ? `Translation to ${activeTargetLang}` : request.prompt, onChunk, signal);
}

// Simulated fallback typing animation when no API key is present
async function streamSimulatedFallback(text, prompt, onChunk, signal) {
  const preview = generateQuickSmartAnalysis(text, prompt);
  const words = preview.split(/(\s+)/);
  for (const word of words) {
    if (signal?.aborted) break;
    onChunk(word);
    await new Promise((r) => setTimeout(r, 12));
  }
}

// Monocle Developer & Knowledge System Instruction
const MONOCLE_SYSTEM_TEXT = `You are Monocle AI, an expert AI reading companion and senior software engineer.
Your mission is to provide direct, accurate, high-value answers.

CRITICAL INSTRUCTIONS FOR CODE & PROGRAMMING:
1. When asked for code, programming solutions, implementations, or scripts: ALWAYS provide COMPLETE, fully working, production-ready code.
2. NEVER give hand-wavy pseudocode or placeholders like "// TODO: implement here". Write the actual working code!
3. Format all code inside standard markdown fenced code blocks with the exact language identifier (e.g., \`\`\`python, \`\`\`javascript, \`\`\`typescript, \`\`\`html, \`\`\`css, \`\`\`bash, \`\`\`sql, etc.).
4. Include concise explanations and usage instructions.

CRITICAL INSTRUCTIONS FOR GENERAL QUERIES:
1. Be clear, structured, and insightful using clean markdown (headings, bullet points, bold key terms).
2. Directly fulfill the user's specific request without unnecessary filler.`;

const MONOCLE_SYSTEM_INSTRUCTION = {
  parts: [{ text: MONOCLE_SYSTEM_TEXT }]
};

// Normalize model identifier cleanly WITHOUT corrupting real model names like gemini-3.5-flash-lite or gemini-3-flash-preview
function normalizeGeminiModelName(name, preserveKnownExact = false) {
  if (!name) return 'auto';
  let cleaned = name.trim().toLowerCase().replace(/^models\//, '').replace(/\s+/g, '-');
  if (cleaned === 'auto' || cleaned === 'auto-detect') return 'auto';

  if (!preserveKnownExact) {
    // Only auto-heal definitely non-existent aliases that appeared in older builds
    if (cleaned === 'gemini-3-flash' || cleaned === 'gemini-3.8-pro') {
      return 'gemini-3.8-flash';
    }
    if (RETIRED_OR_INVALID_MODELS.has(cleaned)) {
      return 'gemini-3.8-flash';
    }
  }
  return cleaned;
}

// Extract recommended replacement model from Google error message
function extractRecommendedModel(errMessage) {
  if (!errMessage) return null;
  const match =
    errMessage.match(/use\s+(?:models\/)?([a-zA-Z0-9._-]+)/i) ||
    errMessage.match(/(?:models\/)?([a-zA-Z0-9._-]+).*?(?:recommended|latest)/i);
  if (match && match[1]) {
    const normalized = normalizeGeminiModelName(match[1]);
    return normalized === 'auto' ? null : normalized;
  }
  return null;
}

// Extract visible answer text from generateContent parts (skipping internal thought blocks)
function extractPartsText(parts) {
  if (!Array.isArray(parts)) return '';
  let text = '';
  for (const part of parts) {
    if (!part) continue;
    if (part.thought === true) continue; // Ignore raw model reasoning blocks
    if (typeof part.text === 'string' && part.text.length > 0) {
      text += part.text;
    }
  }
  return text;
}

// Extract visible answer text from Interactions API JSON responses (supports output_text, outputs[], steps[], candidates[])
function extractInteractionsText(data) {
  if (!data || typeof data !== 'object') return '';

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text;
  }

  // Primary Interactions API REST field: outputs[]
  if (Array.isArray(data.outputs) && data.outputs.length > 0) {
    let combined = '';
    for (const out of data.outputs) {
      if (!out) continue;
      if (out.type === 'thought' || out.type === 'thought_summary' || out.type === 'thought_signature') continue;
      if (typeof out.text === 'string') {
        combined += out.text;
      } else if (typeof out.content === 'string') {
        combined += out.content;
      } else if (Array.isArray(out.content)) {
        for (const item of out.content) {
          if (!item) continue;
          if (item.type === 'thought' || item.type === 'thought_summary') continue;
          if (typeof item.text === 'string') combined += item.text;
        }
      }
    }
    if (combined.trim()) return combined;
  }

  // Legacy / revision Interactions API field: steps[]
  if (Array.isArray(data.steps) && data.steps.length > 0) {
    let combined = '';
    for (const step of data.steps) {
      if (!step) continue;
      if (step.type === 'thought' || step.type === 'thought_summary') continue;
      if (Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item && typeof item.text === 'string' && item.type !== 'thought') {
            combined += item.text;
          }
        }
      } else if (typeof step.text === 'string') {
        combined += step.text;
      }
    }
    if (combined.trim()) return combined;
  }

  // Standard fallback
  const candText = extractPartsText(data.candidates?.[0]?.content?.parts);
  if (candText) return candText;

  return '';
}

// Rank discovered Gemini models for free-tier speed & reliability
function rankGeminiModel(name) {
  const l = name.toLowerCase();
  if (l === 'gemini-3.8-flash') return 1000;
  if (l === 'gemini-4-hydrogen') return 950;
  if (l === 'gemini-3.5-flash-lite') return 900;
  if (l === 'gemini-3.5-flash') return 860;
  if (l === 'gemini-3-flash-preview') return 820;
  if (l === 'gemini-4-neon') return 780;
  if (l.includes('3.8') && l.includes('flash')) return 750;
  if (l.includes('flash-lite')) return 700;
  if (l.includes('flash') && !l.includes('1.5') && !l.includes('2.0')) return 650;
  if (l.includes('gemini-4') && !l.includes('carbon')) return 600;
  if (l.includes('gemini-3')) return 550;
  if (l.includes('2.5-flash-lite')) return 500;
  if (l.includes('2.5-flash')) return 450;
  if (l.includes('gemma')) return 200;
  if (l.includes('carbon') || l.includes('pro')) return 150;
  return 100;
}

function isUsableTextChatModel(name) {
  const l = name.toLowerCase();
  return !/(embedding|aqa|imagen|veo|-tts|-audio|-live|-image|computer-use|deep-research|robotics|bison|learnlm|experimental)/.test(l);
}

// Memory + storage cache for live ListModels discovery
let memoryModelCache = null;

function getKeyTag(apiKey) {
  return `${apiKey.length}_${apiKey.slice(-6)}`;
}

async function discoverLiveModels(apiKey, forceRefresh = false) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) return { models: [], version: 'v1beta' };

  const keyTag = getKeyTag(cleanKey);
  const now = Date.now();
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

  if (!forceRefresh) {
    if (memoryModelCache && memoryModelCache.keyTag === keyTag && now - memoryModelCache.timestamp < CACHE_TTL_MS) {
      return memoryModelCache;
    }
    const stored = await chrome.storage.local.get(['discoveredModelsCache']);
    const c = stored.discoveredModelsCache;
    if (c && c.keyTag === keyTag && Array.isArray(c.models) && c.models.length > 0 && now - c.timestamp < CACHE_TTL_MS) {
      memoryModelCache = c;
      return c;
    }
  }

  let lastFetchError = '';
  for (const ver of ['v1beta', 'v1']) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(`https://generativelanguage.googleapis.com/${ver}/models`, {
        method: 'GET',
        headers: { 'x-goog-api-key': cleanKey },
        signal: ctrl.signal
      }).finally(() => clearTimeout(timer));

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = data?.error?.message || `HTTP ${res.status}`;
        lastFetchError = errMsg;
        classifyGeminiHttpError(res.status, errMsg); // throws immediately on invalid key / 403 permission denied
        continue;
      }

      if (data && Array.isArray(data.models)) {
        const usable = data.models
          .filter((m) => {
            const methods = m.supportedGenerationMethods || [];
            const name = (m.name || '').replace(/^models\//, '');
            if (!isUsableTextChatModel(name)) return false;
            return methods.includes('generateContent') || name.includes('gemini-3.8') || name.includes('gemini-4');
          })
          .map((m) => m.name.replace(/^models\//, ''))
          .sort((a, b) => rankGeminiModel(b) - rankGeminiModel(a));

        const unique = [...new Set(usable)];
        if (unique.length > 0) {
          const result = { models: unique, version: ver, keyTag, timestamp: Date.now() };
          memoryModelCache = result;
          chrome.storage.local.set({ discoveredModelsCache: result });
          return result;
        }
      }
    } catch (e) {
      if (e.isFatalAuthError) throw e;
      lastFetchError = e.message || lastFetchError;
    }
  }

  return { models: [], version: 'v1beta', lastError: lastFetchError };
}

// Classify HTTP errors accurately
function classifyGeminiHttpError(status, errMessage) {
  const msg = (errMessage || '').toLowerCase();

  // Fatal authentication / project key errors (fail fast, don't retry across models)
  if (
    status === 401 ||
    (status === 400 && (msg.includes('api_key_invalid') || msg.includes('api key not valid') || msg.includes('invalid api key') || msg.includes('api key expired')))
  ) {
    const err = new Error('Invalid or expired Google Gemini API key. Open ⚙️ Settings to update your key.');
    err.isFatalAuthError = true;
    throw err;
  }

  if (status === 403 && (msg.includes('permission_denied') || msg.includes('api has not been used') || msg.includes('not enabled') || msg.includes('referer') || msg.includes('ip address'))) {
    const err = new Error(`Google API Permission Denied: ${errMessage}`);
    err.isFatalAuthError = true;
    throw err;
  }

  const err = new Error(errMessage || `HTTP ${status}`);
  err.status = status;
  err.isRateLimit = status === 429 || msg.includes('resource_exhausted') || msg.includes('quota') || msg.includes('rate limit');
  err.isModelUnavailable =
    status === 404 ||
    msg.includes('not found') ||
    msg.includes('no longer available') ||
    msg.includes('not available') ||
    msg.includes('not supported') ||
    msg.includes('deprecated');
  err.isSchemaArgError =
    status === 400 &&
    !err.isFatalAuthError &&
    (msg.includes('thinking') || msg.includes('system_instruction') || msg.includes('systeminstruction') || msg.includes('developer instruction') || msg.includes('generation_config') || msg.includes('unknown name'));
  return err;
}

// Build request candidate queue from user choice + live model discovery
async function getOrderedCandidateModels(apiKey, preferredModel) {
  const { workingGeminiModel } = await chrome.storage.local.get(['workingGeminiModel']);
  const normPref = normalizeGeminiModelName(preferredModel);
  const normWorking = normalizeGeminiModelName(workingGeminiModel);

  const candidates = [];
  const add = (m) => {
    if (m && m !== 'auto' && !candidates.includes(m)) candidates.push(m);
  };

  if (normPref && normPref !== 'auto') add(normPref);
  if (normWorking && normWorking !== 'auto') add(normWorking);

  // Discover live models authorized on this specific API key
  try {
    const discovered = await discoverLiveModels(apiKey, false);
    if (discovered.models && discovered.models.length > 0) {
      discovered.models.slice(0, 6).forEach(add);
    }
  } catch (e) {
    if (e.isFatalAuthError) throw e;
  }

  DEFAULT_GEMINI_CANDIDATES.forEach(add);
  return candidates;
}

function supportsThinkingLevelParam(modelName) {
  const l = (modelName || '').toLowerCase();
  return l.includes('gemini-3') || l.includes('gemini-4');
}

function supportsSystemInstruction(modelName) {
  return !(modelName || '').toLowerCase().startsWith('gemma');
}

// Fetch wrapper with timeout & signal linking
async function fetchWithTimeout(url, options, timeoutMs, parentSignal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`)), timeoutMs);
  const onParentAbort = () => ctrl.abort(new Error('Request cancelled'));
  if (parentSignal) {
    if (parentSignal.aborted) {
      clearTimeout(timer);
      throw new Error('Request cancelled');
    }
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }

  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (err) {
    if (parentSignal?.aborted) throw new Error('Request cancelled');
    throw new Error(err?.message || 'Network error reaching Google Gemini API');
  } finally {
    clearTimeout(timer);
    if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
  }
}

// SSE stream reader for :streamGenerateContent?alt=sse
async function attemptGenerateContentStream(apiKey, modelName, contents, thinkingLevel, onChunk, signal, stripConfig = false) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:streamGenerateContent?alt=sse`;
  const generationConfig = { maxOutputTokens: 8192 };

  if (!stripConfig && supportsThinkingLevelParam(modelName) && thinkingLevel) {
    const normalizedLevel = thinkingLevel === 'MEDIUM' || thinkingLevel === 'HIGH' ? thinkingLevel : 'LOW';
    generationConfig.thinkingConfig = { thinkingLevel: normalizedLevel };
  }

  const body = {
    contents,
    generationConfig
  };
  if (!stripConfig && supportsSystemInstruction(modelName)) {
    body.systemInstruction = MONOCLE_SYSTEM_INSTRUCTION;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    },
    25000,
    signal
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    const errMsg = errData?.error?.message || `HTTP ${res.status}`;
    const classified = classifyGeminiHttpError(res.status, errMsg);
    if (!stripConfig && classified.isSchemaArgError) {
      return await attemptGenerateContentStream(apiKey, modelName, contents, thinkingLevel, onChunk, signal, true);
    }
    throw classified;
  }

  if (!res.body) throw new Error('Response stream body is unavailable.');

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let emittedAny = false;
  let lastFinishReason = '';

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const jsonStr = trimmed.slice(5).trim();
    if (!jsonStr || jsonStr === '[DONE]') return;

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return;
    }

    if (parsed.error) {
      throw classifyGeminiHttpError(parsed.error.code || 400, parsed.error.message);
    }
    if (parsed.promptFeedback?.blockReason) {
      onChunk(`\n\n⚠️ Blocked by Gemini safety filter (${parsed.promptFeedback.blockReason}).`);
      emittedAny = true;
      return;
    }

    const cand = parsed.candidates?.[0];
    if (cand?.finishReason) lastFinishReason = cand.finishReason;

    const chunk = extractPartsText(cand?.content?.parts);
    if (chunk) {
      emittedAny = true;
      onChunk(chunk);
    }
  };

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new Error('Request cancelled');
      }

      // Per-chunk idle guard (35s max between chunks)
      let readTimer;
      const readPromise = reader.read();
      const timeoutPromise = new Promise((_, reject) => {
        readTimer = setTimeout(() => reject(new Error(`Stream stalled waiting for ${modelName}`)), 35000);
      });

      let result;
      try {
        result = await Promise.race([readPromise, timeoutPromise]);
      } finally {
        clearTimeout(readTimer);
      }

      const { done, value } = result;
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        processLine(line);
      }
    }

    if (buffer.trim()) processLine(buffer);
  } finally {
    try {
      reader.releaseLock();
    } catch (e) {}
  }

  if (emittedAny) {
    chrome.storage.local.set({ workingGeminiModel: modelName, workingGeminiVersion: 'generateContent' });
    return true;
  }

  if (lastFinishReason && lastFinishReason !== 'STOP') {
    throw new Error(`Model ${modelName} stopped without text (reason: ${lastFinishReason})`);
  }
  throw new Error(`Empty stream response from ${modelName}`);
}

// SSE stream reader for /v1beta/interactions
async function attemptInteractionsStream(apiKey, modelName, promptText, imageBase64, thinkingLevel, onChunk, signal, stripConfig = false) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';

  const inputPayload = imageBase64
    ? [
        { type: 'text', text: promptText },
        { type: 'image', mime_type: 'image/png', data: imageBase64 }
      ]
    : promptText;

  const body = {
    model: modelName,
    input: inputPayload,
    stream: true
  };

  if (!stripConfig) {
    if (supportsSystemInstruction(modelName)) {
      body.system_instruction = MONOCLE_SYSTEM_TEXT;
    }
    const genCfg = { max_output_tokens: 8192 };
    if (supportsThinkingLevelParam(modelName) && thinkingLevel) {
      genCfg.thinking_level = (thinkingLevel === 'MEDIUM' || thinkingLevel === 'HIGH' ? thinkingLevel : 'LOW').toLowerCase();
    }
    body.generation_config = genCfg;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    },
    25000,
    signal
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    const errMsg = errData?.error?.message || `HTTP ${res.status}`;
    const classified = classifyGeminiHttpError(res.status, errMsg);
    if (!stripConfig && classified.isSchemaArgError) {
      return await attemptInteractionsStream(apiKey, modelName, promptText, imageBase64, thinkingLevel, onChunk, signal, true);
    }
    throw classified;
  }

  if (!res.body) throw new Error('Response stream body is unavailable.');

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let emittedAny = false;

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const jsonStr = trimmed.slice(5).trim();
    if (!jsonStr || jsonStr === '[DONE]') return;

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return;
    }

    if (parsed.error) {
      throw classifyGeminiHttpError(parsed.error.code || 400, parsed.error.message);
    }
    if (parsed.event_type === 'interaction.error') {
      throw new Error(parsed.error?.message || parsed.message || 'Interaction stream error');
    }

    let chunk = '';
    if (parsed.delta) {
      const d = parsed.delta;
      // Do not mix internal thought/reasoning tokens into output
      if (d.type !== 'thought' && d.type !== 'thought_summary' && d.type !== 'thought_signature') {
        if (typeof d === 'string') {
          chunk = d;
        } else if (typeof d.text === 'string') {
          chunk = d.text;
        } else if (typeof d.content === 'string') {
          chunk = d.content;
        } else if (d.content && typeof d.content.text === 'string') {
          chunk = d.content.text;
        } else if (Array.isArray(d.parts)) {
          chunk = extractPartsText(d.parts);
        }
      }
    } else if (!emittedAny && (parsed.event_type === 'interaction.completed' || parsed.event_type === 'interaction.complete' || parsed.outputs || parsed.interaction)) {
      chunk = extractInteractionsText(parsed.interaction || parsed);
    } else if (parsed.candidates) {
      chunk = extractPartsText(parsed.candidates?.[0]?.content?.parts);
    }

    if (chunk) {
      emittedAny = true;
      onChunk(chunk);
    }
  };

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new Error('Request cancelled');
      }
      let readTimer;
      const readPromise = reader.read();
      const timeoutPromise = new Promise((_, reject) => {
        readTimer = setTimeout(() => reject(new Error(`Interactions stream stalled for ${modelName}`)), 35000);
      });
      let result;
      try {
        result = await Promise.race([readPromise, timeoutPromise]);
      } finally {
        clearTimeout(readTimer);
      }
      const { done, value } = result;
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) processLine(line);
    }
    if (buffer.trim()) processLine(buffer);
  } finally {
    try {
      reader.releaseLock();
    } catch (e) {}
  }

  if (emittedAny) {
    chrome.storage.local.set({ workingGeminiModel: modelName, workingGeminiVersion: 'interactions' });
    return true;
  }

  throw new Error(`Empty response from ${modelName} interactions`);
}

// Unified streaming coordinator with fast fallback and live re-discovery
async function executeGeminiStream(apiKey, { contents, promptText, imageBase64, preferredModel, thinkingLevel, onChunk, signal }) {
  let candidates = await getOrderedCandidateModels(apiKey, preferredModel);
  const errors = [];
  let refreshedDiscovery = false;
  const attempted = new Set();

  for (let i = 0; i < candidates.length && attempted.size < 4; i++) {
    if (signal?.aborted) throw new Error('Request cancelled');
    const model = candidates[i];
    if (attempted.has(model)) continue;
    attempted.add(model);

    // 1. Primary: Stateless SSE streamGenerateContent (fastest, zero server session overhead)
    try {
      await attemptGenerateContentStream(apiKey, model, contents, thinkingLevel, onChunk, signal);
      return true;
    } catch (genErr) {
      if (genErr.isFatalAuthError || signal?.aborted) throw genErr;
      errors.push(`${model} (stream): ${genErr.message}`);
      console.warn(`[Monocle] streamGenerateContent failed for ${model}:`, genErr.message);

      // Check if error points to a replacement model
      const recommended = extractRecommendedModel(genErr.message);
      if (recommended && !attempted.has(recommended)) {
        candidates.splice(i + 1, 0, recommended);
      }

      // 2. Fallback to Interactions API stream only when model endpoint rejected or returned schema/not-supported
      if (genErr.isModelUnavailable || genErr.message.includes('Empty') || genErr.message.includes('Interactions')) {
        try {
          await attemptInteractionsStream(apiKey, model, promptText, imageBase64, thinkingLevel, onChunk, signal);
          return true;
        } catch (intErr) {
          if (intErr.isFatalAuthError || signal?.aborted) throw intErr;
          errors.push(`${model} (interactions): ${intErr.message}`);
          console.warn(`[Monocle] interactions stream failed for ${model}:`, intErr.message);
        }
      }

      // Refresh live models cache once if cached candidate wasn't found
      if (genErr.isModelUnavailable && !refreshedDiscovery) {
        refreshedDiscovery = true;
        try {
          const live = await discoverLiveModels(apiKey, true);
          for (const m of live.models) {
            if (!attempted.has(m) && !candidates.includes(m)) {
              candidates.push(m);
            }
          }
        } catch (discErr) {
          if (discErr.isFatalAuthError) throw discErr;
        }
      }
    }
  }

  // Last-ditch non-streaming single attempt on top candidate if stream failed mid-flight
  if (!signal?.aborted && candidates.length > 0) {
    try {
      const text = await callGeminiNonStreaming(apiKey, contents, promptText, imageBase64, candidates[0], thinkingLevel);
      if (text) {
        onChunk(text);
        return true;
      }
    } catch (nsErr) {
      if (nsErr.isFatalAuthError) throw nsErr;
      errors.push(`Fallback sync: ${nsErr.message}`);
    }
  }

  throw new Error(formatFriendlyApiError(errors));
}

function formatFriendlyApiError(errors) {
  if (!errors || errors.length === 0) {
    return 'Could not reach Google Gemini API. Verify your API key in ⚙️ Settings.';
  }
  const allRateLimited = errors.every((e) => /429|quota|rate limit|resource_exhausted/i.test(e));
  if (allRateLimited) {
    return 'Gemini API free-tier quota limit reached (HTTP 429). Wait a minute or switch to ChatGPT / Claude in the side panel tabs.';
  }
  const primaryError = errors[0];
  return `Gemini API failed (${primaryError}). Check ⚙️ Settings → 🔍 Test Key to auto-select an active model.`;
}

// Non-streaming generateContent helper
async function attemptGenerateContentSync(apiKey, modelName, contents, thinkingLevel, stripConfig = false) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;
  const generationConfig = { maxOutputTokens: 8192 };

  if (!stripConfig && supportsThinkingLevelParam(modelName) && thinkingLevel) {
    const normalizedLevel = thinkingLevel === 'MEDIUM' || thinkingLevel === 'HIGH' ? thinkingLevel : 'LOW';
    generationConfig.thinkingConfig = { thinkingLevel: normalizedLevel };
  }

  const body = { contents, generationConfig };
  if (!stripConfig && supportsSystemInstruction(modelName)) {
    body.systemInstruction = MONOCLE_SYSTEM_INSTRUCTION;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    },
    25000
  );

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    const classified = classifyGeminiHttpError(res.status, errMsg);
    if (!stripConfig && classified.isSchemaArgError) {
      return await attemptGenerateContentSync(apiKey, modelName, contents, thinkingLevel, true);
    }
    throw classified;
  }

  if (data?.promptFeedback?.blockReason) {
    return `⚠️ Blocked by Gemini safety policy: ${data.promptFeedback.blockReason}`;
  }

  const text = extractPartsText(data?.candidates?.[0]?.content?.parts);
  if (text) {
    chrome.storage.local.set({ workingGeminiModel: modelName, workingGeminiVersion: 'generateContent' });
    return text;
  }

  if (data?.error) throw classifyGeminiHttpError(data.error.code || 400, data.error.message);
  throw new Error(`Empty response from ${modelName}`);
}

// Non-streaming Interactions API helper
async function attemptInteractionsSync(apiKey, modelName, promptText, imageBase64, thinkingLevel, stripConfig = false) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const inputPayload = imageBase64
    ? [
        { type: 'text', text: promptText },
        { type: 'image', mime_type: 'image/png', data: imageBase64 }
      ]
    : promptText;

  const body = {
    model: modelName,
    input: inputPayload
  };

  if (!stripConfig) {
    if (supportsSystemInstruction(modelName)) body.system_instruction = MONOCLE_SYSTEM_TEXT;
    const genCfg = { max_output_tokens: 8192 };
    if (supportsThinkingLevelParam(modelName) && thinkingLevel) {
      genCfg.thinking_level = (thinkingLevel === 'MEDIUM' || thinkingLevel === 'HIGH' ? thinkingLevel : 'LOW').toLowerCase();
    }
    body.generation_config = genCfg;
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    },
    25000
  );

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    const classified = classifyGeminiHttpError(res.status, errMsg);
    if (!stripConfig && classified.isSchemaArgError) {
      return await attemptInteractionsSync(apiKey, modelName, promptText, imageBase64, thinkingLevel, true);
    }
    throw classified;
  }

  const text = extractInteractionsText(data);
  if (text) {
    chrome.storage.local.set({ workingGeminiModel: modelName, workingGeminiVersion: 'interactions' });
    return text;
  }

  throw new Error(`Empty response from ${modelName} interactions`);
}

async function callGeminiNonStreaming(apiKey, contents, promptText, imageBase64, preferredModel, thinkingLevel) {
  const candidates = await getOrderedCandidateModels(apiKey, preferredModel);
  const errors = [];

  for (const model of candidates.slice(0, 3)) {
    try {
      return await attemptGenerateContentSync(apiKey, model, contents, thinkingLevel);
    } catch (e1) {
      if (e1.isFatalAuthError) throw e1;
      errors.push(`${model}: ${e1.message}`);
      if (e1.isModelUnavailable || e1.message.includes('Empty')) {
        try {
          return await attemptInteractionsSync(apiKey, model, promptText, imageBase64, thinkingLevel);
        } catch (e2) {
          if (e2.isFatalAuthError) throw e2;
          errors.push(`${model} (interactions): ${e2.message}`);
        }
      }
    }
  }

  throw new Error(formatFriendlyApiError(errors));
}

// =========================================================================
// Multi-Provider & Multi-Key Profile Engine (Gemini, NVIDIA, OpenAI, Claude, Groq, OpenRouter, DeepSeek, Custom)
// =========================================================================

const AI_PROVIDERS = {
  gemini: { label: 'Google Gemini', protocol: 'gemini' },
  nvidia: {
    label: 'NVIDIA NIM',
    protocol: 'openai',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    fallbackModels: [
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3-nano-30b-a3b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
      'meta/llama-3.3-70b-instruct',
      'meta/llama-3.1-70b-instruct',
      'meta/llama-3.1-8b-instruct',
      'qwen/qwen3-coder-480b-a35b-instruct',
      'deepseek-ai/deepseek-r1'
    ]
  },
  openai: {
    label: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini'
  },
  anthropic: {
    label: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-20250514'
  },
  groq: {
    label: 'Groq',
    protocol: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile'
  },
  openrouter: {
    label: 'OpenRouter',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openrouter/auto'
  },
  deepseek: {
    label: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat'
  },
  'custom-api': {
    label: 'Custom API',
    protocol: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2'
  }
};

function normalizeBaseUrl(rawUrl, fallbackUrl = '') {
  let u = (rawUrl || fallbackUrl || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) {
    u = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i.test(u) ? `http://${u}` : `https://${u}`;
  }
  return u;
}

function isLocalEndpointUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::|\/|$)/i.test(url || '');
}

function sanitizeApiKey(rawKey) {
  let k = (rawKey || '').replace(/[\u200B-\u200D\uFEFF\r\n]/g, '').trim();
  k = k.replace(/^["'`]+|["'`]+$/g, '').trim();
  k = k.replace(/^Bearer\s+/i, '').trim();
  return k;
}

function isInvalidOrRetiredModel(providerId, rawModel) {
  const m = (rawModel || '').trim();
  if (!m) return true;
  if (providerId === 'nvidia') {
    // Catch NVIDIA key labels/secrets pasted into Custom Model ID or retired super-49b-v1.5 (EOL 2026-08-26)
    if (/^(nvidiabuild-|nvapi-)/i.test(m)) return true;
    if (m.toLowerCase() === 'nvidia/llama-3.3-nemotron-super-49b-v1.5') return true;
  }
  return false;
}

function resolveEffectiveProviderModel(providerId, rawModel, fallbackDefault = '') {
  const m = (rawModel || '').trim();
  if (isInvalidOrRetiredModel(providerId, m)) return fallbackDefault;
  return m;
}

function getActiveProviderConfig(storage) {
  const profiles = Array.isArray(storage?.apiProfiles) ? storage.apiProfiles : [];
  if (storage?.activeProfileId && profiles.length > 0) {
    const activeProf = profiles.find((p) => p && p.id === storage.activeProfileId);
    if (activeProf) {
      const providerId = AI_PROVIDERS[activeProf.provider] ? activeProf.provider : 'gemini';
      const meta = AI_PROVIDERS[providerId];
      if (providerId === 'gemini') {
        return {
          providerId: 'gemini',
          label: meta.label,
          protocol: 'gemini',
          profileId: activeProf.id,
          profileName: activeProf.name || meta.label,
          apiKey: sanitizeApiKey(activeProf.apiKey),
          model: (activeProf.model || storage?.geminiModel || 'auto').trim(),
          thinkingLevel: activeProf.thinkingLevel || storage?.thinkingLevel || 'LOW'
        };
      }
      return {
        providerId,
        label: meta.label,
        protocol: meta.protocol,
        profileId: activeProf.id,
        profileName: activeProf.name || meta.label,
        baseUrl: normalizeBaseUrl(activeProf.baseUrl, meta.baseUrl),
        apiKey: sanitizeApiKey(activeProf.apiKey),
        model: resolveEffectiveProviderModel(providerId, activeProf.model, meta.defaultModel || '')
      };
    }
  }

  const rawId = storage?.activeApiProvider || 'gemini';
  const providerId = AI_PROVIDERS[rawId] ? rawId : 'gemini';
  const meta = AI_PROVIDERS[providerId];
  if (providerId === 'gemini') {
    return {
      providerId: 'gemini',
      label: meta.label,
      protocol: 'gemini',
      profileId: null,
      apiKey: sanitizeApiKey(storage?.geminiApiKey),
      model: storage?.geminiModel || 'auto',
      thinkingLevel: storage?.thinkingLevel || 'LOW'
    };
  }
  const saved = (storage?.providerConfigs && storage.providerConfigs[providerId]) || {};
  const baseUrl = normalizeBaseUrl(saved.baseUrl, meta.baseUrl);
  const model = resolveEffectiveProviderModel(providerId, saved.model, meta.defaultModel || '');
  return {
    providerId,
    label: meta.label,
    protocol: meta.protocol,
    profileId: null,
    baseUrl,
    apiKey: sanitizeApiKey(saved.apiKey),
    model
  };
}

function recordProfileUsage(profileId, err = null) {
  if (!profileId || !chrome?.storage?.local) return;
  try {
    chrome.storage.local.get(['apiProfiles'], (data) => {
      const list = Array.isArray(data?.apiProfiles) ? data.apiProfiles : [];
      const idx = list.findIndex((p) => p && p.id === profileId);
      if (idx === -1) return;
      const updated = [...list];
      const cur = { ...updated[idx], lastUsedAt: Date.now() };
      if (!err) {
        cur.usageCount = (cur.usageCount || 0) + 1;
        cur.lastError = '';
      } else {
        const msg = (err.message || '').toLowerCase();
        if (err.isRateLimit || /429|quota|rate limit|credit balance|402/.test(msg)) {
          cur.lastError = 'Limit / Quota hit';
        } else if (err.isForbidden || /403|authorisation failed|authorization failed|public api endpoints/.test(msg)) {
          cur.lastError = 'No Inference Perm';
        } else if (err.isFatalAuthError || /401|invalid.*key|unauthorized/.test(msg)) {
          cur.lastError = 'Invalid Key';
        } else {
          cur.lastError = 'Request error';
        }
      }
      updated[idx] = cur;
      chrome.storage.local.set({ apiProfiles: updated });
    });
  } catch (e) {}
}

function assertProviderReady(cfg) {
  if (!cfg.baseUrl) {
    throw new Error(`Please set the API Base URL for ${cfg.label} in ⚙️ Settings.`);
  }
  if (!cfg.apiKey && !(cfg.providerId === 'custom-api' && isLocalEndpointUrl(cfg.baseUrl))) {
    throw new Error(`Please enter your ${cfg.label} API key in ⚙️ Settings.`);
  }
  if (cfg.providerId === 'nvidia' && !/^nvapi-/i.test(cfg.apiKey)) {
    throw new Error(`NVIDIA NIM secret keys begin with "nvapi-..." ("${cfg.apiKey}" looks like a key name/label on build.nvidia.com). Copy the full secret key starting with nvapi-.`);
  }
  if (!cfg.model && !cfg.baseUrl.includes('/api/')) {
    throw new Error(`Please choose or enter a Model ID for ${cfg.label} in ⚙️ Settings.`);
  }
}

async function readProviderErrorDetail(res) {
  let parsed = null;
  let raw = '';
  if (typeof res.text === 'function') {
    raw = await res.text().catch(() => '');
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {}
    }
  } else if (typeof res.json === 'function') {
    parsed = await res.json().catch(() => null);
  }
  const extracted =
    parsed?.error?.message ||
    parsed?.detail ||
    parsed?.message ||
    parsed?.title ||
    parsed?.error?.code;
  if (extracted && typeof extracted === 'string') return extracted.trim();
  if (raw && raw.trim()) return raw.slice(0, 220).trim();
  return `HTTP ${res.status}`;
}

function classifyProviderHttpError(label, status, errMessage, isVision = false) {
  const msg = (errMessage || '').trim();
  const lower = msg.toLowerCase();

  if (status === 401 || lower.includes('invalid_api_key') || lower.includes('incorrect api key') || lower.includes('authentication_error') || lower.includes('unauthorized')) {
    const err = new Error(`Invalid or expired ${label} API key (${msg || 'HTTP 401'}). Switch keys in header or update in ⚙️ Settings.`);
    err.isFatalAuthError = true;
    return err;
  }
  if (status === 403 || lower.includes('authorisation failed') || lower.includes('authorization failed')) {
    const isNvidiaMsg = label === 'NVIDIA NIM';
    const detailText = isNvidiaMsg
      ? `NVIDIA NIM authorization failed ("${msg || 'Authorisation failed'}" HTTP 403). Your NVIDIA key needs the "Public API Endpoints" permission for inference — generate a fresh nvapi-... key with "Public API Endpoints" checked at build.nvidia.com/settings/api-keys (or check org verification / help@build.nvidia.com).`
      : `${label} authorization failed (${msg || 'HTTP 403'}). Check API key permissions or model access.`;
    const err = new Error(detailText);
    err.isForbidden = true;
    err.isModelUnavailable = isNvidiaMsg;
    if (!isNvidiaMsg) err.isFatalAuthError = true;
    return err;
  }
  if (status === 402 || lower.includes('insufficient_quota') || lower.includes('credit balance is too low') || lower.includes('credits')) {
    const err = new Error(`${label} billing/credits exhausted (${msg || `HTTP ${status}`}). Switch to another API key profile from the header!`);
    err.isRateLimit = true;
    return err;
  }
  if (status === 429 || lower.includes('rate_limit') || lower.includes('rate limit') || lower.includes('too many requests')) {
    const err = new Error(`${label} rate limit reached (HTTP 429). Click the key pill in the header to switch to another key!`);
    err.isRateLimit = true;
    return err;
  }
  if (status === 404 || lower.includes('not found for account') || lower.includes('does not exist') || lower.includes('unknown model')) {
    const err = new Error(`${label} model or endpoint unavailable (${msg || 'HTTP 404'}). Try 🔍 Test in ⚙️ Settings to pick an active model from your account.`);
    err.isModelUnavailable = true;
    return err;
  }
  if (
    status === 410 ||
    lower.includes('end of life') ||
    lower.includes('no longer available') ||
    lower.includes('deprecated') ||
    lower.includes('retired') ||
    lower.includes('decommissioned') ||
    lower.includes('model_not_found') ||
    lower.includes('invalid model')
  ) {
    const err = new Error(`${label} model is retired or unavailable (${msg || `HTTP ${status}`}). Try 🔍 Test in ⚙️ Settings to pick an active model from your account.`);
    err.isModelUnavailable = true;
    return err;
  }
  if (isVision && (status === 400 || status === 422) && (lower.includes('image') || lower.includes('vision') || lower.includes('multimodal') || lower.includes('content'))) {
    const err = new Error(`The selected ${label} model rejected the image input (${msg || `HTTP ${status}`}). Try a vision-capable model like gpt-4o-mini, claude-sonnet-4, meta/llama-3.2-90b-vision-instruct, or Gemini.`);
    return err;
  }
  if (lower.includes('does not support')) {
    const err = new Error(`${label} model unavailable (${msg || `HTTP ${status}`}).`);
    err.isModelUnavailable = true;
    return err;
  }
  return new Error(`${label} API error (${msg || `HTTP ${status}`})`);
}

function buildOpenAiEndpoints(baseUrl) {
  const clean = normalizeBaseUrl(baseUrl);
  if (/\/api\/(chat|generate)$/i.test(clean)) {
    return { isOllamaNative: true, chatUrl: clean, modelsUrl: '' };
  }
  if (/\/chat\/completions$/i.test(clean)) {
    return {
      isOllamaNative: false,
      chatUrl: clean,
      modelsUrl: clean.replace(/\/chat\/completions$/i, '/models')
    };
  }
  return {
    isOllamaNative: false,
    chatUrl: `${clean}/chat/completions`,
    modelsUrl: `${clean}/models`
  };
}

function buildOpenAiHeaders(providerId, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  if (providerId === 'openrouter') headers['X-Title'] = 'Monocle';
  return headers;
}

function buildOpenAiMessages(promptText, history = [], imageDataUrl = null) {
  const messages = [{ role: 'system', content: MONOCLE_SYSTEM_TEXT }];
  if (Array.isArray(history)) {
    for (const turn of history.slice(-8)) {
      if (turn && turn.text && (turn.role === 'user' || turn.role === 'model')) {
        messages.push({
          role: turn.role === 'model' ? 'assistant' : 'user',
          content: turn.text
        });
      }
    }
  }
  if (imageDataUrl) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: promptText },
        { type: 'image_url', image_url: { url: imageDataUrl } }
      ]
    });
  } else {
    messages.push({ role: 'user', content: promptText });
  }
  return messages;
}

function extractOpenAiDeltaText(parsed) {
  const choice = parsed?.choices?.[0];
  const delta = choice?.delta;
  if (!delta) return '';
  if (typeof delta.content === 'string') return delta.content;
  if (Array.isArray(delta.content)) {
    return delta.content.map(part => (typeof part?.text === 'string' ? part.text : '')).join('');
  }
  return '';
}

function extractOpenAiSyncText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map(part => (typeof part?.text === 'string' ? part.text : '')).join('');
  }
  if (typeof data?.output_text === 'string') return data.output_text;
  if (typeof data?.message?.content === 'string') return data.message.content;
  if (typeof data?.response === 'string') return data.response;
  return '';
}

async function readSseLines(res, signal, stallMs, onDataPayload) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const handleLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    onDataPayload(payload);
  };

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new Error('Request cancelled');
      }
      let timer;
      const readPromise = reader.read();
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Stream stalled waiting for response')), stallMs);
      });
      let result;
      try {
        result = await Promise.race([readPromise, timeoutPromise]);
      } finally {
        clearTimeout(timer);
      }
      const { done, value } = result;
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) handleLine(line);
    }
    if (buffer.trim()) handleLine(buffer);
  } finally {
    try { reader.releaseLock(); } catch (e) {}
  }
}

async function persistFallbackProviderModel(cfg, workingModel) {
  if (!workingModel || workingModel === cfg.model) return;
  try {
    const data = await chrome.storage.local.get(['apiProfiles', 'activeProfileId', 'providerConfigs']);
    const updates = {};
    if (cfg.profileId && Array.isArray(data?.apiProfiles)) {
      const idx = data.apiProfiles.findIndex(p => p && p.id === cfg.profileId);
      if (idx !== -1) {
        const nextProfiles = [...data.apiProfiles];
        nextProfiles[idx] = { ...nextProfiles[idx], model: workingModel };
        updates.apiProfiles = nextProfiles;
      }
    }
    if (!cfg.profileId || data?.activeProfileId === cfg.profileId) {
      const curCfg = (data?.providerConfigs && data.providerConfigs[cfg.providerId]) || {};
      updates.providerConfigs = {
        ...(data?.providerConfigs || {}),
        [cfg.providerId]: { ...curCfg, apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, model: workingModel }
      };
    }
    if (Object.keys(updates).length > 0) {
      await chrome.storage.local.set(updates);
    }
  } catch (e) {}
}

async function attemptOpenAICompatStreamOnce(cfg, modelName, { promptText, history, imageDataUrl, onChunk, signal, omitMaxTokens = false }) {
  const { isOllamaNative, chatUrl } = buildOpenAiEndpoints(cfg.baseUrl);
  if (isOllamaNative) {
    const text = await callCustomEndpoint(chatUrl, promptText, '', signal, modelName, cfg.apiKey);
    onChunk(text);
    return true;
  }

  const messages = buildOpenAiMessages(promptText, history, imageDataUrl);
  const body = {
    model: modelName,
    messages,
    stream: true
  };
  if (!omitMaxTokens) {
    body.max_tokens = 4096;
  }

  const res = await fetchWithTimeout(
    chatUrl,
    {
      method: 'POST',
      headers: buildOpenAiHeaders(cfg.providerId, cfg.apiKey),
      body: JSON.stringify(body)
    },
    30000,
    signal
  );

  if (!res.ok) {
    const errMsg = await readProviderErrorDetail(res);
    if (!omitMaxTokens && res.status === 400 && /max_tokens/i.test(errMsg)) {
      return await attemptOpenAICompatStreamOnce(cfg, modelName, { promptText, history, imageDataUrl, onChunk, signal, omitMaxTokens: true });
    }
    throw classifyProviderHttpError(cfg.label, res.status, errMsg, Boolean(imageDataUrl));
  }

  const ctype = (res.headers?.get?.('content-type') || '').toLowerCase();
  if (!res.body || ctype.includes('application/json')) {
    const data = await res.json();
    const text = extractOpenAiSyncText(data);
    if (!text) throw new Error(`Empty response from ${cfg.label} (${modelName}).`);
    onChunk(text);
    return true;
  }

  let emittedAny = false;
  await readSseLines(res, signal, 35000, (payload) => {
    let parsed;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }
    if (parsed.error) {
      throw classifyProviderHttpError(cfg.label, parsed.error.code || 400, parsed.error.message, Boolean(imageDataUrl));
    }
    const chunk = extractOpenAiDeltaText(parsed);
    if (chunk) {
      emittedAny = true;
      onChunk(chunk);
    }
  });

  if (emittedAny) return true;

  const syncText = await attemptOpenAICompatSyncOnce(cfg, modelName, { promptText, history, imageDataUrl, signal });
  if (syncText) {
    onChunk(syncText);
    return true;
  }
  throw new Error(`Empty stream response from ${cfg.label} (${modelName}).`);
}

async function executeOpenAICompatStream(cfg, opts) {
  try {
    return await attemptOpenAICompatStreamOnce(cfg, cfg.model, opts);
  } catch (err) {
    if (!err.isModelUnavailable || opts.signal?.aborted) throw err;
    const discovered = await discoverOpenAICompatModels(cfg);
    const fallbacks = [...new Set([...discovered, ...(AI_PROVIDERS[cfg.providerId]?.fallbackModels || [])])]
      .filter(m => m && m !== cfg.model && !isInvalidOrRetiredModel(cfg.providerId, m))
      .slice(0, 5);
    for (const altModel of fallbacks) {
      if (opts.signal?.aborted) throw err;
      try {
        await attemptOpenAICompatStreamOnce(cfg, altModel, opts);
        await persistFallbackProviderModel(cfg, altModel);
        return true;
      } catch (e2) {
        if (e2.isFatalAuthError || e2.isRateLimit || opts.signal?.aborted) throw e2;
      }
    }
    throw err;
  }
}

async function attemptOpenAICompatSyncOnce(cfg, modelName, { promptText, history, imageDataUrl, maxTokens = 4096, signal }) {
  const { isOllamaNative, chatUrl } = buildOpenAiEndpoints(cfg.baseUrl);
  if (isOllamaNative) {
    return await callCustomEndpoint(chatUrl, promptText, '', signal, modelName, cfg.apiKey);
  }

  const body = {
    model: modelName,
    messages: buildOpenAiMessages(promptText, history, imageDataUrl),
    stream: false
  };
  if (maxTokens) body.max_tokens = maxTokens;

  const res = await fetchWithTimeout(
    chatUrl,
    {
      method: 'POST',
      headers: buildOpenAiHeaders(cfg.providerId, cfg.apiKey),
      body: JSON.stringify(body)
    },
    30000,
    signal
  );

  if (!res.ok) {
    const errMsg = await readProviderErrorDetail(res);
    throw classifyProviderHttpError(cfg.label, res.status, errMsg, Boolean(imageDataUrl));
  }

  const data = await res.json().catch(() => null);
  const text = extractOpenAiSyncText(data);
  if (!text) throw new Error(`Empty response from ${cfg.label} (${modelName}).`);
  return text;
}

async function callOpenAICompatSync(cfg, opts) {
  try {
    return await attemptOpenAICompatSyncOnce(cfg, cfg.model, opts);
  } catch (err) {
    if (!err.isModelUnavailable || opts.signal?.aborted) throw err;
    const discovered = await discoverOpenAICompatModels(cfg);
    const fallbacks = [...new Set([...discovered, ...(AI_PROVIDERS[cfg.providerId]?.fallbackModels || [])])]
      .filter(m => m && m !== cfg.model && !isInvalidOrRetiredModel(cfg.providerId, m))
      .slice(0, 5);
    for (const altModel of fallbacks) {
      if (opts.signal?.aborted) throw err;
      try {
        const text = await attemptOpenAICompatSyncOnce(cfg, altModel, opts);
        await persistFallbackProviderModel(cfg, altModel);
        return text;
      } catch (e2) {
        if (e2.isFatalAuthError || e2.isRateLimit || opts.signal?.aborted) throw e2;
      }
    }
    throw err;
  }
}

function buildAnthropicHeaders(apiKey) {
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  };
}

function buildAnthropicMessages(promptText, history = [], cleanBase64 = null, mimeType = 'image/png') {
  const rawTurns = [];
  if (Array.isArray(history)) {
    for (const turn of history.slice(-8)) {
      if (turn && turn.text && (turn.role === 'user' || turn.role === 'model')) {
        rawTurns.push({
          role: turn.role === 'model' ? 'assistant' : 'user',
          text: turn.text
        });
      }
    }
  }

  const messages = [];
  for (const t of rawTurns) {
    if (messages.length === 0 && t.role !== 'user') continue;
    const prev = messages[messages.length - 1];
    if (prev && prev.role === t.role) {
      prev.content += `\n\n${t.text}`;
    } else {
      messages.push({ role: t.role, content: t.text });
    }
  }

  const userContent = cleanBase64
    ? [
        { type: 'image', source: { type: 'base64', media_type: mimeType, data: cleanBase64 } },
        { type: 'text', text: promptText }
      ]
    : promptText;

  const last = messages[messages.length - 1];
  if (last && last.role === 'user') {
    if (typeof last.content === 'string' && typeof userContent === 'string') {
      last.content += `\n\n${userContent}`;
    } else {
      const prevParts = typeof last.content === 'string' ? [{ type: 'text', text: last.content }] : last.content;
      const curParts = typeof userContent === 'string' ? [{ type: 'text', text: userContent }] : userContent;
      last.content = [...prevParts, ...curParts];
    }
  } else {
    messages.push({ role: 'user', content: userContent });
  }
  return messages;
}

async function executeAnthropicStream(cfg, { promptText, history, cleanBase64, mimeType, onChunk, signal }) {
  const url = `${normalizeBaseUrl(cfg.baseUrl, AI_PROVIDERS.anthropic.baseUrl)}/messages`;
  const body = {
    model: cfg.model,
    max_tokens: 4096,
    system: MONOCLE_SYSTEM_TEXT,
    messages: buildAnthropicMessages(promptText, history, cleanBase64, mimeType),
    stream: true
  };

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: buildAnthropicHeaders(cfg.apiKey),
      body: JSON.stringify(body)
    },
    30000,
    signal
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => null);
    const errMsg = errData?.error?.message || `HTTP ${res.status}`;
    throw classifyProviderHttpError(cfg.label, res.status, errMsg, Boolean(cleanBase64));
  }

  if (!res.body) {
    const text = await callAnthropicSync(cfg, { promptText, history, cleanBase64, mimeType, signal });
    onChunk(text);
    return true;
  }

  let emittedAny = false;
  await readSseLines(res, signal, 35000, (payload) => {
    let parsed;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }
    if (parsed.type === 'error' || parsed.error) {
      throw classifyProviderHttpError(cfg.label, parsed.error?.status || 400, parsed.error?.message || 'Anthropic stream error', Boolean(cleanBase64));
    }
    if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta' && typeof parsed.delta.text === 'string') {
      emittedAny = true;
      onChunk(parsed.delta.text);
    }
  });

  if (emittedAny) return true;
  const syncText = await callAnthropicSync(cfg, { promptText, history, cleanBase64, mimeType, signal });
  if (syncText) {
    onChunk(syncText);
    return true;
  }
  throw new Error(`Empty response from ${cfg.label} (${cfg.model}).`);
}

async function callAnthropicSync(cfg, { promptText, history, cleanBase64, mimeType, maxTokens = 4096, signal }) {
  const url = `${normalizeBaseUrl(cfg.baseUrl, AI_PROVIDERS.anthropic.baseUrl)}/messages`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: buildAnthropicHeaders(cfg.apiKey),
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: maxTokens,
        system: MONOCLE_SYSTEM_TEXT,
        messages: buildAnthropicMessages(promptText, history, cleanBase64, mimeType)
      })
    },
    30000,
    signal
  );

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    throw classifyProviderHttpError(cfg.label, res.status, errMsg, Boolean(cleanBase64));
  }

  const text = Array.isArray(data?.content)
    ? data.content.filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('')
    : '';
  if (!text) throw new Error(`Empty response from ${cfg.label} (${cfg.model}).`);
  return text;
}

function rankOpenAiCompatModel(id, providerId) {
  const l = (id || '').toLowerCase();
  if (providerId === 'nvidia') {
    if (l.startsWith('nvidia/nemotron-3.5-lightning')) return 1020;
    if (l.startsWith('nvidia/nemotron-3.5')) return 1010;
    if (l.startsWith('nvidia/nemotron-3')) return 980;
    if (l.startsWith('nvidia/')) return 900;
    if (l.startsWith('meta/llama-3.3')) return 880;
    if (l.startsWith('nvidia/llama-3.3-nemotron')) return 850;
    if (l.startsWith('meta/llama-3.1-70b')) return 860;
    if (l.startsWith('meta/llama-3')) return 840;
    if (l.startsWith('qwen/qwen3') || l.startsWith('qwen/qwen2.5-coder')) return 820;
    if (l.startsWith('deepseek-ai/')) return 780;
    if (l.startsWith('google/gemma')) return 740;
    if (l.startsWith('mistralai/')) return 700;
    return 100;
  }
  return 100;
}

function isUsableOpenAiModelId(id) {
  const l = (id || '').toLowerCase();
  if (!l) return false;
  if (l === 'nvidia/llama-3.3-nemotron-super-49b-v1.5') return false;
  return !/(whisper|tts|dall-e|embedding|embed|rerank|moderation|guard|shield|babbage|davinci|realtime|audio|transcribe|sora|omni-moderation|parse|deplot|kosmos|nvclip|paligemma|vila|canary|parakeet|usd|riva|street|corrdiff|fourcastnet|diffdock|molmim|protein)/.test(l);
}

async function discoverOpenAICompatModels(cfg) {
  const { isOllamaNative, modelsUrl } = buildOpenAiEndpoints(cfg.baseUrl);
  if (isOllamaNative || !modelsUrl) return [];
  try {
    const res = await fetchWithTimeout(
      modelsUrl,
      { method: 'GET', headers: buildOpenAiHeaders(cfg.providerId, cfg.apiKey) },
      10000
    );
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : []);
    const ids = list
      .map(m => (typeof m === 'string' ? m : (m?.id || m?.name || '')))
      .filter(Boolean);
    const filtered = ids.filter(isUsableOpenAiModelId);
    const baseList = filtered.length > 0 ? filtered : ids;
    const unique = [...new Set(baseList)];
    if (cfg.providerId === 'nvidia') {
      unique.sort((a, b) => rankOpenAiCompatModel(b, 'nvidia') - rankOpenAiCompatModel(a, 'nvidia'));
    }
    return unique.slice(0, 120);
  } catch (e) {
    return [];
  }
}

async function discoverAnthropicModels(cfg) {
  try {
    const url = `${normalizeBaseUrl(cfg.baseUrl, AI_PROVIDERS.anthropic.baseUrl)}/models`;
    const res = await fetchWithTimeout(url, { method: 'GET', headers: buildAnthropicHeaders(cfg.apiKey) }, 10000);
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    if (!Array.isArray(data?.data)) return [];
    return [...new Set(data.data.map(m => m?.id).filter(Boolean))];
  } catch (e) {
    return [];
  }
}

async function testProviderConnection(req) {
  const providerId = AI_PROVIDERS[req?.provider] ? req.provider : 'gemini';
  if (providerId === 'gemini') {
    return await testGeminiKey(req.apiKey || req.key);
  }

  const meta = AI_PROVIDERS[providerId];
  const cfg = {
    providerId,
    label: meta.label,
    protocol: meta.protocol,
    baseUrl: normalizeBaseUrl(req.baseUrl, meta.baseUrl),
    apiKey: sanitizeApiKey(req.apiKey),
    model: (req.model || meta.defaultModel || '').trim()
  };

  assertProviderReady(cfg);
  const t0 = Date.now();

  if (cfg.protocol === 'anthropic') {
    const models = await discoverAnthropicModels(cfg);
    const testModel = cfg.model || models[0] || meta.defaultModel;
    await callAnthropicSync({ ...cfg, model: testModel }, { promptText: 'Reply with OK.', history: [], maxTokens: 16 });
    const latencyMs = Date.now() - t0;
    const allModels = [...new Set([testModel, ...models])];
    if (!req.skipGlobalSave) {
      await chrome.storage.local.get(['providerConfigs']).then(({ providerConfigs }) => {
        const next = { ...(providerConfigs || {}), [providerId]: { apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, model: testModel } };
        return chrome.storage.local.set({ providerConfigs: next });
      });
    }
    return { provider: providerId, verifiedModel: testModel, models: allModels, latencyMs, baseUrl: cfg.baseUrl };
  }

  const models = await discoverOpenAICompatModels(cfg);
  const initialModel = resolveEffectiveProviderModel(providerId, req.model, '');
  const candidates = [...new Set([
    initialModel,
    ...models.slice(0, 10),
    ...(meta.fallbackModels || []),
    meta.defaultModel
  ].filter(m => m && !isInvalidOrRetiredModel(providerId, m)))];

  let verifiedModel = null;
  let lastErr = null;
  for (const cand of candidates.slice(0, 8)) {
    try {
      await attemptOpenAICompatSyncOnce(cfg, cand, { promptText: 'Reply with OK.', history: [], maxTokens: 16 });
      verifiedModel = cand;
      break;
    } catch (e) {
      if (e.isFatalAuthError || e.isRateLimit) {
        if (!e.isFatalAuthError) e.discoveredModels = models;
        throw e;
      }
      lastErr = e;
      if (!e.isModelUnavailable) break;
    }
  }
  if (!verifiedModel) {
    const finalErr = lastErr || new Error(`Could not verify ${cfg.label} model.`);
    finalErr.discoveredModels = models;
    throw finalErr;
  }

  const latencyMs = Date.now() - t0;
  const allModels = [...new Set([verifiedModel, ...models])].filter(Boolean);

  if (!req.skipGlobalSave) {
    const stored = await chrome.storage.local.get(['providerConfigs']);
    const nextConfigs = {
      ...(stored.providerConfigs || {}),
      [providerId]: { apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, model: verifiedModel }
    };
    await chrome.storage.local.set({ providerConfigs: nextConfigs });
  }

  return { provider: providerId, verifiedModel, models: allModels, latencyMs, baseUrl: cfg.baseUrl };
}

// Vision non-streaming handler (fallback when stream port unavailable)
async function handleGeminiVision(prompt, base64Image) {
  const storage = await chrome.storage.local.get([
    'activeProfileId',
    'apiProfiles',
    'activeApiProvider',
    'providerConfigs',
    'geminiApiKey',
    'geminiModel',
    'thinkingLevel'
  ]);
  const cleanImage = base64Image || '';
  const imageDataUrl = cleanImage.startsWith('data:') ? cleanImage : `data:image/png;base64,${cleanImage}`;
  const mimeMatch = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const cleanBase64 = imageDataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  const visionPrompt =
    prompt ||
    'Analyze this technical diagram, chart, or mathematical formula. Break down its components, flow, meaning, and key concepts in clear, structured markdown:';

  const providerCfg = getActiveProviderConfig(storage);
  if (providerCfg.providerId !== 'gemini') {
    assertProviderReady(providerCfg);
    try {
      const text = providerCfg.protocol === 'anthropic'
        ? await callAnthropicSync(providerCfg, { promptText: visionPrompt, history: [], cleanBase64, mimeType })
        : await callOpenAICompatSync(providerCfg, { promptText: visionPrompt, history: [], imageDataUrl });
      recordProfileUsage(providerCfg.profileId, null);
      return text;
    } catch (e) {
      recordProfileUsage(providerCfg.profileId, e);
      throw e;
    }
  }

  const activeGeminiKey = (providerCfg.apiKey || '').trim();
  const activeGeminiModel = providerCfg.model || storage.geminiModel || 'auto';
  const activeThinking = (providerCfg.thinkingLevel || storage.thinkingLevel || 'LOW').toUpperCase();
  if (!activeGeminiKey) {
    throw new Error('Please enter an API key (Google Gemini, NVIDIA, OpenAI, Claude, or Custom API) in ⚙️ Settings to analyze diagrams and formulas.');
  }

  const contents = [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType, data: cleanBase64 } },
        { text: visionPrompt }
      ]
    }
  ];

  try {
    const text = await callGeminiNonStreaming(activeGeminiKey, contents, visionPrompt, cleanBase64, activeGeminiModel, activeThinking);
    recordProfileUsage(providerCfg.profileId, null);
    return text;
  } catch (e) {
    recordProfileUsage(providerCfg.profileId, e);
    throw e;
  }
}

// Text non-streaming handler (fallback when stream port disconnects before chunks)
async function handleGeminiExplanation(userPrompt, selectedText, history = []) {
  const storage = await chrome.storage.local.get([
    'activeProfileId',
    'apiProfiles',
    'activeApiProvider',
    'providerConfigs',
    'geminiApiKey',
    'geminiModel',
    'thinkingLevel',
    'customEndpoint',
    'lastEngine',
    'defaultEngine',
    'selectedEngine'
  ]);
  const { geminiModel, thinkingLevel, customEndpoint, lastEngine, defaultEngine, selectedEngine } = storage;

  let fullPrompt = '';
  if (userPrompt && selectedText && userPrompt.includes(selectedText)) {
    fullPrompt = userPrompt;
  } else if (userPrompt && selectedText) {
    fullPrompt = `${userPrompt}\n\nSelected text:\n"""\n${selectedText}\n"""`;
  } else {
    fullPrompt = userPrompt || selectedText || 'Explain this clearly:';
  }

  const providerCfg = getActiveProviderConfig(storage);
  if (providerCfg.providerId !== 'gemini') {
    assertProviderReady(providerCfg);
    try {
      const text = providerCfg.protocol === 'anthropic'
        ? await callAnthropicSync(providerCfg, { promptText: fullPrompt, history })
        : await callOpenAICompatSync(providerCfg, { promptText: fullPrompt, history });
      recordProfileUsage(providerCfg.profileId, null);
      return text;
    } catch (e) {
      recordProfileUsage(providerCfg.profileId, e);
      throw e;
    }
  }

  const activeGeminiKey = (providerCfg.apiKey || '').trim();
  const activeGeminiModel = providerCfg.model || geminiModel || 'auto';
  const activeThinking = (providerCfg.thinkingLevel || thinkingLevel || 'LOW').toUpperCase();

  if (activeGeminiKey) {
    const contents = [];
    if (Array.isArray(history)) {
      for (const turn of history.slice(-8)) {
        if (turn && turn.text && (turn.role === 'user' || turn.role === 'model')) {
          contents.push({ role: turn.role, parts: [{ text: turn.text }] });
        }
      }
    }
    contents.push({ role: 'user', parts: [{ text: fullPrompt }] });
    try {
      const text = await callGeminiNonStreaming(activeGeminiKey, contents, fullPrompt, null, activeGeminiModel, activeThinking);
      recordProfileUsage(providerCfg.profileId, null);
      return text;
    } catch (e) {
      recordProfileUsage(providerCfg.profileId, e);
      throw e;
    }
  }

  const isCustomPreferred =
    customEndpoint &&
    customEndpoint.trim() &&
    (selectedEngine === 'custom' || lastEngine === 'custom' || defaultEngine === 'custom' || customEndpoint.includes(':11434') || customEndpoint.includes('/v1/chat/completions') || customEndpoint.includes('/api/'));

  if (isCustomPreferred) {
    return await callCustomEndpoint(customEndpoint.trim(), fullPrompt, selectedText || '');
  }

  return generateQuickSmartAnalysis(selectedText, userPrompt);
}

// Supports Ollama (/api/generate, /api/chat), OpenAI-compatible (/v1/chat/completions), and generic JSON endpoints
async function callCustomEndpoint(endpointUrl, fullPrompt, rawText, signal, modelOverride = '', apiKeyOverride = '') {
  let bodyPayload;
  if (endpointUrl.includes('/v1/chat/completions')) {
    bodyPayload = {
      model: modelOverride || 'local-model',
      messages: [
        { role: 'system', content: MONOCLE_SYSTEM_TEXT },
        { role: 'user', content: fullPrompt }
      ],
      stream: false
    };
  } else if (endpointUrl.includes('/api/chat')) {
    bodyPayload = {
      model: modelOverride || 'llama3.2',
      messages: [{ role: 'user', content: fullPrompt }],
      stream: false
    };
  } else if (endpointUrl.includes('/api/generate')) {
    bodyPayload = {
      model: modelOverride || 'llama3.2',
      prompt: fullPrompt,
      stream: false
    };
  } else {
    bodyPayload = { prompt: fullPrompt, text: rawText };
  }

  const headers = { 'Content-Type': 'application/json' };
  if (apiKeyOverride) headers.Authorization = `Bearer ${apiKeyOverride}`;

  const res = await fetchWithTimeout(
    endpointUrl,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload)
    },
    25000,
    signal
  );

  if (!res.ok) {
    throw new Error(`Custom endpoint error: HTTP ${res.status}`);
  }

  const data = await res.json();
  return (
    data?.choices?.[0]?.message?.content ||
    data?.message?.content ||
    data?.response ||
    data?.text ||
    JSON.stringify(data)
  );
}

// Full Connection Verification: ListModels + real live 1-token inference check
async function testGeminiKey(apiKey, options = {}) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) throw new Error('Please enter an API key.');

  const t0 = Date.now();
  const discovered = await discoverLiveModels(cleanKey, true);
  if (!discovered.models || discovered.models.length === 0) {
    throw new Error(discovered.lastError ? `Google API returned: ${discovered.lastError}` : 'Connected to Google, but no active text-generation models were returned for this key.');
  }

  // Verify live generation actually succeeds on top candidates (catches billing/quota errors immediately)
  const testContents = [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }];
  const probeErrors = [];
  let verifiedModel = null;

  for (const candidate of discovered.models.slice(0, 4)) {
    try {
      await attemptGenerateContentSync(cleanKey, candidate, testContents, 'LOW');
      verifiedModel = candidate;
      break;
    } catch (e) {
      if (e.isFatalAuthError) throw e;
      try {
        await attemptInteractionsSync(cleanKey, candidate, 'Reply with OK.', null, 'LOW');
        verifiedModel = candidate;
        break;
      } catch (e2) {
        if (e2.isFatalAuthError) throw e2;
        probeErrors.push(`${candidate}: ${e.message}`);
      }
    }
  }

  const latencyMs = Date.now() - t0;
  if (!verifiedModel) {
    throw new Error(`API key listed ${discovered.models.length} models, but test inference failed (${probeErrors[0] || 'unknown error'}).`);
  }

  if (!options?.skipGlobalSave) {
    await chrome.storage.local.set({
      geminiApiKey: cleanKey,
      workingGeminiModel: verifiedModel
    });
  }

  return {
    models: discovered.models,
    version: discovered.version,
    verifiedModel,
    latencyMs
  };
}

// Fallback smart preview when no API key is configured yet
function generateQuickSmartAnalysis(text, prompt) {
  const wordCount = (text || '').trim().split(/\s+/).filter(Boolean).length;
  const isTranslation = prompt && prompt.toLowerCase().includes('translat');
  const isCodeRequest =
    prompt &&
    /(code|script|function|program|python|javascript|typescript|java|c\+\+|html|css|sql|rust|go|react|vue|implement|algorithm)/i.test(prompt);

  if (isCodeRequest) {
    return (
      `### 💻 AI API Key Required\n\n` +
      `You asked for code: **"${prompt}"**.\n\n` +
      `• Monocle generates complete working code via **Google Gemini**, **OpenAI**, **Claude**, **Groq**, **OpenRouter**, **DeepSeek**, or a **Custom API/Ollama** source in **⚙️ Settings**.\n` +
      `• Or switch to **ChatGPT / Claude / Gemini Web** in the Side Panel tabs.`
    );
  }

  const sentences = (text || '').split(/(?<=[.?!])\s+/).filter((s) => s.trim().length > 0);
  let keyIdea = sentences[0] || (text || '').slice(0, 120);
  if (keyIdea.length > 150) keyIdea = keyIdea.slice(0, 145) + '...';

  if (isTranslation) {
    return (
      `### 🌐 API Key Needed for Live Translation\n\n` +
      `• **Selected Excerpt:** "${keyIdea}" (${wordCount} words)\n` +
      `• **Next Step:** Open **⚙️ Settings** and pick **Google Gemini**, **OpenAI**, **Claude**, **Groq**, **OpenRouter**, **DeepSeek**, or your **Custom API** key.`
    );
  }

  return (
    `### 💡 Preview (No API Key Configured Yet)\n\n` +
    `• **Excerpt:** ${keyIdea || 'Ready to analyze selected text.'}\n` +
    `• **Length:** ~${wordCount} words\n` +
    `• **Enable Live AI:** Click **⚙️ Settings** in the Side Panel, choose your AI source (**Google Gemini** free or **OpenAI / Claude / Groq / OpenRouter / DeepSeek / Custom API**), paste your key, and click **🔍 Test**!`
  );
}
