# Monocle 🧐 — In-Tab Reading Companion & Multi-Model Side Panel

> **Read any article, technical paper, PDF, or documentation in your browser without switching tabs, breaking focus, or juggling API keys.**

Monocle is an open-source **Manifest V3 browser extension** (Chrome, Edge, Brave, Opera) combining an **in-page Shadow DOM floating action pill & AI popover** with a **persistent multi-model Side Panel** supporting both web AI apps and a multi-provider native **Fast AI** engine.

---

## 💡 Why Monocle?

Switching tabs to paste snippets into ChatGPT, Claude, or Gemini breaks reading flow. **Monocle** keeps everything side-by-side:

* **Highlight any text** $\rightarrow$ A sleek floating pill appears at your cursor with **Explain**, **Custom Prompt**, **Translate**, **Side Panel**, and **Summary**.
* **Instant In-Page Popover** $\rightarrow$ Streams formatted answers, explanations, and copyable code blocks right on the page without losing your scroll position.
* **Docked Multi-Model Side Panel** $\rightarrow$ Instant switching between **Fast AI** (Gemini, NVIDIA NIM, OpenAI, Claude, Groq, OpenRouter, DeepSeek, or local Ollama) and web tabs (**ChatGPT, Claude, Gemini, Perplexity, Custom App**).
* **Multi-Key API Vault** $\rightarrow$ Store multiple API keys across providers and switch keys in 1 click from the header status pill whenever rate limits or quotas hit.

---

## ✨ Features

### 1. 🔑 Multi-Provider Fast AI & Unlimited Multi-Key Vault
Power **Fast AI** and the in-page popover with any API source you prefer, or save multiple keys per provider and swap anytime:
* **✨ Google Gemini (Free API):** Live SSE streaming across `:streamGenerateContent` and `/v1beta/interactions` fallback, `ListModels` auto-discovery (`Auto-detect`, `gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash-lite`), and configurable **Speed vs Reasoning** (`Fast ~1s`, `Balanced`, `Deep Reasoning`).
* **🟢 NVIDIA NIM (`integrate.api.nvidia.com/v1`):** Automatic `/v1/models` catalog discovery & ranking (including `nvidia/nemotron-3.5-lightning-30b-a3b`, `nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3-nano-30b-a3b`, `meta/llama-3.3-70b-instruct`, `qwen/qwen3-coder-480b-a35b-instruct`, `deepseek-ai/deepseek-r1`), active fallback on retired/EOL/404 models, key sanitization, and clear `Public API Endpoints` diagnostics.
* **⚡ OpenAI**, **🧠 Anthropic Claude**, **🚀 Groq**, **🌐 OpenRouter**, **🔥 DeepSeek**, and **🔧 Custom OpenAI-Compatible / Local Ollama** (`http://localhost:11434/v1`).
* **Quick-Switch Vault & Header Switcher:** Add unlimited named key profiles in **⚙️ Settings**, verify inference with **`🔍 Test`**, track usage / quota errors, and click the header pill (`Fast AI ▾`) to swap keys/models without opening Settings.

### 2. ⚡ In-Page Pill, Custom Prompt & Copyable Code Blocks
* **First-Go Custom Prompt:** Highlight text $\rightarrow$ click **`✨ Custom`** directly in the floating pill (or right-click $\rightarrow$ *"Custom Prompt with Selection..."*) to type your exact instruction (e.g. *"Write working code"*, *"Compare with X"*) in one step.
* **Rich Markdown & Code Rendering:** Streamed replies format syntax blocks cleanly with language labels and one-click **`📋 Copy`** buttons.
* **Shadow DOM Isolation:** Runs cleanly inside an isolated `ShadowRoot` with Trusted Types support so host webpage CSS and CSP never break the popup.
* **PDF Support:** In native browser PDF viewers where overlays are blocked, use the right-click context menu or highlight + `Ctrl+C` and click **`📋 Grab`** / **`📋 Sync`** in the Side Panel.

### 3. 🎨 5 Clean Studio Color Themes (Side Panel + Popover)
Switch themes anytime via the header **`Themes`** picker or **⚙️ Settings** — synchronized automatically across both the Side Panel and the in-page popover:
* **🌑 Dark Slate** (default)
* **☀️ Clean Paper Light**
* **🌌 Midnight Navy**
* **🌲 Pine Dark**
* **☕ Warm Espresso**

### 4. 🌐 Multilingual Live Translation (16+ Languages)
* **1-Click Selection Translate:** Click **`🌐 Translate`** in the floating pill or Side Panel for fluent translation plus a vocabulary & nuance breakdown.
* **Quick Language Switcher:** Switch target reading language from the popover header or **⚙️ Settings** (English, Spanish, French, German, Chinese, Japanese, Korean, Hindi, Portuguese, Italian, Russian, Arabic, Dutch, Polish, Turkish, Vietnamese).
* **Whole-Page Translation:** Click **`🌐 Translate`** in the Page Intelligence bar to translate key takeaways of the active page.

### 5. 📄 Page Intelligence Bar
* **Reading Telemetry:** Displays page title and estimated reading time / word count.
* **1-Click Actions:** **`⚡ 30s TL;DR`**, **`🌐 Translate`**, **`📑 Outline`**, **`💬 Page Chat`**, and **`📸 Snip`**.

### 6. 📸 Diagram & Formula Snip Tool (Fast AI & Web Tabs)
* **Crosshair Overlay (`Alt + S`):** Drag across any diagram, chart, code image, or math formula on any webpage.
* **PDF & Restricted Tab Cropper:** Automatically captures the visible tab and opens Monocle's interactive in-panel cropper when inspecting native PDFs or restricted views.
* **Fast AI Vision Chips:** Run **`📊 Explain Diagram`**, **`🧮 Explain Formula`**, or **`📝 Extract Text/Code`**, or ask custom follow-ups.
* **Works in Web AI Tabs Too:** When on **ChatGPT, Claude, Gemini, Perplexity, or Custom App**, Monocle prepares the PNG on your clipboard (`📋 Copy for <App>`) so you can press **`Ctrl + V`** directly into the web composer, or click **`⚡ Analyze in Fast AI`** anytime.

### 7. 💬 Docked Multi-Model Side Panel & Selection Bar
* Toggle effortlessly between **`Fast AI`**, **`ChatGPT`**, **`Claude`**, **`Gemini`**, **`Perplexity`**, and **`Custom`** (`http://localhost:3000` or your own endpoint).
* **Smart Selection Chips:** Highlighting text syncs into the Live Selection card with **`✨ Custom Prompt`** (runs natively in `Fast AI` or formats & copies for pasting into web AI tabs), **`💡 Explain`**, **`🌐 Translate`**, **`📋 Summarize`**, **`🎨 Analogy`**, and **`⚖️ Critique`**.

---

## 🚀 60-Second Installation Guide

### Google Chrome, Microsoft Edge, Brave, and Opera

1. Clone or download this repository (`Monocle_extension`).
2. Open your browser's extensions page:
   * **Chrome / Brave / Opera:** `chrome://extensions`
   * **Microsoft Edge:** `edge://extensions`
3. Turn **ON** **"Developer mode"** (top-right toggle).
4. Click **"Load unpacked"** and select the **`Monocle_extension`** folder.
5. Pin **Monocle** to your toolbar for 1-click access.

> [!TIP]
> **Testing Local Files (`file:///` like `test-article.html`):**
> Browsers disable extensions on local files by default. On `chrome://extensions`, click **Details** on Monocle and enable **"Allow access to file URLs"**. Live web pages work immediately without extra permissions.

---

## 🧪 Quick Walkthrough

1. Open [test-article.html](./test-article.html) or any online article/PDF.
2. **Highlight any paragraph or technical term:**
   * Click **`⚡ Explain`** for an instant in-page glass popover card, or **`✨ Custom`** to type your own prompt immediately.
3. **Open the Side Panel (`Alt + A`):**
   * Highlighted text syncs into **Live Selection** automatically.
   * Click **`⚙️`** to add your free **Google Gemini**, **NVIDIA NIM**, **Groq**, **OpenAI**, or **Claude** API key (or multiple keys in the Quick-Switch Vault), click **`🔍 Test`**, then **Save & Activate**.
4. **Snip a diagram (`Alt + S`):** Drag across any visual and either analyze it in **Fast AI** or paste (`Ctrl + V`) into **ChatGPT / Claude / Gemini**.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt + A` | Open / focus the Monocle Side Panel & sync highlighted selection |
| `Alt + S` | Activate Diagram & Formula Snip Tool (with automatic PDF cropper fallback) |
| `Esc` | Cancel snip overlay or dismiss in-page floating pill / popover |
| `Enter` | Send message in Fast AI chat or custom prompt bar |
| `Shift + Enter` | Insert new line in Fast AI composer |

---

## 🔒 Privacy & Permissions

* **100% Client-Side:** No Monocle backend server collects or proxies your browsing history, selections, or prompts.
* **Direct API Calls:** Requests go straight from your browser to your configured AI provider (Google AI Studio, NVIDIA NIM, OpenAI, Anthropic, Groq, OpenRouter, DeepSeek, or local Ollama).
* **Local Key Storage:** Saved key profiles, active models, themes, and language preferences stay inside `chrome.storage.local` on your device.

---

## 📄 License

MIT License. Free to use, modify, and distribute. Contributions and feature requests are welcome!
