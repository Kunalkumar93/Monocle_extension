# Monocle 🧐 — In-Tab Reading Companion & Multi-Model Side Panel

> **Read any article, technical paper, or documentation on any browser without ever switching tabs, copying text back-and-forth, or taking screenshots.**

Monocle is an open-source **Manifest V3 Chrome & Chromium extension** that brings your favorite research and AI tools directly into your current reading tab via an **in-page floating action card** and a **persistent multi-model side panel**.

---

## 💡 Why Monocle?

When reading complex articles or technical documentation, switching tabs to paste context into ChatGPT or Claude breaks your reading flow. 

**Monocle solves this seamlessly:**
* **Highlight any text** $\rightarrow$ A sleek floating action pill appears right next to your cursor.
* **Instant In-Page Card** $\rightarrow$ Get an immediate explanation or summary right on the webpage without losing your place.
* **Docked Side Panel** $\rightarrow$ Sits alongside your reading material with 1-click switching between **ChatGPT, Claude, Gemini, Perplexity**, or **Fast Free Native AI**.
* **Zero Cost:** Works completely free with your existing web accounts or with a 100% free Google Gemini API key (no credit card required).

---

## ✨ Features

### 1. ⚡ Real-Time SSE Token Streaming (Zero Perceived Latency)
* **Instant Typing Feedback:** Answers stream chunk-by-chunk via Server-Sent Events (SSE) with an animated cursor, eliminating waiting pauses.
* **Sub-Second TTFT:** Configurable speed/thinking control (`Fast ~1s` default) using Google's newest Gemini 3.8 Flash, Gemini 4 Hydrogen, and Gemini 3.5 Flash-Lite models.
* **Streamed Everywhere:** Works in both the in-page popover card and docked side panel (including Vision snip explanations).

### 2. 🌐 Multilingual Live Translation & Dual-Language Reading
* **1-Click Translation Pill:** Highlight any phrase or paragraph $\rightarrow$ click **"🌐 Translate"** on the floating pill or in the side panel.
* **Intelligent Dual-Language Breakdown:** Provides fluent translation plus a **"🔍 Key Vocabulary & Nuance Notes"** breakdown of technical terms and idioms.
* **On-The-Fly Language Switcher:** Instant language dropdown badge directly in the popover header (`EN`, `ES`, `FR`, `DE`, `ZH`, `JA`, `KO`, `HI`, `PT`, `IT`, `RU`, `AR`).
* **Whole-Page Translation Mode:** Click **"🌐 Translate Page"** in the Page Intelligence Bar to get executive takeaways in your preferred language.
* **Persistent Preferences:** Choose your target reading language in **⚙️ Settings** (supports 16+ global languages).

### 3. ⚡ Instant In-Page Action Pill & Popover Card
* **Non-Intrusive:** Select text on any article to display a sleek floating pill with **Explain**, **Translate**, **Side Panel**, and **Summary**.
* **Instant Explanations:** Click **"⚡ Explain"** for a quick in-page popover card that breaks down difficult terms into plain English.
* **3-Bullet Summaries:** Click **"📋 Summary"** to distill long paragraphs into 3 bullet points.
* **Follow-Up Questions:** Type questions directly inside the in-page popover without opening any other windows.
* **Complete CSS Isolation:** Built inside an isolated Shadow DOM (`ShadowRoot`), ensuring it never conflicts with or breaks host webpage styles.

### 4. 📄 Full-Page Intelligence & 30-Second TL;DR
* **Executive Summary on Demand:** Click **"⚡ 30s TL;DR"** to get a 2-sentence executive summary plus 3-4 high-impact key takeaways of any article or documentation.
* **Multilingual Page TL;DR:** Click **"🌐 Translate Page"** to translate the executive breakdown into your chosen language.
* **Structured Outlines:** Click **"📑 Outline"** to generate a clear hierarchical breakdown of the article's arguments.
* **Chat with Entire Webpage:** Click **"💬 Chat Page"** to ground your conversation in the entire article.
* **Automatic Reading Stats:** Instantly displays reading time and word count (e.g. `📖 ~4 min read (850 words)`).
* **Right-Click Integration:** Right-click anywhere on any page $\rightarrow$ **"📄 Monocle: 30s TL;DR of Page"** or **"🌐 Monocle: Translate Selection"**.

### 5. 📸 Diagram & Formula Snip Tool (Multimodal Vision)
* **Visual Snip Overlay:** Press **`Alt + S`** or click **"📸 Snip"** in the side panel to activate a precision crosshair selection overlay directly on the webpage.
* **Instant Multimodal AI Analysis:** Snip any flowchart, architecture diagram, or math equation $\rightarrow$ Monocle automatically crops and renders it into the side panel.
* **Specialized Vision Action Chips:**
  * `📊 Explain Diagram`: Deconstructs components, directional arrows, state flow, and core architecture.
  * `🧮 Explain Formula`: Transcribes mathematical formulas to LaTeX and explains what every variable and symbol represents.
  * `📝 Transcribe Text/Code`: Verbatim optical character recognition (OCR) of text, tables, or code embedded inside images.
* **Ask Custom Questions:** Type any question about the snipped diagram directly into the chat.
* **Works on PDFs Too:** Automatically falls back to an interactive in-panel cropper overlay when viewing Chrome native PDFs.
* **Powered by Gemini Vision:** 100% free multimodal vision streaming across Google's newest active Gemini models.

### 6. 💬 Docked Multi-Model Side Panel (Same Tab, Zero Switching)
A persistent native Chrome Side Panel docked on the right side of your window:
* **⚡ Fast Free AI (Native):** Clean, lightning-fast native chat UI powered by Google's free Gemini API or local Ollama with live token streaming.
* **🤖 ChatGPT (Web):** Use your regular free `chatgpt.com` account with full chat history.
* **🧠 Claude (Web):** Use your regular free `claude.ai` account.
* **💎 Google Gemini (Web):** Direct access to `gemini.google.com/app`.
* **🔍 Perplexity (Web):** Direct web search and source-grounded answers via `perplexity.ai`.
* **🌐 Custom AI App:** Connect your own localhost (`http://localhost:3000`) or custom-hosted AI endpoints.

### 7. 📌 Real-Time Live Context Sync ("The Magic Bar")
* As you read and highlight sentences on the page, the side panel **automatically captures the text in real-time**.
* **1-Click Prompt Chips:**
  * `💡 Explain Simply`
  * `🌐 Translate`
  * `📋 Summarize`
  * `🎨 Analogy`
  * `⚖️ Critique / Counter-arguments`
  * `📋 Copy Context`

### 8. 🔑 Resilient Free Gemini AI with Live Model Auto-Discovery
* **Live Model Discovery & Dual-Endpoint Recovery:** Monocle queries Google's `ListModels` endpoint to inspect your key's authorized models dynamically, verifies live inference when testing your key, and supports both `:streamGenerateContent` and `/v1beta/interactions` seamlessly.
* **`🔍 Test` Connection Button:** Easily verify your key and latency in Settings and see all available models in real time.

---

## 🚀 60-Second Installation Guide

### Works in Google Chrome, Microsoft Edge, Brave, and Opera

1. Open your browser and go to the extensions manager:
   * **Chrome / Brave:** `chrome://extensions`
   * **Edge:** `edge://extensions`
2. Turn **ON** the **"Developer mode"** toggle (usually located in the top-right corner).
3. Click the **"Load unpacked"** button in the top-left.
4. Select this extension directory (`omni-ai-extension`).
5. **(Recommended):** Pin the **Monocle** icon to your browser toolbar for quick 1-click access.

> [!TIP]
> **Testing Local Files (like `test-article.html`):**
> If you test the extension on local computer files (`file:///...`), Chrome disables extensions on local files by default. On `chrome://extensions`, click **"Details"** on the Monocle card and toggle **ON "Allow access to file URLs"**. (Live web pages like Wikipedia or Medium work automatically without any extra permissions).

---

## 🧪 Quick Walkthrough (How to Test)

1. Open the included interactive test page in your browser:
   * Double-click `test-article.html` in the extension folder (or open any Wikipedia/Medium article).
2. **Highlight any technical sentence** (e.g., *"variational quantum eigensolvers"* or *"quantum superposition"*).
3. **Test the Floating Pill:**
   * Click **⚡ Explain** $\rightarrow$ An instant glassmorphic card will appear explaining the concept.
   * Type a question in the quick input and press `Enter`.
4. **Test the Docked Side Panel:**
   * Click **💬 Side Panel** (or press `Alt + A`).
   * The side panel opens docked on the right side of your tab with your highlighted text already loaded in the **Selected Context** bar.
   * Toggle between **Fast Free AI**, **ChatGPT**, **Claude**, **Gemini**, and **Perplexity** using the top tab bar.

---

## ⚙️ Adding a 100% Free Gemini API Key (Optional)

For sub-second responses inside the in-page floating bubble and the Fast Free AI tab:
1. Open the Monocle side panel and click **⚙️ Settings** (top-right gear icon).
2. Click the link to open **[Google AI Studio](https://aistudio.google.com/apikey)**.
3. Click **"Create API key"** (takes 10 seconds, zero cost, no credit card required).
4. Paste the key into Monocle Settings.
5. Click **`🔍 Test`** $\rightarrow$ A green message `✅ Connected! Found X active models` will confirm your connection.
6. Click **Save Preferences**.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt + A` | Open Monocle Side Panel & sync currently highlighted text |
| `Alt + S` | Activate Diagram & Formula Snip Tool (Multimodal Vision) |
| `Esc` | Cancel snip crosshair or dismiss in-page floating pill |
| `Enter` | Send message in Fast Free AI chat |
| `Shift + Enter` | New line in chat textarea |

---

## 🔒 Privacy & Permissions

* **100% Client-Side:** Monocle runs entirely in your browser. There is no external middleman server collecting your browsing data or reading history.
* **Direct Connections:** All API requests go directly from your browser to Google AI Studio or your local Ollama/custom server.
* **Storage:** API keys and user preferences are stored securely in your browser's private `chrome.storage.local`.

---

## 📄 License

MIT License. Free to use, modify, and distribute. Contributions and feature requests are welcome!
