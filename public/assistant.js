/* ============================================================================
   Saathi — Farmilink Voice Assistant (Web Speech API + Gemini backend)
   Adapted from the Vocentra voice-widget architecture.
   Injected via <script src="/assistant.js" data-api-url="..." data-user-id="...">.
   ============================================================================ */
(function () {
  if (window.__SAATHI_ASSISTANT_INITIALIZED__) return;
  window.__SAATHI_ASSISTANT_INITIALIZED__ = true;

  // ── Script / config detection ───────────────────────────────────────────────
  const script =
    document.currentScript ||
    document.querySelector('script[data-user-id]') ||
    document.querySelector('script[src*="assistant.js"]');

  const userId =
    script?.dataset?.userId || script?.getAttribute("data-user-id") || "farmilink-saathi";

  let baseUrl =
    script?.dataset?.apiUrl ||
    script?.getAttribute("data-api-url") ||
    window.location.origin;

  if (!/^https?:\/\//.test(baseUrl)) baseUrl = window.location.origin;

  // ── Inject the widget stylesheet (self-contained, like the Vocentra reference) ─
  // Lets the script work on any page without the host having to link the CSS.
  const cssUrl = (script && script.src && /^https?:\/\//.test(script.src) && !script.src.includes(window.location.host))
    ? new URL("assistant.css", script.src).href
    : "/assistant.css";
  if (!document.querySelector(`link[href="${cssUrl}"]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssUrl;
    document.head.appendChild(link);
  }

  const ASSISTANT_NAME = "Saathi";
  const BUSINESS_NAME = "Farmilink Saathi";

  // Language support (STT + TTS + backend reply language)
  const LANGS = [
    { code: "en", label: "English", bcp: "en-US" },
    { code: "hi", label: "हिंदी", bcp: "hi-IN" },
    { code: "mr", label: "मराठी", bcp: "mr-IN" },
    { code: "gu", label: "ગુજરાતી", bcp: "gu-IN" },
  ];
  let selectedLang = "en";

  // Minimal client-side navigation fallback
  const PAGE_MAP = {
    "farmer-dashboard": "/farmer/dashboard",
    marketplace: "/marketplace",
    "farmer-produce": "/farmer/produce",
    "farmer-orders": "/farmer/orders",
    login: "/login",
    home: "/",
  };

  // ── State ────────────────────────────────────────────────────────────────────
  const STATE = { IDLE: "idle", LISTENING: "listening", THINKING: "thinking", SPEAKING: "speaking" };
  const STATE_LABELS = {
    idle: "Tap the mic and speak",
    listening: "Listening…",
    thinking: "Thinking…",
    speaking: "Saathi is speaking…",
  };
  let currentState = STATE.IDLE;
  let isOpen = false;
  let recognition = null;
  let conversationHistory = [];
  let currentUtterance = null;

  const MIC_SVG = `
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
      <line x1="8" y1="22" x2="16" y2="22" />
    </svg>`;
  const SEND_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>`;

  // ── Chat history helper ─────────────────────────────────────────────────────────
  function appendChatMessage(role, text) {
    const chat = document.getElementById("vocentra-chat");
    if (!chat || !text) return;
    const msg = document.createElement("div");
    msg.className = "vocentra-msg vocentra-msg--" + role;
    const label = document.createElement("span");
    label.className = "vocentra-msg-label";
    label.textContent = role === "user" ? "You" : ASSISTANT_NAME;
    const textEl = document.createElement("span");
    textEl.className = "vocentra-msg-text";
    textEl.textContent = text;
    msg.appendChild(label);
    msg.appendChild(textEl);
    chat.appendChild(msg);
    chat.scrollTop = chat.scrollHeight;
  }

  // ── DOM ──────────────────────────────────────────────────────────────────────
  function createWidgetDOM() {
    const container = document.createElement("div");
    container.id = "vocentra-widget-container";

    const langBtns = LANGS.map(
      (l) =>
        `<button type="button" class="vocentra-lang-btn${l.code === selectedLang ? " active" : ""}" data-lang="${l.code}">${l.label}</button>`
    ).join("");

    const WAVE_BARS = Array.from({ length: 20 }, (_, i) => 0.35 + ((i * 7) % 10) / 18)
      .map(
        (h, i) =>
          `<span class="vocentra-wave-bar idle" style="height:${10 + h * 26}px; animation-delay:${i * 0.05}s;"></span>`
      )
      .join("");

    container.innerHTML = `
      <div class="vocentra-popup" id="vocentra-popup-card">
        <button type="button" class="vocentra-close-btn" id="vocentra-close-btn" aria-label="Close assistant">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div class="vocentra-orb-wrap">
          <div class="vocentra-orb" id="vocentra-orb"></div>
          <div class="vocentra-orb-glow" id="vocentra-orb-glow"></div>
        </div>

        <h2 class="vocentra-title" id="vocentra-title"></h2>
        <p class="vocentra-sub" id="vocentra-sub"></p>

        <div class="vocentra-chat" id="vocentra-chat" aria-live="polite">
          <div class="vocentra-msg vocentra-msg--assistant">
            <span class="vocentra-msg-label">${ASSISTANT_NAME}</span>
            <span class="vocentra-msg-text">Hello! I'm ${ASSISTANT_NAME}, your voice assistant for ${BUSINESS_NAME}. Ask me to list your produce, create a listing, show mandi prices, or open a page — speak or type below.</span>
          </div>
        </div>

        <div class="vocentra-listening" id="vocentra-status">${STATE_LABELS.idle}</div>

        <div class="vocentra-transcript" id="vocentra-transcript"></div>

        <div class="vocentra-langs" id="vocentra-langs">${langBtns}</div>

        <div class="vocentra-waveform" id="vocentra-waveform">${WAVE_BARS}</div>

        <div class="vocentra-mic-wrap">
          <div class="vocentra-mic-glow" id="vocentra-mic-glow"></div>
          <button type="button" class="vocentra-mic-btn" id="vocentra-mic-btn" aria-label="Start voice input">${MIC_SVG}</button>
        </div>

        <div class="vocentra-text-row">
          <input class="vocentra-text-input" id="vocentra-text-input" placeholder="Type a message…" />
          <button class="vocentra-text-send" id="vocentra-text-send" aria-label="Send">${SEND_SVG}</button>
        </div>

        <p class="vocentra-hint">Speaks English · हिंदी · मराठी · ગુજરાતી</p>
      </div>

      <div class="vocentra-launcher-wrap">
        <div class="vocentra-launcher-badge" id="vocentra-launcher-badge">Talk with ${ASSISTANT_NAME}</div>
        <button type="button" class="vocentra-launcher-btn" id="vocentra-launcher-btn" aria-label="Open voice assistant">
          <div class="vocentra-launcher-glow" id="vocentra-launcher-glow"></div>
          <span class="vocentra-launcher-mic-icon">${MIC_SVG}</span>
          <svg class="vocentra-launcher-close-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    `;

    document.body.appendChild(container);
    setupEventListeners(container);
    updateAssistantUI();

    // language switching
    container.querySelectorAll(".vocentra-lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedLang = btn.getAttribute("data-lang") || "en";
        container
          .querySelectorAll(".vocentra-lang-btn")
          .forEach((b) => b.classList.toggle("active", b === btn));
      });
    });
  }

  function setState(state) {
    currentState = state;
    const popup = document.getElementById("vocentra-popup-card");
    const statusEl = document.getElementById("vocentra-status");
    const transcriptEl = document.getElementById("vocentra-transcript");
    const micBtn = document.getElementById("vocentra-mic-btn");
    const waveBars = document.querySelectorAll(".vocentra-wave-bar");
    const orb = document.getElementById("vocentra-orb");
    const orbGlow = document.getElementById("vocentra-orb-glow");

    if (statusEl) statusEl.textContent = STATE_LABELS[state] || STATE_LABELS.idle;

    if (popup) {
      popup.classList.remove("state-idle", "state-listening", "state-thinking", "state-speaking");
      popup.classList.add("state-" + state);
    }

    const active = state === STATE.LISTENING || state === STATE.SPEAKING;
    waveBars.forEach((bar) => bar.classList.toggle("idle", !active));

    if (orb) {
      orb.classList.remove("orb--listening", "orb--thinking", "orb--speaking");
      if (state !== STATE.IDLE) orb.classList.add("orb--" + state);
    }
    if (orbGlow) {
      orbGlow.classList.remove("orb--listening", "orb--thinking", "orb--speaking");
      if (state !== STATE.IDLE) orbGlow.classList.add("orb--" + state);
    }

    if (micBtn) {
      const locked = state === STATE.THINKING || state === STATE.SPEAKING;
      micBtn.disabled = locked;
      micBtn.style.opacity = locked ? "0.6" : "1";
      micBtn.classList.toggle("listening", state === STATE.LISTENING);
    }

    if (transcriptEl) transcriptEl.style.opacity = state === STATE.IDLE ? "0" : "0.95";
  }

  function updateAssistantUI() {
    const title = document.getElementById("vocentra-title");
    const sub = document.getElementById("vocentra-sub");
    const badge = document.getElementById("vocentra-launcher-badge");
    if (title) title.textContent = `Hello! I'm ${ASSISTANT_NAME}`;
    if (sub) sub.textContent = `Voice assistant for ${BUSINESS_NAME}`;
    if (badge) badge.textContent = `Talk with ${ASSISTANT_NAME}`;
  }

  // ── Speech Recognition (STT) ──────────────────────────────────────────────────
  let accumulatedTranscript = "";
  let silenceTimer = null;
  const SILENCE_TIMEOUT_MS = 1400;

  function getLangBCP() {
    return (LANGS.find((l) => l.code === selectedLang) || LANGS[0]).bcp;
  }

  function initSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return null;
    const sr = new SpeechRec();
    sr.continuous = true;
    sr.interimResults = true;
    sr.lang = getLangBCP();

    sr.onstart = () => {
      accumulatedTranscript = "";
      setState(STATE.LISTENING);
    };
    sr.onresult = (event) => {
      let sessionFinal = "";
      let interim = "";
      for (let i = 0; i < event.results.length; ++i) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) sessionFinal += text + " ";
        else interim += text;
      }
      accumulatedTranscript = (sessionFinal + interim).trim();
      const t = document.getElementById("vocentra-transcript");
      if (t && accumulatedTranscript) t.textContent = `You: ${accumulatedTranscript}`;
      if (silenceTimer) clearTimeout(silenceTimer);
      if (accumulatedTranscript) {
        silenceTimer = setTimeout(commitSpeechQuery, SILENCE_TIMEOUT_MS);
      }
    };
    sr.onerror = (e) => {
      console.warn("[Saathi] STT error:", e.error);
      if (silenceTimer) clearTimeout(silenceTimer);
      const t = document.getElementById("vocentra-transcript");
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        if (t) t.textContent = "Microphone access denied.";
      }
      if (currentState === STATE.LISTENING) setState(STATE.IDLE);
    };
    sr.onend = () => {
      if (silenceTimer) clearTimeout(silenceTimer);
      if (currentState === STATE.LISTENING) {
        if (accumulatedTranscript.trim()) commitSpeechQuery();
        else setState(STATE.IDLE);
      }
    };
    return sr;
  }

  function commitSpeechQuery() {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    const query = accumulatedTranscript.trim();
    accumulatedTranscript = "";
    if (recognition) {
      try { recognition.stop(); } catch (e) {}
    }
    if (query) handleUserQuery(query);
    else setState(STATE.IDLE);
  }

  function toggleListening() {
    if (!recognition) recognition = initSpeechRecognition();
    if (!recognition) {
      speakResponse(`Hello! I'm ${ASSISTANT_NAME}. Voice input isn't supported in this browser, but you can type below.`);
      return;
    }
    if (currentState === STATE.LISTENING) {
      if (accumulatedTranscript.trim()) commitSpeechQuery();
      else {
        try { recognition.stop(); } catch (e) {}
        setState(STATE.IDLE);
        const t = document.getElementById("vocentra-transcript");
        if (t) t.textContent = "";
      }
    } else if (currentState === STATE.IDLE) {
      accumulatedTranscript = "";
      srRelang();
      try { recognition.start(); } catch (e) { setState(STATE.IDLE); }
    }
  }

  function srRelang() {
    if (recognition) {
      try { recognition.lang = getLangBCP(); } catch (e) {}
    }
  }

  // ── Speech Synthesis (TTS) ────────────────────────────────────────────────────
  let speechKeepAliveInterval = null;

  function pickVoice(langBCP) {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase() === langBCP.toLowerCase()) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langBCP.slice(0, 2).toLowerCase())) ||
      null
    );
  }

  function speakResponse(text, onComplete) {
    if (!("speechSynthesis" in window)) {
      if (onComplete) onComplete();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      if (speechKeepAliveInterval) { clearInterval(speechKeepAliveInterval); speechKeepAliveInterval = null; }
      window.speechSynthesis.resume();
    } catch (e) {}

    const cleanText = text.replace(/\[NAVIGATE(?::|_PATH:)\s*[^\]]+\]/gi, "").trim();
    if (!cleanText) { if (onComplete) onComplete(); return; }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    currentUtterance = utterance;
    const bcp = getLangBCP();
    utterance.lang = bcp;
    const v = pickVoice(bcp);
    if (v) utterance.voice = v;
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    let completed = false;
    let safetyTimer = null;
    function finish() {
      if (completed) return;
      completed = true;
      if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
      if (speechKeepAliveInterval) { clearInterval(speechKeepAliveInterval); speechKeepAliveInterval = null; }
      if (onComplete) onComplete();
    }
    utterance.onstart = () => {
      setState(STATE.SPEAKING);
      speechKeepAliveInterval = setInterval(() => {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.pause();
          window.speechSynthesis.resume();
        } else { clearInterval(speechKeepAliveInterval); speechKeepAliveInterval = null; }
      }, 10000);
    };
    utterance.onend = finish;
    utterance.onerror = () => finish();
    const watchdogMs = Math.max(15000, (cleanText.length / 4) * 1000 + 10000);
    safetyTimer = setTimeout(() => { if (!completed) finish(); }, watchdogMs);
    window.speechSynthesis.speak(utterance);
  }

  // ── Chat with backend ────────────────────────────────────────────────────────
  function getToken() {
    try {
      return localStorage.getItem("kn_token") || localStorage.getItem("kisanexus_token") || null;
    } catch (e) { return null; }
  }

  function normalizeNav(target) {
    if (!target) return null;
    if (target.startsWith("/")) return target;
    if (PAGE_MAP[target]) return PAGE_MAP[target];
    return "/" + target.replace(/^\/+/, "");
  }

  async function handleUserQuery(text) {
    const query = text.trim();
    if (!query) return;
    try { if (recognition) recognition.stop(); } catch (e) {}

    const transcriptEl = document.getElementById("vocentra-transcript");
    if (transcriptEl) transcriptEl.textContent = `You: ${query}`;
    appendChatMessage("user", query);
    setState(STATE.THINKING);
    conversationHistory.push({ role: "user", text: query });

    let reply = "";
    let navigateTo = null;

    try {
      const resp = await fetch(`${baseUrl}/api/assistant/${encodeURIComponent(userId)}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          message: query,
          conversationHistory,
          currentPageUrl: window.location.href,
          token: getToken(),
          lang: selectedLang,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        reply = data.reply || "";
        navigateTo = data.navigateTo ? normalizeNav(data.navigateTo) : null;
      }
    } catch (err) {
      console.error("[Saathi] chat error:", err);
    }

    if (!reply) reply = `I'm ${ASSISTANT_NAME} from ${BUSINESS_NAME}. How can I help you today?`;

    conversationHistory.push({ role: "assistant", text: reply });

    // Fallback: parse any [NAVIGATE: key] left in the text
    const navMatch = reply.match(/\[NAVIGATE:\s*([^\]]+)\]/i) || reply.match(/\[NAVIGATE_PATH:\s*([^\]]+)\]/i);
    if (navMatch) {
      const t = normalizeNav(navMatch[1].trim()) || navMatch[1].trim();
      if (!navigateTo) navigateTo = t.startsWith("/") ? t : PAGE_MAP[t] || "/" + t.replace(/^\/+/, "");
      reply = reply.replace(navMatch[0], "").trim();
    }

    // The chat bubble is the source of truth for the reply; keep the live transcript clear.
    if (transcriptEl) transcriptEl.textContent = "";
    appendChatMessage("assistant", reply);

    speakResponse(reply, () => {
      if (transcriptEl) transcriptEl.textContent = "";
      setState(STATE.IDLE);
      if (navigateTo) {
        setTimeout(() => { window.location.href = navigateTo; }, 600);
      }
    });
  }

  // ── Events ────────────────────────────────────────────────────────────────────
  function setupEventListeners(container) {
    const launcherBtn = container.querySelector("#vocentra-launcher-btn");
    const closeBtn = container.querySelector("#vocentra-close-btn");
    const micBtn = container.querySelector("#vocentra-mic-btn");
    const textSend = container.querySelector("#vocentra-text-send");
    const textInput = container.querySelector("#vocentra-text-input");

    function openPopup() {
      isOpen = true;
      container.classList.add("vocentra-widget-open");
      setState(STATE.IDLE);
    }
    function closePopup() {
      isOpen = false;
      container.classList.remove("vocentra-widget-open");
      if (silenceTimer) { clearTimeout(silenceTimer); silenceTimer = null; }
      if (recognition) { try { recognition.stop(); } catch (e) {} }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setState(STATE.IDLE);
      const t = document.getElementById("vocentra-transcript");
      if (t) t.textContent = "";
    }
    function togglePopup() { isOpen ? closePopup() : openPopup(); }

    launcherBtn.addEventListener("click", togglePopup);
    if (closeBtn) closeBtn.addEventListener("click", closePopup);
    micBtn.addEventListener("click", toggleListening);
    if (textSend) textSend.addEventListener("click", () => {
      const val = textInput.value.trim();
      if (val) { textInput.value = ""; handleUserQuery(val); }
    });
    if (textInput) textInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const val = textInput.value.trim();
        if (val) { textInput.value = ""; handleUserQuery(val); }
      }
    });
  }

  // ── Boot ──────────────────────────────────────────────────────────────────────
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createWidgetDOM);
  } else {
    createWidgetDOM();
  }
})();
