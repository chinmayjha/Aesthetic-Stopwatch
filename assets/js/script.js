/**
 * ==========================================================================
 * CADENCE — Precision Stopwatch, Countdown Timer & Pomodoro (v2.0.1)
 * Zero-dependency, offline-first modular timing engine
 * ==========================================================================
 */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // CONSTANTS & DEFAULTS
  // ------------------------------------------------------------------------
  const STORAGE_KEYS = {
    settings: "cadence_settings_v2",
    state: "cadence_state_v2",
    history: "cadence_history_v2",
    wallpaper: "cadence_wallpaper_v2",
  };

  const DEFAULT_TITLE = "Cadence — Minimal Stopwatch, Countdown Timer & Pomodoro";
  const SHARE_BASE_URL = "https://cadence.chinmayjha.tech/";
  const DIAL_RADIUS = 154;
  const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS; // ~967.61
  const MAX_TIMER_SEC = 99 * 3600 + 59 * 60 + 59; // 99:59:59
  const MAX_TIMER_MS = MAX_TIMER_SEC * 1000;
  const MAX_HISTORY_ITEMS = 120;
  const MIN_LOG_MS = 5000;

  const DEFAULT_SETTINGS = {
    theme: "obsidian", // obsidian | paper | oled | atmosphere
    accent: "#ff5500",
    view: "dial", // dial | minimal
    centiseconds: true,
    autoAdvance: false,
    sound: true,
    vibration: true,
    wakeLock: true,
    focusCue: false,
    pomoFocusMin: 25,
    pomoShortMin: 5,
    pomoLongMin: 15,
  };

  const FOCUS_CUES = [
    "Small, deliberate blocks compound faster than frantic marathons.",
    "One task. One timer. Everything else can wait.",
    "Consistency beats intensity when the clock resets tomorrow.",
    "Measure the work, not the noise around it.",
    "Start before you feel ready; momentum follows action.",
    "Protect the current minute—the hour takes care of itself.",
    "Slow is smooth, and smooth is fast.",
    "Finish the interval cleanly; rest just as intentionally.",
    "Clarity comes from doing, not overplanning.",
    "Attention is finite. Spend it on purpose.",
  ];

  const ICONS = {
    play: '<polygon points="6 4 20 12 6 20 6 4"></polygon>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>',
    restart: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path><path d="M3 3v5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>',
    expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    compress: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  };

  // ------------------------------------------------------------------------
  // UTILITIES
  // ------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  function safeStorageGet(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, "0");
  }

  function formatParts(ms, includeMs = false) {
    const safeMs = Math.max(0, Math.floor(ms));
    const totalSeconds = Math.floor(safeMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const centis = Math.floor((safeMs % 1000) / 10);

    const main =
      hours > 0
        ? `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
        : `${pad2(minutes)}:${pad2(seconds)}`;

    return {
      main,
      ms: includeMs ? `.${pad2(centis)}` : "",
      hasHours: hours > 0,
      full: includeMs ? `${main}.${pad2(centis)}` : main,
    };
  }

  function formatDelta(deltaMs) {
    const sign = deltaMs >= 0 ? "+" : "-";
    const abs = Math.abs(deltaMs);
    if (abs < 60000) {
      return `${sign}${(abs / 1000).toFixed(2)}s`;
    }
    const mins = Math.floor(abs / 60000);
    const secs = Math.floor((abs % 60000) / 1000);
    return `${sign}${mins}:${pad2(secs)}`;
  }

  function formatDurationHuman(ms) {
    const totalSec = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}h ${pad2(m)}m`;
    if (m > 0) return `${m}m ${pad2(s)}s`;
    return `${s}s`;
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 255, g: 85, b: 0 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex(r, g, b) {
    const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function getHoverAccent(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Lighten very dark custom accents on hover; darken normal/bright accents cleanly
    if (lum < 0.18) {
      return rgbToHex(r + (255 - r) * 0.18, g + (255 - g) * 0.18, b + (255 - b) * 0.18);
    }
    return rgbToHex(r * 0.87, g * 0.87, b * 0.87);
  }

  function getContrastColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? "#111316" : "#ffffff";
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  // ------------------------------------------------------------------------
  // AUDIO ENGINE (Single Reused AudioContext — Zero Leaks)
  // ------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
    }

    ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    play(type, enabled) {
      if (!enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      const tone = (freq, startOffset, duration, peakGain = 0.08, wave = "sine") => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      switch (type) {
        case "start":
          tone(660, 0, 0.08, 0.06, "triangle");
          tone(880, 0.045, 0.09, 0.05, "sine");
          break;
        case "pause":
          tone(520, 0, 0.08, 0.055, "triangle");
          tone(390, 0.05, 0.1, 0.045, "sine");
          break;
        case "lap":
          tone(988, 0, 0.065, 0.05, "sine");
          break;
        case "reset":
          tone(440, 0, 0.09, 0.05, "sine");
          break;
        case "complete":
          tone(523.25, 0, 0.45, 0.09, "sine");
          tone(659.25, 0.14, 0.5, 0.09, "sine");
          tone(783.99, 0.28, 0.75, 0.1, "triangle");
          break;
        default:
          break;
      }
    }
  }

  // ------------------------------------------------------------------------
  // SCREEN WAKE LOCK MANAGER
  // ------------------------------------------------------------------------
  class WakeLockManager {
    constructor() {
      this.sentinel = null;
      this.wanted = false;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && this.wanted) {
          this.acquire();
        }
      });
    }

    async sync(shouldHold) {
      this.wanted = Boolean(shouldHold);
      if (!("wakeLock" in navigator)) return;
      if (this.wanted && !this.sentinel) {
        await this.acquire();
      } else if (!this.wanted && this.sentinel) {
        await this.release();
      }
    }

    async acquire() {
      if (!("wakeLock" in navigator) || this.sentinel) return;
      try {
        this.sentinel = await navigator.wakeLock.request("screen");
        this.sentinel.addEventListener("release", () => {
          this.sentinel = null;
        });
      } catch {
        this.sentinel = null;
      }
    }

    async release() {
      if (!this.sentinel) return;
      try {
        await this.sentinel.release();
      } catch {}
      this.sentinel = null;
    }
  }

  // ------------------------------------------------------------------------
  // OVERLAY MANAGER (Drawers & Modals with Focus Restoration & Trap)
  // ------------------------------------------------------------------------
  class OverlayManager {
    constructor(backdrop) {
      this.backdrop = backdrop;
      this.activeEl = null;
      this.triggerEl = null;

      this.backdrop?.addEventListener("click", () => this.close());

      document.querySelectorAll("[data-close-overlay]").forEach((btn) => {
        btn.addEventListener("click", () => this.close());
      });

      document.addEventListener("keydown", (e) => {
        if (!this.activeEl) return;
        if (e.key === "Escape") {
          e.preventDefault();
          this.close();
          return;
        }
        if (e.key === "Tab") {
          this.trapFocus(e);
        }
      });
    }

    open(el, trigger = document.activeElement) {
      if (!el) return;
      if (this.activeEl && this.activeEl !== el) {
        this.close(false);
      }
      this.activeEl = el;
      this.triggerEl = trigger instanceof HTMLElement ? trigger : null;

      this.backdrop?.classList.add("is-open");
      this.backdrop?.setAttribute("aria-hidden", "false");
      el.classList.add("is-open");
      el.setAttribute("aria-hidden", "false");
      document.body.classList.add("scroll-locked");

      requestAnimationFrame(() => {
        const focusable = this.getFocusable(el);
        (focusable[0] || el).focus({ preventScroll: true });
      });
    }

    close(restoreFocus = true) {
      if (!this.activeEl) return;
      this.activeEl.classList.remove("is-open");
      this.activeEl.setAttribute("aria-hidden", "true");
      this.backdrop?.classList.remove("is-open");
      this.backdrop?.setAttribute("aria-hidden", "true");
      document.body.classList.remove("scroll-locked");

      const prevTrigger = this.triggerEl;
      this.activeEl = null;
      this.triggerEl = null;

      if (restoreFocus && prevTrigger && prevTrigger.isConnected) {
        prevTrigger.focus({ preventScroll: true });
      }
    }

    isOpen(el = null) {
      return el ? this.activeEl === el : Boolean(this.activeEl);
    }

    getFocusable(root) {
      return Array.from(
        root.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]):not([hidden]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((node) => node.offsetParent !== null);
    }

    trapFocus(e) {
      const focusable = this.getFocusable(this.activeEl);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ------------------------------------------------------------------------
  // MAIN APPLICATION CONTROLLER
  // ------------------------------------------------------------------------
  class CadenceApp {
    constructor() {
      this.settings = { ...DEFAULT_SETTINGS, ...(safeStorageGet(STORAGE_KEYS.settings) || {}) };
      this.history = Array.isArray(safeStorageGet(STORAGE_KEYS.history))
        ? safeStorageGet(STORAGE_KEYS.history)
        : [];

      this.mode = "stopwatch"; // stopwatch | timer | pomodoro
      this.isEditingTimer = false;
      this.lapSearchQuery = "";
      this.undoSnapshot = null;
      this.undoTimeout = null;
      this.autoAdvanceTimer = null;
      this.focusCueIndex = Math.floor(Math.random() * FOCUS_CUES.length);
      this.deferredInstallPrompt = null;
      this.rafId = null;
      this.bgIntervalId = null;
      this.lastTitleText = "";
      this.pipWindow = null;
      this.pipEls = null;

      // Independent state for all 3 modes
      this.state = {
        stopwatch: {
          running: false,
          elapsedMs: 0,
          startedAt: null,
          laps: [],
        },
        timer: {
          running: false,
          finished: false,
          durationMs: 5 * 60 * 1000,
          remainingMs: 5 * 60 * 1000,
          endsAt: null,
          label: "",
        },
        pomodoro: {
          running: false,
          finished: false,
          phase: "focus",
          cycleIndex: 0,
          remainingMs: this.settings.pomoFocusMin * 60 * 1000,
          durationMs: this.settings.pomoFocusMin * 60 * 1000,
          endsAt: null,
          label: "",
        },
      };

      this.sound = new SoundEngine();
      this.wakeLock = new WakeLockManager();

      this.cacheDom();
      this.overlays = new OverlayManager(this.dom.backdrop);

      this.buildDialTicks();
      this.restoreState();
      this.applySettings();
      this.restoreWallpaper();
      this.syncModeFromHash();
      this.bindEvents();
      this.setupBatteryOptimization();
      this.setupPwa();
      this.setupPipAvailability();

      this.renderAll();
      this.ensureLoopState();
    }

    // ----------------------------------------------------------------------
    // DOM CACHE
    // ----------------------------------------------------------------------
    cacheDom() {
      this.dom = {
        root: document.documentElement,
        pageTitle: $("pageTitle"),
        themeColorMeta: $("themeColorMeta"),
        bgLayer: $("bgLayer"),
        brandHome: $("brandHome"),
        installAppBtn: $("installAppBtn"),

        // Tabs & Header actions
        modeTabs: Array.from(document.querySelectorAll(".mode-tab")),
        viewToggleBtn: $("viewToggleBtn"),
        pipBtn: $("pipBtn"),
        fullscreenBtn: $("fullscreenBtn"),
        fullscreenIcon: $("fullscreenIcon"),
        historyBtn: $("historyBtn"),
        historyBadge: $("historyBadge"),
        settingsBtn: $("settingsBtn"),

        // Context Bars
        stopwatchContext: $("stopwatchContext"),
        precisionToggle: $("precisionToggle"),
        timerContext: $("timerContext"),
        timerPresetBtns: Array.from(document.querySelectorAll("[data-preset-sec]")),
        editTimerBtn: $("editTimerBtn"),
        pomoContext: $("pomoContext"),
        pomoPhaseBtns: Array.from(document.querySelectorAll("[data-pomo-phase]")),
        pomoCycle: $("pomoCycle"),

        // Dial & Readout
        dialTicks: $("dialTicks"),
        dialProgress: $("dialProgress"),
        dialMarkerGroup: $("dialMarkerGroup"),
        statusText: $("statusText"),
        timeDisplay: $("timeDisplay"),
        timeMain: $("timeMain"),
        timeMs: $("timeMs"),
        timerEditor: $("timerEditor"),
        timerHours: $("timerHours"),
        timerMinutes: $("timerMinutes"),
        timerSeconds: $("timerSeconds"),
        liveSplit: $("liveSplit"),
        intentionInput: $("intentionInput"),

        // Controls
        secondaryLeftBtn: $("secondaryLeftBtn"),
        secondaryLeftLabel: $("secondaryLeftLabel"),
        primaryBtn: $("primaryBtn"),
        primaryBtnIcon: $("primaryBtnIcon"),
        primaryBtnLabel: $("primaryBtnLabel"),
        resetBtn: $("resetBtn"),

        // Laps Panel
        lapsPanel: $("lapsPanel"),
        lapsCount: $("lapsCount"),
        copyLapsBtn: $("copyLapsBtn"),
        exportLapsBtn: $("exportLapsBtn"),
        clearLapsBtn: $("clearLapsBtn"),
        statBest: $("statBest"),
        statAvg: $("statAvg"),
        statSlow: $("statSlow"),
        lapSearch: $("lapSearch"),
        lapSearchClear: $("lapSearchClear"),
        lapsList: $("lapsList"),
        lapsEmptySearch: $("lapsEmptySearch"),

        // Footer
        focusCue: $("focusCue"),
        shortcutsBtn: $("shortcutsBtn"),
        shareBtn: $("shareBtn"),
        aboutBtn: $("aboutBtn"),

        // Overlays
        backdrop: $("backdrop"),
        settingsDrawer: $("settingsDrawer"),
        historyDrawer: $("historyDrawer"),
        shortcutsModal: $("shortcutsModal"),
        shareModal: $("shareModal"),
        aboutModal: $("aboutModal"),

        // Settings Controls
        themeBtns: Array.from(document.querySelectorAll("[data-theme-option]")),
        wallpaperUpload: $("wallpaperUpload"),
        clearWallpaperBtn: $("clearWallpaperBtn"),
        accentBtns: Array.from(document.querySelectorAll("[data-accent]")),
        accentPicker: $("accentPicker"),
        viewBtns: Array.from(document.querySelectorAll("[data-view-option]")),
        pomoFocusInput: $("pomoFocusInput"),
        pomoShortInput: $("pomoShortInput"),
        pomoLongInput: $("pomoLongInput"),
        centisecondsToggle: $("centisecondsToggle"),
        autoAdvanceToggle: $("autoAdvanceToggle"),
        soundToggle: $("soundToggle"),
        vibrationToggle: $("vibrationToggle"),
        wakeLockToggle: $("wakeLockToggle"),
        focusCueToggle: $("focusCueToggle"),
        resetSettingsBtn: $("resetSettingsBtn"),

        // History Controls
        historyTodayTime: $("historyTodayTime"),
        historyTodayPomos: $("historyTodayPomos"),
        historyList: $("historyList"),
        historyEmpty: $("historyEmpty"),
        exportHistoryBtn: $("exportHistoryBtn"),
        clearHistoryBtn: $("clearHistoryBtn"),

        // Share Controls
        shareUrlInput: $("shareUrlInput"),
        copyShareUrlBtn: $("copyShareUrlBtn"),
        socialBtns: Array.from(document.querySelectorAll(".social-btn[data-platform]")),

        // Regions
        toastRegion: $("toastRegion"),
        srAnnouncer: $("srAnnouncer"),
      };
    }

    // ----------------------------------------------------------------------
    // SVG CHRONOGRAPH DIAL GENERATION
    // ----------------------------------------------------------------------
    buildDialTicks() {
      if (!this.dom.dialTicks) return;
      const svgNS = "http://www.w3.org/2000/svg";
      const frag = document.createDocumentFragment();
      const cx = 180;
      const cy = 180;

      for (let i = 0; i < 60; i++) {
        const isMajor = i % 5 === 0;
        const angleRad = ((i * 6 - 90) * Math.PI) / 180;
        const outerR = 171;
        const innerR = isMajor ? 161 : 165.5;

        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", (cx + innerR * Math.cos(angleRad)).toFixed(2));
        line.setAttribute("y1", (cy + innerR * Math.sin(angleRad)).toFixed(2));
        line.setAttribute("x2", (cx + outerR * Math.cos(angleRad)).toFixed(2));
        line.setAttribute("y2", (cy + outerR * Math.sin(angleRad)).toFixed(2));
        line.setAttribute("class", isMajor ? "dial-tick dial-tick--major" : "dial-tick");
        frag.appendChild(line);
      }

      this.dom.dialTicks.innerHTML = "";
      this.dom.dialTicks.appendChild(frag);
      this.dom.dialProgress?.setAttribute("stroke-dasharray", DIAL_CIRCUMFERENCE.toFixed(2));
    }

    // ----------------------------------------------------------------------
    // SETTINGS, THEME & WALLPAPER
    // ----------------------------------------------------------------------
    applySettings() {
      const s = this.settings;
      const root = this.dom.root;

      // Theme & mobile status-bar color
      root.setAttribute("data-theme", s.theme);
      const themeHex = s.theme === "paper" ? "#f5f4f0" : s.theme === "oled" ? "#000000" : "#0b0c0e";
      this.dom.themeColorMeta?.setAttribute("content", themeHex);

      // View mode
      root.setAttribute("data-view", s.view);

      // Accent palette tokens (valid 6-digit hover hex guaranteed)
      const { r, g, b } = hexToRgb(s.accent);
      const hoverHex = getHoverAccent(s.accent);
      root.style.setProperty("--accent", s.accent);
      root.style.setProperty("--accent-hover", hoverHex);
      root.style.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, 0.14)`);
      root.style.setProperty("--accent-border", `rgba(${r}, ${g}, ${b}, 0.36)`);
      root.style.setProperty("--accent-contrast", getContrastColor(s.accent));

      // Sync Settings Drawer UI controls
      this.dom.themeBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.themeOption === s.theme);
      });

      this.dom.accentBtns.forEach((btn) => {
        btn.classList.toggle(
          "is-active",
          btn.dataset.accent.toLowerCase() === s.accent.toLowerCase()
        );
      });
      if (this.dom.accentPicker) this.dom.accentPicker.value = s.accent;

      this.dom.viewBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.viewOption === s.view);
      });

      if (this.dom.pomoFocusInput) this.dom.pomoFocusInput.value = s.pomoFocusMin;
      if (this.dom.pomoShortInput) this.dom.pomoShortInput.value = s.pomoShortMin;
      if (this.dom.pomoLongInput) this.dom.pomoLongInput.value = s.pomoLongMin;

      if (this.dom.centisecondsToggle) this.dom.centisecondsToggle.checked = s.centiseconds;
      if (this.dom.autoAdvanceToggle) this.dom.autoAdvanceToggle.checked = s.autoAdvance;
      if (this.dom.soundToggle) this.dom.soundToggle.checked = s.sound;
      if (this.dom.vibrationToggle) this.dom.vibrationToggle.checked = s.vibration;
      if (this.dom.wakeLockToggle) this.dom.wakeLockToggle.checked = s.wakeLock;
      if (this.dom.focusCueToggle) this.dom.focusCueToggle.checked = s.focusCue;

      // Precision toggle pill
      if (this.dom.precisionToggle) {
        this.dom.precisionToggle.setAttribute("aria-pressed", String(s.centiseconds));
        this.dom.precisionToggle.querySelector("span").textContent = s.centiseconds
          ? "00:00.00"
          : "00:00 · Calm";
      }

      // Focus cue visibility
      if (this.dom.focusCue) {
        this.dom.focusCue.hidden = !s.focusCue;
        if (s.focusCue && !this.dom.focusCue.textContent) {
          this.dom.focusCue.textContent = FOCUS_CUES[this.focusCueIndex];
        }
      }

      // Update idle Pomodoro remaining time if durations changed
      const pomo = this.state.pomodoro;
      if (!pomo.running && !pomo.finished && pomo.remainingMs === pomo.durationMs) {
        const dur = this.getPomoPhaseDurationMs(pomo.phase);
        pomo.durationMs = dur;
        pomo.remainingMs = dur;
      }

      this.syncWakeLock();
      this.syncPipTheme();
      safeStorageSet(STORAGE_KEYS.settings, this.settings);
    }

    restoreWallpaper() {
      try {
        const dataUrl = localStorage.getItem(STORAGE_KEYS.wallpaper);
        if (dataUrl && this.dom.bgLayer) {
          this.dom.bgLayer.style.backgroundImage = `url("${dataUrl}")`;
          this.dom.root.setAttribute("data-wallpaper", "true");
          if (this.dom.clearWallpaperBtn) this.dom.clearWallpaperBtn.hidden = false;
        } else {
          this.clearWallpaper(false);
        }
      } catch {}
    }

    handleWallpaperUpload(file) {
      if (!file || !file.type.startsWith("image/")) {
        this.toast("Please choose a valid image file.");
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          const compressed = canvas.toDataURL("image/jpeg", 0.8);
          try {
            localStorage.setItem(STORAGE_KEYS.wallpaper, compressed);
            if (this.dom.bgLayer) {
              this.dom.bgLayer.style.backgroundImage = `url("${compressed}")`;
            }
            this.dom.root.setAttribute("data-wallpaper", "true");
            if (this.dom.clearWallpaperBtn) this.dom.clearWallpaperBtn.hidden = false;
            this.settings.theme = "atmosphere";
            this.applySettings();
            this.toast("Custom wallpaper applied.");
          } catch {
            this.toast("Image too large to save locally. Try a smaller photo.");
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    clearWallpaper(notify = true) {
      try {
        localStorage.removeItem(STORAGE_KEYS.wallpaper);
      } catch {}
      if (this.dom.bgLayer) this.dom.bgLayer.style.backgroundImage = "";
      this.dom.root.removeAttribute("data-wallpaper");
      if (this.dom.clearWallpaperBtn) this.dom.clearWallpaperBtn.hidden = true;
      if (this.dom.wallpaperUpload) this.dom.wallpaperUpload.value = "";
      if (notify) this.toast("Wallpaper removed.");
    }

    // ----------------------------------------------------------------------
    // MODE SWITCHING & HASH ROUTING
    // ----------------------------------------------------------------------
    syncModeFromHash() {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      if (["stopwatch", "timer", "pomodoro"].includes(hash)) {
        this.mode = hash;
      }
    }

    setMode(newMode, updateHash = true) {
      if (!["stopwatch", "timer", "pomodoro"].includes(newMode)) return;
      if (this.isEditingTimer) this.commitTimerEditor(false);
      this.mode = newMode;

      if (updateHash && window.location.hash !== `#${newMode}`) {
        try {
          history.replaceState(null, "", `#${newMode}`);
        } catch {
          window.location.hash = newMode;
        }
      }

      this.renderAll();
      this.persistState();
    }

    // ----------------------------------------------------------------------
    // LIVE TIME CALCULATIONS (DRIFT-FREE)
    // ----------------------------------------------------------------------
    getStopwatchElapsedMs(now = Date.now()) {
      const sw = this.state.stopwatch;
      return sw.running && sw.startedAt ? Math.max(0, now - sw.startedAt) : sw.elapsedMs;
    }

    getCountdownRemainingMs(bucket, now = Date.now()) {
      if (bucket.running && bucket.endsAt) {
        return Math.max(0, bucket.endsAt - now);
      }
      return Math.max(0, bucket.remainingMs);
    }

    getPomoPhaseDurationMs(phase) {
      if (phase === "short") return this.settings.pomoShortMin * 60 * 1000;
      if (phase === "long") return this.settings.pomoLongMin * 60 * 1000;
      return this.settings.pomoFocusMin * 60 * 1000;
    }

    anyTimerRunning() {
      return (
        this.state.stopwatch.running ||
        this.state.timer.running ||
        this.state.pomodoro.running
      );
    }

    // ----------------------------------------------------------------------
    // PRIMARY ACTIONS (MODE-AWARE)
    // ----------------------------------------------------------------------
    handlePrimaryAction() {
      if (this.mode === "stopwatch") {
        this.toggleStopwatch();
      } else if (this.mode === "timer") {
        if (this.isEditingTimer) {
          const valid = this.commitTimerEditor(true);
          if (!valid) return;
        }
        this.toggleCountdown("timer");
      } else {
        this.toggleCountdown("pomodoro");
      }
    }

    handleSecondaryLeftAction() {
      if (this.mode === "stopwatch") {
        this.addLap();
      } else if (this.mode === "timer") {
        this.extendTimer(60000);
      } else {
        this.skipPomodoroPhase();
      }
    }

    handleResetAction() {
      if (this.mode === "stopwatch") {
        this.resetStopwatch();
      } else if (this.mode === "timer") {
        this.resetTimer();
      } else {
        this.resetPomodoro();
      }
    }

    // --- STOPWATCH ---
    toggleStopwatch() {
      const sw = this.state.stopwatch;
      const now = Date.now();
      if (sw.running) {
        sw.elapsedMs = Math.max(0, now - sw.startedAt);
        sw.running = false;
        sw.startedAt = null;
        this.sound.play("pause", this.settings.sound);
        this.vibrate(25);
        this.announce("Stopwatch paused");
      } else {
        sw.running = true;
        sw.startedAt = now - sw.elapsedMs;
        this.sound.play("start", this.settings.sound);
        this.vibrate(35);
        this.announce("Stopwatch started");
      }
      this.afterStateChange();
    }

    addLap() {
      const sw = this.state.stopwatch;
      const totalMs = this.getStopwatchElapsedMs();
      if (!sw.running && totalMs === 0) return;

      const prevTotal = sw.laps.length > 0 ? sw.laps[sw.laps.length - 1].totalMs : 0;
      const splitMs = Math.max(0, totalMs - prevTotal);

      sw.laps.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        number: sw.laps.length + 1,
        splitMs,
        totalMs,
        note: "",
      });

      this.sound.play("lap", this.settings.sound);
      this.vibrate(20);
      this.renderLaps();
      this.renderControls();
      this.renderClock(Date.now());
      this.persistState();
    }

    resetStopwatch() {
      const sw = this.state.stopwatch;
      const currentElapsed = this.getStopwatchElapsedMs();
      if (!sw.running && currentElapsed === 0 && sw.laps.length === 0) return;

      let loggedId = null;
      if (currentElapsed >= MIN_LOG_MS) {
        loggedId = this.logSession({
          mode: "stopwatch",
          durationMs: currentElapsed,
          note: sw.laps.length > 0 ? `${sw.laps.length} lap${sw.laps.length > 1 ? "s" : ""}` : "Stopwatch run",
        });
      }

      this.undoSnapshot = {
        elapsedMs: currentElapsed,
        laps: sw.laps.map((l) => ({ ...l })),
        loggedId,
      };

      sw.running = false;
      sw.elapsedMs = 0;
      sw.startedAt = null;
      sw.laps = [];
      this.lapSearchQuery = "";
      if (this.dom.lapSearch) this.dom.lapSearch.value = "";
      if (this.dom.lapSearchClear) this.dom.lapSearchClear.hidden = true;

      this.sound.play("reset", this.settings.sound);
      this.vibrate(30);
      this.afterStateChange();

      clearTimeout(this.undoTimeout);
      this.toast("Stopwatch reset", {
        actionLabel: "Undo",
        duration: 5200,
        onAction: () => this.undoStopwatchReset(),
      });
      this.undoTimeout = setTimeout(() => {
        this.undoSnapshot = null;
      }, 5500);
    }

    undoStopwatchReset() {
      if (!this.undoSnapshot) return;
      const snap = this.undoSnapshot;
      this.undoSnapshot = null;
      clearTimeout(this.undoTimeout);

      this.state.stopwatch.running = false;
      this.state.stopwatch.elapsedMs = snap.elapsedMs;
      this.state.stopwatch.startedAt = null;
      this.state.stopwatch.laps = snap.laps;

      if (snap.loggedId) {
        this.history = this.history.filter((item) => item.id !== snap.loggedId);
        safeStorageSet(STORAGE_KEYS.history, this.history);
      }

      if (this.mode !== "stopwatch") {
        this.setMode("stopwatch");
      } else {
        this.afterStateChange();
      }
      this.toast("Stopwatch restored");
    }

    // --- COUNTDOWN & POMODORO SHARED ENGINE ---
    toggleCountdown(kind) {
      const bucket = this.state[kind];
      const now = Date.now();
      clearTimeout(this.autoAdvanceTimer);

      if (bucket.running) {
        bucket.remainingMs = Math.max(0, bucket.endsAt - now);
        bucket.running = false;
        bucket.endsAt = null;
        this.sound.play("pause", this.settings.sound);
        this.vibrate(25);
        this.announce(`${kind === "pomodoro" ? "Pomodoro" : "Timer"} paused`);
      } else {
        if (bucket.finished || bucket.remainingMs <= 0) {
          bucket.remainingMs = bucket.durationMs;
          bucket.finished = false;
        }
        if (bucket.remainingMs <= 0) {
          this.toast("Set a duration of at least 1 second.");
          return;
        }
        bucket.running = true;
        bucket.finished = false;
        bucket.endsAt = now + bucket.remainingMs;
        this.requestNotificationPermissionQuietly();
        this.sound.play("start", this.settings.sound);
        this.vibrate(35);
        this.announce(`${kind === "pomodoro" ? "Pomodoro" : "Timer"} started`);
      }
      this.afterStateChange();
    }

    setTimerPreset(seconds) {
      const ms = clamp(seconds, 1, MAX_TIMER_SEC) * 1000;
      const t = this.state.timer;
      t.running = false;
      t.finished = false;
      t.durationMs = ms;
      t.remainingMs = ms;
      t.endsAt = null;
      this.closeTimerEditor();
      this.afterStateChange();
    }

    extendTimer(addMs) {
      if (this.isEditingTimer) {
        this.commitTimerEditor(true);
      }
      const t = this.state.timer;
      const now = Date.now();
      const currentRem = t.finished ? 0 : this.getCountdownRemainingMs(t, now);

      if (currentRem >= MAX_TIMER_MS) {
        this.toast("Maximum timer limit (99:59:59) reached.");
        this.renderControls();
        return;
      }

      const added = Math.min(addMs, MAX_TIMER_MS - currentRem);
      const nextRem = currentRem + added;

      if (t.finished) {
        t.finished = false;
        t.remainingMs = nextRem;
        t.durationMs = nextRem;
      } else {
        t.durationMs = Math.min(MAX_TIMER_MS, Math.max(t.durationMs + added, nextRem));
        if (t.running && t.endsAt) {
          t.endsAt = now + nextRem;
        } else {
          t.remainingMs = nextRem;
        }
      }

      this.sound.play("lap", this.settings.sound);
      this.toast(
        added < addMs ? "Capped at maximum (99:59:59)" : "+1 minute added"
      );
      this.afterStateChange();
    }

    resetTimer() {
      const t = this.state.timer;
      t.running = false;
      t.finished = false;
      t.remainingMs = t.durationMs;
      t.endsAt = null;
      this.closeTimerEditor();
      this.sound.play("reset", this.settings.sound);
      this.vibrate(25);
      this.afterStateChange();
    }

    openTimerEditor() {
      const t = this.state.timer;
      if (t.running) this.toggleCountdown("timer");
      const totalSec = clamp(Math.ceil(t.remainingMs / 1000), 0, MAX_TIMER_SEC);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;

      if (this.dom.timerHours) this.dom.timerHours.value = pad2(h);
      if (this.dom.timerMinutes) this.dom.timerMinutes.value = pad2(m);
      if (this.dom.timerSeconds) this.dom.timerSeconds.value = pad2(s);

      this.isEditingTimer = true;
      this.renderContextBars();
      this.renderClock(Date.now());
      this.dom.timerMinutes?.focus();
      this.dom.timerMinutes?.select();
    }

    commitTimerEditor(apply = true) {
      if (!this.isEditingTimer) return true;
      let valid = true;
      if (apply) {
        const h = clamp(parseInt(this.dom.timerHours?.value, 10) || 0, 0, 99);
        const m = clamp(parseInt(this.dom.timerMinutes?.value, 10) || 0, 0, 59);
        const s = clamp(parseInt(this.dom.timerSeconds?.value, 10) || 0, 0, 59);
        const totalMs = Math.min(MAX_TIMER_MS, (h * 3600 + m * 60 + s) * 1000);
        if (totalMs > 0) {
          this.state.timer.durationMs = totalMs;
          this.state.timer.remainingMs = totalMs;
          this.state.timer.finished = false;
        } else {
          valid = false;
          this.toast("Duration must be at least 1 second.");
        }
      }
      this.closeTimerEditor();
      this.afterStateChange();
      return valid;
    }

    closeTimerEditor() {
      this.isEditingTimer = false;
      if (this.dom.timerEditor) this.dom.timerEditor.hidden = true;
      if (this.dom.timeDisplay) this.dom.timeDisplay.hidden = false;
      if (this.dom.editTimerBtn) {
        this.dom.editTimerBtn.setAttribute("aria-pressed", "false");
        this.dom.editTimerBtn.classList.remove("is-active");
      }
    }

    // --- POMODORO ---
    setPomodoroPhase(phase, resetCycle = false) {
      if (!["focus", "short", "long"].includes(phase)) return;
      clearTimeout(this.autoAdvanceTimer);
      const p = this.state.pomodoro;
      p.running = false;
      p.finished = false;
      p.phase = phase;
      p.endsAt = null;
      p.durationMs = this.getPomoPhaseDurationMs(phase);
      p.remainingMs = p.durationMs;
      if (resetCycle) p.cycleIndex = 0;
      this.afterStateChange();
    }

    skipPomodoroPhase() {
      clearTimeout(this.autoAdvanceTimer);
      const p = this.state.pomodoro;
      if (p.phase === "focus") {
        const nextIsLong = p.cycleIndex >= 3;
        this.setPomodoroPhase(nextIsLong ? "long" : "short");
      } else {
        if (p.phase === "long") {
          p.cycleIndex = 0;
        } else {
          p.cycleIndex = (p.cycleIndex + 1) % 4;
        }
        this.setPomodoroPhase("focus");
      }
      this.sound.play("lap", this.settings.sound);
    }

    resetPomodoro() {
      clearTimeout(this.autoAdvanceTimer);
      const p = this.state.pomodoro;
      p.running = false;
      p.finished = false;
      p.endsAt = null;
      p.durationMs = this.getPomoPhaseDurationMs(p.phase);
      p.remainingMs = p.durationMs;
      this.sound.play("reset", this.settings.sound);
      this.vibrate(25);
      this.afterStateChange();
    }

    completeCountdown(kind) {
      const bucket = this.state[kind];
      bucket.running = false;
      bucket.finished = true;
      bucket.remainingMs = 0;
      bucket.endsAt = null;

      this.sound.play("complete", this.settings.sound);
      this.vibrate([120, 80, 160]);

      if (kind === "timer") {
        const label = bucket.label.trim() || "Countdown finished";
        this.logSession({
          mode: "timer",
          durationMs: bucket.durationMs,
          note: label,
        });
        this.toast(`Timer complete — ${label}`);
        this.sendBrowserNotification("Timer Complete", label);
        this.announce("Timer complete");
      } else {
        const completedPhase = bucket.phase;
        const focusLabel = bucket.label.trim() || "Focus session";

        if (completedPhase === "focus") {
          this.logSession({
            mode: "pomodoro",
            durationMs: bucket.durationMs,
            note: focusLabel,
          });
          const nextIsLong = bucket.cycleIndex >= 3;
          const nextPhase = nextIsLong ? "long" : "short";
          const msg = nextIsLong
            ? "4 Pomodoros done — time for a long break."
            : "Focus block complete — take a short break.";
          this.toast(msg);
          this.sendBrowserNotification("Pomodoro Complete", msg);
          this.announce(msg);

          this.autoAdvanceTimer = setTimeout(() => {
            this.setPomodoroPhase(nextPhase);
            if (this.settings.autoAdvance) {
              this.toggleCountdown("pomodoro");
            }
          }, this.settings.autoAdvance ? 1400 : 1000);
        } else {
          const msg = "Break over — ready for the next focus block.";
          this.toast(msg);
          this.sendBrowserNotification("Break Complete", msg);
          this.announce(msg);

          bucket.cycleIndex = completedPhase === "long" ? 0 : (bucket.cycleIndex + 1) % 4;
          this.autoAdvanceTimer = setTimeout(() => {
            this.setPomodoroPhase("focus");
            if (this.settings.autoAdvance) {
              this.toggleCountdown("pomodoro");
            }
          }, this.settings.autoAdvance ? 1400 : 1000);
        }
      }

      this.afterStateChange();
    }

    // ----------------------------------------------------------------------
    // RENDER LOOP & BACKGROUND WATCHDOG
    // ----------------------------------------------------------------------
    afterStateChange() {
      this.renderAll();
      this.persistState();
      this.syncWakeLock();
      this.ensureLoopState();
    }

    ensureLoopState() {
      const running = this.anyTimerRunning();

      if (running && !this.rafId) {
        const tick = () => {
          const now = Date.now();
          this.checkCompletions(now);
          this.renderClock(now);
          if (this.anyTimerRunning()) {
            this.rafId = requestAnimationFrame(tick);
          } else {
            this.rafId = null;
          }
        };
        this.rafId = requestAnimationFrame(tick);
      } else if (!running && this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }

      if ((this.state.timer.running || this.state.pomodoro.running) && !this.bgIntervalId) {
        this.bgIntervalId = setInterval(() => {
          const now = Date.now();
          this.checkCompletions(now);
          if (document.hidden) this.updateDocumentTitle(now);
        }, 500);
      } else if (!this.state.timer.running && !this.state.pomodoro.running && this.bgIntervalId) {
        clearInterval(this.bgIntervalId);
        this.bgIntervalId = null;
      }
    }

    checkCompletions(now) {
      if (this.state.timer.running && this.state.timer.endsAt <= now) {
        this.completeCountdown("timer");
      }
      if (this.state.pomodoro.running && this.state.pomodoro.endsAt <= now) {
        this.completeCountdown("pomodoro");
      }
    }

    // ----------------------------------------------------------------------
    // UI RENDERERS (Controls render BEFORE Clock so PiP always reads fresh labels)
    // ----------------------------------------------------------------------
    renderAll() {
      const now = Date.now();
      this.renderModeTabs();
      this.renderContextBars();
      this.renderControls(now);
      this.renderClock(now);
      this.renderLaps();
      this.renderHistory();
      this.updateDocumentTitle(now);
    }

    renderModeTabs() {
      this.dom.root.setAttribute("data-mode", this.mode);
      this.dom.modeTabs.forEach((tab) => {
        const m = tab.dataset.mode;
        tab.setAttribute("aria-selected", String(m === this.mode));
        tab.classList.toggle("is-active-timer", Boolean(this.state[m]?.running));
      });
    }

    renderContextBars() {
      const isSw = this.mode === "stopwatch";
      const isTimer = this.mode === "timer";
      const isPomo = this.mode === "pomodoro";

      if (this.dom.stopwatchContext) this.dom.stopwatchContext.hidden = !isSw;
      if (this.dom.timerContext) this.dom.timerContext.hidden = !isTimer;
      if (this.dom.pomoContext) this.dom.pomoContext.hidden = !isPomo;

      if (isTimer) {
        const durSec = Math.round(this.state.timer.durationMs / 1000);
        let matchedPreset = false;
        this.dom.timerPresetBtns.forEach((btn) => {
          const active = !this.isEditingTimer && Number(btn.dataset.presetSec) === durSec;
          btn.classList.toggle("is-active", active);
          if (active) matchedPreset = true;
        });
        if (this.dom.editTimerBtn) {
          this.dom.editTimerBtn.classList.toggle("is-active", this.isEditingTimer || !matchedPreset);
          this.dom.editTimerBtn.setAttribute("aria-pressed", String(this.isEditingTimer));
        }
      }

      if (isPomo) {
        const p = this.state.pomodoro;
        this.dom.pomoPhaseBtns.forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.pomoPhase === p.phase);
        });
        if (this.dom.pomoCycle) {
          const dots = Array.from(this.dom.pomoCycle.children);
          const allDone = p.phase === "long";
          dots.forEach((dot, idx) => {
            dot.classList.toggle("is-done", allDone || idx < p.cycleIndex);
            dot.classList.toggle("is-current", !allDone && idx === p.cycleIndex);
          });
        }
      }

      if (this.dom.intentionInput) {
        this.dom.intentionInput.hidden = isSw;
        if (!isSw && document.activeElement !== this.dom.intentionInput) {
          this.dom.intentionInput.value = this.state[this.mode].label || "";
        }
      }
    }

    renderControls(now = Date.now()) {
      const pBtn = this.dom.primaryBtn;
      const pLabel = this.dom.primaryBtnLabel;
      const pIcon = this.dom.primaryBtnIcon;
      const leftBtn = this.dom.secondaryLeftBtn;
      const leftLabel = this.dom.secondaryLeftLabel;
      const resetBtn = this.dom.resetBtn;

      if (this.mode === "stopwatch") {
        const sw = this.state.stopwatch;
        const elapsed = this.getStopwatchElapsedMs(now);
        pLabel.textContent = sw.running ? "Pause" : elapsed > 0 ? "Resume" : "Start";
        pIcon.innerHTML = sw.running ? ICONS.pause : ICONS.play;
        leftLabel.textContent = "Lap";
        leftBtn.disabled = !sw.running && elapsed === 0;
        resetBtn.disabled = !sw.running && elapsed === 0 && sw.laps.length === 0;
      } else if (this.mode === "timer") {
        const t = this.state.timer;
        const rem = this.getCountdownRemainingMs(t, now);
        const isFresh = !t.running && !t.finished && rem === t.durationMs;
        pLabel.textContent = t.finished ? "Restart" : t.running ? "Pause" : isFresh ? "Start" : "Resume";
        pIcon.innerHTML = t.finished ? ICONS.restart : t.running ? ICONS.pause : ICONS.play;
        leftLabel.textContent = "+1m";
        leftBtn.disabled = !t.finished && rem >= MAX_TIMER_MS;
        resetBtn.disabled = isFresh;
      } else {
        const p = this.state.pomodoro;
        const rem = this.getCountdownRemainingMs(p, now);
        const isFresh = !p.running && !p.finished && rem === p.durationMs;
        pLabel.textContent = p.finished ? "Restart" : p.running ? "Pause" : isFresh ? "Start" : "Resume";
        pIcon.innerHTML = p.finished ? ICONS.restart : p.running ? ICONS.pause : ICONS.play;
        leftLabel.textContent = "Skip";
        leftBtn.disabled = false;
        resetBtn.disabled = isFresh;
      }

      if (pBtn) pBtn.setAttribute("aria-label", pLabel.textContent);
      this.syncPipControls();
    }

    renderClock(now) {
      let displayMs = 0;
      let progressRatio = 0;
      let visualState = "idle";
      let statusLabel = "Ready";
      let showMs = false;

      if (this.mode === "stopwatch") {
        const sw = this.state.stopwatch;
        displayMs = this.getStopwatchElapsedMs(now);
        showMs = this.settings.centiseconds;
        progressRatio = (displayMs % 60000) / 60000;
        if (sw.running) {
          visualState = "running";
          statusLabel = "Running";
        } else if (displayMs > 0) {
          visualState = "paused";
          statusLabel = "Paused";
        } else {
          visualState = "idle";
          statusLabel = "Ready";
        }

        if (this.dom.liveSplit) {
          if (sw.laps.length > 0) {
            const lastTotal = sw.laps[sw.laps.length - 1].totalMs;
            const currentSplit = Math.max(0, displayMs - lastTotal);
            this.dom.liveSplit.hidden = false;
            this.dom.liveSplit.textContent = `Lap ${sw.laps.length + 1} · ${
              formatParts(currentSplit, this.settings.centiseconds).full
            }`;
          } else {
            this.dom.liveSplit.hidden = true;
          }
        }
      } else {
        const bucket = this.state[this.mode];
        const rawRem = this.getCountdownRemainingMs(bucket, now);
        // Consistent ceiling rounding while >0 prevents 1-second jump on pause/resume
        displayMs = rawRem > 0 ? Math.ceil(rawRem / 1000) * 1000 : 0;
        progressRatio = bucket.durationMs > 0 ? clamp(rawRem / bucket.durationMs, 0, 1) : 0;

        // Dynamically re-enable +1m as soon as timer drops below 99:59:59
        if (this.mode === "timer" && this.dom.secondaryLeftBtn) {
          const atMax = !bucket.finished && rawRem >= MAX_TIMER_MS;
          if (this.dom.secondaryLeftBtn.disabled !== atMax) {
            this.dom.secondaryLeftBtn.disabled = atMax;
            this.syncPipControls();
          }
        }

        if (bucket.finished) {
          visualState = "finished";
          statusLabel = "Done";
        } else if (bucket.running) {
          visualState = "running";
          statusLabel =
            this.mode === "pomodoro"
              ? bucket.phase === "focus"
                ? "Focusing"
                : bucket.phase === "short"
                ? "Short Break"
                : "Long Break"
              : "Counting Down";
        } else if (rawRem < bucket.durationMs && rawRem > 0) {
          visualState = "paused";
          statusLabel = "Paused";
        } else {
          visualState = "idle";
          statusLabel =
            this.mode === "pomodoro"
              ? bucket.phase === "focus"
                ? `Cycle ${bucket.cycleIndex + 1} of 4`
                : "Break Ready"
              : "Set Timer";
        }

        if (this.dom.liveSplit) this.dom.liveSplit.hidden = true;
      }

      this.dom.root.setAttribute("data-state", visualState);
      if (this.dom.statusText && this.dom.statusText.textContent !== statusLabel) {
        this.dom.statusText.textContent = statusLabel;
      }

      const showEditor = this.mode === "timer" && this.isEditingTimer;
      if (this.dom.timerEditor) this.dom.timerEditor.hidden = !showEditor;
      if (this.dom.timeDisplay) this.dom.timeDisplay.hidden = showEditor;

      const parts = formatParts(displayMs, showMs);
      if (this.dom.timeMain && this.dom.timeMain.textContent !== parts.main) {
        this.dom.timeMain.textContent = parts.main;
      }
      if (this.dom.timeMs) {
        this.dom.timeMs.hidden = !showMs;
        if (showMs && this.dom.timeMs.textContent !== parts.ms) {
          this.dom.timeMs.textContent = parts.ms;
        }
      }
      this.dom.timeDisplay?.classList.toggle("has-hours", parts.hasHours);

      if (this.dom.dialProgress) {
        const offset = DIAL_CIRCUMFERENCE * (1 - progressRatio);
        this.dom.dialProgress.setAttribute("stroke-dashoffset", offset.toFixed(2));
      }
      if (this.dom.dialMarkerGroup) {
        this.dom.dialMarkerGroup.style.setProperty("--dial-deg", `${(progressRatio * 360).toFixed(2)}deg`);
      }

      this.updateDocumentTitle(now);
      this.updatePipWindow(parts.main, showMs ? parts.ms : "", statusLabel, visualState);
    }

    renderLaps() {
      const sw = this.state.stopwatch;
      const showPanel = this.mode === "stopwatch" && sw.laps.length > 0;
      if (this.dom.lapsPanel) this.dom.lapsPanel.hidden = !showPanel;
      if (!showPanel) return;

      const laps = sw.laps;
      const splits = laps.map((l) => l.splitMs);
      const minSplit = Math.min(...splits);
      const maxSplit = Math.max(...splits);
      const avgSplit = splits.reduce((a, b) => a + b, 0) / splits.length;
      const highlightExtremes = laps.length >= 2 && minSplit !== maxSplit;

      if (this.dom.lapsCount) this.dom.lapsCount.textContent = String(laps.length);
      if (this.dom.statBest) {
        this.dom.statBest.textContent = formatParts(minSplit, this.settings.centiseconds).full;
      }
      if (this.dom.statAvg) {
        this.dom.statAvg.textContent = formatParts(avgSplit, this.settings.centiseconds).full;
      }
      if (this.dom.statSlow) {
        this.dom.statSlow.textContent = formatParts(maxSplit, this.settings.centiseconds).full;
      }

      const query = this.lapSearchQuery.trim().toLowerCase();
      const filtered = [...laps].reverse().filter((lap) => {
        if (!query) return true;
        const splitStr = formatParts(lap.splitMs, this.settings.centiseconds).full;
        const totalStr = formatParts(lap.totalMs, this.settings.centiseconds).full;
        return (
          String(lap.number).includes(query) ||
          `lap ${lap.number}`.includes(query) ||
          splitStr.includes(query) ||
          totalStr.includes(query) ||
          (lap.note || "").toLowerCase().includes(query)
        );
      });

      if (this.dom.lapsEmptySearch) {
        this.dom.lapsEmptySearch.hidden = filtered.length > 0;
      }

      const frag = document.createDocumentFragment();
      filtered.forEach((lap) => {
        const isFastest = highlightExtremes && lap.splitMs === minSplit;
        const isSlowest = highlightExtremes && lap.splitMs === maxSplit;
        const deltaMs = lap.splitMs - avgSplit;

        const li = document.createElement("li");
        li.className = "lap-row";
        if (isFastest) li.classList.add("is-fastest");
        if (isSlowest) li.classList.add("is-slowest");
        li.dataset.lapId = lap.id;

        const num = document.createElement("span");
        num.className = "lap-num";
        num.textContent = pad2(lap.number);

        const main = document.createElement("div");
        main.className = "lap-main";

        const splitEl = document.createElement("div");
        splitEl.className = "lap-split";
        splitEl.textContent = formatParts(lap.splitMs, this.settings.centiseconds).full;

        if (isFastest || isSlowest) {
          const badge = document.createElement("span");
          badge.className = `lap-tag ${isFastest ? "lap-tag--fast" : "lap-tag--slow"}`;
          badge.textContent = isFastest ? "Best" : "Slow";
          splitEl.appendChild(badge);
        }

        const noteInput = document.createElement("input");
        noteInput.type = "text";
        noteInput.className = "lap-note-input";
        noteInput.placeholder = "Add note...";
        noteInput.maxLength = 40;
        noteInput.value = lap.note || "";
        noteInput.dataset.lapNoteId = lap.id;
        noteInput.setAttribute("aria-label", `Note for lap ${lap.number}`);

        main.append(splitEl, noteInput);

        const deltaEl = document.createElement("span");
        deltaEl.className = "lap-delta";
        if (laps.length >= 2) {
          deltaEl.textContent = formatDelta(deltaMs);
          if (deltaMs < -50) deltaEl.classList.add("is-faster");
          else if (deltaMs > 50) deltaEl.classList.add("is-slower");
        } else {
          deltaEl.textContent = "—";
        }

        const totalEl = document.createElement("span");
        totalEl.className = "lap-total";
        totalEl.textContent = formatParts(lap.totalMs, this.settings.centiseconds).full;

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "lap-copy-btn";
        copyBtn.dataset.copyLapId = lap.id;
        copyBtn.setAttribute("aria-label", `Copy lap ${lap.number}`);
        copyBtn.title = "Copy lap";
        copyBtn.innerHTML = ICONS.copy;

        li.append(num, main, deltaEl, totalEl, copyBtn);
        frag.appendChild(li);
      });

      this.dom.lapsList.innerHTML = "";
      this.dom.lapsList.appendChild(frag);
    }

    updateDocumentTitle(now) {
      let nextTitle = DEFAULT_TITLE;

      if (this.state[this.mode]?.running) {
        const ms =
          this.mode === "stopwatch"
            ? this.getStopwatchElapsedMs(now)
            : Math.ceil(this.getCountdownRemainingMs(this.state[this.mode], now) / 1000) * 1000;
        const label =
          this.mode === "stopwatch"
            ? "Stopwatch"
            : this.mode === "timer"
            ? "Timer"
            : "Pomodoro";
        nextTitle = `${formatParts(ms, false).main} · ${label} — Cadence`;
      } else {
        const runningMode = ["pomodoro", "timer", "stopwatch"].find((m) => this.state[m].running);
        if (runningMode) {
          const ms =
            runningMode === "stopwatch"
              ? this.getStopwatchElapsedMs(now)
              : Math.ceil(this.getCountdownRemainingMs(this.state[runningMode], now) / 1000) * 1000;
          nextTitle = `${formatParts(ms, false).main} — Cadence`;
        }
      }

      if (nextTitle !== this.lastTitleText) {
        document.title = nextTitle;
        this.lastTitleText = nextTitle;
      }
    }

    // ----------------------------------------------------------------------
    // SESSION HISTORY
    // ----------------------------------------------------------------------
    logSession({ mode, durationMs, note }) {
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        durationMs: Math.round(durationMs),
        note: note || "",
        timestamp: Date.now(),
      };
      this.history.unshift(entry);
      if (this.history.length > MAX_HISTORY_ITEMS) {
        this.history = this.history.slice(0, MAX_HISTORY_ITEMS);
      }
      safeStorageSet(STORAGE_KEYS.history, this.history);
      this.renderHistory();
      return entry.id;
    }

    renderHistory() {
      const todayKey = new Date().toDateString();
      let todayMs = 0;
      let todayPomos = 0;

      this.history.forEach((item) => {
        if (new Date(item.timestamp).toDateString() === todayKey) {
          todayMs += item.durationMs;
          if (item.mode === "pomodoro") todayPomos += 1;
        }
      });

      if (this.dom.historyTodayTime) {
        this.dom.historyTodayTime.textContent = formatDurationHuman(todayMs);
      }
      if (this.dom.historyTodayPomos) {
        this.dom.historyTodayPomos.textContent = String(todayPomos);
      }
      if (this.dom.historyBadge) {
        this.dom.historyBadge.hidden = this.history.length === 0;
      }
      if (this.dom.historyEmpty) {
        this.dom.historyEmpty.hidden = this.history.length > 0;
      }

      if (!this.dom.historyList) return;
      const frag = document.createDocumentFragment();

      this.history.forEach((item) => {
        const li = document.createElement("li");
        li.className = "history-item";

        const main = document.createElement("div");
        main.className = "history-item-main";

        const top = document.createElement("div");
        top.className = "history-item-top";

        const tag = document.createElement("span");
        tag.className = "mode-tag";
        tag.textContent = item.mode;

        const dur = document.createElement("span");
        dur.className = "history-duration";
        dur.textContent = formatDurationHuman(item.durationMs);

        top.append(tag, dur);
        main.appendChild(top);

        if (item.note) {
          const noteEl = document.createElement("div");
          noteEl.className = "history-note";
          noteEl.textContent = item.note;
          main.appendChild(noteEl);
        }

        const dateObj = new Date(item.timestamp);
        const meta = document.createElement("div");
        meta.className = "history-meta";
        meta.textContent = dateObj.toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        main.appendChild(meta);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "lap-copy-btn";
        delBtn.dataset.deleteHistoryId = item.id;
        delBtn.setAttribute("aria-label", "Delete session");
        delBtn.innerHTML = ICONS.trash;

        li.append(main, delBtn);
        frag.appendChild(li);
      });

      this.dom.historyList.innerHTML = "";
      this.dom.historyList.appendChild(frag);
    }

    exportHistoryCsv() {
      if (this.history.length === 0) {
        this.toast("No session history to export.");
        return;
      }
      const header = ["Date", "Mode", "Duration", "Note"];
      const rows = this.history.map((item) => [
        new Date(item.timestamp).toISOString(),
        item.mode,
        formatParts(item.durationMs, false).main,
        item.note || "",
      ]);
      this.downloadCsv([header, ...rows], `cadence-history-${Date.now()}.csv`);
      this.toast("History exported as CSV.");
    }

    // ----------------------------------------------------------------------
    // DOCUMENT PICTURE-IN-PICTURE (MINI FLOATING WINDOW)
    // ----------------------------------------------------------------------
    setupPipAvailability() {
      if ("documentPictureInPicture" in window && this.dom.pipBtn) {
        this.dom.pipBtn.hidden = false;
      }
    }

    async togglePip() {
      if (!("documentPictureInPicture" in window)) {
        this.toast("Mini window is not supported in this browser.");
        return;
      }

      if (this.pipWindow && !this.pipWindow.closed) {
        this.pipWindow.close();
        return;
      }

      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 292,
          height: 164,
        });
        this.pipWindow = pipWin;
        this.dom.pipBtn?.classList.add("is-active");

        const doc = pipWin.document;
        doc.title = "Cadence Mini";

        const style = doc.createElement("style");
        style.textContent = `
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 10px;
            padding: 14px;
            user-select: none;
            background: var(--bg);
            color: var(--fg);
          }
          .meta {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
            opacity: 0.72;
          }
          .dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: var(--dot, #6b7280);
          }
          .time {
            font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
            font-variant-numeric: tabular-nums;
            font-size: 36px;
            font-weight: 700;
            letter-spacing: -0.04em;
            line-height: 1;
          }
          .ms { font-size: 16px; opacity: 0.55; margin-left: 2px; }
          .row { display: flex; gap: 8px; margin-top: 2px; }
          button {
            border: 1px solid var(--border);
            background: var(--surf);
            color: var(--fg);
            border-radius: 999px;
            height: 32px;
            padding: 0 14px;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 140ms ease, opacity 140ms ease, transform 120ms ease;
          }
          button:not(:disabled):hover {
            background: var(--surf-hover);
          }
          button:not(:disabled):active {
            transform: scale(0.96);
          }
          button:disabled {
            opacity: 0.4;
            cursor: not-allowed;
          }
          button.primary {
            background: var(--accent);
            color: var(--accent-contrast);
            border-color: transparent;
          }
          button.primary:not(:disabled):hover {
            background: var(--accent-hover);
          }
        `;
        doc.head.appendChild(style);

        const meta = doc.createElement("div");
        meta.className = "meta";
        const dot = doc.createElement("span");
        dot.className = "dot";
        const metaText = doc.createElement("span");
        meta.append(dot, metaText);

        const timeWrap = doc.createElement("div");
        timeWrap.className = "time";
        const tMain = doc.createElement("span");
        const tMs = doc.createElement("span");
        tMs.className = "ms";
        timeWrap.append(tMain, tMs);

        const row = doc.createElement("div");
        row.className = "row";

        const btnPrimary = doc.createElement("button");
        btnPrimary.className = "primary";
        btnPrimary.addEventListener("click", () => this.handlePrimaryAction());

        const btnSecond = doc.createElement("button");
        btnSecond.addEventListener("click", () => this.handleSecondaryLeftAction());

        row.append(btnPrimary, btnSecond);
        doc.body.append(meta, timeWrap, row);

        this.pipEls = { dot, metaText, tMain, tMs, btnPrimary, btnSecond };
        this.syncPipTheme();
        this.renderControls();
        this.renderClock(Date.now());

        pipWin.addEventListener("pagehide", () => {
          this.pipWindow = null;
          this.pipEls = null;
          this.dom.pipBtn?.classList.remove("is-active");
        });
      } catch {
        this.toast("Could not open mini window.");
      }
    }

    syncPipTheme() {
      if (!this.pipWindow || this.pipWindow.closed) return;
      const computed = getComputedStyle(this.dom.root);
      const s = this.pipWindow.document.documentElement.style;
      s.setProperty("--bg", computed.getPropertyValue("--bg").trim());
      s.setProperty("--fg", computed.getPropertyValue("--text-primary").trim());
      s.setProperty("--surf", computed.getPropertyValue("--surface").trim());
      s.setProperty("--surf-hover", computed.getPropertyValue("--surface-hover").trim());
      s.setProperty("--border", computed.getPropertyValue("--border-strong").trim());
      s.setProperty("--accent", this.settings.accent);
      s.setProperty("--accent-hover", getHoverAccent(this.settings.accent));
      s.setProperty("--accent-contrast", getContrastColor(this.settings.accent));
    }

    syncPipControls() {
      if (!this.pipEls || !this.pipWindow || this.pipWindow.closed) return;
      const { btnPrimary, btnSecond } = this.pipEls;
      btnPrimary.textContent = this.dom.primaryBtnLabel?.textContent || "Start";
      btnSecond.textContent = this.dom.secondaryLeftLabel?.textContent || "Lap";
      btnSecond.disabled = Boolean(this.dom.secondaryLeftBtn?.disabled);
    }

    updatePipWindow(main, ms, statusLabel, visualState) {
      if (!this.pipEls || !this.pipWindow || this.pipWindow.closed) return;
      const { dot, metaText, tMain, tMs } = this.pipEls;
      metaText.textContent = `${this.mode} · ${statusLabel}`;
      if (tMain.textContent !== main) tMain.textContent = main;
      if (tMs.textContent !== ms) tMs.textContent = ms;
      const dotColor =
        visualState === "running"
          ? this.settings.accent
          : visualState === "paused"
          ? "#f59e0b"
          : visualState === "finished"
          ? "#22c55e"
          : "#6b7280";
      dot.style.setProperty("--dot", dotColor);
      this.syncPipControls();
    }

    // ----------------------------------------------------------------------
    // PERSISTENCE
    // ----------------------------------------------------------------------
    persistState() {
      safeStorageSet(STORAGE_KEYS.state, {
        mode: this.mode,
        stopwatch: this.state.stopwatch,
        timer: this.state.timer,
        pomodoro: this.state.pomodoro,
      });
    }

    restoreState() {
      const saved = safeStorageGet(STORAGE_KEYS.state);
      if (!saved) return;

      if (["stopwatch", "timer", "pomodoro"].includes(saved.mode)) {
        this.mode = saved.mode;
      }

      const now = Date.now();

      if (saved.stopwatch) {
        const sw = saved.stopwatch;
        this.state.stopwatch = {
          running: Boolean(sw.running && sw.startedAt),
          elapsedMs: Math.max(0, Number(sw.elapsedMs) || 0),
          startedAt: sw.running && sw.startedAt ? Number(sw.startedAt) : null,
          laps: Array.isArray(sw.laps) ? sw.laps : [],
        };
      }

      if (saved.timer) {
        const t = saved.timer;
        const durationMs = clamp(Number(t.durationMs) || 300000, 1000, MAX_TIMER_MS);
        const running = Boolean(t.running && t.endsAt && t.endsAt > now);
        const expiredWhileClosed = Boolean(t.running && t.endsAt && t.endsAt <= now);
        const savedRem = Number.isFinite(Number(t.remainingMs))
          ? clamp(Number(t.remainingMs), 0, MAX_TIMER_MS)
          : durationMs;

        this.state.timer = {
          running,
          finished: expiredWhileClosed || Boolean(t.finished && savedRem === 0),
          durationMs,
          remainingMs: running
            ? Math.min(MAX_TIMER_MS, t.endsAt - now)
            : expiredWhileClosed
            ? 0
            : savedRem,
          endsAt: running ? Number(t.endsAt) : null,
          label: typeof t.label === "string" ? t.label : "",
        };
      }

      if (saved.pomodoro) {
        const p = saved.pomodoro;
        const phase = ["focus", "short", "long"].includes(p.phase) ? p.phase : "focus";
        const durationMs = Math.max(60000, Number(p.durationMs) || this.getPomoPhaseDurationMs(phase));
        const running = Boolean(p.running && p.endsAt && p.endsAt > now);
        const expiredWhileClosed = Boolean(p.running && p.endsAt && p.endsAt <= now);
        const savedRem = Number.isFinite(Number(p.remainingMs))
          ? Math.max(0, Number(p.remainingMs))
          : durationMs;

        this.state.pomodoro = {
          running,
          finished: expiredWhileClosed || Boolean(p.finished && savedRem === 0),
          phase,
          cycleIndex: clamp(Number(p.cycleIndex) || 0, 0, 3),
          durationMs,
          remainingMs: running ? p.endsAt - now : expiredWhileClosed ? 0 : savedRem,
          endsAt: running ? Number(p.endsAt) : null,
          label: typeof p.label === "string" ? p.label : "",
        };
      }
    }

    // ----------------------------------------------------------------------
    // HELPERS: WAKE LOCK, VIBRATION, NOTIFICATIONS, TOASTS, CSV
    // ----------------------------------------------------------------------
    syncWakeLock() {
      this.wakeLock.sync(this.settings.wakeLock && this.anyTimerRunning());
    }

    vibrate(pattern) {
      if (!this.settings.vibration || !("vibrate" in navigator)) return;
      try {
        navigator.vibrate(pattern);
      } catch {}
    }

    requestNotificationPermissionQuietly() {
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    }

    sendBrowserNotification(title, body) {
      if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") {
        return;
      }
      try {
        new Notification(title, {
          body,
          icon: "./assets/icons/favicon.png",
          silent: true,
        });
      } catch {}
    }

    announce(message) {
      if (!this.dom.srAnnouncer) return;
      this.dom.srAnnouncer.textContent = "";
      requestAnimationFrame(() => {
        this.dom.srAnnouncer.textContent = message;
      });
    }

    toast(message, { actionLabel = null, onAction = null, duration = 2600 } = {}) {
      if (!this.dom.toastRegion) return;
      while (this.dom.toastRegion.children.length >= 2) {
        this.dom.toastRegion.firstElementChild.remove();
      }

      const el = document.createElement("div");
      el.className = "toast";

      const text = document.createElement("span");
      text.textContent = message;
      el.appendChild(text);

      let timerId = null;
      const dismiss = () => {
        clearTimeout(timerId);
        el.classList.remove("is-visible");
        setTimeout(() => el.remove(), 180);
      };

      if (actionLabel && typeof onAction === "function") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toast-action";
        btn.textContent = actionLabel;
        btn.addEventListener("click", () => {
          onAction();
          dismiss();
        });
        el.appendChild(btn);
      }

      this.dom.toastRegion.appendChild(el);
      requestAnimationFrame(() => el.classList.add("is-visible"));
      timerId = setTimeout(dismiss, duration);
    }

    downloadCsv(rows, filename) {
      const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    // ----------------------------------------------------------------------
    // BATTERY OPTIMIZATION & PWA
    // ----------------------------------------------------------------------
    setupBatteryOptimization() {
      if (!("getBattery" in navigator)) return;
      navigator
        .getBattery()
        .then((battery) => {
          const update = () => {
            const lowPower = !battery.charging && battery.level < 0.2;
            if (lowPower) {
              this.dom.root.setAttribute("data-reduced-effects", "true");
            } else {
              this.dom.root.removeAttribute("data-reduced-effects");
            }
          };
          update();
          battery.addEventListener("levelchange", update);
          battery.addEventListener("chargingchange", update);
        })
        .catch(() => {});
    }

    setupPwa() {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        this.deferredInstallPrompt = e;
        if (this.dom.installAppBtn) this.dom.installAppBtn.hidden = false;
      });

      this.dom.installAppBtn?.addEventListener("click", async () => {
        if (!this.deferredInstallPrompt) return;
        this.deferredInstallPrompt.prompt();
        await this.deferredInstallPrompt.userChoice;
        this.deferredInstallPrompt = null;
        this.dom.installAppBtn.hidden = true;
      });

      window.addEventListener("appinstalled", () => {
        if (this.dom.installAppBtn) this.dom.installAppBtn.hidden = true;
        this.toast("Cadence installed for offline use.");
      });

      if ("serviceWorker" in navigator) {
        window.addEventListener("load", async () => {
          try {
            const reg = await navigator.serviceWorker.register("./sw.js");
            reg.addEventListener("updatefound", () => {
              const worker = reg.installing;
              if (!worker) return;
              worker.addEventListener("statechange", () => {
                if (worker.state === "installed" && navigator.serviceWorker.controller) {
                  this.toast("New version of Cadence is ready.", {
                    actionLabel: "Reload",
                    duration: 8000,
                    onAction: () => window.location.reload(),
                  });
                }
              });
            });
          } catch {}
        });
      }
    }

    // ----------------------------------------------------------------------
    // EVENT BINDINGS
    // ----------------------------------------------------------------------
    bindEvents() {
      this.dom.brandHome?.addEventListener("click", (e) => {
        e.preventDefault();
        this.setMode("stopwatch");
      });

      window.addEventListener("hashchange", () => {
        this.syncModeFromHash();
        this.renderAll();
      });

      this.dom.modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => this.setMode(tab.dataset.mode));
      });

      this.dom.viewToggleBtn?.addEventListener("click", () => {
        this.settings.view = this.settings.view === "dial" ? "minimal" : "dial";
        this.applySettings();
      });

      this.dom.pipBtn?.addEventListener("click", () => this.togglePip());

      this.dom.fullscreenBtn?.addEventListener("click", () => this.toggleFullscreen());
      document.addEventListener("fullscreenchange", () => this.syncFullscreenIcon());

      this.dom.historyBtn?.addEventListener("click", (e) => {
        this.renderHistory();
        this.overlays.open(this.dom.historyDrawer, e.currentTarget);
      });

      this.dom.settingsBtn?.addEventListener("click", (e) => {
        this.overlays.open(this.dom.settingsDrawer, e.currentTarget);
      });

      this.dom.precisionToggle?.addEventListener("click", () => {
        this.settings.centiseconds = !this.settings.centiseconds;
        this.applySettings();
        this.renderClock(Date.now());
        this.renderLaps();
      });

      this.dom.timerPresetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.setTimerPreset(Number(btn.dataset.presetSec));
        });
      });

      this.dom.editTimerBtn?.addEventListener("click", () => {
        if (this.isEditingTimer) {
          this.commitTimerEditor(true);
        } else {
          this.openTimerEditor();
        }
      });

      this.dom.timeDisplay?.addEventListener("click", () => {
        if (this.mode === "timer" && !this.state.timer.running) {
          this.openTimerEditor();
        }
      });

      // Live sanitization & clamping for HH:MM:SS timer inputs
      const timerFieldLimits = [
        [this.dom.timerHours, 99],
        [this.dom.timerMinutes, 59],
        [this.dom.timerSeconds, 59],
      ];

      timerFieldLimits.forEach(([input, max]) => {
        input?.addEventListener("keydown", (e) => {
          if (["e", "E", "+", "-", "."].includes(e.key)) {
            e.preventDefault();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            this.commitTimerEditor(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            this.commitTimerEditor(false);
          }
        });

        input?.addEventListener("input", () => {
          const digits = input.value.replace(/\D/g, "").slice(0, 2);
          if (digits === "") {
            input.value = "";
            return;
          }
          const num = parseInt(digits, 10);
          if (num > max) {
            input.value = String(max);
          } else {
            input.value = digits;
          }
        });

        input?.addEventListener("blur", () => {
          const num = clamp(parseInt(input.value, 10) || 0, 0, max);
          input.value = pad2(num);
        });
      });

      this.dom.pomoPhaseBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.setPomodoroPhase(btn.dataset.pomoPhase);
        });
      });

      this.dom.intentionInput?.addEventListener("input", (e) => {
        if (this.mode === "timer" || this.mode === "pomodoro") {
          this.state[this.mode].label = e.target.value;
          this.persistState();
        }
      });

      this.dom.primaryBtn?.addEventListener("click", () => this.handlePrimaryAction());
      this.dom.secondaryLeftBtn?.addEventListener("click", () => this.handleSecondaryLeftAction());
      this.dom.resetBtn?.addEventListener("click", () => this.handleResetAction());

      // Laps actions & event delegation
      this.dom.copyLapsBtn?.addEventListener("click", async () => {
        const laps = this.state.stopwatch.laps;
        if (!laps.length) return;
        const lines = laps.map((l) => {
          const split = formatParts(l.splitMs, this.settings.centiseconds).full;
          const total = formatParts(l.totalMs, this.settings.centiseconds).full;
          const note = l.note ? ` — ${l.note}` : "";
          return `Lap ${pad2(l.number)}: ${split} (Total: ${total})${note}`;
        });
        const ok = await copyText(lines.join("\n"));
        this.toast(ok ? "All laps copied." : "Copy failed.");
      });

      this.dom.exportLapsBtn?.addEventListener("click", () => {
        const laps = this.state.stopwatch.laps;
        if (!laps.length) return;
        const header = ["Lap", "Split", "Total", "Note"];
        const rows = laps.map((l) => [
          l.number,
          formatParts(l.splitMs, this.settings.centiseconds).full,
          formatParts(l.totalMs, this.settings.centiseconds).full,
          l.note || "",
        ]);
        this.downloadCsv([header, ...rows], `cadence-laps-${Date.now()}.csv`);
        this.toast("Laps exported as CSV.");
      });

      this.dom.clearLapsBtn?.addEventListener("click", () => {
        if (!this.state.stopwatch.laps.length) return;
        this.state.stopwatch.laps = [];
        this.lapSearchQuery = "";
        if (this.dom.lapSearch) this.dom.lapSearch.value = "";
        if (this.dom.lapSearchClear) this.dom.lapSearchClear.hidden = true;
        this.renderControls();
        this.renderLaps();
        this.renderClock(Date.now());
        this.persistState();
        this.toast("Laps cleared.");
      });

      this.dom.lapSearch?.addEventListener("input", (e) => {
        this.lapSearchQuery = e.target.value;
        if (this.dom.lapSearchClear) {
          this.dom.lapSearchClear.hidden = !this.lapSearchQuery;
        }
        this.renderLaps();
      });

      this.dom.lapSearchClear?.addEventListener("click", () => {
        this.lapSearchQuery = "";
        if (this.dom.lapSearch) {
          this.dom.lapSearch.value = "";
          this.dom.lapSearch.focus();
        }
        if (this.dom.lapSearchClear) this.dom.lapSearchClear.hidden = true;
        this.renderLaps();
      });

      this.dom.lapsList?.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-copy-lap-id]");
        if (!btn) return;
        const lap = this.state.stopwatch.laps.find((l) => l.id === btn.dataset.copyLapId);
        if (!lap) return;
        const split = formatParts(lap.splitMs, this.settings.centiseconds).full;
        const total = formatParts(lap.totalMs, this.settings.centiseconds).full;
        const note = lap.note ? ` — ${lap.note}` : "";
        const ok = await copyText(`Lap ${pad2(lap.number)}: ${split} (Total: ${total})${note}`);
        this.toast(ok ? `Lap ${pad2(lap.number)} copied.` : "Copy failed.");
      });

      this.dom.lapsList?.addEventListener("input", (e) => {
        const input = e.target.closest("[data-lap-note-id]");
        if (!input) return;
        const lap = this.state.stopwatch.laps.find((l) => l.id === input.dataset.lapNoteId);
        if (lap) {
          lap.note = input.value;
          this.persistState();
        }
      });

      // Settings Drawer controls
      this.dom.themeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.settings.theme = btn.dataset.themeOption;
          this.applySettings();
        });
      });

      this.dom.wallpaperUpload?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (file) this.handleWallpaperUpload(file);
      });

      this.dom.clearWallpaperBtn?.addEventListener("click", () => this.clearWallpaper(true));

      this.dom.accentBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.settings.accent = btn.dataset.accent;
          this.applySettings();
        });
      });

      this.dom.accentPicker?.addEventListener("input", (e) => {
        this.settings.accent = e.target.value;
        this.applySettings();
      });

      this.dom.viewBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.settings.view = btn.dataset.viewOption;
          this.applySettings();
        });
      });

      const bindPomoNum = (el, key, min, max) => {
        el?.addEventListener("change", () => {
          this.settings[key] = clamp(parseInt(el.value, 10) || DEFAULT_SETTINGS[key], min, max);
          el.value = this.settings[key];
          this.applySettings();
          this.renderClock(Date.now());
        });
      };
      bindPomoNum(this.dom.pomoFocusInput, "pomoFocusMin", 1, 120);
      bindPomoNum(this.dom.pomoShortInput, "pomoShortMin", 1, 60);
      bindPomoNum(this.dom.pomoLongInput, "pomoLongMin", 1, 90);

      this.dom.centisecondsToggle?.addEventListener("change", (e) => {
        this.settings.centiseconds = e.target.checked;
        this.applySettings();
        this.renderClock(Date.now());
        this.renderLaps();
      });

      this.dom.autoAdvanceToggle?.addEventListener("change", (e) => {
        this.settings.autoAdvance = e.target.checked;
        this.applySettings();
      });

      this.dom.soundToggle?.addEventListener("change", (e) => {
        this.settings.sound = e.target.checked;
        this.applySettings();
      });

      this.dom.vibrationToggle?.addEventListener("change", (e) => {
        this.settings.vibration = e.target.checked;
        this.applySettings();
      });

      this.dom.wakeLockToggle?.addEventListener("change", (e) => {
        this.settings.wakeLock = e.target.checked;
        this.applySettings();
      });

      this.dom.focusCueToggle?.addEventListener("change", (e) => {
        this.settings.focusCue = e.target.checked;
        this.applySettings();
      });

      this.dom.resetSettingsBtn?.addEventListener("click", () => {
        this.settings = { ...DEFAULT_SETTINGS };
        this.clearWallpaper(false);
        this.applySettings();
        this.renderAll();
        this.toast("Settings restored to defaults.");
      });

      // History Drawer controls
      this.dom.historyList?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-delete-history-id]");
        if (!btn) return;
        this.history = this.history.filter((item) => item.id !== btn.dataset.deleteHistoryId);
        safeStorageSet(STORAGE_KEYS.history, this.history);
        this.renderHistory();
      });

      this.dom.exportHistoryBtn?.addEventListener("click", () => this.exportHistoryCsv());

      this.dom.clearHistoryBtn?.addEventListener("click", () => {
        if (!this.history.length) {
          this.toast("History is already empty.");
          return;
        }
        this.history = [];
        safeStorageSet(STORAGE_KEYS.history, this.history);
        this.renderHistory();
        this.toast("Session history cleared.");
      });

      // Footer & Modals
      this.dom.focusCue?.addEventListener("click", () => {
        this.focusCueIndex = (this.focusCueIndex + 1) % FOCUS_CUES.length;
        this.dom.focusCue.textContent = FOCUS_CUES[this.focusCueIndex];
      });

      this.dom.shortcutsBtn?.addEventListener("click", (e) => {
        this.overlays.open(this.dom.shortcutsModal, e.currentTarget);
      });

      this.dom.aboutBtn?.addEventListener("click", (e) => {
        this.overlays.open(this.dom.aboutModal, e.currentTarget);
      });

      this.dom.shareBtn?.addEventListener("click", async (e) => {
        const trigger = e.currentTarget;
        const shareUrl = `${SHARE_BASE_URL}#${this.mode}`;
        if (this.dom.shareUrlInput) this.dom.shareUrlInput.value = shareUrl;

        if (navigator.share) {
          try {
            await navigator.share({
              title: "Cadence — Minimal Stopwatch, Timer & Pomodoro",
              text: "Check out Cadence, a fast distraction-free stopwatch, countdown timer, and Pomodoro clock.",
              url: shareUrl,
            });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        this.overlays.open(this.dom.shareModal, trigger);
      });

      this.dom.copyShareUrlBtn?.addEventListener("click", async () => {
        const url = this.dom.shareUrlInput?.value || SHARE_BASE_URL;
        const ok = await copyText(url);
        this.toast(ok ? "Link copied to clipboard." : "Could not copy link.");
      });

      this.dom.socialBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const url = this.dom.shareUrlInput?.value || SHARE_BASE_URL;
          const text = "Cadence — Minimal Stopwatch, Countdown Timer & Pomodoro:";
          const platform = btn.dataset.platform;
          let target = "";
          if (platform === "twitter") {
            target = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
          } else if (platform === "whatsapp") {
            target = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
          } else if (platform === "telegram") {
            target = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
          }
          if (target) window.open(target, "_blank", "noopener,noreferrer,width=600,height=480");
        });
      });

      document.addEventListener("keydown", (e) => this.handleGlobalKeydown(e));
    }

    handleGlobalKeydown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const tag = e.target?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable;
      if (isTyping || this.overlays.isOpen()) return;

      switch (e.key) {
        case " ":
          e.preventDefault();
          if (document.activeElement instanceof HTMLButtonElement) {
            document.activeElement.blur();
          }
          this.handlePrimaryAction();
          break;
        case "l":
        case "L":
          e.preventDefault();
          this.handleSecondaryLeftAction();
          break;
        case "r":
        case "R":
          e.preventDefault();
          this.handleResetAction();
          break;
        case "1":
          e.preventDefault();
          this.setMode("stopwatch");
          break;
        case "2":
          e.preventDefault();
          this.setMode("timer");
          break;
        case "3":
          e.preventDefault();
          this.setMode("pomodoro");
          break;
        case "v":
        case "V":
          e.preventDefault();
          this.settings.view = this.settings.view === "dial" ? "minimal" : "dial";
          this.applySettings();
          break;
        case "f":
        case "F":
          e.preventDefault();
          this.toggleFullscreen();
          break;
        case "p":
        case "P":
          if ("documentPictureInPicture" in window) {
            e.preventDefault();
            this.togglePip();
          }
          break;
        case "h":
        case "H":
          e.preventDefault();
          this.renderHistory();
          this.overlays.open(this.dom.historyDrawer, this.dom.historyBtn);
          break;
        case ",":
          e.preventDefault();
          this.overlays.open(this.dom.settingsDrawer, this.dom.settingsBtn);
          break;
        case "?":
          e.preventDefault();
          this.overlays.open(this.dom.shortcutsModal, this.dom.shortcutsBtn);
          break;
        default:
          break;
      }
    }

    toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    syncFullscreenIcon() {
      const isFull = Boolean(document.fullscreenElement);
      if (this.dom.fullscreenIcon) {
        this.dom.fullscreenIcon.innerHTML = isFull ? ICONS.compress : ICONS.expand;
      }
      this.dom.fullscreenBtn?.classList.toggle("is-active", isFull);
    }
  }

  // Boot once DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      window.cadence = new CadenceApp();
    });
  } else {
    window.cadence = new CadenceApp();
  }
})();