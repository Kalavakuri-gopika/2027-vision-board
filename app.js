/* ==========================================================================
   2027 Vision Board — Interactive Board, Flip Cards, Persistence & Exporters
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "vision-board-2027-v1";

  const PALETTES = {
    sunlit: {
      name: "Sunlit Earth",
      bg: "#f4efe6",
      surface: "#fcfaf6",
      ink: "#272019",
      muted: "#66594c",
      accent: "#b35c44",
      glow1: "#ebc698",
      glow2: "#adbda0",
      tape: "rgba(229, 214, 185, 0.72)",
    },
    neutral: {
      name: "Warm Neutrals",
      bg: "#efede9",
      surface: "#ffffff",
      ink: "#22211f",
      muted: "#5d5952",
      accent: "#3d3933",
      glow1: "#d7d2c8",
      glow2: "#c0bab0",
      tape: "rgba(220, 216, 207, 0.76)",
    },
    blush: {
      name: "Blush Polaroid",
      bg: "#f6e7e4",
      surface: "#fffdf9",
      ink: "#3e2528",
      muted: "#724e52",
      accent: "#b85d63",
      glow1: "#f4c6c1",
      glow2: "#ebd6c4",
      tape: "rgba(242, 206, 204, 0.76)",
    },
  };

  const FREE_CHATGPT_LIMIT = 3;

  const IMAGE_SOURCES = {
    online: { label: "Free online", longLabel: "Free online (Unsplash / Pexels)", segClass: "seg-online" },
    own: { label: "My photo", longLabel: "My own photo", segClass: "seg-own" },
    screenshot: { label: "Screenshot", longLabel: "Screenshot", segClass: "seg-screenshot" },
    chatgpt: { label: "ChatGPT", longLabel: "Generated in ChatGPT", segClass: "seg-chatgpt" },
    needed: { label: "Needs image", longLabel: "Still needs an image", segClass: "seg-needed" },
  };

  const DEFAULT_CARDS = [
    {
      id: "career",
      type: "photo",
      source: "online",
      theme: "Career",
      caption: "First design desk, day one.",
      scene: "Morning light across my oak desk, sketchbook open beside the laptop on my first day doing work I am proud to sign.",
      step: "Refresh two favorite case studies and reach out to one designer I admire.",
      image: "assets/career-desk.jpg",
      ratio: "landscape",
      aspect: "4 / 3",
      x: 22,
      y: 26,
      w: 366,
      rot: -2.0,
      tapeRot: 2.8,
      z: 2,
      checked: false,
    },
    {
      id: "health",
      type: "photo",
      source: "online",
      theme: "Health & Energy",
      caption: "Quiet miles before the city wakes.",
      scene: "Finishing a steady morning run through sunlit trees, feeling calm, strong, and fully awake before the day starts.",
      step: "Lace up for three unhurried 20-minute morning walks or jogs in week one.",
      image: "assets/morning-run.jpg",
      ratio: "portrait",
      aspect: "3 / 4",
      x: 432,
      y: 24,
      w: 316,
      rot: 0.7,
      tapeRot: -2.2,
      z: 4,
      checked: false,
    },
    {
      id: "craft",
      type: "photo",
      source: "online",
      theme: "Learning & Craft",
      caption: "Slow hours making things by hand.",
      scene: "Headphones on, warm tea at my elbow, stacks of linen books nearby, and pages filling with sketches that feel unmistakably mine.",
      step: "Keep one blank notebook on the table and fill half a page every Sunday morning.",
      image: "assets/creative-table.jpg",
      ratio: "landscape",
      aspect: "4 / 3",
      x: 792,
      y: 42,
      w: 366,
      rot: 2.1,
      tapeRot: -3.0,
      z: 3,
      checked: false,
    },
    {
      id: "travel",
      type: "photo",
      source: "chatgpt",
      theme: "Travel",
      caption: "Windows down along the coast.",
      scene: "One canvas bag tossed in the trunk, parked above a winding ocean highway on the road trip we finally stopped putting off.",
      step: "Pick the weekend, draw the coastal loop on a map, and start a small trip jar.",
      image: "assets/coastal-road.jpg",
      ratio: "wide",
      aspect: "16 / 9",
      x: 24,
      y: 412,
      w: 388,
      rot: 1.4,
      tapeRot: -1.8,
      z: 5,
      checked: false,
    },
    {
      id: "dinner",
      type: "photo",
      source: "chatgpt",
      theme: "Friendship & Home",
      caption: "First dinner around our table.",
      scene: "String lights glowing at dusk, candles lit, sourdough sliced, and my favorite people squeezed around the table for the first dinner I host.",
      step: "Set a date for a casual soup-and-bread night with three close friends.",
      image: "assets/warm-dinner.jpg",
      ratio: "landscape",
      aspect: "4 / 3",
      x: 768,
      y: 426,
      w: 384,
      rot: -1.6,
      tapeRot: 2.4,
      z: 6,
      checked: false,
    },
  ];

  const DEFAULT_STATE = {
    title: "2027",
    subtitle: "Five quiet moments I want to be standing in by the end of the year.",
    view: "board",
    palette: "sunlit",
    captionMode: "always", // "always" | "hover" | "none"
    cards: DEFAULT_CARDS,
  };

  let state = loadState();
  let topZ = Math.max(10, ...state.cards.map((c) => c.z || 1));
  let toastTimer = null;
  let pendingUploadDataUrl = null;
  let pendingNoteColor = "#f2e4d8";
  let editingCardId = null;
  let activePromptTab = "build";

  // DOM Elements
  const titleEl = document.getElementById("board-title");
  const subtitleEl = document.getElementById("board-subtitle");
  const viewportEl = document.getElementById("board-viewport");
  const stageEl = document.getElementById("board-stage");
  const checklistEl = document.getElementById("theme-checklist");
  const checklistCountEl = document.getElementById("checklist-count");
  const stageHintEl = document.getElementById("stage-hint");
  const captionToggleBtn = document.getElementById("caption-toggle");
  const captionLabelEl = document.getElementById("caption-mode-label");
  const resetLayoutBtn = document.getElementById("reset-layout-btn");
  const addCardBtn = document.getElementById("add-card-btn");
  const exportBtn = document.getElementById("export-btn");
  const exportPopover = document.getElementById("export-popover");
  const flipAllBtn = document.getElementById("flip-all-btn");
  const restoreDefaultsBtn = document.getElementById("restore-defaults-btn");
  const toastEl = document.getElementById("toast");

  // Modal Elements
  const modalEl = document.getElementById("piece-modal");
  const modalTitleEl = document.getElementById("modal-title");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalCancelBtn = document.getElementById("modal-cancel-btn");
  const deleteCardBtn = document.getElementById("delete-card-btn");
  const pieceForm = document.getElementById("piece-form");
  const fieldId = document.getElementById("field-id");
  const fieldTheme = document.getElementById("field-theme");
  const fieldType = document.getElementById("field-type");
  const fieldSource = document.getElementById("field-source");
  const sourceLimitWarning = document.getElementById("source-limit-warning");
  const fieldCaption = document.getElementById("field-caption");
  const fieldScene = document.getElementById("field-scene");
  const fieldStep = document.getElementById("field-step");
  const photoUploadGroup = document.getElementById("photo-upload-group");
  const noteColorGroup = document.getElementById("note-color-group");
  const fieldPhoto = document.getElementById("field-photo");
  const uploadFilename = document.getElementById("upload-filename");
  const photoPreviewWrap = document.getElementById("photo-preview-wrap");
  const photoPreview = document.getElementById("photo-preview");

  // Budget & Prompt Studio Elements
  const budgetBreakdownEl = document.getElementById("budget-breakdown");
  const chatgptLimitPillEl = document.getElementById("chatgpt-limit-pill");
  const budgetMeterEl = document.getElementById("budget-meter");
  const promptOutputEl = document.getElementById("chatgpt-prompt-output");
  const promptHelperEl = document.getElementById("prompt-helper-note");
  const copyPromptBtn = document.getElementById("copy-prompt-btn");

  /* ------------------------------------------------------------------------
     State Persistence
     ------------------------------------------------------------------------ */
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    if (window.__VISION_BOARD_EMBEDDED_STATE__) {
      return deepClone(window.__VISION_BOARD_EMBEDDED_STATE__);
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return deepClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.cards) || parsed.cards.length === 0) {
        return deepClone(DEFAULT_STATE);
      }
      const mergedCards = parsed.cards.map((c) => {
        const def = DEFAULT_CARDS.find((d) => d.id === c.id);
        return {
          ...c,
          source: c.source && IMAGE_SOURCES[c.source] ? c.source : def?.source || "online",
        };
      });
      return {
        ...deepClone(DEFAULT_STATE),
        ...parsed,
        cards: mergedCards,
      };
    } catch {
      return deepClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("Storage is full — large uploaded photos stay for this session.");
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2800);
  }

  /* ------------------------------------------------------------------------
     Responsive Board Scale Helper (desktop canvas)
     ------------------------------------------------------------------------ */
  function isDesktopBoard() {
    return state.view === "board" && window.innerWidth > 780;
  }

  function syncBoardScale() {
    if (!isDesktopBoard()) {
      stageEl.style.transform = "";
      stageEl.style.height = "";
      viewportEl.style.height = "";
      return;
    }
    const designW = 1180;
    const availW = viewportEl.clientWidth - 16;
    const scale = Math.min(1, availW / designW);

    // Compute dynamic bottom edge so dragged cards never clip
    let maxBottom = 790;
    state.cards.forEach((c) => {
      const approxH = c.ratio === "portrait" ? c.w * 1.48 : c.ratio === "wide" ? c.w * 0.7 : c.w * 0.9;
      maxBottom = Math.max(maxBottom, (c.y || 0) + approxH + 64);
    });

    stageEl.style.width = `${designW}px`;
    stageEl.style.minHeight = `${maxBottom}px`;
    stageEl.style.transformOrigin = "top center";
    stageEl.style.transform = scale < 1 ? `scale(${scale})` : "";
    stageEl.style.marginLeft = scale < 1 ? `${(availW - designW * scale) / 2 + 8}px` : "auto";
    stageEl.style.marginRight = scale < 1 ? "0" : "auto";
    viewportEl.style.height = `${Math.ceil(maxBottom * scale + 16)}px`;
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function applyChrome() {
    document.documentElement.setAttribute("data-palette", state.palette);
    document.body.classList.remove("captions-always", "captions-hover", "captions-none");
    document.body.classList.add(`captions-${state.captionMode}`);

    const captionLabels = {
      always: "Captions",
      hover: "On hover",
      none: "Image only",
    };
    captionLabelEl.textContent = captionLabels[state.captionMode] || "Captions";

    // View mode buttons
    document.querySelectorAll(".seg-btn").forEach((btn) => {
      const active = btn.dataset.view === state.view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    viewportEl.classList.toggle("is-board-mode", state.view === "board");
    viewportEl.classList.toggle("is-grid-mode", state.view === "grid");

    stageHintEl.textContent =
      state.view === "board"
        ? window.innerWidth > 780
          ? "Drag any print to rearrange · Click a print to flip it over for the scene & January step"
          : "Tap any print to flip it over for the scene & January step"
        : "Calm gallery view · Click any print to flip it over, or switch back to Board to rearrange";

    // Palette dots
    document.querySelectorAll(".palette-dot").forEach((dot) => {
      const active = dot.dataset.palette === state.palette;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-pressed", String(active));
    });

    if (document.activeElement !== titleEl) {
      titleEl.textContent = state.title;
    }
    if (document.activeElement !== subtitleEl) {
      subtitleEl.textContent = state.subtitle;
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function createCardElement(card) {
    const el = document.createElement("article");
    el.className = "vision-card";
    el.tabIndex = 0;
    el.dataset.id = card.id;
    el.dataset.ratio = card.ratio || "landscape";
    el.setAttribute("aria-label", `${card.theme}: ${card.caption}`);

    el.style.setProperty("--x", `${card.x}px`);
    el.style.setProperty("--y", `${card.y}px`);
    el.style.setProperty("--card-w", `${card.w || 320}px`);
    el.style.setProperty("--rot", `${card.rot || 0}deg`);
    el.style.setProperty("--tape-rot", `${card.tapeRot || -2}deg`);
    el.style.setProperty("--aspect", card.aspect || "4 / 3");
    el.style.zIndex = String(card.z || 1);

    const mediaHtml =
      card.type === "note"
        ? `
          <div class="note-surface" style="--note-bg:${escapeHtml(card.noteColor || "#f2e4d8")}">
            <span class="note-theme-tag">${escapeHtml(card.theme)}</span>
            <p class="note-quote">${escapeHtml(card.caption)}</p>
            <span class="note-theme-tag">2027</span>
          </div>
        `
        : `
          <div class="photo-frame">
            <img src="${escapeHtml(card.image)}" alt="${escapeHtml(card.theme)} — ${escapeHtml(card.caption)}" loading="eager" decoding="async" />
          </div>
        `;

    el.innerHTML = `
      <span class="washi-tape" aria-hidden="true"></span>
      <div class="card-inner">
        <div class="card-face card-front">
          <div class="card-micro-actions">
            <button type="button" class="micro-btn" data-action="flip" title="Flip for scene &amp; January step" aria-label="Flip ${escapeHtml(card.theme)} card">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"></path>
                <path d="M21 3v5h-5"></path>
                <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"></path>
                <path d="M3 21v-5h5"></path>
              </svg>
            </button>
            <button type="button" class="micro-btn" data-action="edit" title="Edit wording or photo" aria-label="Edit ${escapeHtml(card.theme)} card">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path>
              </svg>
            </button>
          </div>
          ${mediaHtml}
          <div class="card-caption-block">
            <span class="card-theme-label">${escapeHtml(card.theme)}</span>
            <p class="card-caption-text">${escapeHtml(card.type === "note" ? "Note to self" : card.caption)}</p>
          </div>
        </div>

        <div class="card-face card-back">
          <div>
            <div class="back-top">
              <span class="back-pill">${escapeHtml(card.theme)}</span>
              <button type="button" class="back-link-btn" data-action="flip">Front ↻</button>
            </div>
            <div style="margin-top:0.85rem;">
              <p class="back-scene-title">By the end of 2027</p>
              <p class="back-scene">${escapeHtml(card.scene)}</p>
              <div class="back-source-row">
                <span class="source-pill source-${escapeHtml(card.source || "online")}">${escapeHtml((IMAGE_SOURCES[card.source] || IMAGE_SOURCES.online).label)}</span>
              </div>
            </div>
          </div>

          <div class="back-step-box">
            <p class="back-scene-title">Small step for January</p>
            <p class="back-step-text">${escapeHtml(card.step || "Add one small first step whenever you are ready.")}</p>
          </div>

          <div class="back-actions">
            <button type="button" class="back-link-btn primary" data-action="edit">Edit wording</button>
            <button type="button" class="back-link-btn" data-action="check">${card.checked ? "Checked ✓" : "Mark ready"}</button>
          </div>
        </div>
      </div>
    `;

    attachCardInteractions(el, card);
    return el;
  }

  function renderBoard() {
    stageEl.innerHTML = "";
    state.cards.forEach((card) => {
      stageEl.appendChild(createCardElement(card));
    });
    syncBoardScale();
  }

  function renderChecklist() {
    checklistEl.innerHTML = "";
    const total = state.cards.length;
    const checkedCount = state.cards.filter((c) => c.checked).length;
    checklistCountEl.textContent =
      checkedCount > 0 ? `${checkedCount} / ${total} checked` : `${total} themes`;

    state.cards.forEach((card) => {
      const li = document.createElement("li");
      li.className = `check-row${card.checked ? " is-checked" : ""}`;
      const srcKey = card.source && IMAGE_SOURCES[card.source] ? card.source : "online";
      const srcMeta = IMAGE_SOURCES[srcKey];
      li.innerHTML = `
        <input type="checkbox" class="check-box" ${card.checked ? "checked" : ""} aria-label="Mark ${escapeHtml(card.theme)} as checked" />
        <div class="check-content">
          <p class="check-line"><span class="check-theme">${escapeHtml(card.theme)}:</span> ${escapeHtml(card.scene)}</p>
          <div class="check-meta-row">
            <span class="source-pill source-${escapeHtml(srcKey)}">${escapeHtml(srcMeta.label)}</span>
            ${card.step ? `<span class="check-step">January step — ${escapeHtml(card.step)}</span>` : ""}
          </div>
        </div>
        <button type="button" class="check-focus-btn">Peek</button>
      `;

      li.querySelector(".check-box").addEventListener("change", (e) => {
        card.checked = e.target.checked;
        saveState();
        renderChecklist();
        const cardEl = stageEl.querySelector(`.vision-card[data-id="${card.id}"]`);
        const checkBtn = cardEl?.querySelector('[data-action="check"]');
        if (checkBtn) checkBtn.textContent = card.checked ? "Checked ✓" : "Mark ready";
      });

      li.querySelector(".check-focus-btn").addEventListener("click", () => {
        const cardEl = stageEl.querySelector(`.vision-card[data-id="${card.id}"]`);
        if (!cardEl) return;
        topZ += 1;
        card.z = topZ;
        cardEl.style.zIndex = String(topZ);
        cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => cardEl.classList.toggle("is-flipped"), 280);
      });

      checklistEl.appendChild(li);
    });
  }

  function renderBudgetBar() {
    if (!budgetBreakdownEl || !chatgptLimitPillEl || !budgetMeterEl) return;
    const counts = { online: 0, own: 0, screenshot: 0, chatgpt: 0, needed: 0 };
    state.cards.forEach((c) => {
      const k = c.source && IMAGE_SOURCES[c.source] ? c.source : "online";
      counts[k] += 1;
    });

    const parts = [];
    Object.keys(IMAGE_SOURCES).forEach((k) => {
      if (counts[k] > 0) parts.push(`${counts[k]} ${IMAGE_SOURCES[k].label}`);
    });
    budgetBreakdownEl.textContent = parts.join(" · ") || "No prints yet";

    const used = counts.chatgpt;
    chatgptLimitPillEl.classList.remove("is-near", "is-over");
    if (used > FREE_CHATGPT_LIMIT) {
      chatgptLimitPillEl.classList.add("is-over");
      chatgptLimitPillEl.textContent = `ChatGPT images: ${used} / ${FREE_CHATGPT_LIMIT} (over free limit)`;
    } else if (used === FREE_CHATGPT_LIMIT) {
      chatgptLimitPillEl.classList.add("is-near");
      chatgptLimitPillEl.textContent = `ChatGPT images: ${used} / ${FREE_CHATGPT_LIMIT} (at free limit)`;
    } else {
      chatgptLimitPillEl.textContent = `ChatGPT images: ${used} / ${FREE_CHATGPT_LIMIT} free budget`;
    }

    const total = Math.max(1, state.cards.length);
    budgetMeterEl.innerHTML = Object.keys(IMAGE_SOURCES)
      .filter((k) => counts[k] > 0)
      .map(
        (k) =>
          `<span class="meter-seg ${IMAGE_SOURCES[k].segClass}" style="width:${(counts[k] / total) * 100}%" title="${counts[k]} ${IMAGE_SOURCES[k].longLabel}"></span>`
      )
      .join("");
  }

  function buildPromptContent(tab) {
    const paletteMeta = PALETTES[state.palette] || PALETTES.sunlit;
    const formatText =
      state.view === "board"
        ? "A single-page interactive website where I can drag Polaroid prints around, flip them to reveal the scene and January step, and export PNGs."
        : "A clean editorial photo grid collage website with gentle spacing and easy-to-read captions.";

    const wordingLines =
      state.captionMode === "none"
        ? `Use "${state.title || "2027"}" as the title. Keep it image-only with no extra slogans or captions.`
        : `Use "${state.title || "2027"}" as the title. ${state.cards
            .map((c) => `For ${c.theme}: "${c.caption}"`)
            .join(" ")} Use my wording exactly and skip any extra slogans.`;

    if (tab === "brainstorm") {
      return {
        text: `Help me brainstorm ideas for my ${state.title || "2027"} vision board. Start by asking me one question about what I'm hoping for this year. Ask one question at a time and wait for my answer. Use what I share to help me find about five themes I care about. If I feel good about fewer or want to add another, go with that. Once I'm happy with my themes, suggest one moment for each that I could picture myself in by the end of ${state.title || "2027"}. Show me the ideas as a checklist, with one theme and one scene per line. Then ask which scenes I want to keep, change, or throw out. Start with your first question.`,
        note: "Best when starting fresh or swapping one of your themes.",
      };
    }

    if (tab === "missing") {
      const targetCards = state.cards.filter((c) => c.source === "needed" || c.source === "chatgpt");
      const pick = targetCards[0] || state.cards[0];
      const countNote = targetCards.length
        ? `${targetCards.length} scene(s) marked for ChatGPT or still needing an image.`
        : "All scenes already have images — showing your first scene as a template.";
      return {
        text: pick
          ? `Create one image for my ${state.title || "2027"} vision board — ${pick.theme}. Scene: ${pick.scene}. Look & mood: ${paletteMeta.name}, warm natural light, calm editorial film photography aesthetic. Please generate this image with NO text, letters, logos, or watermarks on it so I can add my own words later.`
          : `Add a theme and scene first to generate an image prompt.`,
        note: `${countNote} Keeps you within free ChatGPT image limits.`,
      };
    }

    const hopes = state.cards
      .map(
        (c) =>
          `- ${c.theme}: ${c.scene} (image source: ${(IMAGE_SOURCES[c.source] || IMAGE_SOURCES.online).label})`
      )
      .join("\n");

    return {
      text: `Create my ${state.title || "2027"} vision board. Use the images I've uploaded or chosen in this chat. Only generate an image for any scene marked "Needs image" — free accounts have image limits, so reuse my photos, screenshots, and free online images for the rest.\nFormat: ${formatText}\nWhat I'm hoping for:\n${hopes}\nMy personal style: ${paletteMeta.name} mood, warm paper backdrop, Polaroid frames with subtle shadows, clean typography, and breathing room.\nWords on my board: ${wordingLines}\nWhere I'll use it: Browser on my laptop and phone, plus downloadable 4:5 portrait for Instagram/LinkedIn and phone wallpaper.\nMake sure everything is easy to see and any words are easy to read on that screen. Build it as a single page I can open in my browser.`,
      note: "Synced live with your current title, themes, sources, palette, and view.",
    };
  }

  function renderPromptStudio() {
    if (!promptOutputEl || !promptHelperEl) return;
    const { text, note } = buildPromptContent(activePromptTab);
    promptOutputEl.textContent = text;
    promptHelperEl.textContent = note;
    document.querySelectorAll(".prompt-tab").forEach((t) => {
      const active = t.dataset.promptTab === activePromptTab;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
    });
  }

  function renderAll() {
    applyChrome();
    renderBoard();
    renderChecklist();
    renderBudgetBar();
    renderPromptStudio();
  }

  /* ------------------------------------------------------------------------
     Pointer Dragging, Flipping & Keyboard Nudge
     ------------------------------------------------------------------------ */
  function attachCardInteractions(el, card) {
    let pointerDown = false;
    let dragged = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;
    let dragScale = 1;

    el.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        e.stopPropagation();
        const action = actionBtn.dataset.action;
        if (action === "flip") {
          el.classList.toggle("is-flipped");
        } else if (action === "edit") {
          openEditModal(card);
        } else if (action === "check") {
          card.checked = !card.checked;
          actionBtn.textContent = card.checked ? "Checked ✓" : "Mark ready";
          saveState();
          renderChecklist();
        }
        return;
      }

      if (!dragged) {
        el.classList.toggle("is-flipped");
      }
      dragged = false;
    });

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest("button")) return;

      // Bring card to front on board
      topZ += 1;
      card.z = topZ;
      el.style.zIndex = String(topZ);

      if (!isDesktopBoard()) return;

      pointerDown = true;
      dragged = false;
      startX = e.clientX;
      startY = e.clientY;
      origX = card.x || 0;
      origY = card.y || 0;

      const stageRect = stageEl.getBoundingClientRect();
      dragScale = stageRect.width / 1180 || 1;

      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener("pointermove", (e) => {
      if (!pointerDown) return;
      const dx = (e.clientX - startX) / dragScale;
      const dy = (e.clientY - startY) / dragScale;

      if (!dragged && Math.hypot(dx, dy) > 5) {
        dragged = true;
        el.classList.add("is-dragging");
      }

      if (dragged) {
        const nextX = Math.max(-20, Math.min(1180 - (card.w || 300) + 20, origX + dx));
        const nextY = Math.max(-10, origY + dy);
        card.x = Math.round(nextX);
        card.y = Math.round(nextY);
        el.style.setProperty("--x", `${card.x}px`);
        el.style.setProperty("--y", `${card.y}px`);
      }
    });

    const endDrag = () => {
      if (!pointerDown) return;
      pointerDown = false;
      el.classList.remove("is-dragging");
      if (dragged) {
        saveState();
        syncBoardScale();
      }
    };

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    // Keyboard accessibility: arrows nudge, Enter flips, E edits
    el.addEventListener("keydown", (e) => {
      if (e.target.closest("button")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.classList.toggle("is-flipped");
        return;
      }
      if (e.key.toLowerCase() === "e") {
        e.preventDefault();
        openEditModal(card);
        return;
      }
      if (!isDesktopBoard()) return;
      const step = e.shiftKey ? 24 : 8;
      if (e.key === "ArrowLeft") card.x -= step;
      else if (e.key === "ArrowRight") card.x += step;
      else if (e.key === "ArrowUp") card.y = Math.max(-10, card.y - step);
      else if (e.key === "ArrowDown") card.y += step;
      else return;
      e.preventDefault();
      el.style.setProperty("--x", `${card.x}px`);
      el.style.setProperty("--y", `${card.y}px`);
      saveState();
      syncBoardScale();
    });
  }

  /* ------------------------------------------------------------------------
     Modal (Add & Edit)
     ------------------------------------------------------------------------ */
  function syncModalTypeFields() {
    const isNote = fieldType.value === "note";
    photoUploadGroup.hidden = isNote;
    noteColorGroup.hidden = !isNote;
  }

  function updateSourceLimitWarning() {
    if (!sourceLimitWarning || !fieldSource) return;
    const otherChatgpt = state.cards.filter(
      (c) => c.source === "chatgpt" && c.id !== editingCardId
    ).length;
    const projected = otherChatgpt + (fieldSource.value === "chatgpt" ? 1 : 0);
    sourceLimitWarning.hidden = !(fieldSource.value === "chatgpt" && projected > FREE_CHATGPT_LIMIT);
  }

  function openAddModal() {
    editingCardId = null;
    pendingUploadDataUrl = null;
    pendingNoteColor = "#f2e4d8";
    modalTitleEl.textContent = "Add a print";
    fieldId.value = "";
    fieldTheme.value = "";
    fieldType.value = "photo";
    fieldSource.value = "own";
    fieldCaption.value = "";
    fieldScene.value = "";
    fieldStep.value = "";
    fieldPhoto.value = "";
    uploadFilename.textContent = "Optional — leave blank to create a note card";
    photoPreviewWrap.hidden = true;
    deleteCardBtn.hidden = true;
    syncModalTypeFields();
    updateSourceLimitWarning();
    setNoteSwatch(pendingNoteColor);
    modalEl.hidden = false;
    setTimeout(() => fieldTheme.focus(), 40);
  }

  function openEditModal(card) {
    editingCardId = card.id;
    pendingUploadDataUrl = null;
    pendingNoteColor = card.noteColor || "#f2e4d8";
    modalTitleEl.textContent = `Edit ${card.theme}`;
    fieldId.value = card.id;
    fieldTheme.value = card.theme;
    fieldType.value = card.type || "photo";
    fieldSource.value = card.source && IMAGE_SOURCES[card.source] ? card.source : "online";
    fieldCaption.value = card.caption;
    fieldScene.value = card.scene;
    fieldStep.value = card.step || "";
    fieldPhoto.value = "";
    uploadFilename.textContent = card.image ? "Keeping current photo" : "No photo selected";
    if (card.image && card.type !== "note") {
      photoPreview.src = card.image;
      photoPreviewWrap.hidden = false;
    } else {
      photoPreviewWrap.hidden = true;
    }
    deleteCardBtn.hidden = state.cards.length <= 1;
    syncModalTypeFields();
    updateSourceLimitWarning();
    setNoteSwatch(pendingNoteColor);
    modalEl.hidden = false;
    setTimeout(() => fieldCaption.focus(), 40);
  }

  function closeModal() {
    modalEl.hidden = true;
  }

  function setNoteSwatch(color) {
    pendingNoteColor = color;
    document.querySelectorAll(".note-swatch").forEach((sw) => {
      sw.classList.toggle("is-active", sw.dataset.color === color);
    });
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const maxSide = 1100;
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            if (width >= height) {
              height = Math.round((height * maxSide) / width);
              width = maxSide;
            } else {
              width = Math.round((width * maxSide) / height);
              height = maxSide;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const ratio = width / height;
          resolve({
            dataUrl: canvas.toDataURL("image/jpeg", 0.86),
            ratioType: ratio < 0.9 ? "portrait" : ratio > 1.5 ? "wide" : "landscape",
            aspect: `${width} / ${height}`,
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------------------------
     Canvas Image Export Helpers (Social 4:5, Wallpaper, LinkedIn Banner)
     ------------------------------------------------------------------------ */
  function loadImageForCanvas(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function drawCoverImage(ctx, img, x, y, w, h, radius = 0) {
    ctx.save();
    if (radius > 0) {
      roundedRect(ctx, x, y, w, h, radius);
      ctx.clip();
    }
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPolaroidCard(ctx, card, img, x, y, w, h, rotDeg, palette, showCaptions) {
    const pad = Math.round(w * 0.036);
    const captionH = showCaptions ? Math.round(w * 0.175) : pad;
    const photoH = h - pad - captionH;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((rotDeg * Math.PI) / 180);

    // Shadow
    ctx.shadowColor = "rgba(42, 28, 16, 0.22)";
    ctx.shadowBlur = Math.round(w * 0.09);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(w * 0.045);

    ctx.fillStyle = palette.surface;
    roundedRect(ctx, -w / 2, -h / 2, w, h, 8);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const px = -w / 2 + pad;
    const py = -h / 2 + pad;
    const pw = w - pad * 2;

    if (card.type === "note" || !img) {
      ctx.fillStyle = card.noteColor || "#f2e4d8";
      roundedRect(ctx, px, py, pw, photoH, 4);
      ctx.fill();
      ctx.fillStyle = "#2b221a";
      ctx.font = `400 ${Math.max(18, Math.round(w * 0.068))}px Fraunces, Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      wrapText(ctx, card.caption, 0, py + photoH / 2, pw - 36, Math.round(w * 0.088), 4);
    } else {
      drawCoverImage(ctx, img, px, py, pw, photoH, 4);
    }

    if (showCaptions) {
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = palette.accent;
      ctx.font = `600 ${Math.max(11, Math.round(w * 0.032))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(card.theme.toUpperCase(), px + 4, py + photoH + Math.round(w * 0.028));

      ctx.fillStyle = palette.ink;
      ctx.font = `500 ${Math.max(16, Math.round(w * 0.06))}px Caveat, Georgia, serif`;
      const capText = card.type === "note" ? "Note to self" : card.caption;
      ctx.fillText(truncateText(ctx, capText, pw - 8), px + 4, py + photoH + Math.round(w * 0.068));
    }

    // Washi tape strip at top
    ctx.fillStyle = palette.tape;
    ctx.save();
    ctx.rotate(((card.tapeRot || -2) * Math.PI) / 180);
    ctx.fillRect(-w * 0.14, -h / 2 - 10, w * 0.28, 22);
    ctx.restore();

    ctx.restore();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text).split(" ");
    const lines = [];
    let current = "";
    words.forEach((word) => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);
    const visible = lines.slice(0, maxLines);
    const startY = y - ((visible.length - 1) * lineHeight) / 2;
    visible.forEach((line, i) => ctx.fillText(line, x, startY + i * lineHeight));
  }

  function truncateText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 4 && ctx.measureText(`${t}…`).width > maxW) {
      t = t.slice(0, -1);
    }
    return `${t}…`;
  }

  function paintBackground(ctx, w, h, palette) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    const g1 = ctx.createRadialGradient(w * 0.12, h * 0.06, 20, w * 0.12, h * 0.06, w * 0.85);
    g1.addColorStop(0, hexAlpha(palette.glow1, 0.42));
    g1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.9, h * 0.85, 20, w * 0.9, h * 0.85, w * 0.78);
    g2.addColorStop(0, hexAlpha(palette.glow2, 0.34));
    g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  }

  function hexAlpha(hex, alpha) {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function triggerDownload(url, filename) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function loadAllCardImages(cards) {
    const map = {};
    await Promise.all(
      cards.map(async (c) => {
        if (c.type !== "note" && c.image) {
          try {
            map[c.id] = await loadImageForCanvas(c.image);
          } catch {
            map[c.id] = null;
          }
        }
      })
    );
    return map;
  }

  async function exportCanvasFormat(format) {
    await document.fonts?.ready;
    showToast("Preparing high-res image…");

    const palette = PALETTES[state.palette] || PALETTES.sunlit;
    const cards = state.cards.slice(0, 6);
    const showCaptions = state.captionMode !== "none";
    const images = await loadAllCardImages(cards);

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (format === "social") {
      // 4:5 Portrait — 1080 × 1350
      canvas.width = 1080;
      canvas.height = 1350;
      paintBackground(ctx, 1080, 1350, palette);

      // Header
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = palette.muted;
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("V I S I O N   B O A R D", 540, 56);

      ctx.fillStyle = palette.ink;
      ctx.font = "400 128px Fraunces, Georgia, serif";
      ctx.fillText(state.title || "2027", 540, 82);

      if (showCaptions && state.subtitle) {
        ctx.fillStyle = palette.muted;
        ctx.font = "italic 300 26px Fraunces, Georgia, serif";
        wrapText(ctx, state.subtitle, 540, 250, 780, 34, 2);
      }

      // Curated zero-overlap 5-card magazine layout (scales neatly for 6 cards)
      const slots = [
        { x: 44, y: 342, w: 326, h: 294, rot: -1.9 },
        { x: 392, y: 304, w: 296, h: 434, rot: 0.6 },
        { x: 710, y: 342, w: 326, h: 294, rot: 2.0 },
        { x: 54, y: 782, w: 520, h: 368, rot: 1.2 },
        { x: 606, y: 764, w: 420, h: 386, rot: -1.4 },
      ];
      if (cards.length <= 5) {
        cards.forEach((card, i) => {
          if (!slots[i]) return;
          const sl = slots[i];
          drawPolaroidCard(ctx, card, images[card.id], sl.x, sl.y, sl.w, sl.h, sl.rot, palette, showCaptions);
        });
        if (showCaptions) {
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = palette.muted;
          ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
          const themesLine = cards.map((c) => c.theme).join("   ·   ");
          ctx.fillText(truncateText(ctx, themesLine, 940), 540, 1252);
        }
      } else {
        // 6-card clean 2×3 grid
        cards.forEach((card, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          drawPolaroidCard(ctx, card, images[card.id], 68 + col * 484, 306 + row * 336, 460, 314, (i % 2 === 0 ? -1.4 : 1.4), palette, showCaptions);
        });
      }

      triggerDownload(canvas.toDataURL("image/png"), `2027-vision-board-4x5.png`);
      showToast("Saved 4:5 Social Post (1080×1350)");
    } else if (format === "wallpaper") {
      // Phone lock screen — 1170 × 2532 (ample space at top for clock!)
      canvas.width = 1170;
      canvas.height = 2532;
      paintBackground(ctx, 1170, 2532, palette);

      // Quiet title below the clock zone (y >= 640)
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = palette.muted;
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("V I S I O N   B O A R D", 585, 650);

      ctx.fillStyle = palette.ink;
      ctx.font = "400 132px Fraunces, Georgia, serif";
      ctx.fillText(state.title || "2027", 585, 686);

      const slots = [
        { x: 64, y: 884, w: 496, h: 408, rot: -2.0 },
        { x: 362, y: 1346, w: 446, h: 560, rot: 0.7 },
        { x: 610, y: 906, w: 496, h: 408, rot: 1.9 },
        { x: 64, y: 1940, w: 560, h: 388, rot: 1.4 },
        { x: 654, y: 1938, w: 452, h: 390, rot: -1.6 },
      ];

      cards.slice(0, 5).forEach((card, i) => {
        const sl = slots[i];
        if (!sl) return;
        drawPolaroidCard(ctx, card, images[card.id], sl.x, sl.y, sl.w, sl.h, sl.rot, palette, showCaptions);
      });

      triggerDownload(canvas.toDataURL("image/png"), `2027-vision-board-wallpaper.png`);
      showToast("Saved Phone Wallpaper (clock space at top)");
    } else if (format === "banner") {
      // LinkedIn Banner — 1584 × 396
      canvas.width = 1584;
      canvas.height = 396;
      paintBackground(ctx, 1584, 396, palette);

      // Left-side typography (clear of LinkedIn avatar lower-left corner slightly centered up)
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = palette.muted;
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("V I S I O N   B O A R D", 104, 114);

      ctx.fillStyle = palette.ink;
      ctx.font = "400 108px Fraunces, Georgia, serif";
      ctx.fillText(state.title || "2027", 98, 198);

      if (showCaptions) {
        const themesLine = state.cards.slice(0, 5).map((c) => c.theme).join("  ·  ");
        ctx.fillStyle = palette.muted;
        ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(truncateText(ctx, themesLine, 490), 104, 276);
      }

      // Fanned strip of photos on the right
      const bannerSlots = [
        { x: 640, y: 66, w: 210, h: 252, rot: -4.2 },
        { x: 822, y: 46, w: 196, h: 274, rot: 2.2 },
        { x: 992, y: 72, w: 218, h: 248, rot: -1.6 },
        { x: 1178, y: 50, w: 210, h: 262, rot: 3.1 },
        { x: 1352, y: 80, w: 196, h: 238, rot: -2.5 },
      ];
      cards.slice(0, 5).forEach((card, i) => {
        const sl = bannerSlots[i];
        if (!sl) return;
        drawPolaroidCard(ctx, card, images[card.id], sl.x, sl.y, sl.w, sl.h, sl.rot, palette, false);
      });

      triggerDownload(canvas.toDataURL("image/png"), `2027-vision-board-linkedin-banner.png`);
      showToast("Saved LinkedIn Banner (1584×396)");
    }
  }

  /* ------------------------------------------------------------------------
     Single-File Offline HTML Export (embeds all images as base64 data URIs)
     ------------------------------------------------------------------------ */
  async function toDataUrl(src) {
    if (!src || src.startsWith("data:")) return src;
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      return await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(blob);
      });
    } catch {
      // Fallback via canvas
      const img = await loadImageForCanvas(src);
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      c.getContext("2d").drawImage(img, 0, 0);
      return c.toDataURL("image/jpeg", 0.88);
    }
  }

  async function exportSingleHtml() {
    showToast("Bundling single offline HTML file…");
    try {
      const [cssRes, jsRes] = await Promise.all([fetch("styles.css"), fetch("app.js")]);
      const cssText = await cssRes.text();
      const jsText = await jsRes.text();

      const embeddedState = deepClone(state);
      for (const card of embeddedState.cards) {
        if (card.type !== "note" && card.image) {
          card.image = await toDataUrl(card.image);
        }
      }

      const clone = document.documentElement.cloneNode(true);
      // Remove external stylesheet & script references and replace with inline copies
      const linkCss = clone.querySelector('link[href="styles.css"]');
      if (linkCss) {
        const styleTag = document.createElement("style");
        styleTag.textContent = cssText;
        linkCss.replaceWith(styleTag);
      }

      const scriptJs = clone.querySelector('script[src="app.js"]');
      if (scriptJs) {
        const stateScript = document.createElement("script");
        stateScript.textContent = `window.__VISION_BOARD_EMBEDDED_STATE__ = ${JSON.stringify(embeddedState).replace(/</g, "\\u003c")};`;
        const inlineJs = document.createElement("script");
        inlineJs.textContent = jsText;
        scriptJs.replaceWith(stateScript, inlineJs);
      }

      // Clean transient rendered children so JS renders cleanly from embedded state
      const stage = clone.querySelector("#board-stage");
      if (stage) stage.innerHTML = "";
      const list = clone.querySelector("#theme-checklist");
      if (list) list.innerHTML = "";

      const htmlString = "<!DOCTYPE html>\n" + clone.outerHTML;
      const blob = new Blob([htmlString], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, "2027-vision-board.html");
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast("Downloaded self-contained 2027-vision-board.html");
    } catch (err) {
      console.error(err);
      showToast("Could not bundle HTML locally — open via web URL to export.");
    }
  }

  async function copySocialCaption() {
    const first = state.cards[0];
    const themes = state.cards.map((c) => c.theme).join(", ");
    const text = `My ${state.title} vision board — built around ${themes}.\n\nOne hope I am keeping front and center: ${first ? first.scene : "showing up for the work and people I love."}\n\nWhat is one moment you want to be standing in by the end of ${state.title}?`;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Social caption copied to clipboard!");
    } catch {
      prompt("Copy your social caption:", text);
    }
  }

  async function shareBoardLink() {
    const shareUrl = window.location.href;
    const shareTitle = `${state.title || "2027"} Vision Board`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: state.subtitle, url: shareUrl });
        showToast("Thanks for sharing your vision board!");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Board link copied to clipboard!");
    } catch {
      prompt("Copy your vision board link:", shareUrl);
    }
  }

  /* ------------------------------------------------------------------------
     Wire Events
     ------------------------------------------------------------------------ */
  titleEl.addEventListener("input", () => {
    state.title = titleEl.textContent.trim() || "2027";
    saveState();
    renderPromptStudio();
  });

  subtitleEl.addEventListener("input", () => {
    state.subtitle = subtitleEl.textContent.trim();
    saveState();
    renderPromptStudio();
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      saveState();
      applyChrome();
      syncBoardScale();
      renderPromptStudio();
    });
  });

  document.querySelectorAll(".palette-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      state.palette = dot.dataset.palette;
      saveState();
      applyChrome();
      renderPromptStudio();
    });
  });

  captionToggleBtn.addEventListener("click", () => {
    const order = ["always", "hover", "none"];
    const next = order[(order.indexOf(state.captionMode) + 1) % order.length];
    state.captionMode = next;
    saveState();
    applyChrome();
    renderPromptStudio();
  });

  document.querySelectorAll(".prompt-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activePromptTab = tab.dataset.promptTab;
      renderPromptStudio();
    });
  });

  copyPromptBtn?.addEventListener("click", async () => {
    const text = promptOutputEl?.textContent || "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast("ChatGPT prompt copied!");
    } catch {
      prompt("Copy this prompt into ChatGPT:", text);
    }
  });

  resetLayoutBtn.addEventListener("click", () => {
    state.cards.forEach((card, idx) => {
      const def = DEFAULT_CARDS.find((d) => d.id === card.id);
      if (def) {
        card.x = def.x;
        card.y = def.y;
        card.rot = def.rot;
        card.z = def.z;
      } else {
        card.x = 60 + (idx % 3) * 340;
        card.y = 60 + Math.floor(idx / 3) * 360;
        card.rot = idx % 2 === 0 ? -1.8 : 1.8;
      }
    });
    saveState();
    renderBoard();
    showToast("Card positions reset.");
  });

  addCardBtn.addEventListener("click", openAddModal);

  flipAllBtn.addEventListener("click", () => {
    const cards = Array.from(stageEl.querySelectorAll(".vision-card"));
    const anyUnflipped = cards.some((c) => !c.classList.contains("is-flipped"));
    cards.forEach((c) => c.classList.toggle("is-flipped", anyUnflipped));
    flipAllBtn.textContent = anyUnflipped ? "Show all fronts" : "Flip all cards";
  });

  restoreDefaultsBtn.addEventListener("click", () => {
    if (!confirm("Restore the starter 2027 vision board? Your edits will be replaced.")) return;
    localStorage.removeItem(STORAGE_KEY);
    state = deepClone(DEFAULT_STATE);
    topZ = 10;
    renderAll();
    showToast("Starter board restored.");
  });

  // Export popover toggle
  exportBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = exportPopover.hidden;
    exportPopover.hidden = !isHidden;
    exportBtn.setAttribute("aria-expanded", String(isHidden));
  });

  document.addEventListener("click", (e) => {
    if (!exportPopover.hidden && !e.target.closest(".export-menu-wrap")) {
      exportPopover.hidden = true;
      exportBtn.setAttribute("aria-expanded", "false");
    }
  });

  document.querySelectorAll("[data-export]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.export;
      exportPopover.hidden = true;
      exportBtn.setAttribute("aria-expanded", "false");
      if (mode === "html") exportSingleHtml();
      else if (mode === "caption") copySocialCaption();
      else if (mode === "share") shareBoardLink();
      else exportCanvasFormat(mode);
    });
  });

  // Modal events
  modalCloseBtn.addEventListener("click", closeModal);
  modalCancelBtn.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!modalEl.hidden) closeModal();
      if (!exportPopover.hidden) {
        exportPopover.hidden = true;
        exportBtn.setAttribute("aria-expanded", "false");
      }
    }
  });

  fieldType.addEventListener("change", syncModalTypeFields);
  fieldSource.addEventListener("change", updateSourceLimitWarning);

  document.querySelectorAll(".note-swatch").forEach((sw) => {
    sw.addEventListener("click", () => setNoteSwatch(sw.dataset.color));
  });

  fieldPhoto.addEventListener("change", async () => {
    const file = fieldPhoto.files?.[0];
    if (!file) return;
    try {
      const result = await compressImageFile(file);
      pendingUploadDataUrl = result;
      uploadFilename.textContent = file.name;
      photoPreview.src = result.dataUrl;
      photoPreviewWrap.hidden = false;
    } catch {
      showToast("Could not read that image file.");
    }
  });

  deleteCardBtn.addEventListener("click", () => {
    if (!editingCardId || state.cards.length <= 1) return;
    state.cards = state.cards.filter((c) => c.id !== editingCardId);
    saveState();
    closeModal();
    renderAll();
    showToast("Print removed from your board.");
  });

  pieceForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const theme = fieldTheme.value.trim();
    const caption = fieldCaption.value.trim();
    const scene = fieldScene.value.trim();
    const step = fieldStep.value.trim();
    const source = IMAGE_SOURCES[fieldSource.value] ? fieldSource.value : "online";
    let type = fieldType.value;

    if (!theme || !caption || !scene) return;

    if (editingCardId) {
      const card = state.cards.find((c) => c.id === editingCardId);
      if (!card) return;
      card.theme = theme;
      card.caption = caption;
      card.scene = scene;
      card.step = step;
      card.source = source;
      card.type = type === "photo" && !card.image && !pendingUploadDataUrl ? "note" : type;
      card.noteColor = pendingNoteColor;
      if (pendingUploadDataUrl) {
        card.image = pendingUploadDataUrl.dataUrl;
        card.ratio = pendingUploadDataUrl.ratioType;
        card.aspect = pendingUploadDataUrl.aspect;
      }
      showToast(`Updated "${theme}" print.`);
    } else {
      if (type === "photo" && !pendingUploadDataUrl) {
        type = "note";
      }
      topZ += 1;
      const newCard = {
        id: `custom-${Date.now()}`,
        type,
        source,
        theme,
        caption,
        scene,
        step,
        noteColor: pendingNoteColor,
        image: pendingUploadDataUrl ? pendingUploadDataUrl.dataUrl : "",
        ratio: pendingUploadDataUrl ? pendingUploadDataUrl.ratioType : "landscape",
        aspect: pendingUploadDataUrl ? pendingUploadDataUrl.aspect : "4 / 3",
        x: 380 + Math.round((Math.random() - 0.5) * 140),
        y: 220 + Math.round((Math.random() - 0.5) * 100),
        w: 320,
        rot: Number(((Math.random() - 0.5) * 5).toFixed(1)),
        tapeRot: Number(((Math.random() - 0.5) * 5).toFixed(1)),
        z: topZ,
        checked: false,
      };
      state.cards.push(newCard);
      showToast(`Added "${theme}" to your board.`);
    }

    saveState();
    closeModal();
    renderAll();
  });

  window.addEventListener("resize", () => {
    applyChrome();
    syncBoardScale();
  });

  // Boot
  renderAll();
})();

