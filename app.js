(() => {
  const STORAGE_KEY = "gym_nutrition_tracker_v1";
  const C = window.CALC;
  const REF = window.REF_DATA;

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const LEGACY_CAT_MAP = {
    meat: "protein",
    egg_dairy: "dairy",
    carb: "carbohydrates",
    veg_fruit: "vegetables",
    seasoning: "seasonings_sauces",
    fat_nut: "oils_fats",
    thai_dish: "ready_to_eat",
    supplement: "supplements"
  };

  function normalizeFoodCategory(cat) {
    if (!cat) return "custom";
    return LEGACY_CAT_MAP[cat] || cat;
  }

  function defaultState() {
    return {
      settings: {
        displayName: "Athlete",
        sex: null,
        age: null,
        heightCm: null,
        defaultWeightKg: null,
        bodyFatPct: null,
        musclePct: null,
        measuredBmr: null,
        activityLevel: null,
        experienceLevel: null,
        primaryGoal: null,
        bmrFormula: "auto",
        tdeeMode: "activity_multiplier",
        weightUnit: "kg",
        lengthUnit: "cm",
        waterUnit: "ml",
        weekStartDay: 1,
        defaultRestSec: 90,
        oneRmFormula: "epley",
        enableCelebrations: true,
        theme: "dark" // Default to Premium Obsidian Dark
      },
      customExercises: [],
      programs: [],
      sessions: [],
      prs: [],
      customFoods: [],
      foodOverrides: {},
      favoriteFoodIds: [],
      recipes: [],
      meals: ["เช้า (Breakfast)", "กลางวัน (Lunch)", "เย็น (Dinner)", "ของว่าง (Snacks)"],
      foodLogs: [],
      mealNotes: {},
      waterLogs: [],
      activityLogs: {},
      nutritionGoals: [],
      goalHistory: [],
      bodyMeasurements: [],
      inbodyLogs: [],
      progressPhotos: [],
      reminders: [],
      dismissedRecs: {}
    };
  }

  function mergeLoadedState(parsed) {
    const base = defaultState();
    const rawGoals = Array.isArray(parsed.nutritionGoals) ? parsed.nutritionGoals : [];
    const normalizedGoals = rawGoals.map((g) => ({
      ...g,
      source: g.source || "manual"
    }));
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) },
      foodOverrides: parsed.foodOverrides && typeof parsed.foodOverrides === "object" ? parsed.foodOverrides : {},
      mealNotes: parsed.mealNotes && typeof parsed.mealNotes === "object" ? parsed.mealNotes : {},
      favoriteFoodIds: Array.isArray(parsed.favoriteFoodIds) ? parsed.favoriteFoodIds : [],
      customFoods: Array.isArray(parsed.customFoods)
        ? parsed.customFoods.map((f) => ({ ...f, cat: normalizeFoodCategory(f.cat) }))
        : [],
      recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
      nutritionGoals: normalizedGoals,
      goalHistory: Array.isArray(parsed.goalHistory) ? parsed.goalHistory : []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return mergeLoadedState(JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  const THEMES = [
    { id: "pastel-rose", emoji: "🌸", name: "Sakura Milk", sub: "ชมพูพาสเทลน่ารัก", dot: "linear-gradient(135deg,#ffc2dc,#f43f8e)", ringA: "#ff7eb3", ringB: "#f43f8e", bar: "#f472b6", meta: "#ffe9f2" },
    { id: "pastel-lavender", emoji: "💜", name: "Lavender Dream", sub: "ม่วงพาสเทลละมุน", dot: "linear-gradient(135deg,#ddd6fe,#8b5cf6)", ringA: "#a78bfa", ringB: "#e879f9", bar: "#a78bfa", meta: "#efe9ff" },
    { id: "pastel-peach", emoji: "🍑", name: "Peach Milk", sub: "พีชสตรอว์เบอร์รี", dot: "linear-gradient(135deg,#fed7aa,#ff7597)", ringA: "#ffa07a", ringB: "#ff7597", bar: "#fb923c", meta: "#ffece1" },
    { id: "pastel-matcha", emoji: "🍵", name: "Matcha Latte", sub: "มัทฉะพาสเทล", dot: "linear-gradient(135deg,#bbf7d0,#40916c)", ringA: "#74c69d", ringB: "#40916c", bar: "#52b788", meta: "#e7f6ec" },
    { id: "light", emoji: "🤍", name: "Clean Daylight", sub: "สว่างมินิมอล", dot: "linear-gradient(135deg,#f8fafc,#059669)", ringA: "#059669", ringB: "#0284c7", bar: "#10b981", meta: "#f4f7fb" },
    { id: "dark", emoji: "🖤", name: "Obsidian Dark", sub: "มืดพรีเมียม", dot: "linear-gradient(135deg,#0f172a,#10b981)", ringA: "#10b981", ringB: "#06b6d4", bar: "#10b981", meta: "#070b14" }
  ];

  function currentThemeDef() {
    return THEMES.find((t) => t.id === state.settings.theme) || THEMES[0];
  }

  function applyTheme(themeId) {
    const def = THEMES.find((t) => t.id === themeId) || THEMES[0];
    document.body.dataset.theme = def.id;
    document.body.classList.toggle("light", def.id === "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", def.meta);
  }

  function renderThemePopover() {
    const mount = document.getElementById("theme-popover-root");
    if (!mount) return;
    if (!ui.themePickerOpen) {
      mount.innerHTML = "";
      return;
    }
    mount.innerHTML = `
      <div class="theme-popover" id="theme-popover-box">
        <div class="row-between">
          <div>
            <div style="font-weight:700;font-size:13.5px">🎨 เลือกโทนสีเว็บ</div>
            <div style="font-size:11px;color:var(--muted)">มีทั้งโทนมืด สว่าง และพาสเทลละมุน</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="close-theme-popover">✕</button>
        </div>
        <div class="theme-grid">
          ${THEMES.map((t) => `
            <button type="button" class="theme-swatch-btn ${state.settings.theme === t.id ? "active" : ""}" data-pick-theme="${t.id}">
              <span class="theme-dot" style="background:${t.dot}"></span>
              <div>
                <div style="line-height:1.2">${esc(t.name)}</div>
                <div style="font-size:10.5px;opacity:0.75">${esc(t.sub)}</div>
              </div>
            </button>`).join("")}
        </div>
      </div>`;
    document.getElementById("close-theme-popover")?.addEventListener("click", () => {
      ui.themePickerOpen = false;
      renderThemePopover();
    });
    mount.querySelectorAll("[data-pick-theme]").forEach((b) => b.addEventListener("click", () => {
      state.settings.theme = b.dataset.pickTheme;
      ui.themePickerOpen = false;
      save();
      render();
      const picked = currentThemeDef();
      toast(`🎨 เปลี่ยนเป็นธีม ${picked.name} (${picked.sub}) แล้ว`, false);
    }));
  }

  let state = loadState();
  let ui = {
    module: "dashboard",
    themePickerOpen: false,
    showAddExerciseForm: false,
    showAddFoodForm: false,
    showRecipeBuilder: false,
    showBodyForm: false,
    showBodyProfileForm: false,
    showManualGoalForm: false,
    showDayActivityPanel: false,
    showAppleHealthImport: false,
    workoutTab: "hub", // hub | exercises | tools | program | session
    selectedProgramId: null,
    activeSessionId: null,
    exSearch: "",
    exGroup: "all",
    exMuscle: "all",
    exEquip: "all",
    exGrip: "all",
    dayExGroupMap: {},
    dayExSearchMap: {},
    dayExEquipMap: {},
    dayExGripMap: {},
    sessionExGroup: "all",
    sessionExSearch: "",
    sessionExEquip: "all",
    sessionExGrip: "all",
    nutritionTab: "diary", // diary | foods | favorites | recipes | analytics
    selectedDate: C.todayStr(),
    activityDate: C.todayStr(),
    foodSearch: "",
    foodCat: "all",
    foodStateFilter: "all",
    foodNeedsDataOnly: false,
    editingFoodId: null,
    diarySearch: "",
    diaryCat: "all",
    diaryFavOnly: false,
    pickedItemKey: "food:fd_soy_pro",
    diaryMeal: state.meals[0] || "เช้า (Breakfast)",
    diaryQty: 2,
    diaryUnit: "serving",
    editingLogId: null,
    openMealNoteKey: null,
    favQuickMeal: state.meals[0] || "เช้า (Breakfast)",
    nutrAnalyticsDays: 7,
    calcBmrFormula: state.settings.bmrFormula || "auto",
    calcGoalType: state.settings.primaryGoal || "fat_loss",
    calcIntensity: "moderate",
    calcCustomPct: "",
    bodyTab: "inbody", // inbody | metrics | photos
    bodyRange: "90d",
    inbodyFormOpen: false,
    inbodyEditId: null,
    inbodyCmpPrevId: "",
    inbodyCmpCurrId: "",
    restSecLeft: 0,
    draftRecipeIngs: [],
    recDraftName: "",
    recDraftServings: 1,
    recDraftCookedW: "",
    recipeServingsMap: {},
    recipeLogMeal: state.meals[0] || "กลางวัน (Lunch)",
    plateTarget: 80,
    plateBar: 20,
    calc1rmW: 80,
    calc1rmR: 8
  };

  let restTimerHandle = null;
  let lastSavedJson = JSON.stringify(state);
  let undoStack = [];
  let redoStack = [];
  let isHistoryReplay = false;

  function save() {
    try {
      const nextJson = JSON.stringify(state);
      if (!isHistoryReplay && nextJson !== lastSavedJson) {
        undoStack.push(lastSavedJson);
        if (undoStack.length > 30) undoStack.shift();
        redoStack = [];
      }
      lastSavedJson = nextJson;
      localStorage.setItem(STORAGE_KEY, nextJson);
      updateUndoButtons();
    } catch {
      toast("⚠️ พื้นที่จัดเก็บเต็ม — ลองลบรูปภาพเก่าหรือสำรองข้อมูล JSON", false);
    }
  }

  let lastViewKey = "";
  let celebrationBannerTimer = null;

  function updateUndoButtons() {
    const disabledUndo = undoStack.length === 0;
    const disabledRedo = redoStack.length === 0;
    ["undo-btn", "mobile-undo-btn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = disabledUndo;
    });
    ["redo-btn", "mobile-redo-btn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = disabledRedo;
    });
  }

  function performUndo() {
    if (!undoStack.length) return;
    redoStack.push(lastSavedJson);
    const prevJson = undoStack.pop();
    isHistoryReplay = true;
    state = mergeLoadedState(JSON.parse(prevJson));
    lastSavedJson = prevJson;
    localStorage.setItem(STORAGE_KEY, prevJson);
    isHistoryReplay = false;
    updateUndoButtons();
    render();
    toast("↩️ ย้อนกลับข้อมูลเรียบร้อยแล้ว", false);
  }

  function performRedo() {
    if (!redoStack.length) return;
    undoStack.push(lastSavedJson);
    const nextJson = redoStack.pop();
    isHistoryReplay = true;
    state = mergeLoadedState(JSON.parse(nextJson));
    lastSavedJson = nextJson;
    localStorage.setItem(STORAGE_KEY, nextJson);
    isHistoryReplay = false;
    updateUndoButtons();
    render();
    toast("↪️ ทำซ้ำข้อมูลเรียบร้อยแล้ว", false);
  }

  function toast(message, showUndo = true) {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    const span = document.createElement("span");
    span.textContent = message;
    el.appendChild(span);
    if (showUndo && undoStack.length > 0) {
      const btn = document.createElement("button");
      btn.className = "btn btn-outline btn-sm btn-pill";
      btn.style.marginLeft = "6px";
      btn.textContent = "↩️ ย้อนกลับ";
      btn.addEventListener("click", () => {
        el.remove();
        performUndo();
      });
      el.appendChild(btn);
    }
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function playBeep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // AudioContext blocked until interaction
    }
  }

  function playVictoryChime(mode = "fireworks") {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = mode === "fireworks" ? [523.25, 659.25, 783.99, 1046.5] : mode === "aqua" ? [587.33, 880] : [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + idx * 0.085;
        osc.type = mode === "fireworks" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    } catch {
      // AudioContext unavailable
    }
  }

  function launchCelebration({ mode = "fireworks", tone = "emerald", emoji = "🎆", title = "ยอดเยี่ยม!", subtitle = "" }) {
    if (state.settings.enableCelebrations === false) return;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mount = document.getElementById("celebration-root");
    if (!mount) return;

    playVictoryChime(mode);

    // Banner notification
    mount.querySelectorAll(".celebration-banner").forEach((el) => el.remove());
    const banner = document.createElement("div");
    banner.className = `celebration-banner ${tone === "gold" ? "gold" : tone === "aqua" ? "aqua" : ""}`;
    banner.innerHTML = `
      <div class="celebration-emoji">${emoji}</div>
      <div style="flex:1">
        <div style="font-weight:800;font-size:14px">${esc(title)}</div>
        ${subtitle ? `<div style="font-size:12px;color:var(--muted);margin-top:2px">${esc(subtitle)}</div>` : ""}
      </div>
      <span style="font-size:11px;color:var(--muted)">✕</span>`;
    banner.addEventListener("click", () => banner.remove());
    mount.appendChild(banner);
    if (celebrationBannerTimer) clearTimeout(celebrationBannerTimer);
    celebrationBannerTimer = setTimeout(() => {
      banner.style.opacity = "0";
      banner.style.transform = "translate(-50%, -14px)";
      banner.style.transition = "0.28s";
      setTimeout(() => banner.remove(), 300);
    }, 4200);

    if (reduced) return;

    // 60fps Fireworks / Confetti / Aqua Sparkles Canvas
    const canvas = document.createElement("canvas");
    canvas.className = "celebration-canvas";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    mount.appendChild(canvas);

    const palettes = {
      fireworks: ["#f59e0b", "#fbbf24", "#10b981", "#38bdf8", "#f43f5e", "#a78bfa", "#ffffff"],
      confetti: ["#10b981", "#34d399", "#38bdf8", "#fbbf24", "#a78bfa"],
      aqua: ["#38bdf8", "#06b6d4", "#7dd3fc", "#e0f2fe", "#10b981"]
    };
    const colors = palettes[mode] || palettes.fireworks;
    const particles = [];

    const spawnBurst = (cx, cy, count, speedScale = 1) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = (2.5 + Math.random() * 6.5) * speedScale;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (mode === "confetti" ? 2.5 : 0.8),
          size: mode === "confetti" ? 5 + Math.random() * 5 : 2.5 + Math.random() * 3.2,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: mode === "fireworks" ? 0.014 + Math.random() * 0.01 : 0.011 + Math.random() * 0.008,
          gravity: mode === "aqua" ? 0.09 : 0.14,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.2,
          rect: mode === "confetti"
        });
      }
    };

    if (mode === "fireworks") {
      spawnBurst(W * 0.28, H * 0.28, 42, 1.05);
      setTimeout(() => spawnBurst(W * 0.72, H * 0.24, 46, 1.1), 220);
      setTimeout(() => spawnBurst(W * 0.50, H * 0.20, 54, 1.2), 460);
    } else if (mode === "aqua") {
      spawnBurst(W * 0.50, H * 0.30, 38, 0.9);
      setTimeout(() => spawnBurst(W * 0.35, H * 0.34, 24, 0.8), 160);
    } else {
      spawnBurst(W * 0.35, H * 0.28, 36, 1.0);
      spawnBurst(W * 0.65, H * 0.28, 36, 1.0);
    }

    let frames = 0;
    const tick = () => {
      frames++;
      ctx.clearRect(0, 0, W, H);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.alpha -= p.decay;
        p.rot += p.vrot;
        if (p.alpha <= 0) { particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        if (p.rect) {
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if ((particles.length > 0 || frames < 45) && frames < 190) {
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    };
    requestAnimationFrame(tick);
  }

  function checkNutritionMilestones(dateStr, prevProtein, prevWaterMl) {
    const goal = activeNutritionGoalFor(dateStr);
    if (!goal) return;
    const curr = dayNutrition(dateStr);
    const currPro = curr.agg.totals.protein || 0;
    if (goal.protein > 0 && prevProtein < goal.protein && currPro >= goal.protein) {
      launchCelebration({
        mode: "confetti",
        tone: "emerald",
        emoji: "💪",
        title: "โปรตีนถึงเป้าหมายวันนี้แล้ว!",
        subtitle: `สะสมครบ ${C.fmt(currPro, 1)} / ${goal.protein} g — ยอดเยี่ยมมาก!`
      });
    } else if (goal.waterMl > 0 && prevWaterMl < goal.waterMl && curr.waterMl >= goal.waterMl) {
      launchCelebration({
        mode: "aqua",
        tone: "aqua",
        emoji: "💧",
        title: "ดื่มน้ำครบเป้าหมายวันนี้แล้ว!",
        subtitle: `สะสม ${C.fmt(curr.waterMl, 0)} / ${C.fmt(goal.waterMl, 0)} ml`
      });
    }
  }

  const EXERCISE_GROUPS = [
    { id: "all", label: "ทุกหมวด", short: "ทั้งหมด", muscles: null },
    { id: "chest", label: "อก (Chest)", short: "อก", muscles: ["chest"] },
    { id: "back", label: "หลัง (Back)", short: "หลัง", muscles: ["lats", "upper_back", "lower_back"] },
    { id: "legs", label: "ขา & สะโพก (Legs)", short: "ขา", muscles: ["quadriceps", "hamstrings", "glutes", "calves"] },
    { id: "shoulders", label: "หัวไหล่ (Shoulders)", short: "หัวไหล่", muscles: ["front_delts", "side_delts", "rear_delts"] },
    { id: "arms", label: "แขน (Arms)", short: "แขน", muscles: ["biceps", "triceps", "forearms"] },
    { id: "abs", label: "หน้าท้อง (Abs & Core)", short: "หน้าท้อง", muscles: ["abs", "obliques"] }
  ];

  function exerciseGroupOf(ex) {
    for (const g of EXERCISE_GROUPS) {
      if (g.muscles && g.muscles.includes(ex.primary)) return g;
    }
    return { id: "other", label: "อื่นๆ (Other)", short: "อื่นๆ", muscles: null };
  }

  function equipLabelOf(id) {
    if (id === "custom") return "กำหนดเอง (Custom)";
    return (REF.exerciseEquipments || []).find((e) => e.id === id)?.label || id || "";
  }

  function defaultMuscleForGroup(groupId) {
    const grp = EXERCISE_GROUPS.find((g) => g.id === groupId);
    return grp?.muscles?.[0] || "chest";
  }

  function findOrCreateCustomExercise(rawName, { groupId = "all", primary = null, equip = "all", grip = "all" } = {}) {
    const clean = String(rawName || "").trim();
    if (!clean) return null;
    const existing = allExercises().find((e) => e.name.trim().toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const resolvedPrimary = primary && REF.muscleGroups.some((m) => m.slug === primary)
      ? primary
      : defaultMuscleForGroup(groupId);
    const created = {
      id: uid("ex"),
      name: clean,
      alt: [],
      equipment: equip && equip !== "all" ? equip : "custom",
      grip: grip && grip !== "all" ? grip : "standard",
      type: "strength",
      compound: true,
      primary: resolvedPrimary,
      secondary: [],
      instructions: "ท่าที่ผู้ใช้พิมพ์เพิ่มเองในตารางซ้อม",
      isRef: false
    };
    state.customExercises.push(created);
    return created;
  }

  function gripLabelOf(id) {
    return (REF.exerciseGrips || []).find((g) => g.id === id)?.label || (id ? id : "");
  }

  function filterExercises(exs, { query = "", groupId = "all", muscle = "all", equip = "all", grip = "all" } = {}) {
    const tokens = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const activeGroup = EXERCISE_GROUPS.find((g) => g.id === groupId);
    return exs.filter((ex) => {
      const matchG = !activeGroup?.muscles || activeGroup.muscles.includes(ex.primary);
      const matchM = !muscle || muscle === "all" || ex.primary === muscle || (ex.secondary || []).includes(muscle);
      const matchE = !equip || equip === "all" || ex.equipment === equip;
      const matchGr = !grip || grip === "all" || (ex.grip || "standard") === grip;
      if (!matchG || !matchM || !matchE || !matchGr) return false;
      if (!tokens.length) return true;
      const pmName = REF.muscleGroups.find((m) => m.slug === ex.primary)?.name || ex.primary || "";
      const secText = (ex.secondary || []).map((s) => REF.muscleGroups.find((m) => m.slug === s)?.name || s).join(" ");
      const grp = exerciseGroupOf(ex);
      const hay = [
        ex.name,
        ...(ex.alt || []),
        ex.equipment,
        equipLabelOf(ex.equipment),
        ex.grip || "",
        gripLabelOf(ex.grip),
        pmName,
        secText,
        grp?.label || "",
        grp?.short || "",
        ex.instructions || ""
      ].join(" ").toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    });
  }

  function renderExerciseOptions(exs, groupId = "all") {
    const labelOf = (e) => {
      const mName = REF.muscleGroups.find((m) => m.slug === e.primary)?.name || e.primary;
      const eq = equipLabelOf(e.equipment).split(" (")[0];
      const gr = e.grip && e.grip !== "standard" ? ` · ${gripLabelOf(e.grip).split(" (")[0]}` : "";
      return `${e.name} [${mName} · ${eq}${gr}]`;
    };
    if (!exs.length) return `<option value="">ไม่พบท่าที่ตรงกับคำค้นหา</option>`;
    if (groupId && groupId !== "all") {
      const grp = EXERCISE_GROUPS.find((g) => g.id === groupId);
      const list = grp?.muscles ? exs.filter((e) => grp.muscles.includes(e.primary)) : exs;
      if (!list.length) return `<option value="">ไม่มีท่าในหมวดนี้</option>`;
      return list.map((e) => `<option value="${e.id}">${esc(labelOf(e))}</option>`).join("");
    }
    const groupedHtml = EXERCISE_GROUPS.filter((g) => g.muscles).map((g) => {
      const list = exs.filter((e) => g.muscles.includes(e.primary));
      if (!list.length) return "";
      return `<optgroup label="${esc(g.label)} (${list.length} ท่า)">${list.map((e) => `<option value="${e.id}">${esc(labelOf(e))}</option>`).join("")}</optgroup>`;
    }).join("");
    const others = exs.filter((e) => !EXERCISE_GROUPS.some((g) => g.muscles && g.muscles.includes(e.primary)));
    const otherHtml = others.length ? `<optgroup label="อื่นๆ (${others.length} ท่า)">${others.map((e) => `<option value="${e.id}">${esc(labelOf(e))}</option>`).join("")}</optgroup>` : "";
    return groupedHtml + otherHtml;
  }

  function allExercises() {
    return [...REF.exercises, ...state.customExercises];
  }

  function allFoods() {
    const overrides = state.foodOverrides || {};
    const refList = REF.foods.map((f) => {
      const ov = overrides[f.id];
      if (!ov) return f;
      return { ...f, ...ov, cat: normalizeFoodCategory(ov.cat || f.cat), isOverridden: true };
    });
    const customList = (state.customFoods || []).map((f) => ({
      ...f,
      cat: normalizeFoodCategory(f.cat || "custom")
    }));
    return [...refList, ...customList];
  }

  function isFavFood(id) {
    return state.favoriteFoodIds.includes(id);
  }

  function foodQualityInfo(f) {
    if (f.needsNutritionData || (f.calories === null && f.protein === null && f.carbs === null && f.fat === null)) {
      return { label: "⚠️ Needs Nutrition Data", cls: "badge-danger", missing: true };
    }
    if (f.source === "verified_database") return { label: "Verified DB", cls: "badge-cooked", missing: false };
    if (f.source === "manufacturer_label") return { label: "Label", cls: "badge-raw", missing: false };
    if (f.source === "user_verified") return { label: "User Entered", cls: "badge-raw", missing: false };
    return { label: "Estimated", cls: "badge-warn", missing: false };
  }

  function formatCalorieTarget(goal) {
    if (!goal) return "—";
    if (goal.caloriesMin != null && goal.caloriesMax != null && goal.caloriesMin !== goal.caloriesMax) {
      return `${C.fmt(goal.caloriesMin, 0)}–${C.fmt(goal.caloriesMax, 0)}`;
    }
    return C.fmt(goal.calories, 0);
  }

  function remainingCaloriesSummary(consumed, goal) {
    if (!goal) return "";
    const val = consumed || 0;
    const min = goal.caloriesMin ?? goal.calories;
    const max = goal.caloriesMax ?? goal.calories;
    if (min !== max) {
      if (val < min) return `เหลืออีก <b>${C.fmt(min - val, 0)}–${C.fmt(max - val, 0)} kcal</b>`;
      if (val <= max) return `<span style="color:var(--brand)">✓ อยู่ในช่วงเป้า (เหลือถึงเพดาน ${C.fmt(max - val, 0)} kcal)</span>`;
      return `<span style="color:var(--warning)">เกินช่วงเป้า ${C.fmt(val - max, 0)} kcal</span>`;
    }
    const rem = goal.calories - val;
    return rem >= 0 ? `เหลืออีก <b>${C.fmt(rem, 0)} kcal</b>` : `<span style="color:var(--warning)">เกินเป้า ${C.fmt(Math.abs(rem), 0)} kcal</span>`;
  }

  function getFrequentFoods(foods, limit = 6) {
    const counts = new Map();
    for (const l of state.foodLogs) {
      const f = (l.foodId && foods.find((x) => x.id === l.foodId)) || foods.find((x) => x.name === l.foodName);
      if (!f) continue;
      counts.set(f.id, (counts.get(f.id) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id, count]) => ({ food: foods.find((x) => x.id === id), count }))
      .filter((x) => x.food);
  }

  function activeNutritionGoalFor(dateStr) {
    return C.resolveActiveNutritionGoal(state.nutritionGoals, dateStr, null);
  }

  function goalSourceBadge(source) {
    if (source === "recommended") return `<span class="badge badge-cooked">Recommended</span>`;
    if (source === "system_default") return `<span class="badge badge-warn">System Default</span>`;
    return `<span class="badge badge-raw">Manual</span>`;
  }

  function mealNoteKey(dateStr, meal) {
    return `${dateStr}::${meal}`;
  }

  function getMealNote(dateStr, meal) {
    return (state.mealNotes || {})[mealNoteKey(dateStr, meal)] || null;
  }

  function dayNutrition(dateStr) {
    const logs = state.foodLogs.filter((l) => l.date === dateStr);
    const notesForDay = Object.values(state.mealNotes || {}).filter((n) => n && n.date === dateStr);
    const agg = C.mergeMealNotesIntoAgg(C.sumNutrients(logs.map((l) => l.snapshot)), notesForDay);
    const waterMl = state.waterLogs
      .filter((w) => w.date === dateStr)
      .reduce((s, w) => s + w.amountMl, 0);
    return { logs, notesForDay, agg, waterMl };
  }

  function renderFloatingTimer() {
    const mount = document.getElementById("floating-timer-root");
    if (!mount) return;
    if (ui.restSecLeft <= 0) {
      mount.innerHTML = "";
      return;
    }
    const mm = Math.floor(ui.restSecLeft / 60);
    const ss = String(ui.restSecLeft % 60).padStart(2, "0");
    mount.innerHTML = `
      <div class="floating-timer">
        <span style="color:var(--brand)">⏱ พักเซต ${mm}:${ss}</span>
        <button class="btn btn-outline btn-sm btn-pill" id="ft-minus">-15s</button>
        <button class="btn btn-outline btn-sm btn-pill" id="ft-plus">+15s</button>
        <button class="btn btn-ghost btn-sm btn-pill" id="ft-stop">ข้าม</button>
      </div>`;
    document.getElementById("ft-minus")?.addEventListener("click", () => {
      ui.restSecLeft = Math.max(0, ui.restSecLeft - 15);
      renderFloatingTimer();
    });
    document.getElementById("ft-plus")?.addEventListener("click", () => {
      ui.restSecLeft += 15;
      renderFloatingTimer();
    });
    document.getElementById("ft-stop")?.addEventListener("click", () => {
      ui.restSecLeft = 0;
      if (restTimerHandle) { clearInterval(restTimerHandle); restTimerHandle = null; }
      renderFloatingTimer();
    });
  }

  function startRestTimer(sec) {
    if (restTimerHandle) clearInterval(restTimerHandle);
    ui.restSecLeft = sec;
    renderFloatingTimer();
    restTimerHandle = setInterval(() => {
      ui.restSecLeft = Math.max(0, ui.restSecLeft - 1);
      renderFloatingTimer();
      if (ui.restSecLeft <= 0) {
        clearInterval(restTimerHandle);
        restTimerHandle = null;
        playBeep();
        toast("🔔 ครบเวลาพักแล้ว! พร้อมลุยเซตถัดไป");
      }
    }, 1000);
  }

  // ---- PREMIUM SVG CHARTS & RINGS (WITH MIN / MAX TARGET TICKS) ----
  function svgCalorieRing(consumed, { minKcal = null, maxKcal = null, bmrKcal = null } = {}) {
    const cx = 82, cy = 82, r = 56, circ = 2 * Math.PI * r;
    const val = consumed || 0;
    const refMax = maxKcal || minKcal || bmrKcal || 2000;
    const scaleMax = Math.max(refMax * 1.16, val * 1.04, 1);
    const ratio = Math.min(1, val / scaleMax);
    const dash = ratio * circ;
    const isOverMax = maxKcal && val > maxKcal;
    const isBelowMin = val > 0 && minKcal && val < minKcal;
    const tDef = currentThemeDef();

    const polar = (kcal, rad) => {
      const f = Math.min(0.99, Math.max(0, kcal / scaleMax));
      const a = -Math.PI / 2 + f * 2 * Math.PI;
      return { x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) };
    };

    // Sweet-spot zone arc between Min and Max
    let zoneArc = "";
    if (minKcal && maxKcal && maxKcal > minKcal) {
      const fMin = Math.min(0.99, minKcal / scaleMax);
      const fMax = Math.min(0.99, maxKcal / scaleMax);
      const zoneLen = (fMax - fMin) * circ;
      const offset = -fMin * circ;
      zoneArc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${tDef.ringA}" opacity="0.22" stroke-width="14"
        stroke-dasharray="${zoneLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" />`;
    }

    const tickSvg = (kcal, color, label) => {
      if (!kcal || kcal <= 0) return "";
      const p1 = polar(kcal, r - 9);
      const p2 = polar(kcal, r + 9);
      const pl = polar(kcal, r + 18);
      return `
        <line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${color}" stroke-width="2.6" stroke-linecap="round">
          <title>${label}: ${Math.round(kcal)} kcal</title>
        </line>
        <circle cx="${p2.x.toFixed(1)}" cy="${p2.y.toFixed(1)}" r="2.8" fill="${color}" />
        <text x="${pl.x.toFixed(1)}" y="${(pl.y + 3).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${color}">${label}</text>`;
    };

    const statusLabel = val === 0
      ? "kcal"
      : isOverMax
        ? "เกิน Max"
        : isBelowMin
          ? "ต่ำกว่า Min"
          : (minKcal || maxKcal)
            ? "โซนพอดี ✓"
            : "kcal";

    return `
      <svg width="164" height="164" viewBox="0 0 164 164" style="flex-shrink:0">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${isOverMax ? "#f59e0b" : isBelowMin ? "#38bdf8" : tDef.ringA}" />
            <stop offset="100%" stop-color="${isOverMax ? "#f43f5e" : isBelowMin ? tDef.ringB : tDef.ringB}" />
          </linearGradient>
        </defs>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="currentColor" opacity="0.10" stroke-width="11" />
        ${zoneArc}
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#ringGrad)" stroke-width="11" stroke-linecap="round"
          stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"
          style="transition:stroke-dasharray 0.6s cubic-bezier(0.22,1,0.36,1)" />
        ${tickSvg(minKcal, "#38bdf8", "Min")}
        ${tickSvg(maxKcal, "#f43f5e", "Max")}
        <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor">${Math.round(val)}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${isOverMax ? "#f43f5e" : isBelowMin ? "#38bdf8" : tDef.ringA}">${statusLabel}</text>
      </svg>`;
  }

  function svgBarChart(points, color = "#10b981", unit = "") {
    if (!points.length) return `<div class="empty">ยังไม่มีข้อมูลในช่วงนี้</div>`;
    const w = 520, h = 185, pad = 36;
    const maxV = Math.max(...points.map((p) => p.value), 1);
    const bw = Math.max(10, (w - pad * 2) / points.length - 8);
    const bars = points.map((p, i) => {
      const x = pad + i * ((w - pad * 2) / points.length) + 4;
      const bh = (p.value / maxV) * (h - pad - 24);
      const y = h - 24 - bh;
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${color}" opacity="0.9">
            <title>${esc(p.label)}: ${C.fmt(p.value, 0)} ${esc(unit)}</title>
          </rect>
          <text x="${(x + bw / 2).toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">${esc(p.label)}</text>
        </g>`;
    }).join("");
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:195px;display:block">
      <line x1="${pad}" y1="${h - 24}" x2="${w - 10}" y2="${h - 24}" stroke="currentColor" opacity="0.14"/>
      <text x="4" y="16" font-size="9.5" fill="currentColor" opacity="0.55">${C.fmt(maxV, 0)} ${esc(unit)}</text>
      ${bars}
    </svg>`;
  }

  function svgLineChart(points, color = "#38bdf8", unit = "") {
    if (!points.length) return `<div class="empty">ยังไม่มีข้อมูลในช่วงนี้</div>`;
    const w = 520, h = 185, pad = 40;
    const vals = points.map((p) => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = maxV - minV || 1;
    const coords = points.map((p, i) => {
      const x = points.length === 1 ? w / 2 : pad + (i / (points.length - 1)) * (w - pad - 18);
      const y = h - 26 - ((p.value - minV) / span) * (h - 50);
      return { x, y, ...p };
    });
    const pathD = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
    const areaD = coords.length > 1
      ? `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${h - 26} L ${coords[0].x.toFixed(1)} ${h - 26} Z`
      : "";
    const dots = coords.map((c) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="${color}" stroke="var(--surface-solid)" stroke-width="2">
        <title>${esc(c.label)}: ${C.fmt(c.value, 1)} ${esc(unit)}</title>
      </circle>
      <text x="${c.x.toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6">${esc(c.label)}</text>
    `).join("");
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:195px;display:block">
      <line x1="${pad}" y1="${h - 26}" x2="${w - 10}" y2="${h - 26}" stroke="currentColor" opacity="0.14"/>
      <text x="4" y="20" font-size="9.5" fill="currentColor" opacity="0.55">${C.fmt(maxV, 1)}</text>
      <text x="4" y="${h - 28}" font-size="9.5" fill="currentColor" opacity="0.55">${C.fmt(minV, 1)}</text>
      ${areaD ? `<path d="${areaD}" fill="${color}" opacity="0.12" />` : ""}
      <path d="${pathD}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
    </svg>`;
  }

  function svgMacroDonut(p, c, f) {
    const pK = (p || 0) * 4, cK = (c || 0) * 4, fK = (f || 0) * 9;
    const tot = pK + cK + fK;
    if (tot <= 0) return `<div class="empty">บันทึกอาหารเพื่อดูสัดส่วนสารอาหารวันนี้</div>`;
    const r = 56, circ = 2 * Math.PI * r;
    const s1 = (pK / tot) * circ;
    const s2 = (cK / tot) * circ;
    const s3 = (fK / tot) * circ;
    return `<div class="row" style="justify-content:center;gap:26px;padding:10px 0">
      <svg width="152" height="152" viewBox="0 0 152 152">
        <circle cx="76" cy="76" r="${r}" fill="none" stroke="#38bdf8" stroke-width="17" stroke-dasharray="${s1} ${circ}" transform="rotate(-90 76 76)"/>
        <circle cx="76" cy="76" r="${r}" fill="none" stroke="#f59e0b" stroke-width="17" stroke-dasharray="${s2} ${circ}" stroke-dashoffset="${-s1}" transform="rotate(-90 76 76)"/>
        <circle cx="76" cy="76" r="${r}" fill="none" stroke="#a78bfa" stroke-width="17" stroke-dasharray="${s3} ${circ}" stroke-dashoffset="${-(s1 + s2)}" transform="rotate(-90 76 76)"/>
        <text x="76" y="73" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">${Math.round(tot)}</text>
        <text x="76" y="89" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.6">kcal (4/4/9)</text>
      </svg>
      <div class="stack" style="gap:9px;font-size:13px">
        <div><span style="color:#38bdf8">●</span> โปรตีน: <b>${C.fmt(p, 1)}g</b> (${Math.round((pK / tot) * 100)}%)</div>
        <div><span style="color:#f59e0b">●</span> คาร์บ: <b>${C.fmt(c, 1)}g</b> (${Math.round((cK / tot) * 100)}%)</div>
        <div><span style="color:#a78bfa">●</span> ไขมัน: <b>${C.fmt(f, 1)}g</b> (${Math.round((fK / tot) * 100)}%)</div>
      </div>
    </div>`;
  }

  function progressBar(val, max, color = "#10b981") {
    if (!max || max <= 0) return "";
    const pct = Math.min(100, Math.max(0, ((val || 0) / max) * 100));
    const fill = (val || 0) > max ? "#f59e0b" : color;
    const doneCls = pct >= 100 ? " goal-complete" : "";
    return `<div class="progress-track"><div class="progress-fill${doneCls}" style="width:${pct}%;background:${fill}"></div></div>`;
  }

  function getUserBmrAndWeight() {
    const s = state.settings;
    const latestInBody = [...(state.inbodyLogs || [])].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0] || null;
    const latestBody = [...(state.bodyMeasurements || [])].sort((a, b) => b.date.localeCompare(a.date)).find((m) => m.weightKg != null) || null;
    const weightKg = s.defaultWeightKg || latestInBody?.weightKg || latestBody?.weightKg || null;
    const heightCm = s.heightCm || null;
    const sex = s.sex || null;
    const tdeeMode = s.tdeeMode === "component_based" ? "component_based" : "activity_multiplier";
    const actObj = s.activityLevel ? C.ACTIVITY_LEVELS.find((a) => a.id === s.activityLevel) : null;
    const activityMult = actObj?.mult || 1.2;

    if (s.measuredBmr && Number(s.measuredBmr) >= 600) {
      return { bmr: Math.round(Number(s.measuredBmr)), bmrSource: "Measured BMR", weightKg, heightCm, sex, tdeeMode, activityMult };
    }
    if (latestInBody?.bmrKcal && Number(latestInBody.bmrKcal) >= 600) {
      return { bmr: Math.round(Number(latestInBody.bmrKcal)), bmrSource: "InBody BMR", weightKg, heightCm, sex, tdeeMode, activityMult };
    }
    const probe = C.calculateTDEE({
      sex,
      age: s.age,
      heightCm,
      weightKg,
      bodyFatPct: s.bodyFatPct ?? latestInBody?.pbfPct ?? null,
      activityLevel: s.activityLevel || "sedentary",
      goalType: s.primaryGoal || "maintenance",
      bmrFormula: s.bmrFormula || "auto"
    });
    if (probe && probe.ok) {
      return { bmr: probe.bmr, bmrSource: probe.bmrLabel, weightKg, heightCm, sex, tdeeMode, activityMult };
    }
    return { bmr: null, bmrSource: null, weightKg, heightCm, sex, tdeeMode, activityMult };
  }

  function renderDailyEnergyBalanceCard(dateStr, consumedCalories, goal, { allowInlineActivity = false } = {}) {
    const prof = getUserBmrAndWeight();
    const { bmr, weightKg, heightCm, sex, tdeeMode, activityMult } = prof;
    const actLog = state.activityLogs[dateStr] || { steps: "", activeMin: "", note: "", activities: [] };
    const evalRes = C.evaluateDailyEnergyBalance({
      consumedCalories,
      bmr,
      activeGoal: goal,
      activityLog: actLog,
      weightKg,
      heightCm,
      sex,
      tdeeMode,
      activityMult
    });
    const sum = evalRes.summary;
    const w = sum.walking;
    const acts = Array.isArray(actLog.activities) ? actLog.activities : [];
    const alertCls = evalRes.tone === "danger" ? "alert-warn" : evalRes.tone === "warn" ? "alert-warn" : evalRes.tone === "success" ? "alert-success" : "";
    const borderStyle = evalRes.belowBmr ? "border-color:rgba(244,63,94,0.55);background:var(--danger-soft);color:var(--danger)" : "";

    return `
      <div class="card stack" style="gap:10px;padding:16px 18px">
        <div class="row-between">
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <span style="font-weight:700;font-size:13.5px">⚖️ Activity Summary &amp; ประเมินพลังงานวันที่ ${dateStr}</span>
            <span class="badge ${tdeeMode === "component_based" ? "badge-cooked" : "badge-raw"}">${tdeeMode === "component_based" ? "Mode B: Component-Based" : "Mode A: Activity Multiplier"}</span>
            <span class="badge">${esc(sum.primarySource)}</span>
            <span class="badge ${sum.confidence === "high" ? "badge-cooked" : sum.confidence === "medium" ? "badge-raw" : "badge-warn"}">ความแม่นยำ: ${esc(sum.confidenceLabel)}</span>
          </div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-outline btn-sm btn-pill" data-toggle-tdee-mode title="สลับโหมดคำนวณ TDEE ระหว่าง Activity Multiplier และ Component-Based">
              🔄 สลับเป็น ${tdeeMode === "component_based" ? "Activity Multiplier" : "Component-Based"}
            </button>
            ${allowInlineActivity ? `<button type="button" class="btn btn-outline btn-sm btn-pill" id="toggle-day-act-panel">${ui.showDayActivityPanel ? "ซ่อนฟอร์มกิจกรรม" : "+ 🏃 กิจกรรม / Apple Health"}</button>` : ""}
          </div>
        </div>

        <div class="alert ${alertCls}" style="margin:0;${borderStyle}">
          <div style="font-weight:700">${esc(evalRes.headline)}</div>
          <div style="font-size:12px;margin-top:3px;opacity:0.95">${esc(evalRes.detail)}</div>
        </div>

        <!-- Activity Summary Metrics (Section 6) -->
        <div class="grid grid-4" style="gap:8px;background:var(--surface-alt);padding:11px 13px;border-radius:12px;font-size:12px">
          <div>
            <div style="font-size:10.5px;color:var(--muted)">👟 ก้าวเดิน / ระยะทาง</div>
            <b>${w.steps > 0 ? `${w.steps.toLocaleString()} ก้าว` : "—"}</b>
            <div style="font-size:10.5px;color:var(--muted)">${w.distanceKm ? `${w.distanceKm} km (${w.distanceSource === "measured" ? "วัดจริง" : `ช่วงก้าว ${w.strideM}m`})` : "—"}</div>
          </div>
          <div>
            <div style="font-size:10.5px;color:var(--muted)">🚶 แอปประมาณการเดิน (Net / Gross)</div>
            <b>${w.appEstimatedNetKcal != null ? `${w.appEstimatedNetKcal} kcal (Net)` : "—"}</b>
            <div style="font-size:10.5px;color:var(--muted)">${w.appEstimatedGrossKcal != null ? `Gross รวมพัก: ~${w.appEstimatedGrossKcal} kcal` : "กรอกก้าว+น้ำหนัก"}</div>
          </div>
          <div>
            <div style="font-size:10.5px;color:var(--muted)">🍎 Apple Health Active Energy</div>
            <b style="color:var(--brand)">${w.appleHealthActiveKcal != null ? `${w.appleHealthActiveKcal} kcal` : "ยังไม่ได้กรอก/นำเข้า"}</b>
            <div style="font-size:10.5px;color:var(--muted)">${w.appleHealthActiveKcal != null ? "ใช้เป็นหลัก (ไม่บวกซ้ำกับแอป)" : "ไม่ต้องใช้ Apple Watch"}</div>
          </div>
          <div>
            <div style="font-size:10.5px;color:var(--muted)">🏋️ Workout Net / Additional Active</div>
            <b>${sum.workoutNetKcal} kcal / +${sum.additionalActiveKcal} kcal</b>
            <div style="font-size:10.5px;color:var(--muted)">${tdeeMode === "component_based" ? "บวกเพิ่มจากฐาน Sedentary" : "โหมด Multiplier ไม่บวกซ้ำ"}</div>
          </div>
        </div>

        <!-- 5 Separate Energy Concepts (Section 7) -->
        <div class="row" style="gap:8px;font-size:11.5px;color:var(--muted)">
          <span>BMR: <b style="color:var(--text)">${sum.bmr ?? "—"}</b></span> ·
          <span>Baseline TDEE: <b style="color:var(--text)">${sum.baselineTdee ?? "—"}</b></span> ·
          <span>Additional Active: <b style="color:var(--brand)">+${sum.additionalActiveKcal}</b></span> ·
          <span>Total Est. TDEE: <b style="color:var(--info)">${sum.totalEstimatedTdee ?? "—"} kcal</b></span> ·
          <span>Active Target: <b style="color:var(--text)">${goal ? `${formatCalorieTarget(goal)} kcal` : "—"}</b></span>
        </div>

        ${sum.overlapWarnings.length > 0 ? `
          <div style="font-size:11.5px;color:var(--warning);background:var(--warning-soft);padding:8px 11px;border-radius:10px">
            ${sum.overlapWarnings.map((msg) => `• ${esc(msg)}`).join("<br/>")}
          </div>` : ""}

        ${acts.length > 0 ? `
          <div class="row" style="gap:6px">
            <span style="font-size:11px;color:var(--muted)">กิจกรรมวันที่ ${dateStr} (Net MET):</span>
            ${acts.map((a) => {
              const kcal = C.calcActivityItemKcal(a, weightKg, { netOnly: true });
              return `<span class="badge badge-raw">${esc(a.label.split(" (")[0])} ${a.minutes ? `${a.minutes} นาที` : ""}${kcal > 0 ? ` (~${kcal} Net kcal)` : ""} <button type="button" data-del-act-item="${dateStr}::${a.id}" style="background:none;border:none;color:inherit;cursor:pointer;font-weight:800;margin-left:3px">×</button></span>`;
            }).join("")}
          </div>` : ""}

        ${allowInlineActivity && ui.showDayActivityPanel ? `
          <form class="add-act-item-form stack" data-act-target-date="${dateStr}" style="background:var(--surface-alt);padding:12px;border-radius:11px;gap:8px">
            <div class="grid grid-4" style="gap:8px;align-items:end">
              <div class="field"><label>👟 ก้าวเดิน iPhone (Steps)</label><input type="number" name="steps" min="0" value="${esc(actLog.steps ?? "")}" placeholder="เช่น 9100" /></div>
              <div class="field"><label>📍 ระยะทาง (km, ถ้ามี)</label><input type="number" step="0.01" name="distanceKm" min="0" value="${esc(actLog.distanceKm ?? "")}" placeholder="เช่น 6.6" /></div>
              <div class="field"><label>🍎 Apple Health Active (kcal)</label><input type="number" name="appleHealthActiveKcal" min="0" value="${esc(actLog.appleHealthActiveKcal ?? "")}" placeholder="เช่น 320" /></div>
              <div class="field"><label>🛌 Resting Energy (kcal)</label><input type="number" name="appleHealthRestingKcal" min="0" value="${esc(actLog.appleHealthRestingKcal ?? "")}" placeholder="ไม่บังคับ" /></div>
            </div>
            <div class="grid grid-4" style="gap:8px;align-items:end">
              <div class="field" style="grid-column:span 2"><label>+ เพิ่มกิจกรรมเสริม (Workout / กีฬา)</label>
                <select name="type">
                  <option value="">-- ไม่เพิ่มกิจกรรมใหม่ (บันทึกเฉพาะก้าว/Apple Health) --</option>
                  ${C.ACTIVITY_PRESETS.map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join("")}
                </select>
              </div>
              <div class="field"><label>ระยะเวลา (นาที)</label><input type="number" name="minutes" min="1" placeholder="เช่น 30" /></div>
              <div class="field"><label>หรือ Active kcal เอง</label><input type="number" name="customKcal" min="1" placeholder="ว่าง = คำนวณ Net MET" /></div>
            </div>
            <div style="text-align:right">
              <button type="submit" class="btn btn-primary btn-sm">💾 บันทึกข้อมูลกิจกรรมวันที่ ${dateStr.slice(5)}</button>
            </div>
          </form>` : ""}
      </div>`;
  }

  // =========================================================================
  // MODULE A: DASHBOARD
  // =========================================================================
  function renderDashboard() {
    const today = C.todayStr();
    const wu = state.settings.weightUnit;
    const lu = state.settings.lengthUnit;
    const { agg, waterMl } = dayNutrition(today);
    const goal = activeNutritionGoalFor(today);
    const actDate = ui.activityDate || today;
    const act = state.activityLogs[actDate] || { steps: "", activeMin: "", note: "", activities: [] };
    const { bmr: userBmr, weightKg: userWt, heightCm: userHt, sex: userSex, tdeeMode, activityMult } = getUserBmrAndWeight();
    const todayAct = state.activityLogs[today] || { steps: "", activeMin: "", note: "", activities: [] };
    const todayEval = C.evaluateDailyEnergyBalance({
      consumedCalories: agg.totals.calories,
      bmr: userBmr,
      activeGoal: goal,
      activityLog: todayAct,
      weightKg: userWt,
      heightCm: userHt,
      sex: userSex,
      tdeeMode,
      activityMult
    });
    const actEvalForSelected = C.evaluateDailyEnergyBalance({
      consumedCalories: dayNutrition(actDate).agg.totals.calories,
      bmr: userBmr,
      activeGoal: activeNutritionGoalFor(actDate),
      activityLog: act,
      weightKg: userWt,
      heightCm: userHt,
      sex: userSex,
      tdeeMode,
      activityMult
    });
    const actBurn = actEvalForSelected.burn;
    const actSummary = actEvalForSelected.summary;
    // Daily Min & Max for the Calorie Ring (respects BMR floor & TDEE mode without double counting)
    const ringMinKcal = Math.max(userBmr || 0, todayEval.adjustedMin || (goal ? (goal.caloriesMin ?? goal.calories) : 0)) || null;
    const ringMaxKcal = todayEval.adjustedMax || (goal ? (goal.caloriesMax ?? goal.calories) : null) || ringMinKcal;
    const selMinKcal = Math.max(userBmr || 0, actEvalForSelected.adjustedMin || (activeNutritionGoalFor(actDate)?.caloriesMin ?? activeNutritionGoalFor(actDate)?.calories ?? 0)) || null;
    const selMaxKcal = actEvalForSelected.adjustedMax || (activeNutritionGoalFor(actDate)?.caloriesMax ?? activeNutritionGoalFor(actDate)?.calories ?? null) || selMinKcal;
    const tDef = currentThemeDef();
    const recentActs = Object.entries(state.activityLogs || {})
      .filter(([, v]) => v && (v.steps !== "" && v.steps != null || v.distanceKm || v.appleHealthActiveKcal || v.activeMin !== "" && v.activeMin != null || (Array.isArray(v.activities) && v.activities.length > 0)))
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 3);

    const sortedBody = [...state.bodyMeasurements].sort((a, b) => a.date.localeCompare(b.date));
    const latestB = sortedBody[sortedBody.length - 1] || null;
    const resolvedB = latestB ? C.resolveBody(latestB) : null;
    const wAvgs = C.weeklyWeightAvgs(sortedBody, state.settings.weekStartDay);
    const wRate = C.weeklyWeightRate(wAvgs.slice(-4));

    const activeProg = state.programs.find((p) => p.isActive) || null;
    const date7d = C.addDays(today, -6);
    const completedSessions = state.sessions.filter((s) => s.status === "completed");
    const last7Sessions = completedSessions.filter((s) => s.date >= date7d);
    const weekVolKg = last7Sessions.reduce((sum, s) => sum + C.sessionMetrics(s.sets).workingVolumeKg, 0);

    const cal14 = [];
    for (let i = 13; i >= 0; i--) {
      const d = C.addDays(today, -i);
      const dn = dayNutrition(d);
      if (dn.agg.totals.calories !== null) cal14.push({ label: d.slice(5), value: dn.agg.totals.calories });
    }
    const volChart = completedSessions.slice(-10).map((s) => ({
      label: s.date.slice(5),
      value: C.dispWeight(C.sessionMetrics(s.sets).workingVolumeKg, wu) || 0
    }));
    const weightChart = wAvgs.slice(-10).map((w) => ({
      label: w.weekStart.slice(5),
      value: C.dispWeight(w.avgKg, wu) || 0
    }));
    const remCal = goal ? goal.calories - (agg.totals.calories || 0) : null;

    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">สวัสดี, ${esc(state.settings.displayName)} ✨</h1>
            <p class="page-sub">แดชบอร์ดภาพรวมประจำวันที่ ${today} · เลือกโทนสีที่ชอบได้ด้านขวาเลย</p>
          </div>
          <div class="row" style="gap:8px">
            <div class="quick-theme-strip" title="เปลี่ยนสีธีมทันที">
              <span style="font-size:11px;color:var(--muted);font-weight:600">ธีม:</span>
              ${THEMES.map((t) => `<button type="button" class="quick-theme-dot ${state.settings.theme === t.id ? "active" : ""}" data-quick-theme="${t.id}" style="background:${t.dot}" title="${esc(t.name)} (${esc(t.sub)})">${t.emoji}</button>`).join("")}
            </div>
            <button class="btn btn-primary btn-sm" data-goto="nutrition">+ บันทึกอาหาร</button>
            <button class="btn btn-outline btn-sm" data-goto="nutrition" data-subtab="goals">🎯 เป้าหมาย &amp; TDEE</button>
            <button class="btn btn-outline btn-sm" data-goto="workout">🏋️ เริ่มซ้อม</button>
            <button class="btn btn-outline btn-sm" id="dash-add-water">💧 +500 ml</button>
          </div>
        </div>

        <div class="stack">
          <!-- HERO ROW: Calorie Wheel (with Min/Max Ticks) + Daily Activity Burn Calculator -->
          <div class="grid grid-2">
            <div class="card card-hover stagger-1 stack" style="gap:12px">
              <div class="row" style="gap:16px;align-items:center">
                ${svgCalorieRing(agg.totals.calories, { minKcal: ringMinKcal, maxKcal: ringMaxKcal, bmrKcal: userBmr })}
                <div style="flex:1;min-width:170px">
                  <div class="row-between">
                    <span class="card-sub" style="margin:0">พลังงานวันนี้ (Calories)</span>
                    ${goal ? goalSourceBadge(goal.source) : ""}
                  </div>
                  <div class="kpi-val" style="font-size:24px">${C.fmt(agg.totals.calories, 0, "0")} <span class="kpi-unit">kcal</span></div>
                  <div class="stack" style="gap:3px;font-size:12px;margin:6px 0 8px">
                    <div><span style="color:#38bdf8">●</span> <b>ขั้นต่ำ (Min):</b> ${ringMinKcal ? `${C.fmt(ringMinKcal, 0)} kcal` : "กรอก Body Profile"}${userBmr ? ` <span style="color:var(--muted)">(BMR ${C.fmt(userBmr, 0)})</span>` : ""}</div>
                    <div><span style="color:#f43f5e">●</span> <b>มากสุด (Max):</b> ${ringMaxKcal ? `${C.fmt(ringMaxKcal, 0)} kcal` : "—"}${todayEval.burn.totalBurnKcal > 0 ? ` <span style="color:var(--brand)">(รวมกิจกรรม +${todayEval.burn.totalBurnKcal})</span>` : ""}</div>
                  </div>
                  ${!goal ? `<button class="btn btn-ghost btn-sm" data-goto="nutrition" data-subtab="goals" style="padding-left:0;color:var(--brand)">ตั้งเป้าหมาย + คำนวณ TDEE →</button>` : ""}
                </div>
              </div>
              <div class="grid grid-3" style="gap:10px;font-size:11.5px;padding-top:8px;border-top:1px solid var(--border)">
                <div><span style="color:#38bdf8">●</span> โปรตีน <b>${C.fmt(agg.totals.protein, 0, "0")}</b>/${goal?.protein ?? "—"}g${goal ? progressBar(agg.totals.protein, goal.protein, "#38bdf8") : ""}</div>
                <div><span style="color:#f59e0b">●</span> คาร์บ <b>${C.fmt(agg.totals.carbs, 0, "0")}</b>/${goal?.carbs ?? "—"}g${goal ? progressBar(agg.totals.carbs, goal.carbs, "#f59e0b") : ""}</div>
                <div><span style="color:#a78bfa">●</span> ไขมัน <b>${C.fmt(agg.totals.fat, 0, "0")}</b>/${goal?.fat ?? "—"}g${goal ? progressBar(agg.totals.fat, goal.fat, "#a78bfa") : ""}</div>
              </div>
            </div>

            <!-- FIRST-SCREEN IPHONE STEPS, APPLE HEALTH & DAILY ACTIVITY CALCULATOR -->
            <div class="card card-hover stagger-2 stack" style="gap:10px">
              <div class="row-between">
                <div>
                  <div class="card-title" style="margin:0">🏃 ก้าวเดิน iPhone / Apple Health &amp; กิจกรรม</div>
                  <div class="card-sub" style="margin:2px 0 0">ไม่ต้องใช้ Apple Watch · แยก Net vs Gross ชัดเจน ไม่นับซ้ำ</div>
                </div>
                <div class="row" style="gap:4px">
                  ${actDate !== today ? `<button type="button" class="btn btn-ghost btn-sm" id="act-today-btn" style="padding:3px 7px;font-size:11px;color:var(--brand)">วันนี้</button>` : ""}
                  <button type="button" class="btn btn-outline btn-sm" id="act-prev-day" style="padding:4px 8px">◀</button>
                  <input type="date" id="act-date" value="${actDate}" style="width:126px;padding:4px 6px;font-size:11.5px" />
                  <button type="button" class="btn btn-outline btn-sm" id="act-next-day" style="padding:4px 8px">▶</button>
                </div>
              </div>

              <form id="dash-activity-form" class="stack" style="gap:7px">
                <div class="grid grid-3" style="gap:6px">
                  <div class="field"><label style="font-size:10.5px">👟 ก้าวเดิน iPhone</label><input type="number" id="act-steps" placeholder="เช่น 9100" value="${esc(act.steps ?? "")}" min="0" style="padding:6px 8px;font-size:12px" /></div>
                  <div class="field"><label style="font-size:10.5px">📍 ระยะทาง (km)</label><input type="number" step="0.01" id="act-dist" placeholder="ว่าง=คำนวณช่วงก้าว" value="${esc(act.distanceKm ?? "")}" min="0" style="padding:6px 8px;font-size:12px" /></div>
                  <div class="field"><label style="font-size:10.5px">🍎 Apple Health Active</label><input type="number" id="act-ah-kcal" placeholder="kcal (ถ้ามี)" value="${esc(act.appleHealthActiveKcal ?? "")}" min="0" style="padding:6px 8px;font-size:12px" /></div>
                </div>
                <input type="hidden" id="act-min" value="${esc(act.activeMin ?? "")}" />
                <div class="row-between" style="gap:6px">
                  <button type="button" class="btn btn-ghost btn-sm" id="toggle-ah-import-btn" style="font-size:11.5px;padding:4px 8px">🍎 นำเข้าไฟล์/Shortcut Apple Health</button>
                  <button class="btn btn-primary btn-sm" type="submit">💾 บันทึกก้าว/Apple Health (${actDate.slice(5)})</button>
                </div>
              </form>

              ${ui.showAppleHealthImport ? `
                <div style="background:var(--surface-alt);padding:10px;border-radius:11px;font-size:11.5px" class="stack">
                  <div><b>🍎 นำเข้าข้อมูล Apple Health จาก iPhone (ไม่ใช้ Apple Watch)</b></div>
                  <div style="color:var(--muted)">เว็บเบราว์เซอร์ไม่สามารถดึง HealthKit โดยตรงได้ (ข้อจำกัด iOS) สามารถวาง JSON จาก iPhone Apple Shortcut หรืออัปโหลดไฟล์ CSV (<code>date,steps,distance_km,active_kcal,resting_kcal</code>) ได้ทันที:</div>
                  <textarea id="ah-import-text" rows="2" placeholder='{"date":"${actDate}","steps":9100,"distanceKm":6.6,"activeEnergyKcal":320}' style="font-size:11.5px;padding:7px"></textarea>
                  <div class="row-between">
                    <label class="btn btn-outline btn-sm" style="cursor:pointer;font-size:11px">📂 เลือกไฟล์ CSV/JSON<input type="file" id="ah-import-file" accept=".json,.csv,.txt" style="display:none" /></label>
                    <button type="button" class="btn btn-primary btn-sm" id="ah-import-apply-btn">นำเข้าข้อมูล</button>
                  </div>
                </div>` : ""}

              <div class="row" style="gap:6px">
                <select id="dash-act-type" style="flex:2;min-width:130px;font-size:12px;padding:6px">
                  ${C.ACTIVITY_PRESETS.map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join("")}
                </select>
                <input type="number" id="dash-act-val" placeholder="นาที" value="30" min="1" style="width:68px;font-size:12px;padding:6px" />
                <span class="badge badge-cooked" id="dash-act-preview" style="white-space:nowrap">
                  ${userWt ? `≈ ${C.calcActivityItemKcal({ type: "brisk_walk", minutes: 30 }, userWt, { netOnly: true })} Net` : "ใส่น้ำหนัก"}
                </span>
                <button type="button" class="btn btn-outline btn-sm" id="dash-add-act-item">+ เพิ่ม</button>
              </div>

              ${(act.activities || []).length > 0 ? `
                <div class="row" style="gap:5px">
                  ${act.activities.map((a) => {
                    const k = C.calcActivityItemKcal(a, userWt, { netOnly: true });
                    return `<span class="badge badge-raw" style="font-size:11px">${esc(a.label.split(" (")[0])} ${a.minutes ? `${a.minutes}น.` : ""}${k ? ` (~${k} Net)` : ""} <button type="button" data-del-act-item="${actDate}::${a.id}" style="background:none;border:none;color:inherit;cursor:pointer;font-weight:800;margin-left:2px">×</button></span>`;
                  }).join("")}
                </div>` : ""}

              <div class="grid grid-3" style="gap:8px;background:var(--surface-alt);padding:10px 12px;border-radius:12px;font-size:12px">
                <div><div style="font-size:10.5px;color:var(--muted)">🔥 Net Active (${esc(actSummary.primarySource)})</div><b style="color:var(--brand)">~${C.fmt(actSummary.totalNetActiveKcal, 0)} kcal</b></div>
                <div><div style="font-size:10.5px;color:var(--muted)">🔵 แคลขั้นต่ำ (Min)</div><b style="color:#38bdf8">${selMinKcal ? `${C.fmt(selMinKcal, 0)} kcal` : "—"}</b></div>
                <div><div style="font-size:10.5px;color:var(--muted)">🔴 แคลมากสุด (Max)</div><b style="color:#f43f5e">${selMaxKcal ? `${C.fmt(selMaxKcal, 0)} kcal` : "—"}</b></div>
              </div>

              ${recentActs.length ? `
                <div class="row" style="gap:6px;font-size:11px">
                  <span style="color:var(--muted)">วันล่าสุด:</span>
                  ${recentActs.map(([d, v]) => {
                    const b = C.calcDailyActivityBurn(v, userWt, { heightCm: userHt, sex: userSex, bmr: userBmr });
                    return `<button type="button" class="btn btn-ghost btn-sm" data-pick-act-date="${d}" style="padding:2px 6px;font-size:11px;color:${d === actDate ? "var(--brand)" : "var(--muted)"}"><b>${d.slice(5)}</b> (${v.steps ? `${Number(v.steps).toLocaleString()} ก้าว · ` : ""}~${b.totalBurnKcal} Net)</button>`;
                  }).join("")}
                </div>` : ""}
            </div>
          </div>

          ${renderDailyEnergyBalanceCard(today, agg.totals.calories, goal, { allowInlineActivity: false })}

          <!-- Compact Water & Active Program Strip -->
          <div class="grid grid-2 stagger-3">
            <div class="card card-hover row-between" style="padding:14px 18px">
              <div>
                <div class="card-sub" style="margin:0">💧 น้ำดื่มวันนี้</div>
                <div class="kpi-val" style="font-size:20px;color:var(--info)">${C.fmt(C.dispWater(waterMl, state.settings.waterUnit), 0)} <span class="kpi-unit">${state.settings.waterUnit}${goal?.waterMl ? ` / ${C.fmt(C.dispWater(goal.waterMl, state.settings.waterUnit), 0)}` : ""}</span></div>
              </div>
              <div style="flex:1;max-width:180px">${goal?.waterMl ? progressBar(waterMl, goal.waterMl, "#38bdf8") : ""}</div>
            </div>
            <div class="card card-hover row-between" style="padding:14px 18px">
              <div>
                <div class="card-sub" style="margin:0">🏋️ โปรแกรมซ้อมปัจจุบัน</div>
                <div style="font-size:14px;font-weight:700;margin-top:2px">${activeProg ? esc(activeProg.name) : "ยังไม่ได้เลือก"} · <span style="color:var(--brand)">${last7Sessions.length} ครั้ง/7วัน</span></div>
              </div>
              <button class="btn btn-outline btn-sm" data-goto="workout">เปิดหน้าซ้อม →</button>
            </div>
          </div>

          <div class="grid grid-2 stagger-4">
            <div class="card card-hover">
              <div class="row-between">
                <div>
                  <div class="card-title">ภาพรวมร่างกาย (Body Overview)</div>
                  <div class="card-sub">${latestB ? `บันทึกล่าสุด: ${latestB.date}` : "ยังไม่มีข้อมูลสัดส่วน"}</div>
                </div>
                <button class="btn btn-ghost btn-sm" data-goto="body">ดูทั้งหมด →</button>
              </div>
              <div class="grid grid-3" style="gap:12px;font-size:13px">
                <div><div class="card-sub" style="margin:0">น้ำหนัก</div><b>${resolvedB?.weightKg != null ? `${C.fmt(C.dispWeight(resolvedB.weightKg, wu), 1)} ${wu}` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">% ไขมัน</div><b>${resolvedB?.bodyFatPct != null ? `${C.fmt(resolvedB.bodyFatPct, 1)}%` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">มวลไขมัน ${resolvedB?.fatMassSource ? `<span class="badge">${resolvedB.fatMassSource === "measured" ? "M" : "C"}</span>` : ""}</div><b>${resolvedB?.fatMassKg != null ? `${C.fmt(C.dispWeight(resolvedB.fatMassKg, wu), 1)} ${wu}` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">กล้ามเนื้อ</div><b>${resolvedB?.muscleMassKg != null ? `${C.fmt(C.dispWeight(resolvedB.muscleMassKg, wu), 1)} ${wu}` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">รอบเอว</div><b>${latestB?.waistCm != null ? `${C.fmt(C.dispLen(latestB.waistCm, lu), 1)} ${lu}` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">แนวโน้ม/สัปดาห์</div><b>${wRate !== null ? `${wRate >= 0 ? "+" : ""}${C.fmt(C.dispWeight(wRate, wu), 2)} ${wu}/wk` : "—"}</b></div>
              </div>
            </div>

            <div class="card card-hover">
              <div class="row-between">
                <div>
                  <div class="card-title">ภาพรวมการซ้อม &amp; สถิติส่วนตัว (PRs)</div>
                  <div class="card-sub">Working Volume 7 วันล่าสุด: <b>${C.fmt(C.dispWeight(weekVolKg, wu), 0)} ${wu}</b></div>
                </div>
                <button class="btn btn-ghost btn-sm" data-goto="workout">เปิดหน้าซ้อม →</button>
              </div>
              ${state.prs.length ? `
                <div style="font-size:12.5px" class="stack">
                  ${state.prs.slice(-4).reverse().map((pr) => {
                    const ex = allExercises().find((e) => e.id === pr.exerciseId);
                    return `<div class="row-between"><span>🏆 ${esc(ex?.name || "Exercise")} <span class="badge">${pr.type}</span></span><b>${C.fmt(C.dispWeight(pr.value, wu), 1)} ${wu}</b></div>`;
                  }).join("")}
                </div>` : `<div class="card-sub">สถิติส่วนตัว (PR) จะถูกตรวจจับอัตโนมัติเมื่อจบเซสชัน</div>`}
            </div>
          </div>

          <div class="grid grid-2">
            <div class="card"><div class="card-title">แคลอรี่รายวัน (14 วันล่าสุด)</div>${svgBarChart(cal14, tDef.bar || "#10b981", "kcal")}</div>
            <div class="card"><div class="card-title">สัดส่วนมาโครวันนี้</div>${svgMacroDonut(agg.totals.protein, agg.totals.carbs, agg.totals.fat)}</div>
            <div class="card"><div class="card-title">แนวโน้มน้ำหนักเฉลี่ยรายสัปดาห์ (${wu})</div>${svgLineChart(weightChart, tDef.ringB || "#38bdf8", wu)}</div>
            <div class="card"><div class="card-title">Working Volume ต่อเซสชัน (${wu})</div>${svgBarChart(volChart, "#a78bfa", wu)}</div>
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // MODULE B: WORKOUT (with 1RM & Barbell Plate Calculator)
  // =========================================================================
  function renderWorkout() {
    const wu = state.settings.weightUnit;
    const unfinished = state.sessions.find((s) => s.status === "in_progress" || s.status === "paused");

    let content = "";
    if (ui.workoutTab === "tools") {
      const platesRes = C.calculateBarbellPlates(ui.plateTarget, ui.plateBar, wu);
      const e1rm = C.est1RM(ui.calc1rmW, ui.calc1rmR, state.settings.oneRmFormula);
      const plateColors = { 25: "#e11d48", 20: "#2563eb", 15: "#eab308", 10: "#10b981", 5: "#64748b", 2.5: "#475569", 1.25: "#334155", 45: "#2563eb", 35: "#eab308" };

      content = `
        <div class="grid grid-2">
          <div class="card stack">
            <div>
              <div class="card-title">🏋️ เครื่องคำนวณแผ่นเหล็กบาร์เบล (Barbell Plate Loader)</div>
              <div class="card-sub">ใส่น้ำหนักเป้าหมายเพื่อดูว่าต้องใส่แผ่นน้ำหนักข้างละกี่แผ่น</div>
            </div>
            <div class="grid grid-2">
              <div class="field"><label>น้ำหนักรวมเป้าหมาย (${wu})</label><input type="number" step="2.5" id="pl-target" value="${ui.plateTarget}" /></div>
              <div class="field"><label>น้ำหนักแกนบาร์ (${wu})</label><input type="number" step="5" id="pl-bar" value="${ui.plateBar}" /></div>
            </div>
            <div class="plate-bar">
              <span class="badge">ข้างละ:</span>
              ${platesRes.perSide.length === 0 ? `<span class="card-sub" style="margin:0">แกนบาร์เปล่า (${platesRes.total} ${wu})</span>` :
                platesRes.perSide.map((p) => `<span class="plate-chip" style="background:${plateColors[p] || "#10b981"}">${p}</span>`).join("")}
            </div>
            <div class="card-sub" style="margin:0">น้ำหนักรวมที่ได้: <b>${platesRes.total} ${wu}</b> ${platesRes.remainder > 0 ? `(เหลือเศษ ${platesRes.remainder} ${wu})` : ""}</div>
          </div>

          <div class="card stack">
            <div>
              <div class="card-title">⚡ เครื่องคำนวณ Estimated 1RM &amp; ตาราง % น้ำหนักฝึก</div>
              <div class="card-sub">ใช้สูตร ${state.settings.oneRmFormula.toUpperCase()} (รองรับช่วง 1–15 ครั้งที่แม่นยำ)</div>
            </div>
            <div class="grid grid-2">
              <div class="field"><label>น้ำหนักที่ยกได้ (${wu})</label><input type="number" step="2.5" id="rm-w" value="${ui.calc1rmW}" /></div>
              <div class="field"><label>จำนวนครั้ง (1–15)</label><input type="number" min="1" max="15" id="rm-r" value="${ui.calc1rmR}" /></div>
            </div>
            ${e1rm ? `
              <div class="alert alert-success">ประมาณการ 1RM สูงสุด: <b style="font-size:17px">${C.fmt(e1rm, 1)} ${wu}</b></div>
              <div class="grid grid-4" style="gap:8px;font-size:12px;text-align:center">
                ${[95, 90, 85, 80, 75, 70, 65, 60].map((pct) => `<div style="padding:8px;background:var(--surface-alt);border-radius:8px"><div class="card-sub" style="margin:0">${pct}%</div><b>${C.fmt(e1rm * pct / 100, 1)}</b></div>`).join("")}
              </div>` : `<div class="alert alert-warn">กรุณาใส่จำนวนครั้งระหว่าง 1 ถึง 15 ครั้ง</div>`}
          </div>
        </div>`;
    } else if (ui.workoutTab === "exercises") {
      const exs = filterExercises(allExercises(), {
        query: ui.exSearch,
        groupId: ui.exGroup,
        muscle: ui.exMuscle,
        equip: ui.exEquip,
        grip: ui.exGrip
      });
      content = `
        <div class="stack">
          <div class="row-between">
            <div class="row" style="gap:6px">
              ${EXERCISE_GROUPS.map((g) => {
                const cnt = g.muscles ? allExercises().filter((e) => g.muscles.includes(e.primary)).length : allExercises().length;
                return `<button type="button" class="btn btn-sm btn-pill ${ui.exGroup === g.id ? "btn-primary" : "btn-outline"}" data-ex-group="${g.id}">${esc(g.short)} (${cnt})</button>`;
              }).join("")}
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="toggle-add-ex-btn">${ui.showAddExerciseForm ? "ปิดฟอร์ม" : "+ เพิ่มท่าเอง"}</button>
          </div>
          ${ui.showAddExerciseForm ? `
          <div class="card">
            <div class="card-title">เพิ่มท่าออกกำลังกายเอง (Custom Exercise)</div>
            <form id="add-exercise-form" class="grid grid-3" style="margin-top:10px">
              <div class="field"><label>ชื่อท่า *</label><input id="ex-name" required placeholder="เช่น MAG Grip Lat Pulldown" /></div>
              <div class="field"><label>อุปกรณ์</label>
                <select id="ex-equip">${(REF.exerciseEquipments || []).map((eq) => `<option value="${eq.id}">${esc(eq.label)}</option>`).join("")}</select>
              </div>
              <div class="field"><label>กริป / วิธีจับ (Grip)</label>
                <select id="ex-grip">${(REF.exerciseGrips || []).map((gr) => `<option value="${gr.id}">${esc(gr.label)}</option>`).join("")}</select>
              </div>
              <div class="field"><label>กล้ามเนื้อหลัก *</label>
                <select id="ex-primary">${REF.muscleGroups.map((m) => `<option value="${m.slug}">${esc(m.name)}</option>`).join("")}</select>
              </div>
              <div class="field"><label>ประเภท</label>
                <select id="ex-compound"><option value="true">Compound (หลายข้อต่อ)</option><option value="false">Isolation (เฉพาะจุด)</option></select>
              </div>
              <div class="field"><label>วิธีเล่น / โน้ต</label><input id="ex-inst" placeholder="ทิปการโฟกัส..." /></div>
              <div style="grid-column:1/-1;text-align:right"><button class="btn btn-primary btn-sm" type="submit">+ บันทึกท่า</button></div>
            </form>
          </div>` : ""}
          <div class="row" style="gap:8px">
            <input id="ex-search-input" value="${esc(ui.exSearch)}" placeholder="🔍 พิมพ์หาท่า ไทย/อังกฤษ/กริป/อุปกรณ์ เช่น MAG, จับหงาย, เชือก, แลนด์ไมน์, อกบน..." style="flex:2;min-width:220px" />
            <select id="ex-muscle-filter" style="flex:1;min-width:140px">
              <option value="all">กล้ามเนื้อย่อยทั้งหมด</option>
              ${REF.muscleGroups.map((m) => `<option value="${m.slug}" ${ui.exMuscle === m.slug ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
            </select>
            <select id="ex-equip-filter" style="flex:1;min-width:140px">
              <option value="all" ${ui.exEquip === "all" ? "selected" : ""}>ทุกอุปกรณ์ (${(REF.exerciseEquipments || []).length})</option>
              ${(REF.exerciseEquipments || []).map((eq) => `<option value="${eq.id}" ${ui.exEquip === eq.id ? "selected" : ""}>${esc(eq.label)}</option>`).join("")}
            </select>
            <select id="ex-grip-filter" style="flex:1;min-width:140px">
              <option value="all" ${ui.exGrip === "all" ? "selected" : ""}>ทุกกริป (All Grips)</option>
              ${(REF.exerciseGrips || []).map((gr) => `<option value="${gr.id}" ${ui.exGrip === gr.id ? "selected" : ""}>${esc(gr.label)}</option>`).join("")}
            </select>
          </div>
          <div class="row-between">
            <div class="card-sub" style="margin:0">แสดง <b>${exs.length}</b> จากทั้งหมด ${allExercises().length} ท่า</div>
            ${(ui.exSearch || ui.exGroup !== "all" || ui.exMuscle !== "all" || ui.exEquip !== "all" || ui.exGrip !== "all") ? `<button type="button" class="btn btn-ghost btn-sm" id="ex-clear-filters">ล้างตัวกรอง</button>` : ""}
          </div>
          ${exs.length === 0 ? `<div class="empty">ไม่พบท่าออกกำลังกายที่ตรงกับคำค้นหา ลองลบตัวกรองหรือกด "+ เพิ่มท่าเอง"</div>` : `
          <div class="grid grid-3">
            ${exs.map((ex) => {
              const pm = REF.muscleGroups.find((m) => m.slug === ex.primary)?.name || ex.primary;
              const secNames = (ex.secondary || []).map((slug) => REF.muscleGroups.find((m) => m.slug === slug)?.name || slug);
              const eqLabel = equipLabelOf(ex.equipment).split(" (")[0];
              const grLabel = ex.grip ? gripLabelOf(ex.grip) : "";
              return `<div class="card card-hover">
                <div class="row-between"><b>${esc(ex.name)}</b><span class="badge">${ex.isRef ? "อ้างอิง" : "สร้างเอง"}</span></div>
                ${ex.alt && ex.alt.length ? `<div style="font-size:11px;color:var(--muted);margin-top:2px">${esc(ex.alt.join(" · "))}</div>` : ""}
                <div class="row" style="margin:7px 0;gap:5px"><span class="badge badge-cooked">${esc(pm)}</span><span class="badge">${esc(eqLabel)}</span>${grLabel ? `<span class="badge badge-raw">✊ ${esc(grLabel)}</span>` : ""}<span class="badge">${ex.compound ? "Compound" : "Isolation"}</span></div>
                ${secNames.length ? `<div style="font-size:11px;color:var(--muted);margin-bottom:5px">กล้ามเนื้อรอง: ${esc(secNames.join(", "))}</div>` : ""}
                <div class="card-sub" style="margin:0">${esc(ex.instructions || "")}</div>
              </div>`;
            }).join("")}
          </div>`}
        </div>`;
    } else if (ui.workoutTab === "program" && ui.selectedProgramId) {
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      if (!prog) { ui.workoutTab = "hub"; return renderWorkout(); }
      const exs = allExercises();
      content = `
        <div class="stack">
          <div class="row-between">
            <h2 style="font-size:18px">โปรแกรม: ${esc(prog.name)}</h2>
            <button class="btn btn-outline btn-sm" id="back-workout-hub">← กลับหน้ารวมโปรแกรม</button>
          </div>
          <div class="card">
            <div class="card-title">เพิ่มวันซ้อม (Custom Training Day)</div>
            <form id="add-day-form" class="row" style="margin-top:8px">
              <input id="day-name" required placeholder="เช่น Push A, Upper, Legs" style="flex:1;min-width:200px" />
              <button class="btn btn-primary btn-sm" type="submit">+ เพิ่มวันซ้อม</button>
            </form>
          </div>
          ${prog.days.length === 0 ? `<div class="empty">ยังไม่มีวันซ้อมในโปรแกรมนี้</div>` : prog.days.map((day) => {
            const selectedGrp = ui.dayExGroupMap[day.id] || "all";
            const dayQuery = ui.dayExSearchMap[day.id] || "";
            const dayEquip = ui.dayExEquipMap[day.id] || "all";
            const dayGrip = ui.dayExGripMap[day.id] || "all";
            const matchedExs = filterExercises(exs, { query: dayQuery, groupId: selectedGrp, equip: dayEquip, grip: dayGrip });
            return `
            <div class="card stack" style="gap:10px">
              <div class="row-between">
                <b>${esc(day.name)}</b>
                <div class="row">
                  <button class="btn btn-primary btn-sm" data-start-day="${day.id}" data-prog-id="${prog.id}">▶ เริ่มซ้อมวันนี้</button>
                  <button class="btn btn-ghost btn-sm" data-del-day="${day.id}" style="color:var(--danger)">ลบวัน</button>
                </div>
              </div>
              <div class="stack" style="gap:8px;background:var(--surface-alt);padding:11px;border-radius:11px">
                <div class="row" style="gap:5px">
                  <span style="font-size:11px;color:var(--muted);font-weight:600">หมวดท่า:</span>
                  ${EXERCISE_GROUPS.map((g) => `<button type="button" class="btn btn-sm btn-pill ${selectedGrp === g.id ? "btn-primary" : "btn-outline"}" data-day-ex-group="${day.id}:${g.id}">${esc(g.short)}</button>`).join("")}
                </div>
                <div class="row" style="gap:6px">
                  <input id="day-ex-search-${day.id}" data-day-ex-search="${day.id}" value="${esc(dayQuery)}" placeholder="🔍 พิมพ์ค้นหาท่า เช่น จับหงาย, MAG, เคเบิล, อกบน, สควอท..." style="flex:2;min-width:180px" />
                  <select data-day-ex-equip="${day.id}" style="flex:1;min-width:120px">
                    <option value="all" ${dayEquip === "all" ? "selected" : ""}>ทุกอุปกรณ์</option>
                    ${(REF.exerciseEquipments || []).map((eq) => `<option value="${eq.id}" ${dayEquip === eq.id ? "selected" : ""}>${esc(eq.label)}</option>`).join("")}
                  </select>
                  <select data-day-ex-grip="${day.id}" style="flex:1;min-width:120px">
                    <option value="all" ${dayGrip === "all" ? "selected" : ""}>ทุกกริป</option>
                    ${(REF.exerciseGrips || []).map((gr) => `<option value="${gr.id}" ${dayGrip === gr.id ? "selected" : ""}>${esc(gr.label)}</option>`).join("")}
                  </select>
                </div>
                ${dayQuery.trim() ? `
                  <div class="stack" style="gap:5px">
                    <div style="font-size:11px;color:var(--muted)">พบ <b>${matchedExs.length}</b> ท่า — คลิกเพื่อเพิ่มเข้าวันซ้อมทันที หรือสร้างเป็นท่าใหม่ชื่อนี้ได้เลย:</div>
                    <div class="row" style="gap:5px;flex-wrap:wrap">
                      ${matchedExs.slice(0, 8).map((e) => `<button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-add-day-ex="${day.id}:${e.id}">+ ${esc(e.name)}${e.grip && e.grip !== "standard" ? ` (${esc(gripLabelOf(e.grip).split(" (")[0])})` : ""}</button>`).join("")}
                      <button type="button" class="btn btn-primary btn-sm btn-pill" data-quick-create-day-ex="${day.id}">✨ + เพิ่มท่าชื่อ "${esc(dayQuery.trim())}"</button>
                    </div>
                  </div>` : ""}
                <form class="add-day-ex-form grid grid-4" data-day-id="${day.id}" style="gap:8px;align-items:end">
                  <div class="field" style="grid-column:span 2"><label>เลือกท่าจากคลัง (${matchedExs.length} ท่าที่ตรงเงื่อนไข)</label>
                    <select name="exerciseId">${renderExerciseOptions(matchedExs, selectedGrp)}</select>
                  </div>
                  <div class="field"><label>จำนวนเซต</label><input type="number" name="sets" value="3" min="1" max="20" /></div>
                  <div class="field"><label>ช่วงครั้ง</label><input name="reps" value="8-12" /></div>
                  <button class="btn btn-outline btn-sm" type="submit" style="grid-column:1/-1" ${matchedExs.length === 0 ? "disabled" : ""}>+ เพิ่มท่าที่เลือกเข้าวันซ้อม</button>
                </form>
                <div style="border-top:1px dashed var(--border);padding-top:9px;margin-top:2px">
                  <form class="add-day-custom-ex-form grid grid-4" data-day-id="${day.id}" style="gap:8px;align-items:end">
                    <div class="field" style="grid-column:span 2"><label>✍️ หรือพิมพ์ชื่อท่าด้วยตัวเอง</label><input name="customName" required placeholder="เช่น เครื่องดันอกยิมบ้าน, ดึงหลังกริปพิเศษ..." /></div>
                    <div class="field"><label>กล้ามเนื้อหลัก</label>
                      <select name="primary">${REF.muscleGroups.map((m) => `<option value="${m.slug}" ${m.slug === defaultMuscleForGroup(selectedGrp) ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>
                    </div>
                    <div class="row" style="gap:6px">
                      <div class="field" style="flex:1"><label>เซต</label><input type="number" name="sets" value="3" min="1" max="20" /></div>
                      <div class="field" style="flex:1"><label>ครั้ง</label><input name="reps" value="8-12" /></div>
                    </div>
                    <button class="btn btn-primary btn-sm" type="submit" style="grid-column:1/-1">✍️ + เพิ่มท่าที่พิมพ์เองเข้าวันซ้อม</button>
                  </form>
                </div>
              </div>
              ${day.exercises.length === 0 ? `<div class="card-sub">ยังไม่มีท่าในวันนี้</div>` : `
                <div class="stack" style="gap:6px">
                  ${day.exercises.map((de, idx) => {
                    const ex = exs.find((e) => e.id === de.exerciseId);
                    const grp = ex ? exerciseGroupOf(ex) : null;
                    const eqShort = ex ? equipLabelOf(ex.equipment).split(" (")[0] : "";
                    const grShort = ex?.grip && ex.grip !== "standard" ? gripLabelOf(ex.grip).split(" (")[0] : "";
                    return `<div class="row-between" style="padding:6px 0;border-bottom:1px solid var(--border);font-size:13px">
                      <span><b>${idx + 1}. ${esc(ex?.name || "Exercise")}</b> ${grp ? `<span class="badge badge-raw">${esc(grp.short)}</span>` : ""} ${eqShort ? `<span class="badge">${esc(eqShort)}</span>` : ""} ${grShort ? `<span class="badge badge-cooked">✊ ${esc(grShort)}</span>` : ""} — ${de.targetSets} เซต × ${esc(de.targetReps)} ครั้ง</span>
                      <div class="row">
                        ${ex && !ex.isRef ? `<button class="btn btn-ghost btn-sm" data-rename-custom-ex="${ex.id}" title="แก้ไขชื่อท่าที่สร้างเอง">✏️</button>` : ""}
                        <button class="btn btn-ghost btn-sm" data-move-ex="${day.id}:${idx}:-1" ${idx === 0 ? "disabled" : ""}>↑</button>
                        <button class="btn btn-ghost btn-sm" data-move-ex="${day.id}:${idx}:1" ${idx === day.exercises.length - 1 ? "disabled" : ""}>↓</button>
                        <button class="btn btn-ghost btn-sm" data-rem-ex="${day.id}:${idx}" style="color:var(--danger)">ลบ</button>
                      </div>
                    </div>`;
                  }).join("")}
                </div>`}
            </div>`;
          }).join("")}
        </div>`;
    } else if (ui.workoutTab === "session" && ui.activeSessionId) {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      if (!sess) { ui.workoutTab = "hub"; return renderWorkout(); }
      const m = C.sessionMetrics(sess.sets);
      const exs = allExercises();
      const ro = sess.status === "completed";
      const sessMatchedExs = filterExercises(exs, {
        query: ui.sessionExSearch,
        groupId: ui.sessionExGroup,
        equip: ui.sessionExEquip,
        grip: ui.sessionExGrip
      });

      const groups = [];
      const gMap = new Map();
      for (const s of sess.sets) {
        if (!gMap.has(s.exerciseId)) {
          const g = { exerciseId: s.exerciseId, sets: [] };
          gMap.set(s.exerciseId, g);
          groups.push(g);
        }
        gMap.get(s.exerciseId).sets.push(s);
      }

      content = `
        <div class="stack">
          <div class="card row-between">
            <div>
              <div class="row">
                <b>${esc(sess.title)}</b>
                <span class="badge ${sess.status === "completed" ? "badge-cooked" : "badge-raw"}">${sess.status}</span>
              </div>
              <div class="card-sub" style="margin:4px 0 0">
                Working Volume: <b>${C.fmt(C.dispWeight(m.workingVolumeKg, wu), 0)} ${wu}</b> (${m.workingSets} เซต · ${m.workingReps} ครั้ง)
                ${m.warmupSets > 0 ? ` · Warm-up แยก: ${C.fmt(C.dispWeight(m.warmupVolumeKg, wu), 0)} ${wu}` : ""}
              </div>
            </div>
            <div class="row">
              <button class="btn btn-outline btn-sm" id="back-workout-hub">← กลับ</button>
              ${!ro ? `
                <button class="btn btn-outline btn-sm" id="toggle-pause-session">${sess.status === "paused" ? "▶ ซ้อมต่อ" : "⏸ พักชั่วคราว"}</button>
                <button class="btn btn-primary btn-sm" id="finish-session-btn">✓ จบการซ้อม</button>
              ` : `
                <button class="btn btn-outline btn-sm" id="reopen-session-btn">🔓 เปิดกลับมาแก้ไข</button>
                <button class="btn btn-ghost btn-sm" id="delete-session-btn" style="color:var(--danger)">ลบเซสชัน</button>
              `}
            </div>
          </div>

          ${groups.map((g) => {
            const ex = exs.find((e) => e.id === g.exerciseId);
            const eqShort = ex ? equipLabelOf(ex.equipment).split(" (")[0] : "";
            const grLabel = ex?.grip && ex.grip !== "standard" ? gripLabelOf(ex.grip) : "";
            const prevSess = state.sessions
              .filter((s) => s.status === "completed" && s.id !== sess.id && s.sets.some((st) => st.exerciseId === g.exerciseId && st.completed))
              .sort((a, b) => b.date.localeCompare(a.date))[0];
            const prevSets = prevSess ? prevSess.sets.filter((st) => st.exerciseId === g.exerciseId && st.completed) : [];
            return `
              <div class="card">
                <div class="row-between" style="margin-bottom:8px">
                  <div>
                    <div class="row" style="gap:6px">
                      <div class="card-title">${esc(ex?.name || "Exercise")}</div>
                      ${eqShort ? `<span class="badge">${esc(eqShort)}</span>` : ""}
                      ${grLabel ? `<span class="badge badge-raw">✊ ${esc(grLabel)}</span>` : ""}
                    </div>
                    ${prevSets.length ? `<div class="card-sub" style="margin:2px 0 0">ครั้งก่อน (${prevSess.date}): ${prevSets.map((ps) => `${C.fmt(C.dispWeight(ps.weightKg, wu), 1)}${wu}×${ps.reps}`).join(", ")}</div>` : ""}
                  </div>
                  ${!ro && prevSets.length ? `<button class="btn btn-outline btn-sm" data-copy-prev="${g.exerciseId}">📋 คัดลอกค่าครั้งก่อน</button>` : ""}
                </div>
                <div class="table-wrap">
                  <div style="min-width:520px">
                    <div class="set-row" style="border:none;font-size:11px;color:var(--muted);font-weight:700;padding:0 6px">
                      <span>#</span><span>ประเภท</span><span>น้ำหนัก (${wu})</span><span>ครั้ง (Reps)</span><span>RIR</span><span>สถานะ</span><span></span>
                    </div>
                    ${g.sets.map((s, idx) => {
                      const shownW = C.dispWeight(s.weightKg, wu);
                      return `
                        <div class="set-row ${s.completed ? "done" : ""}">
                          <span style="font-size:12px;font-weight:700">${idx + 1}</span>
                          <select data-set-field="${s.id}:setType" ${ro ? "disabled" : ""}>
                            <option value="working" ${s.setType === "working" ? "selected" : ""}>Working</option>
                            <option value="warmup" ${s.setType === "warmup" ? "selected" : ""}>Warm-up</option>
                            <option value="drop" ${s.setType === "drop" ? "selected" : ""}>Drop</option>
                            <option value="failure" ${s.setType === "failure" ? "selected" : ""}>Failure</option>
                          </select>
                          <input type="number" step="0.5" min="0" placeholder="0" value="${shownW != null ? Number(shownW.toFixed(2)) : ""}" data-set-field="${s.id}:weight" ${ro ? "disabled" : ""} />
                          <input type="number" min="0" placeholder="0" value="${s.reps ?? ""}" data-set-field="${s.id}:reps" ${ro ? "disabled" : ""} />
                          <input type="number" step="0.5" min="0" max="10" placeholder="2" value="${s.rir ?? ""}" data-set-field="${s.id}:rir" ${ro ? "disabled" : ""} />
                          <button class="btn btn-sm ${s.completed ? "btn-primary" : "btn-outline"}" data-toggle-set="${s.id}" ${ro ? "disabled" : ""}>${s.completed ? "✓ เสร็จ" : "บันทึก"}</button>
                          ${!ro ? `<button class="btn btn-ghost btn-sm" data-del-set="${s.id}" style="color:var(--danger)">×</button>` : "<span></span>"}
                        </div>`;
                    }).join("")}
                  </div>
                </div>
                ${!ro ? `<button class="btn btn-ghost btn-sm" data-add-set="${g.exerciseId}" style="margin-top:4px">+ เพิ่มเซต</button>` : ""}
              </div>`;
          }).join("")}

          ${!ro ? `
            <div class="card stack" style="gap:9px">
              <div class="card-title">➕ ค้นหาและเพิ่มท่าเข้าเซสชันนี้ (${sessMatchedExs.length} ท่า)</div>
              <div class="row" style="gap:5px">
                <span style="font-size:11px;color:var(--muted);font-weight:600">หมวดท่า:</span>
                ${EXERCISE_GROUPS.map((g) => `<button type="button" class="btn btn-sm btn-pill ${ui.sessionExGroup === g.id ? "btn-primary" : "btn-outline"}" data-sess-ex-group="${g.id}">${esc(g.short)}</button>`).join("")}
              </div>
              <div class="row" style="gap:6px">
                <input id="session-ex-search" value="${esc(ui.sessionExSearch)}" placeholder="🔍 พิมพ์ค้นหาท่า ไทย/อังกฤษ/กริป/อุปกรณ์ เช่น MAG, จับหงาย, เชือก, อกบน..." style="flex:2;min-width:190px" />
                <select id="session-ex-equip" style="flex:1;min-width:120px">
                  <option value="all" ${ui.sessionExEquip === "all" ? "selected" : ""}>ทุกอุปกรณ์</option>
                  ${(REF.exerciseEquipments || []).map((eq) => `<option value="${eq.id}" ${ui.sessionExEquip === eq.id ? "selected" : ""}>${esc(eq.label)}</option>`).join("")}
                </select>
                <select id="session-ex-grip" style="flex:1;min-width:120px">
                  <option value="all" ${ui.sessionExGrip === "all" ? "selected" : ""}>ทุกกริป</option>
                  ${(REF.exerciseGrips || []).map((gr) => `<option value="${gr.id}" ${ui.sessionExGrip === gr.id ? "selected" : ""}>${esc(gr.label)}</option>`).join("")}
                </select>
              </div>
              ${ui.sessionExSearch.trim() ? `
                <div class="stack" style="gap:5px">
                  <div style="font-size:11px;color:var(--muted)">ผลการค้นหาด่วน (คลิกเพื่อเพิ่มเข้าเซสชันทันที หรือสร้างเป็นท่าใหม่):</div>
                  <div class="row" style="gap:5px;flex-wrap:wrap">
                    ${sessMatchedExs.slice(0, 8).map((e) => `<button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-add-sess-ex="${e.id}">+ ${esc(e.name)}${e.grip && e.grip !== "standard" ? ` (${esc(gripLabelOf(e.grip).split(" (")[0])})` : ""}</button>`).join("")}
                    <button type="button" class="btn btn-primary btn-sm btn-pill" id="quick-create-sess-ex">✨ + เพิ่มท่าชื่อ "${esc(ui.sessionExSearch.trim())}"</button>
                  </div>
                </div>` : ""}
              <div class="row">
                <select id="session-add-ex-select" style="flex:1">${renderExerciseOptions(sessMatchedExs, ui.sessionExGroup)}</select>
                <button class="btn btn-primary btn-sm" id="session-add-ex-btn" ${sessMatchedExs.length === 0 ? "disabled" : ""}>+ เพิ่มท่าเข้าเซสชัน</button>
              </div>
              <div style="border-top:1px dashed var(--border);padding-top:9px;margin-top:2px">
                <form id="session-custom-ex-form" class="row" style="gap:6px;align-items:end">
                  <div class="field" style="flex:2;min-width:180px"><label>✍️ หรือพิมพ์ชื่อท่าด้วยตัวเองเข้าเซสชัน</label><input id="session-custom-ex-name" required placeholder="พิมพ์ชื่อท่าเองเพื่อเล่นทันที..." /></div>
                  <div class="field" style="flex:1;min-width:130px"><label>กล้ามเนื้อหลัก</label>
                    <select id="session-custom-ex-primary">${REF.muscleGroups.map((m) => `<option value="${m.slug}" ${m.slug === defaultMuscleForGroup(ui.sessionExGroup) ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>
                  </div>
                  <button class="btn btn-primary btn-sm" type="submit">✍️ + เพิ่มท่าที่พิมพ์เอง</button>
                </form>
              </div>
            </div>` : ""}
        </div>`;
    } else {
      const recentDone = state.sessions.filter((s) => s.status === "completed").slice().reverse().slice(0, 10);
      content = `
        <div class="stack">
          ${unfinished ? `
            <div class="alert alert-success row-between">
              <span>มีเซสชันที่ยังซ้อมไม่จบ: <b>${esc(unfinished.title)}</b> (${unfinished.date})</span>
              <button class="btn btn-primary btn-sm" data-open-session="${unfinished.id}">▶ ซ้อมต่อ</button>
            </div>` : ""}

          <div class="card">
            <div class="row-between">
              <div class="card-title">สร้างโปรแกรมฝึกใหม่ (PPL / Upper-Lower / Full Body / Custom)</div>
              <button class="btn btn-outline btn-sm" id="quick-blank-workout">▶ เริ่มซ้อมแบบอิสระทันที</button>
            </div>
            <form id="create-program-form" class="row" style="margin-top:10px">
              <input id="prog-name" required placeholder="ชื่อโปรแกรม เช่น Upper / Lower 4 วัน" style="flex:2;min-width:200px" />
              <input id="prog-split" placeholder="รูปแบบ Split (ไม่บังคับ)" style="flex:1;min-width:140px" />
              <button class="btn btn-primary btn-sm" type="submit">+ สร้างโปรแกรม</button>
            </form>
          </div>

          ${state.programs.length === 0 ? `<div class="empty">ยังไม่มีโปรแกรมฝึก สร้างโปรแกรมด้านบนหรือกด "เริ่มซ้อมแบบอิสระทันที"</div>` : `
            <div class="grid grid-2">
              ${state.programs.map((p) => `
                <div class="card card-hover stack" style="gap:10px">
                  <div class="row-between">
                    <div>
                      <b>${esc(p.name)}</b> ${p.isActive ? `<span class="badge badge-cooked">Active</span>` : ""}
                      <div class="card-sub" style="margin:0">${esc(p.split || "Custom")} · ${p.days.length} วันซ้อม</div>
                    </div>
                    <div class="row">
                      ${!p.isActive ? `<button class="btn btn-ghost btn-sm" data-activate-prog="${p.id}">ตั้งเป็นหลัก</button>` : ""}
                      <button class="btn btn-outline btn-sm" data-dup-prog="${p.id}">คัดลอก</button>
                      <button class="btn btn-outline btn-sm" data-edit-prog="${p.id}">จัดการวัน/ท่า</button>
                      <button class="btn btn-ghost btn-sm" data-del-prog="${p.id}" style="color:var(--danger)">ลบ</button>
                    </div>
                  </div>
                  <div class="row">
                    ${p.days.map((d) => `<button class="btn btn-outline btn-sm" data-start-day="${d.id}" data-prog-id="${p.id}">▶ ${esc(d.name)}</button>`).join("")}
                  </div>
                </div>`).join("")}
            </div>`}

          <div class="card">
            <div class="card-title">ประวัติการซ้อมล่าสุด</div>
            ${recentDone.length === 0 ? `<div class="card-sub">ยังไม่มีประวัติการซ้อมที่เสร็จสมบูรณ์</div>` : `
              <div class="table-wrap"><table>
                <thead><tr><th>วันที่</th><th>เซสชัน</th><th class="text-right">Working Sets</th><th class="text-right">Working Volume</th><th></th></tr></thead>
                <tbody>${recentDone.map((s) => {
                  const m = C.sessionMetrics(s.sets);
                  return `<tr>
                    <td>${s.date}</td>
                    <td><b>${esc(s.title)}</b></td>
                    <td class="text-right">${m.workingSets}</td>
                    <td class="text-right"><b>${C.fmt(C.dispWeight(m.workingVolumeKg, wu), 0)} ${wu}</b></td>
                    <td class="text-right"><button class="btn btn-ghost btn-sm" data-open-session="${s.id}">ดูรายละเอียด</button></td>
                  </tr>`;
                }).join("")}</tbody>
              </table></div>`}
          </div>
        </div>`;
    }

    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">การออกกำลังกาย (Workout)</h1>
            <p class="page-sub">สร้างโปรแกรม บันทึกเซต จับเวลาพักพร้อมเสียงเตือน คำนวณแผ่นบาร์เบล &amp; 1RM</p>
          </div>
        </div>
        <div class="tabs">
          <button class="tab-btn ${ui.workoutTab === "hub" || ui.workoutTab === "program" ? "active" : ""}" data-wtab="hub">โปรแกรม &amp; ประวัติ</button>
          <button class="tab-btn ${ui.workoutTab === "exercises" ? "active" : ""}" data-wtab="exercises">คลังท่า (${allExercises().length})</button>
          <button class="tab-btn ${ui.workoutTab === "tools" ? "active" : ""}" data-wtab="tools">🧮 คำนวณ 1RM &amp; แผ่นบาร์เบล</button>
          ${unfinished ? `<button class="tab-btn ${ui.workoutTab === "session" ? "active" : ""}" data-open-session="${unfinished.id}">▶ เซสชันที่กำลังซ้อม</button>` : ""}
        </div>
        ${content}
      </div>`;
  }

  // =========================================================================
  // MODULE C: NUTRITION (Personal Food DB + Smart Logging + Saved Meals + Analytics)
  // =========================================================================
  function getPickedPreview(foods) {
    const [kind, id] = ui.pickedItemKey.split(":");
    const qty = Number(ui.diaryQty) || 0;
    if (qty <= 0) return null;
    try {
      if (kind === "food") {
        const food = foods.find((f) => f.id === id);
        if (!food) return null;
        const scaled = C.scaleFood(food, qty, ui.diaryUnit);
        const pairFood = food.pairId ? foods.find((x) => x.id === food.pairId) : null;
        return {
          kind: "food",
          food,
          pairFood,
          name: food.name,
          state: food.state,
          servingUnit: food.servingUnit,
          gramsPerServing: food.gramsPerServing,
          needsNutritionData: !!food.needsNutritionData,
          nutrients: scaled.nutrients
        };
      } else {
        const rec = state.recipes.find((r) => r.id === id);
        if (!rec) return null;
        const calc = C.calcRecipe(
          rec.ingredients.map((i) => ({ food: foods.find((f) => f.id === i.foodId), quantity: i.qty, unit: i.unit })).filter((x) => x.food),
          rec.servings,
          rec.finalCookedWeightG
        );
        const base = ui.diaryUnit === "g" ? calc.per100g : calc.perServing;
        if (!base) return null;
        const mult = ui.diaryUnit === "g" ? qty / 100 : qty;
        const n = {};
        for (const k of Object.keys(base)) n[k] = base[k] == null ? null : base[k] * mult;
        return { kind: "recipe", recipe: rec, name: rec.name, state: "homemade", servingUnit: "serving", gramsPerServing: null, needsNutritionData: false, nutrients: n };
      }
    } catch {
      return null;
    }
  }

  function renderNutrition() {
    const foods = allFoods();
    const needsDataCount = foods.filter((f) => foodQualityInfo(f).missing).length;
    const favFoods = foods.filter((f) => isFavFood(f.id));
    const activeTab = ui.nutritionTab;
    let content = "";

    if (activeTab === "foods") {
      // TAB 2: PERSONAL FOOD DATABASE
      const q = ui.foodSearch.trim().toLowerCase();
      const filteredFoods = foods.filter((f) => {
        const mQ = !q || f.name.toLowerCase().includes(q) || (f.brand || "").toLowerCase().includes(q) || (f.cat || "").toLowerCase().includes(q);
        const mC = ui.foodCat === "all" || normalizeFoodCategory(f.cat) === ui.foodCat;
        const mS = ui.foodStateFilter === "all" || f.state === ui.foodStateFilter;
        const mN = !ui.foodNeedsDataOnly || foodQualityInfo(f).missing;
        return mQ && mC && mS && mN;
      });
      const editFood = ui.editingFoodId ? foods.find((x) => x.id === ui.editingFoodId) : null;
      const foodFormOpen = ui.showAddFoodForm || !!editFood;

      content = `
        <div class="stack">
          <div class="row">
            <input id="food-db-search" value="${esc(ui.foodSearch)}" placeholder="🔍 ค้นหาชื่อไทย/อังกฤษ/แบรนด์ เช่น Soy Protein, ROZA, อกไก่ดิบ, ปลานิล..." style="flex:2;min-width:200px" />
            <select id="food-db-cat" style="flex:1;min-width:150px">${REF.foodCategories.map((c) => `<option value="${c.id}" ${ui.foodCat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
            <select id="food-db-state" style="flex:1;min-width:120px">
              <option value="all" ${ui.foodStateFilter === "all" ? "selected" : ""}>ทุกสถานะ</option>
              <option value="raw" ${ui.foodStateFilter === "raw" ? "selected" : ""}>ดิบ (RAW)</option>
              <option value="cooked" ${ui.foodStateFilter === "cooked" ? "selected" : ""}>สุก (COOKED)</option>
              <option value="packaged" ${ui.foodStateFilter === "packaged" ? "selected" : ""}>บรรจุภัณฑ์</option>
              <option value="restaurant" ${ui.foodStateFilter === "restaurant" ? "selected" : ""}>ร้านอาหาร</option>
            </select>
            <button class="btn btn-sm ${ui.foodNeedsDataOnly ? "btn-primary" : "btn-outline"}" id="food-needs-data-toggle">⚠️ รอฉลาก (${needsDataCount})</button>
            <button type="button" class="btn btn-primary btn-sm" id="toggle-add-food-btn">${foodFormOpen ? "ปิดฟอร์ม" : "+ เพิ่มอาหารเอง"}</button>
          </div>

          ${foodFormOpen ? `
          <div class="card">
            <div class="row-between">
              <div>
                <div class="card-title">${editFood ? `✏️ แก้ไขข้อมูลอาหาร: ${esc(editFood.name)}` : "➕ เพิ่มรายการอาหารใหม่ (Personal Food Database)"}</div>
                <div class="card-sub">กรอกตามฉลากผลิตภัณฑ์หรือค่าชั่งตวงจริง · ช่องที่ไม่ทราบค่าให้เว้นว่างไว้ (เก็บเป็น N/A ไม่แปลงเป็น 0) · การแก้ไขไม่กระทบประวัติเก่า</div>
              </div>
              <div class="row">
                ${editFood?.isOverridden ? `<button class="btn btn-outline btn-sm" id="reset-food-override-btn" data-food-id="${editFood.id}">รีเซ็ตค่าเริ่มต้น</button>` : ""}
                <button class="btn btn-ghost btn-sm" id="cancel-edit-food-btn">${editFood ? "ยกเลิกการแก้ไข" : "ปิด"}</button>
              </div>
            </div>
            <form id="add-food-form" class="grid grid-4" style="gap:10px">
              <div class="field" style="grid-column:span 2"><label>ชื่ออาหาร (ไทย/อังกฤษ) *</label><input id="fd-name" required value="${esc(editFood?.name || "")}" placeholder="เช่น อกไก่เซเว่น / ปลากระป๋องโรซ่า" /></div>
              <div class="field"><label>ยี่ห้อ / ร้านค้า</label><input id="fd-brand" value="${esc(editFood?.brand || "")}" placeholder="เช่น ROZA, CP, 7-Eleven" /></div>
              <div class="field"><label>หมวดหมู่ (10 หมวด) *</label>
                <select id="fd-cat">${REF.foodCategories.filter((c) => c.id !== "all").map((c) => `<option value="${c.id}" ${(editFood?.cat || "custom") === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
              </div>
              <div class="field"><label>สถานะอาหาร *</label>
                <select id="fd-state">
                  ${[["raw", "ดิบ (RAW)"], ["cooked", "สุก (COOKED)"], ["packaged", "บรรจุภัณฑ์/ฉลาก (PACKAGED)"], ["restaurant", "ร้านอาหาร (RESTAURANT)"], ["homemade", "ทำเอง (HOMEMADE)"]].map(([v, l]) =>
                    `<option value="${v}" ${(editFood?.state || "packaged") === v ? "selected" : ""}>${l}</option>`
                  ).join("")}
                </select>
              </div>
              <div class="field"><label>แหล่งที่มาของข้อมูล *</label>
                <select id="fd-source">${REF.foodSources.map((s) => `<option value="${s.id}" ${(editFood?.source || "manufacturer_label") === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>
              </div>
              <div class="field"><label>ขนาดต่อ 1 หน่วย *</label><input type="number" step="any" id="fd-size" value="${editFood?.servingSize ?? 100}" required /></div>
              <div class="field"><label>หน่วยบริโภค *</label><input id="fd-unit" value="${esc(editFood?.servingUnit || "g")}" required placeholder="g, scoop, กระป๋อง, ฟอง" /></div>
              <div class="field"><label>น้ำหนักกรัมต่อหน่วย (ถ้าไม่ใช่ g)</label><input type="number" step="any" id="fd-gps" value="${editFood?.gramsPerServing ?? ""}" placeholder="เช่น 20, 155" /></div>
              <div class="field"><label>แคลอรี่ (kcal)</label><input type="number" step="any" id="fd-cal" value="${editFood?.calories ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div class="field"><label>โปรตีน (g)</label><input type="number" step="any" id="fd-pro" value="${editFood?.protein ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div class="field"><label>คาร์บ (g)</label><input type="number" step="any" id="fd-carb" value="${editFood?.carbs ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div class="field"><label>ไขมัน (g)</label><input type="number" step="any" id="fd-fat" value="${editFood?.fat ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div class="field"><label>ใยอาหาร (g)</label><input type="number" step="any" id="fd-fib" value="${editFood?.fiber ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div class="field"><label>น้ำตาล (g)</label><input type="number" step="any" id="fd-sug" value="${editFood?.sugar ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div class="field"><label>โซเดียม (mg)</label><input type="number" step="any" id="fd-sod" value="${editFood?.sodium ?? ""}" placeholder="ว่าง = N/A" /></div>
              <div style="grid-column:1/-1;text-align:right">
                <button class="btn btn-primary btn-sm" type="submit">${editFood ? "💾 บันทึกการแก้ไขอาหาร" : "+ เพิ่มเข้าคลังอาหาร"}</button>
              </div>
            </form>
          </div>` : ""}

          <div class="card table-wrap">
            <div class="card-sub" style="margin-bottom:8px">แสดง <b>${filteredFoods.length}</b> จากทั้งหมด ${foods.length} รายการ</div>
            <table>
              <thead><tr><th>⭐</th><th>ชื่ออาหาร / แบรนด์</th><th>สถานะ</th><th>หน่วย</th><th class="text-right">kcal</th><th class="text-right">P</th><th class="text-right">C</th><th class="text-right">F</th><th>คุณภาพข้อมูล</th><th class="text-right">จัดการ</th></tr></thead>
              <tbody>${filteredFoods.map((f) => {
                const qInfo = foodQualityInfo(f);
                return `<tr>
                  <td><button class="btn btn-ghost btn-sm" data-toggle-fav="${f.id}" style="padding:2px 5px;font-size:15px">${isFavFood(f.id) ? "⭐" : "☆"}</button></td>
                  <td>
                    <b>${esc(f.name)}</b>
                    ${f.brand ? `<div style="font-size:11px;color:var(--muted)">${esc(f.brand)}</div>` : ""}
                    ${f.updatedAt ? `<div style="font-size:10px;color:var(--muted)">อัปเดต: ${f.updatedAt.slice(0, 10)}</div>` : ""}
                  </td>
                  <td><span class="badge ${f.state === "raw" ? "badge-raw" : f.state === "cooked" ? "badge-cooked" : f.state === "restaurant" ? "badge-warn" : ""}">${f.state.toUpperCase()}</span></td>
                  <td>${f.servingSize} ${esc(f.servingUnit)}${f.servingUnit !== "g" && f.gramsPerServing ? ` (${f.gramsPerServing}g)` : ""}</td>
                  <td class="text-right"><b>${C.fmt(f.calories, 0, "N/A")}</b></td>
                  <td class="text-right">${C.fmt(f.protein, 1, "N/A")}</td>
                  <td class="text-right">${C.fmt(f.carbs, 1, "N/A")}</td>
                  <td class="text-right">${C.fmt(f.fat, 1, "N/A")}</td>
                  <td><span class="badge ${qInfo.cls}">${qInfo.label}</span></td>
                  <td class="text-right" style="white-space:nowrap">
                    <button class="btn btn-outline btn-sm" data-jump-log="${f.id}" title="เลือกไปบันทึกใน Food Log">+ Log</button>
                    <button class="btn btn-ghost btn-sm" data-edit-food="${f.id}" title="แก้ไขค่าโภชนาการ">✏️</button>
                    ${!f.isRef ? `<button class="btn btn-ghost btn-sm" data-del-custom-food="${f.id}" style="color:var(--danger)">ลบ</button>` : ""}
                  </td>
                </tr>`;
              }).join("")}</tbody>
            </table>
          </div>
        </div>`;
    } else if (activeTab === "favorites") {
      // TAB 3: FAVORITES & FREQUENTLY USED FOODS
      const freqList = getFrequentFoods(foods, 8);
      content = `
        <div class="stack">
          <div class="card row-between">
            <div>
              <div class="card-title" style="margin:0">⚡ Quick Add จากรายการโปรด &amp; อาหารที่กินประจำ</div>
              <div class="card-sub" style="margin:2px 0 0">เลือกมื้อและวันที่ปลายทาง จากนั้นกดเพิ่มได้ทันทีใน 1 คลิก</div>
            </div>
            <div class="row">
              <input type="date" id="nutr-date-picker" value="${ui.selectedDate}" style="width:150px" />
              <select id="fav-quick-meal" style="width:185px">${state.meals.map((m) => `<option value="${esc(m)}" ${ui.favQuickMeal === m ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
            </div>
          </div>

          <div class="card stack">
            <div class="card-title">⭐ รายการโปรดของคุณ (${favFoods.length})</div>
            ${favFoods.length === 0 ? `<div class="empty">ยังไม่มีรายการโปรด กดดาว ☆ ที่อาหารในหน้า Food Database หรือ Food Log เพื่อปักหมุดไว้ที่นี่</div>` : `
              <div class="grid grid-2">
                ${favFoods.map((f) => {
                  const qInfo = foodQualityInfo(f);
                  const defQty = f.id === "fd_soy_pro" ? 2 : f.servingUnit === "g" ? 150 : 1;
                  const defUnit = f.servingUnit === "g" ? "g" : "serving";
                  return `<div class="card card-hover" style="padding:14px">
                    <div class="row-between">
                      <div>
                        <b>${esc(f.name)}</b>
                        <div class="row" style="margin-top:4px;gap:5px">
                          <span class="badge ${f.state === "raw" ? "badge-raw" : f.state === "cooked" ? "badge-cooked" : ""}">${f.state.toUpperCase()}</span>
                          <span class="badge ${qInfo.cls}">${qInfo.label}</span>
                        </div>
                      </div>
                      <button class="btn btn-ghost btn-sm" data-toggle-fav="${f.id}" title="นำออกจากรายการโปรด">⭐</button>
                    </div>
                    <div class="card-sub" style="margin:8px 0">
                      ${f.servingSize} ${esc(f.servingUnit)}: <b>${C.fmt(f.calories, 0, "N/A")} kcal</b> · P ${C.fmt(f.protein, 1, "N/A")}g · C ${C.fmt(f.carbs, 1, "N/A")}g · F ${C.fmt(f.fat, 1, "N/A")}g
                    </div>
                    <div class="row">
                      <input type="number" step="any" min="0.1" value="${defQty}" id="fav-qty-${f.id}" style="width:82px" />
                      <span style="font-size:12px;color:var(--muted)">${defUnit === "g" ? "g" : esc(f.servingUnit)}</span>
                      <button class="btn btn-primary btn-sm" style="margin-left:auto" data-fav-quick-add="${f.id}:${defUnit}">+ เพิ่มเข้ามื้อ</button>
                    </div>
                  </div>`;
                }).join("")}
              </div>`}
          </div>

          <div class="card stack">
            <div class="card-title">🔥 อาหารที่คุณบันทึกบ่อยที่สุด (Frequently Used)</div>
            ${freqList.length === 0 ? `<div class="card-sub" style="margin:0">เมื่อเริ่มบันทึกอาหารประจำวัน ระบบจะจัดอันดับอาหารที่กินบ่อยให้ที่นี่อัตโนมัติ</div>` : `
              <div class="grid grid-2">
                ${freqList.map(({ food: f, count }) => `
                  <div class="row-between" style="padding:10px 12px;border:1px solid var(--border);border-radius:10px">
                    <div>
                      <b>${esc(f.name)}</b> <span class="badge">${count} ครั้ง</span>
                      <div class="card-sub" style="margin:0">${C.fmt(f.calories, 0, "N/A")} kcal · P ${C.fmt(f.protein, 1, "N/A")}g / ${f.servingSize} ${esc(f.servingUnit)}</div>
                    </div>
                    <button class="btn btn-outline btn-sm" data-jump-log="${f.id}">+ Log</button>
                  </div>`).join("")}
              </div>`}
          </div>
        </div>`;
    } else if (activeTab === "recipes") {
      // TAB 4: SAVED MEALS & RECIPES
      const draftServings = Number(ui.recDraftServings) || 1;
      const draftCookedW = Number(ui.recDraftCookedW) || null;
      const validDraftIngs = ui.draftRecipeIngs
        .map((i) => ({ food: foods.find((f) => f.id === i.foodId), quantity: i.qty, unit: i.unit }))
        .filter((x) => x.food);
      const preview = validDraftIngs.length ? C.calcRecipe(validDraftIngs, draftServings, draftCookedW) : null;

      content = `
        <div class="stack">
          <div class="card stack" style="gap:10px">
            <div class="row-between">
              <div>
                <div class="card-title">⚡ เมนูประจำที่กินซ้ำได้ — เพิ่มจากเทมเพลตใน 1 คลิก</div>
                <div class="card-sub" style="margin:0">คำนวณจากวัตถุดิบจริงใน Food Database แยกดิบ/สุกถูกต้อง และปรับ Serving ได้</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="toggle-recipe-builder-btn">${ui.showRecipeBuilder ? "ปิดตัวสร้างสูตร" : "+ สร้างสูตรอาหารเอง"}</button>
            </div>
            <div class="row" style="gap:8px">
              ${REF.starterRecipes.map((sr, idx) => `<button class="btn btn-outline btn-sm btn-pill" data-add-starter-rec="${idx}">+ ${esc(sr.name.split(" (")[0])}</button>`).join("")}
            </div>
          </div>

          ${ui.showRecipeBuilder ? `
          <div class="card stack">
            <div>
              <div class="card-title">🍲 สร้างเมนูอาหาร / สูตรอาหารใหม่ (Recipe Builder)</div>
              <div class="card-sub">เลือกวัตถุดิบหลายรายการ กำหนดปริมาณดิบ/สุก และปรับจำนวนเสิร์ฟได้ตามต้องการ</div>
            </div>
            <div class="grid grid-3">
              <div class="field"><label>ชื่อเมนู / สูตรอาหาร *</label><input id="rec-name" value="${esc(ui.recDraftName)}" placeholder="เช่น Chicken Rice / ข้าวกล่องสันในไก่" /></div>
              <div class="field"><label>จำนวนเสิร์ฟ *</label><input type="number" id="rec-servings" value="${draftServings}" min="0.5" step="0.5" /></div>
              <div class="field"><label>น้ำหนักสุกรวมหลังทำเสร็จ (g, ไม่บังคับ)</label><input type="number" id="rec-cooked-w" value="${esc(ui.recDraftCookedW)}" placeholder="เช่น 550" /></div>
            </div>
            <div class="row" style="background:var(--surface-alt);padding:10px;border-radius:10px">
              <select id="rec-ing-food" style="flex:3;min-width:200px">${foods.filter((f) => !foodQualityInfo(f).missing).map((f) => `<option value="${f.id}">${esc(f.name)} [${f.state.toUpperCase()}]</option>`).join("")}</select>
              <input type="number" step="any" id="rec-ing-qty" value="150" style="width:90px" />
              <select id="rec-ing-unit" style="width:110px"><option value="g">g</option><option value="serving">serving</option></select>
              <button class="btn btn-outline btn-sm" id="rec-add-ing-btn">+ ใส่วัตถุดิบ</button>
            </div>
            ${ui.draftRecipeIngs.length ? `
              <div class="stack" style="gap:6px;font-size:12.5px">
                ${ui.draftRecipeIngs.map((ing, i) => {
                  const f = foods.find((x) => x.id === ing.foodId);
                  return `<div class="row-between"><span>${esc(f?.name)} <span class="badge ${f?.state === "raw" ? "badge-raw" : "badge-cooked"}">${(f?.state || "").toUpperCase()}</span> — <b>${ing.qty} ${ing.unit === "serving" ? esc(f?.servingUnit || "serving") : ing.unit}</b></span><button class="btn btn-ghost btn-sm" data-rem-ing="${i}" style="color:var(--danger)">ลบ</button></div>`;
                }).join("")}
              </div>
              <div class="alert alert-success">
                <b>รวมทั้งสูตร:</b> ${C.fmt(preview.total.calories, 0, "N/A")} kcal · P ${C.fmt(preview.total.protein, 1, "N/A")}g · C ${C.fmt(preview.total.carbs, 1, "N/A")}g · F ${C.fmt(preview.total.fat, 1, "N/A")}g
                <br/><b>ต่อ 1 เสิร์ฟ:</b> ${C.fmt(preview.perServing.calories, 0, "N/A")} kcal · P ${C.fmt(preview.perServing.protein, 1, "N/A")}g · C ${C.fmt(preview.perServing.carbs, 1, "N/A")}g · F ${C.fmt(preview.perServing.fat, 1, "N/A")}g
                ${preview.rawWeightG ? ` · น้ำหนักวัตถุดิบรวม ${C.fmt(preview.rawWeightG, 0)}g` : ""}
              </div>
              <div style="text-align:right"><button class="btn btn-primary btn-sm" id="save-recipe-btn">💾 บันทึกเป็น Saved Meal</button></div>
            ` : `<div class="card-sub">เพิ่มวัตถุดิบอย่างน้อย 1 รายการเพื่อดูสรุปสารอาหารรวมและต่อเสิร์ฟ</div>`}
          </div>` : ""}

          <div class="row-between">
            <div class="card-title" style="margin:0">เมนูที่บันทึกไว้ (${state.recipes.length})</div>
            <div class="row">
              <span style="font-size:12px;color:var(--muted)">เพิ่มลงมื้อ:</span>
              <select id="rec-log-meal" style="width:185px">${state.meals.map((m) => `<option value="${esc(m)}" ${ui.recipeLogMeal === m ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
            </div>
          </div>

          <div class="grid grid-2">
            ${state.recipes.length === 0 ? `<div class="empty" style="grid-column:1/-1">ยังไม่มีเมนูที่บันทึกไว้ — กดปุ่มเทมเพลตด้านบนหรือสร้างเมนูของคุณเองได้เลย</div>` : state.recipes.map((r) => {
              const calc = C.calcRecipe(
                r.ingredients.map((i) => ({ food: foods.find((f) => f.id === i.foodId), quantity: i.qty, unit: i.unit })).filter((x) => x.food),
                r.servings,
                r.finalCookedWeightG
              );
              const logSrv = ui.recipeServingsMap[r.id] ?? 1;
              const scaledCal = calc.perServing.calories != null ? calc.perServing.calories * logSrv : null;
              const scaledPro = calc.perServing.protein != null ? calc.perServing.protein * logSrv : null;
              const scaledCarb = calc.perServing.carbs != null ? calc.perServing.carbs * logSrv : null;
              const scaledFat = calc.perServing.fat != null ? calc.perServing.fat * logSrv : null;
              return `<div class="card card-hover stack" style="gap:10px">
                <div class="row-between">
                  <div>
                    <b>🍲 ${esc(r.name)}</b>
                    <div class="card-sub" style="margin:0">${r.servings} เสิร์ฟ/สูตร ${r.finalCookedWeightG ? `· น้ำหนักสุกรวม ${r.finalCookedWeightG}g` : ""}</div>
                  </div>
                  <button class="btn btn-ghost btn-sm" data-del-recipe="${r.id}" style="color:var(--danger)">ลบ</button>
                </div>
                <div style="font-size:11.5px;color:var(--muted)">
                  ${r.ingredients.map((i) => {
                    const f = foods.find((x) => x.id === i.foodId);
                    return `• ${esc(f?.name || "Unknown")} (${i.qty} ${i.unit === "serving" ? esc(f?.servingUnit || "serving") : i.unit})`;
                  }).join("<br/>")}
                </div>
                <div style="background:var(--surface-alt);padding:10px;border-radius:10px;font-size:12.5px">
                  <div><b>${logSrv} เสิร์ฟ = ${C.fmt(scaledCal, 0, "N/A")} kcal</b> · P <b>${C.fmt(scaledPro, 1, "N/A")}g</b> · C ${C.fmt(scaledCarb, 1, "N/A")}g · F ${C.fmt(scaledFat, 1, "N/A")}g</div>
                  <div class="row" style="margin-top:8px">
                    <label style="font-size:11.5px;color:var(--muted)">จำนวนเสิร์ฟ:</label>
                    <input type="number" step="0.5" min="0.5" value="${logSrv}" data-rec-srv="${r.id}" style="width:76px" />
                    <button class="btn btn-primary btn-sm" style="margin-left:auto" data-log-recipe-now="${r.id}">+ เพิ่มลง Food Log</button>
                  </div>
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>`;
    } else if (activeTab === "goals") {
      // TAB 5: UNIVERSAL BODY PROFILE, TDEE CALCULATOR & ACTIVE NUTRITION GOALS (Sections A / B / C)
      const today = C.todayStr();
      const s = state.settings;
      const latestInBody = [...(state.inbodyLogs || [])].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0] || null;
      const latestBody = state.bodyMeasurements.slice().sort((a, b) => b.date.localeCompare(a.date))[0] || null;
      const activeGoal = activeNutritionGoalFor(today);

      const calcGoalKey = ui.calcGoalType && C.GOAL_PRESETS[ui.calcGoalType] ? ui.calcGoalType : (s.primaryGoal && C.GOAL_PRESETS[s.primaryGoal] ? s.primaryGoal : "fat_loss");
      const goalCfg = C.GOAL_PRESETS[calcGoalKey];
      const calcIntensity = ui.calcIntensity && goalCfg.intensities[ui.calcIntensity] ? ui.calcIntensity : goalCfg.defaultIntensity;
      const calcRec = C.calculateTDEE({
        sex: s.sex,
        age: s.age,
        heightCm: s.heightCm,
        weightKg: s.defaultWeightKg,
        activityLevel: s.activityLevel,
        goalType: calcGoalKey,
        intensity: calcIntensity,
        customAdjustmentPct: ui.calcCustomPct === "" ? null : Number(ui.calcCustomPct),
        bodyFatPct: s.bodyFatPct,
        musclePct: s.musclePct,
        measuredBmr: s.measuredBmr,
        bmrFormula: ui.calcBmrFormula || s.bmrFormula || "auto",
        experienceLevel: s.experienceLevel
      });

      const adaptive = C.estimateAdaptiveTDEE({
        today,
        foodLogs: state.foodLogs,
        mealNotes: state.mealNotes,
        bodyMeasurements: state.bodyMeasurements,
        inbodyLogs: state.inbodyLogs || [],
        activeGoal,
        weekStartDay: s.weekStartDay || 1,
        weeks: 4
      });

      const fieldLabels = {
        sex: "เพศ (Biological Sex)",
        age: "อายุ (Age)",
        heightCm: "ส่วนสูง (Height cm)",
        weightKg: "น้ำหนักตัว (Weight kg)",
        activityLevel: "ระดับกิจกรรม (Activity Level)",
        goalType: "เป้าหมายหลัก (Primary Goal)",
        bodyFatPct: "% ไขมัน (Body Fat %)",
        measuredBmr: "BMR จากเครื่องวัด (Measured BMR)"
      };
      const activeMacroCheck = activeGoal
        ? C.verifyMacroCalories(activeGoal.protein, activeGoal.carbs, activeGoal.fat, activeGoal.calories)
        : null;
      const historyRows = (state.goalHistory && state.goalHistory.length > 0 ? state.goalHistory : state.nutritionGoals)
        .slice()
        .sort((a, b) => (b.effectiveFrom || "").localeCompare(a.effectiveFrom || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));

      const profileComplete = !!(s.sex && s.age && s.heightCm && s.defaultWeightKg && s.activityLevel);
      const profileFormOpen = !profileComplete || ui.showBodyProfileForm;

      content = `
        <div class="stack">
          <!-- SECTION A: BODY PROFILE -->
          <div class="card stack" style="gap:12px">
            <div class="row-between">
              <div>
                <div class="card-title" style="margin:0">A. BODY PROFILE — ข้อมูลร่างกายและกิจกรรม</div>
                ${!profileFormOpen ? `
                  <div class="card-sub" style="margin:4px 0 0">
                    <b>${s.sex === "female" ? "หญิง" : "ชาย"}</b> · อายุ <b>${s.age} ปี</b> · สูง <b>${s.heightCm} cm</b> · หนัก <b>${s.defaultWeightKg} kg</b>
                    ${s.bodyFatPct ? ` · BF <b>${s.bodyFatPct}%</b>` : ""}${s.measuredBmr ? ` · BMR เครื่อง <b>${s.measuredBmr}</b>` : ""}
                    · <b>${esc(C.ACTIVITY_LEVELS.find((a) => a.id === s.activityLevel)?.label || s.activityLevel)}</b>
                  </div>` : `
                  <div class="card-sub" style="margin:2px 0 0">รองรับผู้ใช้ทุกกลุ่ม ไม่มีค่าตายตัวแทนคุณ · การบันทึก Body Profile จะไม่เขียนทับ Active Goal อัตโนมัติ</div>`}
              </div>
              <div class="row" style="gap:6px">
                ${(latestInBody || latestBody) ? `<button type="button" class="btn btn-outline btn-sm" id="sync-profile-body-btn">🔄 ดึงค่าล่าสุด</button>` : ""}
                ${profileComplete ? `<button type="button" class="btn btn-outline btn-sm" id="toggle-body-profile-btn">${profileFormOpen ? "ซ่อนฟอร์ม" : "✏️ แก้ไขโปรไฟล์"}</button>` : ""}
              </div>
            </div>
            ${profileFormOpen ? `
            <form id="body-profile-form" class="grid grid-4" style="gap:10px">
              <div class="field"><label>เพศสำหรับสูตร BMR (Biological Sex) *</label>
                <select id="bp-sex">
                  <option value="">-- ยังไม่ได้ระบุ --</option>
                  <option value="male" ${s.sex === "male" ? "selected" : ""}>ชาย (Male)</option>
                  <option value="female" ${s.sex === "female" ? "selected" : ""}>หญิง (Female)</option>
                </select>
              </div>
              <div class="field"><label>อายุ (ปี) *</label><input type="number" min="10" max="110" id="bp-age" value="${s.age ?? ""}" placeholder="เช่น 24" /></div>
              <div class="field"><label>ส่วนสูง (cm) *</label><input type="number" step="0.1" min="51" max="299" id="bp-ht" value="${s.heightCm ?? ""}" placeholder="เช่น 170" /></div>
              <div class="field"><label>น้ำหนักตัวปัจจุบัน (kg) *</label><input type="number" step="0.1" min="20" max="400" id="bp-wt" value="${s.defaultWeightKg ?? ""}" placeholder="เช่น 68.5" /></div>

              <div class="field" style="grid-column:span 2"><label>ระดับกิจกรรม (Activity Level) *</label>
                <select id="bp-act">
                  <option value="">-- เลือกระดับกิจกรรม --</option>
                  ${C.ACTIVITY_LEVELS.map((a) => `<option value="${a.id}" ${s.activityLevel === a.id ? "selected" : ""}>${esc(a.label)} — ${esc(a.desc)}</option>`).join("")}
                </select>
              </div>
              <div class="field"><label>เป้าหมายหลัก (Primary Goal) *</label>
                <select id="bp-goal">
                  <option value="">-- เลือกเป้าหมายหลัก --</option>
                  ${Object.entries(C.GOAL_PRESETS).map(([k, v]) => `<option value="${k}" ${s.primaryGoal === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}
                </select>
              </div>
              <div class="field"><label>ประสบการณ์ฝึก (ไม่บังคับ)</label>
                <select id="bp-exp">
                  <option value="">ไม่ระบุ</option>
                  <option value="beginner" ${s.experienceLevel === "beginner" ? "selected" : ""}>มือใหม่ (Beginner)</option>
                  <option value="intermediate" ${s.experienceLevel === "intermediate" ? "selected" : ""}>ปานกลาง (Intermediate)</option>
                  <option value="advanced" ${s.experienceLevel === "advanced" ? "selected" : ""}>ขั้นสูง (Advanced)</option>
                </select>
              </div>

              <div class="field"><label>% ไขมัน — Body Fat % (ไม่บังคับ)</label><input type="number" step="0.1" min="3" max="65" id="bp-bf" value="${s.bodyFatPct ?? ""}" placeholder="ใช้สำหรับ Katch-McArdle" /></div>
              <div class="field"><label>% กล้ามเนื้อ — Muscle % (ไม่บังคับ)</label><input type="number" step="0.1" min="10" max="75" id="bp-mpct" value="${s.musclePct ?? ""}" placeholder="แสดงมวลกล้ามเนื้อ" /></div>
              <div class="field"><label>BMR จากเครื่องวัด (kcal, ไม่บังคับ)</label><input type="number" min="600" max="5000" id="bp-bmr" value="${s.measuredBmr ?? ""}" placeholder="เช่น จาก InBody" /></div>
              <div class="field" style="justify-content:flex-end">
                <button type="submit" class="btn btn-primary btn-sm">💾 บันทึก Body Profile</button>
              </div>
            </form>
            <div style="font-size:11.5px;color:var(--muted)">
              ℹ️ <b>หมายเหตุ Activity Factor:</b> เป็นค่าประมาณการทางสถิติ ไม่ใช่การวัดพลังงานจริง <b>ห้ามนำแคลอรี่จากการออกกำลังกายมาบวกซ้ำ</b> หากระดับกิจกรรมที่เลือกได้รวมการซ้อมเหล่านั้นไว้แล้ว
            </div>` : ""}
          </div>

          <!-- SECTION B: TDEE CALCULATOR & RECOMMENDATION ENGINE -->
          <div class="card stack" style="gap:12px">
            <div class="row-between">
              <div>
                <div class="card-title" style="margin:0">B. TDEE CALCULATOR &amp; RECOMMENDATION ENGINE</div>
                <div class="card-sub" style="margin:2px 0 0">ทดลองปรับสูตรและระดับความเข้มข้นได้อิสระ — เป้าหมายจริง (Active Goal) จะยังไม่เปลี่ยนจนกว่าคุณจะกด <b>Apply Recommendation</b> และยืนยัน</div>
              </div>
            </div>

            <div class="grid grid-4" style="gap:10px;background:var(--surface-alt);padding:12px;border-radius:12px">
              <div class="field"><label>สูตร BMR</label>
                <select id="calc-bmr-formula">
                  <option value="auto" ${(ui.calcBmrFormula || "auto") === "auto" ? "selected" : ""}>อัตโนมัติ (Measured → Katch-McArdle → Mifflin)</option>
                  <option value="mifflin_st_jeor" ${ui.calcBmrFormula === "mifflin_st_jeor" ? "selected" : ""}>Mifflin-St Jeor (มาตรฐาน)</option>
                  <option value="katch_mcardle" ${ui.calcBmrFormula === "katch_mcardle" ? "selected" : ""}>Katch-McArdle (ใช้ % ไขมัน / LBM)</option>
                  <option value="measured" ${ui.calcBmrFormula === "measured" ? "selected" : ""}>Measured BMR (จากเครื่องวัดโดยตรง)</option>
                </select>
              </div>
              <div class="field"><label>เป้าหมายที่ต้องการคำนวณ</label>
                <select id="calc-goal-type">
                  ${Object.entries(C.GOAL_PRESETS).map(([k, v]) => `<option value="${k}" ${calcGoalKey === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}
                </select>
              </div>
              <div class="field"><label>ระดับความเข้มข้น (Preset %)</label>
                <select id="calc-intensity">
                  ${Object.entries(goalCfg.intensities).map(([ik, iv]) => `<option value="${ik}" ${calcIntensity === ik ? "selected" : ""}>${esc(iv.label)}</option>`).join("")}
                </select>
              </div>
              <div class="field"><label>ปรับ % เอง (ไม่บังคับ เช่น -12 หรือ +8)</label>
                <input type="number" step="1" min="-35" max="25" id="calc-custom-pct" value="${esc(ui.calcCustomPct)}" placeholder="ว่าง = ใช้ค่า Preset" />
              </div>
            </div>

            ${!calcRec.ok ? `
              <div class="alert alert-warn stack" style="gap:6px">
                <div><b>⚠️ ข้อมูลใน Body Profile ยังไม่ครบสำหรับคำนวณ TDEE</b></div>
                <div>กรุณากรอกข้อมูลต่อไปนี้ในส่วน <b>A. BODY PROFILE</b> ด้านบนแล้วกดบันทึก (ระบบไม่เดาค่าแทนคุณ):</div>
                <div class="row" style="gap:6px">${calcRec.missingFields.map((f) => `<span class="badge badge-danger">${esc(fieldLabels[f] || f)}</span>`).join("")}</div>
              </div>` : `
              ${calcRec.warnings.length ? calcRec.warnings.map((w) => `<div class="alert alert-warn">⚠️ ${esc(w)}</div>`).join("") : ""}

              <div class="grid grid-3" style="gap:10px">
                <div class="card" style="padding:14px;background:var(--surface-alt)">
                  <div class="card-sub" style="margin:0">1. Estimated BMR</div>
                  <div class="kpi-val" style="font-size:21px">${C.fmt(calcRec.bmr, 0)} <span class="kpi-unit">kcal/วัน</span></div>
                  <div style="font-size:11px;color:var(--muted);margin-top:4px">${esc(calcRec.bmrLabel)}<br/>${esc(calcRec.bmrFormulaDetails)}</div>
                </div>
                <div class="card" style="padding:14px;background:var(--surface-alt)">
                  <div class="card-sub" style="margin:0">2. Estimated TDEE (ค่าประมาณ)</div>
                  <div class="kpi-val" style="font-size:21px;color:var(--info)">${C.fmt(calcRec.tdee, 0)} <span class="kpi-unit">kcal/วัน</span></div>
                  <div style="font-size:11px;color:var(--muted);margin-top:4px">BMR × ${calcRec.activityMult}${calcRec.lbmKg != null ? ` · LBM ${calcRec.lbmKg} kg` : ""}${calcRec.muscleMassKg != null ? ` · กล้ามเนื้อ ~${calcRec.muscleMassKg} kg` : ""}</div>
                </div>
                <div class="card" style="padding:14px;background:var(--surface-alt);border-color:rgba(16,185,129,0.35)">
                  <div class="card-sub" style="margin:0">3. Recommended Calories (${calcRec.adjustmentPct > 0 ? `+${calcRec.adjustmentPct}%` : `${calcRec.adjustmentPct}%`})</div>
                  <div class="kpi-val" style="font-size:21px;color:var(--brand)">${C.fmt(calcRec.calories, 0)} <span class="kpi-unit">kcal/วัน</span></div>
                  <div style="font-size:11px;color:var(--muted);margin-top:4px">ช่วงแนะนำ: ${C.fmt(calcRec.caloriesMin, 0)}–${C.fmt(calcRec.caloriesMax, 0)} kcal</div>
                </div>
                <div class="card" style="padding:14px;background:var(--surface-alt)">
                  <div class="card-sub" style="margin:0">4. Recommended Protein</div>
                  <div class="kpi-val" style="font-size:20px;color:#38bdf8">${calcRec.protein} <span class="kpi-unit">g/วัน (${calcRec.macroCheck.proteinPct}%)</span></div>
                  <div style="font-size:11px;color:var(--muted);margin-top:4px">${esc(calcRec.proteinBasis)}</div>
                </div>
                <div class="card" style="padding:14px;background:var(--surface-alt)">
                  <div class="card-sub" style="margin:0">5. Recommended Carbohydrates</div>
                  <div class="kpi-val" style="font-size:20px;color:#f59e0b">${calcRec.carbs} <span class="kpi-unit">g/วัน (${calcRec.macroCheck.carbsPct}%)</span></div>
                  <div style="font-size:11px;color:var(--muted);margin-top:4px">ใยอาหารแนะนำ: ${calcRec.fiber} g/วัน · น้ำ ~${calcRec.waterMl} ml</div>
                </div>
                <div class="card" style="padding:14px;background:var(--surface-alt)">
                  <div class="card-sub" style="margin:0">6. Recommended Fat</div>
                  <div class="kpi-val" style="font-size:20px;color:#a78bfa">${calcRec.fat} <span class="kpi-unit">g/วัน (${calcRec.macroCheck.fatPct}%)</span></div>
                  <div style="font-size:11px;color:var(--muted);margin-top:4px">รวมมาโคร (4/4/9): ${C.fmt(calcRec.macroCheck.macroCalories, 0)} kcal</div>
                </div>
              </div>

              <div class="alert alert-success row-between">
                <div style="font-size:12.5px">
                  <b>เหตุผลของคำแนะนำ:</b> ${esc(calcRec.rationale)}
                </div>
                <button type="button" class="btn btn-primary btn-sm" id="apply-recommendation-btn">✅ Apply Recommendation เป็นเป้าหมายจริง</button>
              </div>`}
          </div>

          <!-- SECTION C: ACTIVE NUTRITION GOAL + COMPARISON VIEW + ADAPTIVE TDEE + MANUAL OVERRIDE -->
          <div class="card stack" style="gap:14px">
            <div class="row-between">
              <div>
                <div class="card-title" style="margin:0">C. ACTIVE NUTRITION GOAL — เป้าหมายที่ใช้งานจริงในระบบ</div>
                <div class="card-sub" style="margin:2px 0 0">ลำดับความสำคัญ: 1) Active Manual Target → 2) User-Approved Recommendation → 3) System Default · Dashboard อ่านค่าจากส่วนนี้เท่านั้น</div>
              </div>
              ${activeGoal ? goalSourceBadge(activeGoal.source) : `<span class="badge badge-warn">ยังไม่ได้ตั้งเป้าหมายจริง</span>`}
            </div>

            <!-- Comparison View Table (Section 12) -->
            <div class="table-wrap">
              <table>
                <thead><tr><th>Metric</th><th class="text-right">Value</th><th>ที่มา / หมายเหตุ</th></tr></thead>
                <tbody>
                  <tr><td><b>BMR</b></td><td class="text-right">${calcRec.ok ? `${C.fmt(calcRec.bmr, 0)} kcal` : "—"}</td><td style="font-size:12px;color:var(--muted)">${calcRec.ok ? `Calculated (${esc(calcRec.bmrLabel)})` : "รอข้อมูล Body Profile"}</td></tr>
                  <tr><td><b>TDEE</b></td><td class="text-right">${calcRec.ok ? `${C.fmt(calcRec.tdee, 0)} kcal` : "—"}</td><td style="font-size:12px;color:var(--muted)">${calcRec.ok ? `Calculated (Activity ×${calcRec.activityMult}, ค่าประมาณ)` : "รอข้อมูล Body Profile"}</td></tr>
                  <tr><td><b>Recommended Calories</b></td><td class="text-right">${calcRec.ok ? `${C.fmt(calcRec.calories, 0)} kcal (${C.fmt(calcRec.caloriesMin, 0)}–${C.fmt(calcRec.caloriesMax, 0)})` : "—"}</td><td style="font-size:12px;color:var(--muted)">${calcRec.ok ? `Calculated (${esc(C.GOAL_PRESETS[calcRec.goalType].label)}, ${calcRec.adjustmentPct > 0 ? `+${calcRec.adjustmentPct}%` : `${calcRec.adjustmentPct}%`})` : "รอข้อมูล Body Profile"}</td></tr>
                  <tr><td><b>Active Calories</b></td><td class="text-right"><b style="color:var(--brand)">${activeGoal ? `${formatCalorieTarget(activeGoal)} kcal` : "ยังไม่ได้ตั้ง"}</b></td><td style="font-size:12px">${activeGoal ? `${goalSourceBadge(activeGoal.source)} · มีผลตั้งแต่ ${activeGoal.effectiveFrom}` : `<span style="color:var(--muted)">กด Apply Recommendation หรือกรอก Manual ด้านล่าง</span>`}</td></tr>
                  <tr><td><b>Protein Target</b></td><td class="text-right"><b style="color:#38bdf8">${activeGoal ? `${activeGoal.protein} g/วัน` : "ยังไม่ได้ตั้ง"}</b></td><td style="font-size:12px;color:var(--muted)">${activeGoal ? `C ${activeGoal.carbs}g · F ${activeGoal.fat}g (รวม ${activeMacroCheck.macroCalories} kcal${activeMacroCheck.consistent ? " ✓" : ` · ต่าง ${activeMacroCheck.diff > 0 ? "+" : ""}${activeMacroCheck.diff} kcal`})` : "—"}</td></tr>
                </tbody>
              </table>
            </div>

            <!-- Adaptive TDEE Estimation (Section 10) -->
            <div style="background:var(--surface-alt);padding:14px;border-radius:12px" class="stack">
              <div class="row-between">
                <div>
                  <div class="card-title" style="margin:0">📈 Adaptive TDEE Estimation (ประเมิน Maintenance จากข้อมูลจริง 2–4 สัปดาห์)</div>
                  <div class="card-sub" style="margin:2px 0 0">${esc(adaptive.explanation)}</div>
                </div>
                <span class="badge ${adaptive.confidence === "high" ? "badge-cooked" : adaptive.confidence === "medium" ? "badge-raw" : "badge-warn"}">ความเชื่อมั่น: ${esc(adaptive.confidenceLabel)}</span>
              </div>
              <div class="grid grid-4" style="gap:10px;font-size:12.5px">
                <div><div class="card-sub" style="margin:0">Estimated Maintenance</div><b>${adaptive.estimatedMaintenance != null ? `${C.fmt(adaptive.estimatedMaintenance, 0)} kcal/วัน` : "รอข้อมูล ≥ 2 สัปดาห์"}</b></div>
                <div><div class="card-sub" style="margin:0">Current Calorie Target</div><b>${adaptive.currentCalorieTarget != null ? `${C.fmt(adaptive.currentCalorieTarget, 0)} kcal` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">Actual Average Intake</div><b>${adaptive.actualAvgIntake != null ? `${C.fmt(adaptive.actualAvgIntake, 0)} kcal (${adaptive.loggingConsistencyPct}%)` : "—"}</b></div>
                <div><div class="card-sub" style="margin:0">Weekly Weight Change</div><b>${adaptive.weeklyWeightChangeKg != null ? `${adaptive.weeklyWeightChangeKg >= 0 ? "+" : ""}${adaptive.weeklyWeightChangeKg} kg/สัปดาห์` : "—"}</b></div>
              </div>
              ${adaptive.suggestion ? `<div class="alert alert-warn" style="margin:0">💡 ${esc(adaptive.suggestion)}</div>` : ""}
            </div>

            <!-- Manual Target Override (Section 8) -->
            <div style="border-top:1px solid var(--border);padding-top:12px">
              <div class="row-between" style="margin-bottom:8px">
                <div>
                  <div class="card-title" style="margin:0">✏️ Manual Target Override (กำหนดเป้าหมายเอง — สร้าง Effective-Dated Version ใหม่)</div>
                  <div class="card-sub" style="margin:0">ระบบจะไม่เขียนทับเป้าหมาย Manual ของคุณ และไม่แก้ไขประวัติการกินย้อนหลัง</div>
                </div>
                <div class="row" style="gap:5px">
                  <span style="font-size:11px;color:var(--muted)">จัดสัดส่วนมาโครไว:</span>
                  <button type="button" class="btn btn-outline btn-sm btn-pill" data-macro-ratio="30:40:30">30P / 40C / 30F</button>
                  <button type="button" class="btn btn-outline btn-sm btn-pill" data-macro-ratio="35:40:25">35P / 40C / 25F</button>
                  <button type="button" class="btn btn-outline btn-sm btn-pill" data-macro-ratio="25:50:25">25P / 50C / 25F</button>
                </div>
              </div>
              <form id="save-goal-form" class="grid grid-4" style="gap:10px">
                <div class="field"><label>ประเภทเป้าหมาย</label>
                  <select id="g-type">
                    <option value="fat_loss" ${(activeGoal?.goalType || s.primaryGoal) === "fat_loss" ? "selected" : ""}>ลดไขมัน (Fat Loss)</option>
                    <option value="recomposition" ${(activeGoal?.goalType || s.primaryGoal) === "recomposition" ? "selected" : ""}>ลีนสร้างกล้าม (Recomposition)</option>
                    <option value="maintenance" ${(activeGoal?.goalType || s.primaryGoal) === "maintenance" ? "selected" : ""}>คงน้ำหนัก (Maintenance)</option>
                    <option value="muscle_gain" ${(activeGoal?.goalType || s.primaryGoal) === "muscle_gain" ? "selected" : ""}>เพิ่มกล้ามเนื้อ (Muscle Gain)</option>
                    <option value="custom" ${activeGoal?.goalType === "custom" ? "selected" : ""}>กำหนดเอง (Custom)</option>
                  </select>
                </div>
                <div class="field"><label>มีผลตั้งแต่วันที่ (Effective Date) *</label><input type="date" id="g-date" value="${ui.selectedDate}" required /></div>
                <div class="field"><label>แคลอรี่ต่ำสุด (Min kcal) *</label><input type="number" id="g-cal-min" value="${activeGoal?.caloriesMin ?? activeGoal?.calories ?? (calcRec.ok ? calcRec.caloriesMin : "")}" required min="800" placeholder="เช่น 1950" /></div>
                <div class="field"><label>แคลอรี่สูงสุด (Max kcal) *</label><input type="number" id="g-cal-max" value="${activeGoal?.caloriesMax ?? activeGoal?.calories ?? (calcRec.ok ? calcRec.caloriesMax : "")}" required min="800" placeholder="เช่น 2050" /></div>
                <div class="field"><label>โปรตีน (g/วัน) *</label><input type="number" id="g-pro" value="${activeGoal?.protein ?? (calcRec.ok ? calcRec.protein : "")}" required min="0" /></div>
                <div class="field"><label>คาร์บ (g/วัน) *</label><input type="number" id="g-carb" value="${activeGoal?.carbs ?? (calcRec.ok ? calcRec.carbs : "")}" required min="0" /></div>
                <div class="field"><label>ไขมัน (g/วัน) *</label><input type="number" id="g-fat" value="${activeGoal?.fat ?? (calcRec.ok ? calcRec.fat : "")}" required min="0" /></div>
                <div class="field"><label>ใยอาหาร (g)</label><input type="number" id="g-fib" value="${activeGoal?.fiber ?? (calcRec.ok ? calcRec.fiber : "")}" min="0" /></div>
                <div class="field"><label>โซเดียมสูงสุด (mg)</label><input type="number" id="g-sod" value="${activeGoal?.sodium ?? 2300}" min="0" /></div>
                <div class="field"><label>น้ำดื่ม (ml)</label><input type="number" id="g-water" value="${activeGoal?.waterMl ?? (calcRec.ok ? calcRec.waterMl : "")}" min="0" step="100" /></div>
                <div style="grid-column:span 2;display:flex;align-items:flex-end;justify-content:flex-end;gap:8px">
                  <button class="btn btn-primary btn-sm" type="submit">💾 บันทึกเป็น Manual Goal Version</button>
                </div>
              </form>
            </div>
          </div>

          <!-- Effective-Dated Goal Version History (Section 7) -->
          <div class="card">
            <div class="card-title">🗂️ ประวัติการเปลี่ยนเป้าหมายโภชนาการ (Effective-Dated Goal History)</div>
            <div class="card-sub">เก็บทุกเวอร์ชันย้อนหลัง ไม่กระทบ Food Logs หรือวันเก่าที่ผ่านมาแล้ว</div>
            ${historyRows.length === 0 ? `<div class="empty">ยังไม่มีเป้าหมายที่บันทึกไว้ — กรอก Body Profile แล้วกด Apply Recommendation หรือตั้ง Manual Goal ด้านบน</div>` : `
              <div class="table-wrap"><table>
                <thead><tr><th>วันที่มีผล</th><th>ที่มา</th><th>เป้าหมาย</th><th class="text-right">แคลอรี่ (Min–Max)</th><th class="text-right">P / C / F (g)</th><th class="text-right">บันทึกเมื่อ</th></tr></thead>
                <tbody>${historyRows.map((g) => `
                  <tr>
                    <td><b>${g.effectiveFrom}</b></td>
                    <td>${goalSourceBadge(g.source)}</td>
                    <td>${esc(C.GOAL_PRESETS[g.goalType]?.label || g.goalType)}</td>
                    <td class="text-right"><b>${formatCalorieTarget(g)} kcal</b></td>
                    <td class="text-right">${g.protein} / ${g.carbs} / ${g.fat}</td>
                    <td class="text-right" style="font-size:11px;color:var(--muted)">${(g.updatedAt || g.createdAt || "").replace("T", " ").slice(0, 16) || "—"}</td>
                  </tr>
                `).join("")}</tbody>
              </table></div>`}
          </div>
        </div>`;
    } else if (activeTab === "analytics") {
      // TAB 6: WEEKLY NUTRITION ANALYTICS
      const today = C.todayStr();
      const activeGoal = activeNutritionGoalFor(today);
      const weekly = C.computeWeeklyNutritionAnalytics({
        today,
        foodLogs: state.foodLogs,
        mealNotes: state.mealNotes,
        bodyMeasurements: state.bodyMeasurements,
        activeGoal,
        days: ui.nutrAnalyticsDays
      });
      const calPts = weekly.dayPoints.filter((d) => d.logged && d.calories !== null).map((d) => ({ label: d.date.slice(5), value: d.calories }));
      const proPts = weekly.dayPoints.filter((d) => d.logged && d.protein !== null).map((d) => ({ label: d.date.slice(5), value: d.protein }));

      content = `
        <div class="stack">
          <div class="row-between">
            <div>
              <div class="card-title" style="margin:0">📊 วิเคราะห์โภชนาการรายสัปดาห์ (Weekly Nutrition Analytics)</div>
              <div class="card-sub" style="margin:2px 0 0">แยก Missing Log ออกจากวันที่กินน้อยจริง — ไม่นำวันที่ไม่บันทึกมาหารเป็น 0 kcal</div>
            </div>
            <div class="row">
              <button class="btn btn-sm btn-pill ${ui.nutrAnalyticsDays === 7 ? "btn-primary" : "btn-outline"}" data-na-days="7">7 วันล่าสุด</button>
              <button class="btn btn-sm btn-pill ${ui.nutrAnalyticsDays === 14 ? "btn-primary" : "btn-outline"}" data-na-days="14">14 วันล่าสุด</button>
              <button class="btn btn-primary btn-sm btn-pill" data-ntab="goals">🎯 ตั้งเป้าหมาย &amp; คำนวณ TDEE</button>
            </div>
          </div>

          ${weekly.missingLogDays > 0 ? `
            <div class="alert alert-warn">
              ⚠️ มี <b>${weekly.missingLogDays} วัน</b> จาก ${weekly.daysAnalyzed} วันที่ไม่มีการบันทึกอาหาร (Missing Log) — ระบบ <b>ไม่นำมาคิดเป็น 0 kcal</b> โดยคำนวณค่าเฉลี่ยจาก <b>${weekly.loggedDaysCount} วันที่บันทึกจริง</b> เท่านั้น
            </div>` : ""}

          <div class="grid grid-4">
            <div class="card">
              <div class="card-sub">แคลอรี่เฉลี่ย/วัน (เฉพาะวันที่บันทึก)</div>
              <div class="kpi-val">${C.fmt(weekly.avgCalories, 0, "—")} <span class="kpi-unit">kcal</span></div>
              <div class="card-sub" style="margin:4px 0 0">เป้า: ${formatCalorieTarget(activeGoal)} kcal ${activeGoal ? goalSourceBadge(activeGoal.source) : ""}</div>
            </div>
            <div class="card">
              <div class="card-sub">โปรตีนเฉลี่ย/วัน</div>
              <div class="kpi-val" style="color:var(--info)">${C.fmt(weekly.avgProtein, 1, "—")} <span class="kpi-unit">g</span></div>
              <div class="card-sub" style="margin:4px 0 0">เป้า: ${activeGoal ? `${activeGoal.protein} g` : "—"} · C ${C.fmt(weekly.avgCarbs, 0, "—")}g / F ${C.fmt(weekly.avgFat, 0, "—")}g</div>
            </div>
            <div class="card">
              <div class="card-sub">น้ำหนักเฉลี่ยช่วง ${weekly.daysAnalyzed} วัน</div>
              <div class="kpi-val">${weekly.weeklyAvgWeightKg != null ? C.fmt(weekly.weeklyAvgWeightKg, 1) : "—"} <span class="kpi-unit">kg</span></div>
              <div class="card-sub" style="margin:4px 0 0">บันทึกอาหารแล้ว ${weekly.loggedDaysCount}/${weekly.daysAnalyzed} วัน</div>
            </div>
            <div class="card">
              <div class="card-sub">ความสม่ำเสมอตามเป้า (Compliance)</div>
              <div style="font-size:13px;margin-top:6px" class="stack">
                <div>แคลอรี่ตามเป้า: <b>${weekly.calorieCompliancePct != null ? `${C.fmt(weekly.calorieCompliancePct, 0)}% (${weekly.calorieCompliantDays}/${weekly.calorieEvaluatedDays} วัน)` : "—"}</b></div>
                <div>โปรตีนถึงเป้า (≥95%): <b>${weekly.proteinCompliancePct != null ? `${C.fmt(weekly.proteinCompliancePct, 0)}% (${weekly.proteinCompliantDays}/${weekly.proteinEvaluatedDays} วัน)` : "—"}</b></div>
              </div>
            </div>
          </div>

          <div class="grid grid-2">
            <div class="card"><div class="card-title">แคลอรี่รายวัน — เฉพาะวันที่บันทึก (kcal)</div>${svgBarChart(calPts, "#10b981", "kcal")}</div>
            <div class="card"><div class="card-title">โปรตีนรายวัน — เฉพาะวันที่บันทึก (g)</div>${svgBarChart(proPts, "#38bdf8", "g")}</div>
          </div>
        </div>`;
    } else {
      // TAB 1: DAILY FOOD LOG (Smart Search, Raw/Cooked Guard, Duplicate Check, Inline Edit)
      const { logs, agg, waterMl } = dayNutrition(ui.selectedDate);
      const goal = activeNutritionGoalFor(ui.selectedDate);
      const dq = ui.diarySearch.trim().toLowerCase();
      const pickFoods = foods.filter((f) => {
        const mFav = !ui.diaryFavOnly || isFavFood(f.id);
        const mCat = ui.diaryCat === "all" || normalizeFoodCategory(f.cat) === ui.diaryCat;
        const mQ = !dq || f.name.toLowerCase().includes(dq) || (f.brand || "").toLowerCase().includes(dq);
        return mFav && mCat && mQ;
      });
      const preview = getPickedPreview(foods);
      const freqFoods = getFrequentFoods(foods, 5);
      const missingCountTotal = (agg.missing.calories || 0) + (agg.missing.protein || 0) + (agg.missing.carbs || 0) + (agg.missing.fat || 0);

      content = `
        <div class="stack">
          <div class="row-between">
            <div class="row">
              <button class="btn btn-outline btn-sm" id="nutr-prev-day">◀</button>
              <input type="date" id="nutr-date-picker" value="${ui.selectedDate}" style="width:155px" />
              <button class="btn btn-outline btn-sm" id="nutr-next-day">▶</button>
              <button class="btn btn-outline btn-sm" id="copy-yesterday-btn" title="คัดลอกรายการอาหารจากเมื่อวานมาใส่วันนี้">📋 คัดลอกมื้อเมื่อวาน</button>
            </div>
            <div class="row">
              <button class="btn btn-outline btn-sm" data-add-water="250">💧 +250 ml</button>
              <button class="btn btn-outline btn-sm" data-add-water="500">💧 +500 ml</button>
              <button class="btn btn-outline btn-sm" id="sub-water-btn" title="ลบรายการน้ำดื่มล่าสุดของวันนี้">💧 ย้อนน้ำล่าสุด</button>
            </div>
          </div>

          <div class="grid grid-4">
            <div class="card card-hover">
              <div class="row-between"><span class="card-sub" style="margin:0">แคลอรี่ (Calories)</span>${agg.missing.calories > 0 ? `<span class="badge badge-warn">${agg.missing.calories} N/A</span>` : ""}</div>
              <div class="kpi-val" style="font-size:20px">${C.fmt(agg.totals.calories, 0, "0")} <span class="kpi-unit">/ ${formatCalorieTarget(goal)} kcal</span></div>
              ${goal ? progressBar(agg.totals.calories, goal.caloriesMax ?? goal.calories, "#10b981") + `<div class="card-sub" style="margin:6px 0 0">${remainingCaloriesSummary(agg.totals.calories, goal)}</div>` : ""}
            </div>
            ${[
              ["โปรตีน (Protein)", agg.totals.protein, goal?.protein, "g", "#38bdf8", 1, agg.missing.protein],
              ["คาร์บ (Carbs)", agg.totals.carbs, goal?.carbs, "g", "#f59e0b", 1, agg.missing.carbs],
              ["ไขมัน (Fat)", agg.totals.fat, goal?.fat, "g", "#a78bfa", 1, agg.missing.fat]
            ].map(([lbl, val, tgt, u, col, dec, miss]) => `
              <div class="card card-hover">
                <div class="row-between"><span class="card-sub" style="margin:0">${lbl}</span>${miss > 0 ? `<span class="badge badge-warn">${miss} N/A</span>` : ""}</div>
                <div class="kpi-val" style="font-size:20px">${C.fmt(val, dec, "0")} <span class="kpi-unit">/ ${tgt != null ? C.fmt(tgt, dec) : "—"} ${u}</span></div>
                ${tgt != null ? progressBar(val, tgt, col) + `<div class="card-sub" style="margin:6px 0 0">${tgt - (val || 0) >= 0 ? `เหลือ ${C.fmt(tgt - (val || 0), dec)} ${u}` : `เกิน ${C.fmt(Math.abs(tgt - (val || 0)), dec)} ${u}`}</div>` : ""}
              </div>`).join("")}
          </div>

          ${renderDailyEnergyBalanceCard(ui.selectedDate, agg.totals.calories, goal, { allowInlineActivity: true })}

          ${missingCountTotal > 0 ? `
            <div class="alert alert-warn">
              ⚠️ มีรายการอาหารบางรายการในวันนี้ที่ยังไม่มีข้อมูลสารอาหารครบ (N/A) — ระบบไม่แปลงค่าที่ไม่ทราบเป็น 0 อัตโนมัติ กรุณากดแก้ไขฉลากในหน้า Food Database
            </div>` : ""}

          <div class="card stack" style="gap:10px;font-size:12.5px">
            <div class="row-between">
              <div class="row" style="gap:14px">
                <span>ใยอาหาร (Fiber): <b>${C.fmt(agg.totals.fiber, 1, "N/A")} g</b>${goal?.fiber ? ` / ${goal.fiber}g` : ""}</span>
                <span>น้ำตาล (จากอาหาร): <b>${C.fmt(agg.totals.sugar, 1, "N/A")} g</b></span>
                <span>โซเดียม: <b>${C.fmt(agg.totals.sodium, 0, "N/A")} mg</b></span>
              </div>
              <span class="badge badge-raw" style="font-size:12px;padding:4px 10px">💧 น้ำดื่มเปล่า (0 kcal / 0g น้ำตาล): <b>${C.fmt(C.dispWater(waterMl, state.settings.waterUnit), 0)} ${state.settings.waterUnit}</b></span>
            </div>
            ${(() => {
              const dayWater = state.waterLogs.filter((w) => w.date === ui.selectedDate);
              if (!dayWater.length) return "";
              return `<div class="row" style="gap:6px;padding-top:6px;border-top:1px solid var(--border)">
                <span style="font-size:11px;color:var(--muted)">ประวัติการดื่มน้ำวันนี้ (กด × เพื่อลบ):</span>
                ${dayWater.map((w) => `<span class="badge badge-raw">💧 ${w.amountMl} ml <button type="button" data-del-wlog="${w.id}" style="background:none;border:none;color:inherit;cursor:pointer;font-weight:800;margin-left:3px">×</button></span>`).join("")}
              </div>`;
            })()}
          </div>

          <!-- Smart Search & Quick-Add Food Panel -->
          <div class="card stack" style="gap:12px">
            <div class="row-between">
              <div class="card-title" style="margin:0">🔎 Quick Add &amp; ค้นหาอาหารแบบ Real-time</div>
              <button class="btn btn-sm ${ui.diaryFavOnly ? "btn-primary" : "btn-outline"}" id="diary-fav-toggle">⭐ เฉพาะรายการโปรด (${favFoods.length})</button>
            </div>

            <div class="row" style="gap:6px">
              <span style="font-size:11.5px;color:var(--muted)">⚡ ใช้บ่อย/ด่วน:</span>
              <button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-pick="food:fd_soy_pro:2:serving">Soy Protein 2 scoops</button>
              <button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-pick="food:fd_chk_raw:150:g">อกไก่ดิบ 150g</button>
              <button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-pick="food:fd_rice_ckd:250:g">ข้าวสุก 250g</button>
              <button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-pick="food:fd_tilapia_raw:150:g">ปลานิลดิบ 150g</button>
              ${freqFoods.filter((x) => !["fd_soy_pro", "fd_chk_raw", "fd_rice_ckd", "fd_tilapia_raw"].includes(x.food.id)).slice(0, 3).map(({ food: ff }) =>
                `<button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-pick="food:${ff.id}:${ff.servingUnit === "g" ? 100 : 1}:${ff.servingUnit === "g" ? "g" : "serving"}">${esc(ff.name.split(" — ")[0].slice(0, 22))}</button>`
              ).join("")}
            </div>

            <div class="row">
              <input id="diary-food-search" value="${esc(ui.diarySearch)}" placeholder="ค้นหาไทย/อังกฤษ/แบรนด์ เช่น Soy Protein, อกไก่ดิบ, ข้าวสุก, ปลานิล, ROZA..." style="flex:2;min-width:220px" />
              <select id="diary-cat-filter" style="flex:1;min-width:155px">${REF.foodCategories.map((c) => `<option value="${c.id}" ${ui.diaryCat === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
            </div>

            <div class="food-picker-list">
              ${state.recipes.filter((r) => !dq || r.name.toLowerCase().includes(dq)).map((r) => {
                const key = `recipe:${r.id}`;
                return `<div class="food-pick-item ${ui.pickedItemKey === key ? "selected" : ""}" data-pick-item="${key}">
                  <div><b>🍲 ${esc(r.name)}</b> <span class="badge badge-cooked">SAVED MEAL</span></div>
                  <span style="color:var(--muted)">${r.servings} เสิร์ฟ</span>
                </div>`;
              }).join("")}
              ${pickFoods.map((f) => {
                const key = `food:${f.id}`;
                const qInfo = foodQualityInfo(f);
                return `<div class="food-pick-item ${ui.pickedItemKey === key ? "selected" : ""}" data-pick-item="${key}">
                  <div>
                    <span data-inline-fav="${f.id}" style="margin-right:4px;cursor:pointer">${isFavFood(f.id) ? "⭐" : "☆"}</span>
                    <b>${esc(f.name)}</b>
                    <span class="badge ${f.state === "raw" ? "badge-raw" : f.state === "cooked" ? "badge-cooked" : f.state === "restaurant" ? "badge-warn" : ""}" style="margin-left:4px">${f.state.toUpperCase()}</span>
                    ${qInfo.missing ? `<span class="badge badge-danger" style="margin-left:4px">Needs Data</span>` : ""}
                  </div>
                  <span style="color:var(--muted);white-space:nowrap">${C.fmt(f.calories, 0, "N/A")} kcal · P ${C.fmt(f.protein, 1, "N/A")}g / ${f.servingSize}${esc(f.servingUnit)}</span>
                </div>`;
              }).join("")}
            </div>

            ${preview?.kind === "food" && preview.needsNutritionData ? `
              <div class="alert alert-warn row-between">
                <span>⚠️ <b>${esc(preview.name)}</b> ยังไม่มีข้อมูลโภชนาการจากฉลากจริง (Needs Nutrition Data) — กรุณากรอกค่าตามฉลากก่อนบันทึก</span>
                <button type="button" class="btn btn-primary btn-sm" data-edit-food="${preview.food.id}">✏️ กรอกข้อมูลฉลากเลย</button>
              </div>` : ""}

            ${preview?.kind === "food" && (preview.state === "raw" || preview.state === "cooked") ? `
              <div class="alert row-between" style="padding:9px 12px;font-size:12px">
                <span>
                  ⚖️ กำลังคำนวณจาก <b>${preview.state === "raw" ? "น้ำหนักดิบ (Raw Weight)" : "น้ำหนักสุก (Cooked Weight)"}</b>
                  ${preview.state === "raw" ? " — ห้ามใส่น้ำหนักหลังปรุงสุกในรายการนี้" : " — ห้ามใส่น้ำหนักดิบในรายการนี้"}
                  ${!preview.pairFood ? " (รายการนี้ยังไม่มีคู่ดิบ/สุกแยกในคลัง)" : ""}
                </span>
                ${preview.pairFood ? `<button type="button" class="btn btn-outline btn-sm" data-switch-pair="${preview.pairFood.id}">สลับเป็น ${preview.pairFood.state === "cooked" ? "แบบสุก (Cooked)" : "แบบดิบ (Raw)"}</button>` : ""}
              </div>` : ""}

            <form id="log-food-form" class="stack" style="gap:10px;background:var(--surface-alt);padding:12px;border-radius:12px">
              <div class="grid grid-4" style="gap:8px;align-items:end">
                <div class="field"><label>มื้ออาหาร</label>
                  <select id="lf-meal">${state.meals.map((m) => `<option value="${esc(m)}" ${ui.diaryMeal === m ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
                </div>
                <div class="field"><label>ปริมาณ</label>
                  <input type="number" step="any" min="0.1" id="lf-qty" value="${ui.diaryQty}" required />
                </div>
                <div class="field"><label>หน่วย</label>
                  <select id="lf-unit">
                    <option value="g" ${ui.diaryUnit === "g" ? "selected" : ""}>กรัม (g)</option>
                    <option value="serving" ${ui.diaryUnit === "serving" ? "selected" : ""}>หน่วยเสิร์ฟ (${esc(preview?.servingUnit || "serving")})</option>
                  </select>
                </div>
                <button class="btn btn-primary" type="submit" ${preview?.needsNutritionData ? "disabled" : ""}>+ บันทึกเข้ามื้อ</button>
              </div>
              <div class="row-between">
                <div class="row" style="gap:5px">
                  <span style="font-size:11px;color:var(--muted)">ปุ่มลัด:</span>
                  ${(preview?.servingUnit === "scoop"
                    ? [["1 scoop", 1, "serving"], ["2 scoops", 2, "serving"], ["1.5 scoops", 1.5, "serving"]]
                    : [["1 เสิร์ฟ", 1, "serving"], ["2 เสิร์ฟ", 2, "serving"], ["100g", 100, "g"], ["150g", 150, "g"], ["200g", 200, "g"], ["250g", 250, "g"]]
                  ).map(([lbl, q, u]) =>
                    `<button type="button" class="btn btn-outline btn-sm btn-pill" data-quick-qty="${q}:${u}">${lbl}</button>`
                  ).join("")}
                </div>
                ${preview ? `
                  <div style="font-size:12.5px">
                    <b style="color:var(--brand)">${C.fmt(preview.nutrients.calories, 0, "N/A")} kcal</b>
                    · P <b>${C.fmt(preview.nutrients.protein, 1, "N/A")}g</b>
                    · C <b>${C.fmt(preview.nutrients.carbs, 1, "N/A")}g</b>
                    · F <b>${C.fmt(preview.nutrients.fat, 1, "N/A")}g</b>
                  </div>` : ""}
              </div>
            </form>
          </div>

          <!-- Meal Breakdown with Per-Meal Notes + Quick Calories + Inline Edit & Delete -->
          ${state.meals.map((meal) => {
            const mLogs = logs.filter((l) => l.meal === meal);
            const mKey = mealNoteKey(ui.selectedDate, meal);
            const mNote = getMealNote(ui.selectedDate, meal);
            const mAgg = C.mergeMealNotesIntoAgg(C.sumNutrients(mLogs.map((l) => l.snapshot)), mNote ? [mNote] : []);
            const noteOpen = ui.openMealNoteKey === mKey;
            return `<div class="card">
              <div class="row-between" style="margin-bottom:8px">
                <div class="row" style="gap:8px">
                  <b>${esc(meal)}</b>
                  <button type="button" class="btn btn-outline btn-sm btn-pill" data-toggle-meal-note="${esc(mKey)}">${mNote ? "✏️ หมายเหตุ" : "+ 📝 หมายเหตุ / แคลด่วน"}</button>
                </div>
                <span class="card-sub" style="margin:0">
                  <b>${C.fmt(mAgg.totals.calories, 0, "0")} kcal</b>${mNote?.extraCalories > 0 ? ` <span class="badge badge-warn">+${C.fmt(mNote.extraCalories, 0)} จากหมายเหตุ</span>` : ""}
                  · P ${C.fmt(mAgg.totals.protein, 1, "0")}g · C ${C.fmt(mAgg.totals.carbs, 1, "0")}g · F ${C.fmt(mAgg.totals.fat, 1, "0")}g
                </span>
              </div>

              ${noteOpen ? `
                <form class="meal-note-form stack" data-meal-note-date="${ui.selectedDate}" data-meal-note-meal="${esc(meal)}" style="background:var(--surface-alt);padding:12px;border-radius:10px;margin-bottom:10px;gap:8px">
                  <div class="field">
                    <label>📝 หมายเหตุมื้อนี้ (เช่น กินซอส/น้ำจิ้มเพิ่ม, ชิมขนมเพื่อน, กาแฟใส่นม)</label>
                    <input name="note" value="${esc(mNote?.note || "")}" placeholder="พิมพ์หมายเหตุประจำมื้อนี้..." />
                  </div>
                  <div class="grid grid-4" style="gap:8px;align-items:end">
                    <div class="field">
                      <label>+ แคลอรี่จากหมายเหตุ (kcal)</label>
                      <input type="number" step="any" min="0" name="extraCalories" value="${mNote?.extraCalories ?? ""}" placeholder="เช่น 120 (ไม่บังคับ)" />
                    </div>
                    <div class="field">
                      <label>+ โปรตีน (g, ไม่บังคับ)</label>
                      <input type="number" step="any" min="0" name="extraProtein" value="${mNote?.extraProtein ?? ""}" placeholder="ว่าง = ไม่ระบุ" />
                    </div>
                    <div class="field">
                      <label>+ คาร์บ (g, ไม่บังคับ)</label>
                      <input type="number" step="any" min="0" name="extraCarbs" value="${mNote?.extraCarbs ?? ""}" placeholder="ว่าง = ไม่ระบุ" />
                    </div>
                    <div class="field">
                      <label>+ ไขมัน (g, ไม่บังคับ)</label>
                      <input type="number" step="any" min="0" name="extraFat" value="${mNote?.extraFat ?? ""}" placeholder="ว่าง = ไม่ระบุ" />
                    </div>
                  </div>
                  <div class="row" style="justify-content:flex-end;gap:6px">
                    <button type="button" class="btn btn-ghost btn-sm" data-cancel-meal-note>ยกเลิก</button>
                    <button type="submit" class="btn btn-primary btn-sm">💾 บันทึกหมายเหตุ</button>
                  </div>
                </form>` : mNote ? `
                <div class="row-between" style="background:var(--surface-alt);padding:8px 11px;border-radius:10px;margin-bottom:8px;font-size:12.5px">
                  <div>
                    <span>📝 ${esc(mNote.note || "เพิ่มแคลด่วนจากหมายเหตุ")}</span>
                    ${mNote.extraCalories > 0 ? `<span class="badge badge-warn" style="margin-left:6px">+${C.fmt(mNote.extraCalories, 0)} kcal</span>` : ""}
                    ${mNote.extraProtein > 0 ? `<span class="badge badge-raw" style="margin-left:4px">+P ${C.fmt(mNote.extraProtein, 1)}g</span>` : ""}
                    ${mNote.extraCarbs > 0 ? `<span class="badge" style="margin-left:4px">+C ${C.fmt(mNote.extraCarbs, 1)}g</span>` : ""}
                    ${mNote.extraFat > 0 ? `<span class="badge" style="margin-left:4px">+F ${C.fmt(mNote.extraFat, 1)}g</span>` : ""}
                  </div>
                  <div class="row" style="gap:4px">
                    <button type="button" class="btn btn-ghost btn-sm" data-toggle-meal-note="${esc(mKey)}" title="แก้ไขหมายเหตุ">✏️</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-del-meal-note="${esc(mKey)}" style="color:var(--danger)" title="ลบหมายเหตุ">×</button>
                  </div>
                </div>` : ""}

              ${mLogs.length === 0 && !mNote ? `<div class="card-sub" style="margin:0">ยังไม่มีรายการในมื้อนี้</div>` : mLogs.map((l) => {
                if (ui.editingLogId === l.id) {
                  return `<form class="edit-flog-form row" data-edit-flog-id="${l.id}" style="padding:8px 0;border-top:1px solid var(--border);gap:8px">
                    <b style="min-width:140px;font-size:12.5px">${esc(l.foodName)}</b>
                    <select name="meal" style="width:165px">${state.meals.map((mOpt) => `<option value="${esc(mOpt)}" ${l.meal === mOpt ? "selected" : ""}>${esc(mOpt)}</option>`).join("")}</select>
                    <input type="number" step="any" min="0.1" name="qty" value="${l.qty}" style="width:85px" required />
                    <span style="font-size:12px;color:var(--muted)">${esc(l.unit)}</span>
                    <button type="submit" class="btn btn-primary btn-sm">บันทึก</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="cancel-edit-flog">ยกเลิก</button>
                  </form>`;
                }
                return `<div class="row-between" style="padding:8px 0;border-top:1px solid var(--border);font-size:12.5px">
                  <div>
                    <b>${esc(l.foodName)}</b>
                    <span class="badge ${l.foodState === "raw" ? "badge-raw" : l.foodState === "cooked" ? "badge-cooked" : ""}">${l.foodState.toUpperCase()}</span>
                    ${l.sourceLabel ? `<span class="badge">${esc(l.sourceLabel)}</span>` : ""}
                    <div class="card-sub" style="margin:0">${l.qty} ${esc(l.unit)}</div>
                  </div>
                  <div class="row">
                    <div class="text-right">
                      <b>${C.fmt(l.snapshot.calories, 0, "N/A")} kcal</b>
                      <div class="card-sub" style="margin:0">P ${C.fmt(l.snapshot.protein, 1, "N/A")} · C ${C.fmt(l.snapshot.carbs, 1, "N/A")} · F ${C.fmt(l.snapshot.fat, 1, "N/A")}</div>
                    </div>
                    <button class="btn btn-ghost btn-sm" data-start-edit-flog="${l.id}" title="แก้ไขปริมาณ/มื้อ">✏️</button>
                    <button class="btn btn-ghost btn-sm" data-del-flog="${l.id}" style="color:var(--danger)" title="ลบรายการ">×</button>
                  </div>
                </div>`;
              }).join("")}
            </div>`;
          }).join("")}

          <form id="add-meal-cat-form" class="row" style="max-width:420px">
            <input id="new-meal-name" placeholder="เพิ่มมื้ออาหารเอง เช่น ก่อนซ้อม (Pre-Workout)" style="flex:1" />
            <button class="btn btn-outline btn-sm" type="submit">+ เพิ่มมื้อ</button>
          </form>
        </div>`;
    }

    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">โภชนาการ (Nutrition)</h1>
            <p class="page-sub">คลังอาหารส่วนตัว ${foods.length} รายการ (10 หมวด · แยกดิบ/สุกชัดเจน · Snapshot ปลอดภัยต่อข้อมูลย้อนหลัง)</p>
          </div>
        </div>
        <div class="tabs">
          <button class="tab-btn ${activeTab === "diary" ? "active" : ""}" data-ntab="diary">📝 Food Log</button>
          <button class="tab-btn ${activeTab === "foods" ? "active" : ""}" data-ntab="foods">🗂️ Food Database (${foods.length})</button>
          <button class="tab-btn ${activeTab === "favorites" ? "active" : ""}" data-ntab="favorites">⭐ Favorites (${favFoods.length})</button>
          <button class="tab-btn ${activeTab === "recipes" ? "active" : ""}" data-ntab="recipes">🍲 Saved Meals (${state.recipes.length})</button>
          <button class="tab-btn ${activeTab === "goals" ? "active" : ""}" data-ntab="goals">🎯 Goals &amp; TDEE</button>
          <button class="tab-btn ${activeTab === "analytics" ? "active" : ""}" data-ntab="analytics">📊 Analytics</button>
        </div>
        ${content}
      </div>`;
  }

  // =========================================================================
  // MODULE D: BODY PROGRESS
  // =========================================================================
  function renderInBodyTab(today, ranges) {
    const logsDesc = [...(state.inbodyLogs || [])].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
    const logsAsc = logsDesc.slice().reverse();
    const cutoff = C.addDays(today, -ranges[ui.bodyRange]);
    const filteredAsc = ui.bodyRange === "all" ? logsAsc : logsAsc.filter((l) => l.measuredAt.slice(0, 10) >= cutoff);

    const latest = logsDesc[0] || null;
    const prev = logsDesc[1] || null;
    const cards = C.buildInBodyCards(latest, prev);
    const consistency = C.evaluateInBodyConsistency(prev, latest);

    const cmpCurr = logsDesc.find((l) => l.id === ui.inbodyCmpCurrId) || latest;
    const cmpPrev = logsDesc.find((l) => l.id === ui.inbodyCmpPrevId) || prev;
    const cmpRows = C.buildInBodyCards(cmpCurr, cmpPrev);
    const cmpConsistency = C.evaluateInBodyConsistency(cmpPrev, cmpCurr);

    // Nutrition & Workout context in selected period
    const startDate = ui.bodyRange === "all" && logsAsc.length ? logsAsc[0].measuredAt.slice(0, 10) : cutoff;
    const totalDays = Math.max(1, C.diffDays(startDate, today) + 1);
    const nutrDates = new Set([
      ...state.foodLogs.filter((l) => l.date >= startDate && l.date <= today).map((l) => l.date),
      ...Object.values(state.mealNotes || {})
        .filter((n) => n && n.date >= startDate && n.date <= today && (n.extraCalories > 0 || n.extraProtein > 0))
        .map((n) => n.date)
    ]);
    let sumCal = 0, sumPro = 0, sumCarb = 0, sumFat = 0, calN = 0, proN = 0;
    for (const d of nutrDates) {
      const dn = dayNutrition(d);
      if (dn.agg.totals.calories != null) { sumCal += dn.agg.totals.calories; calN++; }
      if (dn.agg.totals.protein != null) { sumPro += dn.agg.totals.protein; proN++; }
      if (dn.agg.totals.carbs != null) sumCarb += dn.agg.totals.carbs;
      if (dn.agg.totals.fat != null) sumFat += dn.agg.totals.fat;
    }
    const goal = activeNutritionGoalFor(today);
    const periodWorkouts = state.sessions.filter((s) => s.status === "completed" && s.date >= startDate && s.date <= today);
    const wksPerWk = periodWorkouts.length / Math.max(1, totalDays / 7);
    const periodPrs = state.prs.filter((p) => p.date >= startDate && p.date <= today).length;

    const editItem = ui.inbodyEditId ? logsDesc.find((l) => l.id === ui.inbodyEditId) : null;
    const defaultDt = editItem ? editItem.measuredAt.slice(0, 16) : `${today}T07:30`;

    // Cautious Progress Analysis
    const analysisLines = [];
    if (filteredAsc.length < 2) {
      analysisLines.push("ข้อมูลยังไม่เพียงพอ: ต้องมีผลสแกน InBody อย่างน้อย 2 ครั้งในช่วงเวลาที่เลือกเพื่อประเมินแนวโน้ม");
    } else {
      const f = filteredAsc[0], l = filteredAsc[filteredAsc.length - 1];
      const spanDays = C.diffDays(f.measuredAt.slice(0, 10), l.measuredAt.slice(0, 10));
      const wD = l.weightKg - f.weightKg, smmD = l.smmKg - f.smmKg, bfmD = l.bfmKg - f.bfmKg, pbfD = l.pbfPct - f.pbfPct;
      if (spanDays < 14) analysisLines.push(`ระยะห่างระหว่างสแกนเพียง ${spanDays} วัน — ค่า BIA ระยะสั้นไวต่อระดับน้ำและไกลโคเจนมาก ควรดูแนวโน้มระยะ 2–4 สัปดาห์ขึ้นไป`);
      analysisLines.push(`แนวโน้มน้ำหนักโดยประมาณ: ${wD >= 0 ? "+" : ""}${wD.toFixed(1)} kg ตลอด ${spanDays} วัน (${filteredAsc.length} ครั้ง)`);
      if (Math.abs(smmD) < 0.2 && bfmD < -0.2) {
        analysisLines.push(`แนวโน้มเชิงบวกที่เป็นไปได้: มวลกล้ามเนื้อ (SMM) ค่อนข้างคงที่ (${smmD >= 0 ? "+" : ""}${smmD.toFixed(1)} kg) ขณะที่มวลไขมัน (BFM) ลดลง (${bfmD.toFixed(1)} kg, ${pbfD.toFixed(1)} pp) ทั้งนี้ความผันผวนของการวัดอาจมีส่วนร่วม`);
      } else {
        analysisLines.push(`SMM เปลี่ยนแปลงโดยประมาณ ${smmD >= 0 ? "+" : ""}${smmD.toFixed(1)} kg · BFM ${bfmD >= 0 ? "+" : ""}${bfmD.toFixed(1)} kg · PBF ${pbfD >= 0 ? "+" : ""}${pbfD.toFixed(1)} percentage points (pp)`);
      }
      if (calN >= 4) {
        analysisLines.push(`บริบทโภชนาการ (${calN} วันที่บันทึก): แคลอรี่เฉลี่ย ~${Math.round(sumCal / calN).toLocaleString()} kcal/วัน · โปรตีน ~${proN ? Math.round(sumPro / proN) : "—"} g/วัน`);
      }
      if (periodWorkouts.length >= 2) {
        analysisLines.push(`บริบทการซ้อม: ซ้อมเฉลี่ย ${wksPerWk.toFixed(1)} วัน/สัปดาห์ (${periodWorkouts.length} เซสชัน${periodPrs ? `, ${periodPrs} PR ใหม่` : ""})`);
      }
    }

    const fmtS = (v, dec) => `${v > 0 ? "+" : ""}${C.fmt(v, dec)}`;
    const ptsOf = (key) => filteredAsc.filter((l) => l[key] != null).map((l) => ({ label: l.measuredAt.slice(5, 10), value: Number(l[key]) }));

    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">Body Composition &amp; InBody Analytics</h1>
            <p class="page-sub">ติดตามผล InBody รายละเอียดครบทุกมิติ เปรียบเทียบย้อนหลัง ตรวจความสม่ำเสมอเงื่อนไข BIA และเชื่อมโภชนาการ/การซ้อม</p>
          </div>
          <button class="btn btn-primary btn-sm" id="toggle-inbody-form-btn">${ui.inbodyFormOpen ? "ปิดฟอร์ม" : "+ บันทึกผล InBody ใหม่"}</button>
        </div>
        <div class="tabs">
          <button class="tab-btn active" data-btab="inbody">🧬 InBody Analytics (${logsDesc.length})</button>
          <button class="tab-btn" data-btab="metrics">⚖️ สัดส่วนทั่วไป (${state.bodyMeasurements.length})</button>
          <button class="tab-btn" data-btab="photos">📷 รูปความก้าวหน้า (${state.progressPhotos.length})</button>
        </div>

        <div class="stack">
          ${ui.inbodyFormOpen ? `
            <div class="card">
              <div class="card-title">${editItem ? "แก้ไขบันทึก InBody" : "บันทึกผล InBody ใหม่ (Manual Entry)"}</div>
              <div class="card-sub">ช่องที่ติด * จำเป็นต้องกรอก ระบบจะตรวจสอบความสมเหตุสมผลทางสรีรวิทยาและไม่เขียนทับประวัติเดิม</div>
              <form id="inbody-form" class="stack" style="gap:12px">
                <div class="grid grid-4" style="gap:10px">
                  <div class="field"><label>วัน-เวลาที่วัด *</label><input type="datetime-local" id="ib-dt" value="${defaultDt}" required /></div>
                  <div class="field"><label>Weight (kg) *</label><input type="number" step="0.1" id="ib-wt" value="${editItem?.weightKg ?? ""}" required /></div>
                  <div class="field"><label>SMM กล้ามเนื้อ (kg) *</label><input type="number" step="0.1" id="ib-smm" value="${editItem?.smmKg ?? ""}" required /></div>
                  <div class="field"><label>BFM ไขมัน (kg) *</label><input type="number" step="0.1" id="ib-bfm" value="${editItem?.bfmKg ?? ""}" required /></div>
                  <div class="field"><label>PBF % ไขมัน (%) *</label><input type="number" step="0.1" id="ib-pbf" value="${editItem?.pbfPct ?? ""}" required /></div>
                  <div class="field"><label>TBW น้ำในร่างกาย (kg)</label><input type="number" step="0.1" id="ib-tbw" value="${editItem?.tbwKg ?? ""}" /></div>
                  <div class="field"><label>BMI (kg/m²)</label><input type="number" step="0.1" id="ib-bmi" value="${editItem?.bmi ?? ""}" /></div>
                  <div class="field"><label>BMR (kcal)</label><input type="number" id="ib-bmr" value="${editItem?.bmrKcal ?? ""}" /></div>
                  <div class="field"><label>Protein Mass (kg)</label><input type="number" step="0.1" id="ib-prot" value="${editItem?.proteinKg ?? ""}" /></div>
                  <div class="field"><label>Mineral Mass (kg)</label><input type="number" step="0.01" id="ib-min" value="${editItem?.mineralKg ?? ""}" /></div>
                  <div class="field"><label>Visceral Fat Level</label><input type="number" step="0.5" id="ib-vf" value="${editItem?.visceralFat ?? ""}" /></div>
                  <div class="field"><label>InBody Score</label><input type="number" step="1" id="ib-score" value="${editItem?.inbodyScore ?? ""}" /></div>
                </div>
                <div style="border-top:1px solid var(--border);padding-top:10px">
                  <div style="font-size:12px;font-weight:700;margin-bottom:8px;color:var(--muted)">เงื่อนไขก่อนวัด (สำหรับตรวจความสม่ำเสมอ BIA — ไม่ปรับแก้ค่าดิบ)</div>
                  <div class="grid grid-4" style="gap:10px">
                    <div class="field"><label>เว้นมื้ออาหารล่าสุด (ชม.)</label><input type="number" step="0.5" min="0" id="ib-meal" value="${editItem?.mealHrs ?? ""}" placeholder="เช่น 10 (ท้องว่าง)" /></div>
                    <div class="field"><label>เว้นดื่มน้ำล่าสุด (นาที)</label><input type="number" min="0" id="ib-water" value="${editItem?.waterMins ?? ""}" placeholder="เช่น 60" /></div>
                    <div class="field"><label>ออกกำลังกายก่อนวัด?</label>
                      <select id="ib-ex">
                        <option value="">ไม่ระบุ</option>
                        <option value="false" ${editItem?.exercisedBefore === false ? "selected" : ""}>ไม่ได้ออกก่อนวัด</option>
                        <option value="true" ${editItem?.exercisedBefore === true ? "selected" : ""}>ออกกำลังกายก่อนวัด</option>
                      </select>
                    </div>
                    <div class="field"><label>เข้าห้องน้ำก่อนวัด?</label>
                      <select id="ib-rr">
                        <option value="">ไม่ระบุ</option>
                        <option value="true" ${editItem?.restroomBefore === true ? "selected" : ""}>เข้าแล้ว</option>
                        <option value="false" ${editItem?.restroomBefore === false ? "selected" : ""}>ไม่ได้เข้า</option>
                      </select>
                    </div>
                    <div class="field" style="grid-column:span 2"><label>หมายเหตุเงื่อนไข/การดื่มน้ำ</label><input id="ib-cnotes" value="${esc(editItem?.condNotes || "")}" placeholder="เช่น เช้าท้องว่าง, กินเค็มเมื่อคืน..." /></div>
                    <div class="field" style="grid-column:span 2"><label>โน้ตเพิ่มเติม (รุ่นเครื่อง InBody ฯลฯ)</label><input id="ib-notes" value="${esc(editItem?.notes || "")}" placeholder="เช่น InBody 570 ที่ยิม" /></div>
                  </div>
                </div>
                <div class="row" style="justify-content:flex-end">
                  <button type="button" class="btn btn-outline btn-sm" id="cancel-inbody-form-btn">ยกเลิก</button>
                  <button type="submit" class="btn btn-primary btn-sm">💾 ${editItem ? "อัปเดตผล InBody" : "บันทึกผล InBody"}</button>
                </div>
              </form>
            </div>` : ""}

          ${logsDesc.length === 0 ? `
            <div class="empty">
              ยังไม่มีบันทึกผล InBody — กดปุ่ม <b>+ บันทึกผล InBody ใหม่</b> ด้านบนเพื่อเริ่มติดตาม SMM, BFM, PBF, TBW, BMI และ BMR
            </div>` : `
            ${consistency.level !== "insufficient_data" ? `
              <div class="alert ${consistency.level === "significant_variance" ? "alert-warn" : consistency.level === "consistent" ? "alert-success" : ""}">
                <b>ความสม่ำเสมอเงื่อนไขการวัด (ล่าสุด vs ครั้งก่อน): ${esc(consistency.headline)}</b>
                ${consistency.warning ? `<div style="margin-top:4px">${esc(consistency.warning)}</div>` : ""}
                <div style="margin-top:4px;font-size:11.5px;opacity:0.9">${consistency.reasons.map((r) => `• ${esc(r)}`).join("<br/>")}</div>
              </div>` : ""}

            <div class="row-between">
              <div class="card-sub" style="margin:0">สแกนล่าสุด: <b>${latest.measuredAt.replace("T", " ").slice(0, 16)}</b></div>
              <div class="row">${["7d", "30d", "90d", "6m", "1y", "all"].map((rk) => `<button class="btn btn-sm btn-pill ${ui.bodyRange === rk ? "btn-primary" : "btn-outline"}" data-brange="${rk}">${rk.toUpperCase()}</button>`).join("")}</div>
            </div>

            <!-- Section A: 7 Key Metrics Cards -->
            <div class="grid grid-4">
              ${cards.map((c) => {
                const badgeCls = c.sentiment === "favorable" ? "badge-cooked" : c.sentiment === "caution" ? "badge-warn" : "";
                const arrow = c.trend === "increase" ? "↗" : c.trend === "decrease" ? "↘" : c.trend === "stable" ? "→" : "";
                return `<div class="card card-hover">
                  <div class="row-between">
                    <span class="card-sub" style="margin:0">${esc(c.label)}</span>
                    <span class="badge ${badgeCls}">${arrow} ${c.trend}</span>
                  </div>
                  <div class="kpi-val" style="font-size:22px">${c.latest != null ? C.fmt(c.latest, c.dec) : "N/A"} <span class="kpi-unit">${c.latest != null ? c.unit : ""}</span></div>
                  <div class="card-sub" style="margin:6px 0 0">
                    ${c.diff != null ? `ต่าง: <b>${fmtS(c.diff, c.dec)} ${c.diffUnit}</b>${c.pct != null ? ` (${fmtS(c.pct, 1)}%)` : ""}` : "ยังไม่มีครั้งก่อนเปรียบเทียบ"}
                    ${c.previous != null ? `<br/>ครั้งก่อน: ${C.fmt(c.previous, c.dec)} ${c.unit}` : ""}
                  </div>
                </div>`;
              }).join("")}
            </div>

            <!-- Section B: 5 Separate Charts -->
            <div class="grid grid-2">
              <div class="card"><div class="card-title">Body Weight History (kg)</div>${svgLineChart(ptsOf("weightKg"), "#10b981", "kg")}</div>
              <div class="card"><div class="card-title">Skeletal Muscle Mass — SMM (kg)</div>${svgLineChart(ptsOf("smmKg"), "#38bdf8", "kg")}</div>
              <div class="card"><div class="card-title">Body Fat Mass — BFM (kg)</div>${svgLineChart(ptsOf("bfmKg"), "#f59e0b", "kg")}</div>
              <div class="card"><div class="card-title">Percent Body Fat — PBF (%)</div>${svgLineChart(ptsOf("pbfPct"), "#f43f5e", "%")}</div>
              <div class="card" style="grid-column:1/-1"><div class="card-title">Total Body Water — TBW (kg)</div>${svgLineChart(ptsOf("tbwKg"), "#a78bfa", "kg")}</div>
            </div>

            <!-- Section C: Measurement Comparison -->
            <div class="card stack">
              <div class="row-between">
                <div>
                  <div class="card-title">เปรียบเทียบผลสแกน (Measurement Comparison)</div>
                  <div class="card-sub" style="margin:0">แยกความต่างของ % ไขมันเป็น percentage points (pp) ชัดเจน</div>
                </div>
                <div class="row">
                  <select id="ib-cmp-prev" style="width:190px">
                    <option value="">เลือกครั้งก่อนหน้า</option>
                    ${logsDesc.map((l) => `<option value="${l.id}" ${cmpPrev?.id === l.id ? "selected" : ""}>ก่อน: ${l.measuredAt.slice(0, 10)} (${l.weightKg}kg)</option>`).join("")}
                  </select>
                  <span>vs</span>
                  <select id="ib-cmp-curr" style="width:190px">
                    ${logsDesc.map((l) => `<option value="${l.id}" ${cmpCurr?.id === l.id ? "selected" : ""}>ปัจจุบัน: ${l.measuredAt.slice(0, 10)} (${l.weightKg}kg)</option>`).join("")}
                  </select>
                </div>
              </div>
              ${cmpConsistency.warning ? `<div class="alert alert-warn">⚠️ ${esc(cmpConsistency.warning)}</div>` : ""}
              <div class="table-wrap"><table>
                <thead><tr><th>Metric</th><th class="text-right">Previous</th><th class="text-right">Current</th><th class="text-right">Difference</th></tr></thead>
                <tbody>${cmpRows.map((r) => `
                  <tr>
                    <td><b>${esc(r.label)}</b> ${r.meaningful ? `<span class="badge">Notable</span>` : ""}</td>
                    <td class="text-right">${r.previous != null ? `${C.fmt(r.previous, r.dec)} ${r.unit}` : "—"}</td>
                    <td class="text-right"><b>${r.current != null ? `${C.fmt(r.current, r.dec)} ${r.unit}` : "—"}</b></td>
                    <td class="text-right" style="color:${r.sentiment === "favorable" ? "var(--brand)" : r.sentiment === "caution" ? "var(--warning)" : "inherit"}">
                      ${r.diff != null ? `<b>${fmtS(r.diff, r.dec)} ${r.pp ? "percentage points" : r.diffUnit}</b>${r.pct != null ? ` (${fmtS(r.pct, 1)}%)` : ""}` : "—"}
                    </td>
                  </tr>`).join("")}</tbody>
              </table></div>
            </div>

            <!-- Section D: Progress Analysis + Nutrition & Workout Context -->
            <div class="grid grid-3">
              <div class="card stack" style="grid-column:span 2">
                <div class="card-title">วิเคราะห์ความก้าวหน้าอย่างระมัดระวัง (${ui.bodyRange.toUpperCase()})</div>
                ${analysisLines.map((line) => `<div class="alert">${esc(line)}</div>`).join("")}
                <div class="card-sub" style="margin:0">⚠️ InBody ใช้หลักการ BIA ซึ่งไวต่อระดับน้ำ อาหาร และการออกกำลังกาย การเปลี่ยนแปลงระยะสั้นไม่จำเป็นต้องสะท้อนการเพิ่มกล้ามเนื้อหรือลดไขมันจริงเสมอไป</div>
              </div>
              <div class="stack">
                <div class="card" style="font-size:12.5px">
                  <div class="card-title">🥗 โภชนาการช่วง ${ui.bodyRange.toUpperCase()}</div>
                  <div class="card-sub">บันทึกแล้ว ${nutrDates.size} / ${totalDays} วัน</div>
                  <div>แคลอรี่เฉลี่ย: <b>${calN ? C.fmt(sumCal / calN, 0) : "—"} kcal</b> ${goal ? `/ ${goal.calories}` : ""}</div>
                  <div>โปรตีนเฉลี่ย: <b>${proN ? C.fmt(sumPro / proN, 1) : "—"} g</b> ${goal ? `/ ${goal.protein}g` : ""}</div>
                  <div>คาร์บ / ไขมัน: ${calN ? `${C.fmt(sumCarb / calN, 0)}g / ${C.fmt(sumFat / calN, 0)}g` : "—"}</div>
                </div>
                <div class="card" style="font-size:12.5px">
                  <div class="card-title">🏋️ การซ้อมช่วง ${ui.bodyRange.toUpperCase()}</div>
                  <div>จำนวนครั้งที่ซ้อมจบ: <b>${periodWorkouts.length} ครั้ง</b></div>
                  <div>ความถี่เฉลี่ย: <b>${periodWorkouts.length ? `${wksPerWk.toFixed(1)} วัน/สัปดาห์` : "—"}</b></div>
                  <div>สถิติส่วนตัว (PR) ใหม่: <b>${periodPrs} รายการ</b></div>
                </div>
              </div>
            </div>

            <!-- Scan History Table -->
            <div class="card table-wrap">
              <div class="card-title" style="margin-bottom:8px">ประวัติผลสแกน InBody ทั้งหมด (${logsDesc.length})</div>
              <table>
                <thead><tr><th>วัน-เวลา</th><th class="text-right">Weight</th><th class="text-right">SMM</th><th class="text-right">BFM</th><th class="text-right">PBF</th><th class="text-right">TBW</th><th class="text-right">BMI/BMR</th><th></th></tr></thead>
                <tbody>${logsDesc.map((l) => `
                  <tr>
                    <td><b>${l.measuredAt.replace("T", " ").slice(0, 16)}</b></td>
                    <td class="text-right">${C.fmt(l.weightKg, 1)} kg</td>
                    <td class="text-right" style="color:var(--info)"><b>${C.fmt(l.smmKg, 1)} kg</b></td>
                    <td class="text-right">${C.fmt(l.bfmKg, 1)} kg</td>
                    <td class="text-right"><b>${C.fmt(l.pbfPct, 1)}%</b></td>
                    <td class="text-right">${l.tbwKg != null ? C.fmt(l.tbwKg, 1) + " kg" : "—"}</td>
                    <td class="text-right">${l.bmi ?? "—"} / ${l.bmrKcal ?? "—"}</td>
                    <td class="text-right">
                      <button class="btn btn-ghost btn-sm" data-edit-inbody="${l.id}">แก้ไข</button>
                      <button class="btn btn-ghost btn-sm" data-del-inbody="${l.id}" style="color:var(--danger)">ลบ</button>
                    </td>
                  </tr>`).join("")}</tbody>
              </table>
            </div>`}
        </div>
      </div>`;
  }

  function renderBody() {
    const wu = state.settings.weightUnit;
    const lu = state.settings.lengthUnit;
    const today = C.todayStr();
    const ranges = { "7d": 7, "30d": 30, "90d": 90, "6m": 180, "1y": 365, all: 99999 };
    if (ui.bodyTab === "inbody") return renderInBodyTab(today, ranges);
    const cutoff = C.addDays(today, -ranges[ui.bodyRange]);
    const chrono = [...state.bodyMeasurements].sort((a, b) => a.date.localeCompare(b.date));
    const filtered = ui.bodyRange === "all" ? chrono : chrono.filter((m) => m.date >= cutoff);
    const delta = C.bodyDelta(filtered);

    if (ui.bodyTab === "photos") {
      return `
        <div class="anim-page">
          <div class="page-header"><div><h1 class="page-title">รูปความก้าวหน้า (Private Progress Photos)</h1></div></div>
          <div class="tabs">
            <button class="tab-btn" data-btab="inbody">🧬 InBody Analytics (${(state.inbodyLogs || []).length})</button>
            <button class="tab-btn" data-btab="metrics">⚖️ สัดส่วนทั่วไป (${state.bodyMeasurements.length})</button>
            <button class="tab-btn active" data-btab="photos">📷 รูปความก้าวหน้า (${state.progressPhotos.length})</button>
          </div>
          <div class="stack">
            <div class="card">
              <div class="card-title">อัปโหลดรูปความก้าวหน้า (เก็บส่วนตัวในเครื่องเท่านั้น)</div>
              <form id="upload-photo-form" class="grid grid-4" style="gap:10px;margin-top:8px;align-items:end">
                <div class="field"><label>วันที่</label><input type="date" id="ph-date" value="${today}" required /></div>
                <div class="field"><label>มุมภาพ</label><select id="ph-cat"><option value="front">ด้านหน้า (Front)</option><option value="side">ด้านข้าง (Side)</option><option value="back">ด้านหลัง (Back)</option></select></div>
                <div class="field"><label>ไฟล์รูปภาพ</label><input type="file" id="ph-file" accept="image/*" required /></div>
                <button class="btn btn-primary btn-sm" type="submit">+ บันทึกรูป</button>
              </form>
            </div>
            ${state.progressPhotos.length === 0 ? `<div class="empty">ยังไม่มีรูปความก้าวหน้า</div>` : `
              <div class="photo-grid">
                ${state.progressPhotos.slice().reverse().map((p) => `
                  <div class="photo-card">
                    <img src="${p.dataUrl}" alt="${esc(p.category)}" />
                    <div class="row-between" style="padding:8px 10px;font-size:12px">
                      <span><b>${p.date}</b> · ${p.category}</span>
                      <button class="btn btn-ghost btn-sm" data-del-photo="${p.id}" style="color:var(--danger)">ลบ</button>
                    </div>
                  </div>`).join("")}
              </div>`}
          </div>
        </div>`;
    }

    const wtPts = filtered.filter((m) => m.weightKg != null).map((m) => ({ label: m.date.slice(5), value: C.dispWeight(m.weightKg, wu) }));
    const bfPts = filtered.filter((m) => m.bodyFatPct != null).map((m) => ({ label: m.date.slice(5), value: m.bodyFatPct }));
    const msPts = filtered.filter((m) => m.muscleMassKg != null).map((m) => ({ label: m.date.slice(5), value: C.dispWeight(m.muscleMassKg, wu) }));
    const wsPts = filtered.filter((m) => m.waistCm != null).map((m) => ({ label: m.date.slice(5), value: C.dispLen(m.waistCm, lu) }));

    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">สัดส่วนร่างกาย (Body Progress)</h1>
            <p class="page-sub">แยกค่าที่วัดจริง (M) ออกจากค่าคำนวณ (C) พร้อมเตือนเมื่อเปรียบเทียบข้ามอุปกรณ์</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="toggle-body-form-btn">${ui.showBodyForm ? "ปิดฟอร์ม" : "+ บันทึกสัดส่วนใหม่"}</button>
        </div>
        <div class="tabs">
          <button class="tab-btn" data-btab="inbody">🧬 InBody Analytics (${(state.inbodyLogs || []).length})</button>
          <button class="tab-btn active" data-btab="metrics">⚖️ สัดส่วนทั่วไป (${state.bodyMeasurements.length})</button>
          <button class="tab-btn" data-btab="photos">📷 รูปความก้าวหน้า (${state.progressPhotos.length})</button>
        </div>
        <div class="stack">
          ${ui.showBodyForm ? `
          <div class="card">
            <div class="card-title">บันทึกสัดส่วนร่างกายใหม่</div>
            <form id="add-body-form" class="grid grid-4" style="gap:10px;margin-top:8px">
              <div class="field"><label>วันที่ *</label><input type="date" id="b-date" value="${today}" required /></div>
              <div class="field"><label>น้ำหนัก (${wu})</label><input type="number" step="0.1" id="b-weight" /></div>
              <div class="field"><label>ไขมัน (%)</label><input type="number" step="0.1" id="b-bf" /></div>
              <div class="field"><label>มวลไขมันที่วัดจริง (${wu})</label><input type="number" step="0.1" id="b-fm" placeholder="ว่าง = คำนวณอัตโนมัติ" /></div>
              <div class="field"><label>มวลกล้ามเนื้อ (${wu})</label><input type="number" step="0.1" id="b-mm" /></div>
              <div class="field"><label>รอบเอว (${lu})</label><input type="number" step="0.1" id="b-waist" /></div>
              <div class="field"><label>รอบอก (${lu})</label><input type="number" step="0.1" id="b-chest" /></div>
              <div class="field"><label>อุปกรณ์ที่ใช้วัด</label>
                <select id="b-device"><option value="smart_scale_bia">Smart Scale (BIA)</option><option value="inbody">InBody</option><option value="dexa">DEXA</option><option value="caliper">Caliper</option><option value="tape">สายวัด / ตาชั่งปกติ</option></select>
              </div>
              <div style="grid-column:1/-1;text-align:right"><button class="btn btn-primary btn-sm" type="submit">+ บันทึกสัดส่วน</button></div>
            </form>
          </div>` : ""}

          <div class="row">
            ${["7d", "30d", "90d", "6m", "1y", "all"].map((rk) => `<button class="btn btn-sm btn-pill ${ui.bodyRange === rk ? "btn-primary" : "btn-outline"}" data-brange="${rk}">${rk.toUpperCase()}</button>`).join("")}
          </div>

          ${delta.deviceWarning ? `<div class="alert alert-warn">⚠️ ${esc(delta.deviceWarning)}</div>` : ""}

          <div class="grid grid-2">
            <div class="card"><div class="card-title">กราฟน้ำหนัก (${wu})</div>${svgLineChart(wtPts, "#10b981", wu)}</div>
            <div class="card"><div class="card-title">กราฟ % ไขมัน</div>${svgLineChart(bfPts, "#f59e0b", "%")}</div>
            <div class="card"><div class="card-title">กราฟมวลกล้ามเนื้อ (${wu})</div>${svgLineChart(msPts, "#38bdf8", wu)}</div>
            <div class="card"><div class="card-title">กราฟรอบเอว (${lu})</div>${svgLineChart(wsPts, "#a78bfa", lu)}</div>
          </div>

          <div class="card table-wrap">
            <div class="card-title" style="margin-bottom:8px">ประวัติการวัดทั้งหมด</div>
            ${chrono.length === 0 ? `<div class="empty">ยังไม่มีข้อมูลการวัด</div>` : `<table>
              <thead><tr><th>วันที่</th><th class="text-right">น้ำหนัก</th><th class="text-right">BF%</th><th class="text-right">Fat Mass</th><th class="text-right">Lean Mass</th><th class="text-right">Muscle</th><th class="text-right">เอว</th><th>อุปกรณ์</th><th></th></tr></thead>
              <tbody>${chrono.slice().reverse().map((m) => {
                const r = C.resolveBody(m);
                return `<tr>
                  <td><b>${m.date}</b></td>
                  <td class="text-right">${r.weightKg != null ? C.fmt(C.dispWeight(r.weightKg, wu), 1) : "—"}</td>
                  <td class="text-right">${r.bodyFatPct != null ? C.fmt(r.bodyFatPct, 1) + "%" : "—"}</td>
                  <td class="text-right">${r.fatMassKg != null ? `${C.fmt(C.dispWeight(r.fatMassKg, wu), 1)} <span class="badge">${r.fatMassSource === "measured" ? "M" : "C"}</span>` : "—"}</td>
                  <td class="text-right">${r.leanMassKg != null ? C.fmt(C.dispWeight(r.leanMassKg, wu), 1) : "—"}</td>
                  <td class="text-right">${r.muscleMassKg != null ? C.fmt(C.dispWeight(r.muscleMassKg, wu), 1) : "—"}</td>
                  <td class="text-right">${m.waistCm != null ? C.fmt(C.dispLen(m.waistCm, lu), 1) : "—"}</td>
                  <td>${esc(m.device || "—")}</td>
                  <td class="text-right"><button class="btn btn-ghost btn-sm" data-del-body="${m.id}" style="color:var(--danger)">×</button></td>
                </tr>`;
              }).join("")}</tbody>
            </table>`}
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // MODULE E: ANALYTICS & RECOMMENDATIONS
  // =========================================================================
  function renderAnalytics() {
    const today = C.todayStr();
    const activeGoal = activeNutritionGoalFor(today);

    const daily7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = C.addDays(today, -i);
      const dn = dayNutrition(d);
      daily7.push({ date: d, count: dn.agg.count, totals: dn.agg.totals });
    }

    const sortedBody = [...state.bodyMeasurements].sort((a, b) => a.date.localeCompare(b.date));
    const wAvgs = C.weeklyWeightAvgs(sortedBody, state.settings.weekStartDay);
    const completed = state.sessions.filter((s) => s.status === "completed");
    const d14 = C.addDays(today, -13);
    const d28 = C.addDays(today, -27);
    const w14 = completed.filter((s) => s.date >= d14).length;
    const wPrior = completed.filter((s) => s.date >= d28 && s.date < d14).length;

    const recs = C.generateRecommendations({
      today, dailyNutr7d: daily7, activeGoal, weeklyWeights: wAvgs, workouts14d: w14, workoutsPrior14d: wPrior
    }).filter((r) => !state.dismissedRecs[r.key]);

    const exs = allExercises();
    const byEx = new Map();
    for (const s of completed.slice().sort((a, b) => a.date.localeCompare(b.date))) {
      const grouped = new Map();
      for (const st of s.sets) {
        if (!st.completed || !C.isWorkingSet(st.setType) || !st.weightKg || !st.reps) continue;
        if (!grouped.has(st.exerciseId)) grouped.set(st.exerciseId, []);
        grouped.get(st.exerciseId).push(st);
      }
      for (const [exId, list] of grouped.entries()) {
        const topWeight = Math.max(...list.map((x) => x.weightKg));
        const volume = list.reduce((acc, x) => acc + C.setVolume(x.weightKg, x.reps), 0);
        if (!byEx.has(exId)) byEx.set(exId, []);
        byEx.get(exId).push({ date: s.date, topWeight, volume });
      }
    }
    const overloadRows = Array.from(byEx.entries())
      .filter(([, arr]) => arr.length >= 2)
      .map(([exId, arr]) => ({
        name: exs.find((e) => e.id === exId)?.name || "Exercise",
        analysis: C.analyzeOverload(arr)
      }));

    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">วิเคราะห์ผล &amp; คำแนะนำ (Analytics)</h1>
            <p class="page-sub">วิเคราะห์เชิงสถิติจากข้อมูลจริงโดยไม่พึ่ง AI ภายนอก พร้อมระบุข้อจำกัดชัดเจน</p>
          </div>
        </div>
        <div class="stack">
          <div class="card stack">
            <div class="card-title">คำแนะนำจากข้อมูลจริง (Recommendations)</div>
            ${recs.length === 0 ? `<div class="card-sub">ยังไม่มีคำแนะนำเพิ่มเติม บันทึกอาหาร การซ้อม และน้ำหนักอย่างต่อเนื่องเพื่อปลดล็อกอินไซต์</div>` : recs.map((r) => `
              <div class="alert">
                <div class="row-between">
                  <div><b>${esc(r.title)}</b> <span class="badge">${esc(r.domain)}</span> <span class="badge badge-raw">ความเชื่อมั่น: ${esc(r.confidence)}</span></div>
                  <button class="btn btn-ghost btn-sm" data-dismiss-rec="${esc(r.key)}">ปิด</button>
                </div>
                <p style="margin-top:6px">${esc(r.summary)}</p>
                <p style="margin-top:4px;font-size:11.5px;color:var(--muted)"><b>ข้อจำกัด:</b> ${esc(r.limitations)}</p>
              </div>`).join("")}
          </div>

          <div class="card stack">
            <div class="card-title">วิเคราะห์ Progressive Overload รายท่า</div>
            ${overloadRows.length === 0 ? `<div class="card-sub">บันทึกการซ้อมท่าเดียวกันอย่างน้อย 2 เซสชันเพื่อเปรียบเทียบพัฒนาการ</div>` : overloadRows.map((row) => `
              <div style="padding:12px;border:1px solid var(--border);border-radius:10px;font-size:12.5px">
                <div class="row-between">
                  <b>${esc(row.name)}</b>
                  <span class="badge ${row.analysis.status === "progressed" ? "badge-cooked" : row.analysis.status === "regressed" ? "badge-danger" : ""}">${row.analysis.status}</span>
                </div>
                <div style="margin-top:4px">${esc(row.analysis.summary)}</div>
                <div class="card-sub" style="margin:4px 0 0">${esc(row.analysis.suggestion)}</div>
              </div>`).join("")}
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // MODULE F: SETTINGS & BACKUP
  // =========================================================================
  function renderSettings() {
    const s = state.settings;
    return `
      <div class="anim-page">
        <div class="page-header">
          <div>
            <h1 class="page-title">ตั้งค่า การแจ้งเตือน &amp; สำรองข้อมูล</h1>
            <p class="page-sub">ข้อมูลเก็บในเครื่องของคุณเอง 100% สามารถส่งออก/นำเข้าไฟล์สำรอง JSON ได้ตลอดเวลา</p>
          </div>
        </div>
        <div class="stack">
          <div class="card">
            <div class="card-title">🎨 ธีมสีเว็บไซต์ (Multi-Theme &amp; Pastel Palettes)</div>
            <div class="card-sub">เลือกโทนสีที่ชอบได้ทันที — มีทั้งโทนมืดพรีเมียม สว่างมินิมอล และโทนพาสเทลละมุน 4 สไตล์</div>
            <div class="grid grid-3" style="gap:10px">
              ${THEMES.map((t) => `
                <button type="button" class="theme-swatch-btn ${s.theme === t.id ? "active" : ""}" data-settings-theme="${t.id}" style="padding:11px 12px">
                  <span class="theme-dot" style="background:${t.dot};width:24px;height:24px"></span>
                  <div>
                    <div style="font-weight:700">${esc(t.name)}</div>
                    <div style="font-size:11px;opacity:0.78">${esc(t.sub)}</div>
                  </div>
                </button>`).join("")}
            </div>
          </div>

          <div class="card">
            <div class="card-title">ตั้งค่าหน่วยวัดและระบบ</div>
            <form id="settings-form" class="grid grid-3" style="gap:10px;margin-top:10px">
              <div class="field"><label>ชื่อผู้ใช้</label><input id="s-name" value="${esc(s.displayName)}" /></div>
              <div class="field"><label>อายุ (ปี)</label><input type="number" id="s-age" value="${s.age ?? ""}" min="10" max="110" placeholder="กรอกอายุ" /></div>
              <div class="field"><label>ส่วนสูง (cm)</label><input type="number" id="s-ht" value="${s.heightCm ?? ""}" placeholder="เช่น 170" /></div>
              <div class="field"><label>น้ำหนักตั้งต้น (kg)</label><input type="number" step="0.1" id="s-wt" value="${s.defaultWeightKg ?? ""}" placeholder="เช่น 70" /></div>
              <div class="field"><label>หน่วยน้ำหนัก</label><select id="s-wu"><option value="kg" ${s.weightUnit === "kg" ? "selected" : ""}>กิโลกรัม (kg)</option><option value="lb" ${s.weightUnit === "lb" ? "selected" : ""}>ปอนด์ (lb)</option></select></div>
              <div class="field"><label>หน่วยความยาว</label><select id="s-lu"><option value="cm" ${s.lengthUnit === "cm" ? "selected" : ""}>เซนติเมตร (cm)</option><option value="in" ${s.lengthUnit === "in" ? "selected" : ""}>นิ้ว (in)</option></select></div>
              <div class="field"><label>หน่วยน้ำดื่ม</label><select id="s-water"><option value="ml" ${s.waterUnit === "ml" ? "selected" : ""}>มิลลิลิตร (ml)</option><option value="oz" ${s.waterUnit === "oz" ? "selected" : ""}>ออนซ์ (oz)</option></select></div>
              <div class="field"><label>เวลาพักเริ่มต้น (วินาที)</label><input type="number" id="s-rest" value="${s.defaultRestSec}" min="0" step="15" /></div>
              <div class="field"><label>สูตรคำนวณ 1RM</label><select id="s-1rm"><option value="epley" ${s.oneRmFormula === "epley" ? "selected" : ""}>Epley</option><option value="brzycki" ${s.oneRmFormula === "brzycki" ? "selected" : ""}>Brzycki</option></select></div>
              <div class="field"><label>เอฟเฟกต์พลุและ Motion ฉลองความสำเร็จ</label>
                <select id="s-celeb">
                  <option value="true" ${s.enableCelebrations !== false ? "selected" : ""}>เปิดใช้งาน (จุดพลุเมื่อ PR / Fat ลด / ครบเป้า)</option>
                  <option value="false" ${s.enableCelebrations === false ? "selected" : ""}>ปิดเอฟเฟกต์ฉลอง</option>
                </select>
              </div>
              <div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:8px">
                <button class="btn btn-outline btn-sm" type="button" id="test-fireworks-btn">🎆 ทดสอบจุดพลุฉลอง</button>
                <button class="btn btn-primary btn-sm" type="submit">💾 บันทึกการตั้งค่า</button>
              </div>
            </form>
          </div>

          <div class="card">
            <div class="card-title">การเตือนความจำ (Reminders)</div>
            <form id="add-reminder-form" class="row" style="margin-top:8px">
              <input id="rem-title" required placeholder="เช่น ชั่งน้ำหนักตอนเช้า / ดื่มน้ำ / บันทึกมื้อเย็น" style="flex:2;min-width:200px" />
              <input type="time" id="rem-time" value="20:00" style="width:120px" />
              <button class="btn btn-primary btn-sm" type="submit">+ เพิ่มการเตือน</button>
            </form>
            <div class="stack" style="margin-top:12px;gap:6px">
              ${state.reminders.map((r) => `
                <div class="row-between" style="padding:7px 0;border-bottom:1px solid var(--border);font-size:13px">
                  <span><b>${esc(r.title)}</b> · เวลา ${esc(r.time)}</span>
                  <div class="row">
                    <button class="btn btn-outline btn-sm" data-toggle-rem="${r.id}">${r.enabled ? "เปิดอยู่" : "ปิดอยู่"}</button>
                    <button class="btn btn-ghost btn-sm" data-del-rem="${r.id}" style="color:var(--danger)">ลบ</button>
                  </div>
                </div>`).join("")}
            </div>
          </div>

          <div class="card row-between">
            <div>
              <div class="card-title">สำรองและกู้คืนข้อมูล (JSON Backup)</div>
              <div class="card-sub" style="margin:0">ส่งออกข้อมูลทั้งหมดเป็นไฟล์ .json หรือนำเข้าไฟล์ที่เคยสำรองไว้</div>
            </div>
            <div class="row">
              <button class="btn btn-primary btn-sm" id="export-json-btn">💾 ส่งออกไฟล์ JSON</button>
              <label class="btn btn-outline btn-sm" style="cursor:pointer">📂 นำเข้าไฟล์ JSON<input type="file" id="import-json-input" accept="application/json" style="display:none" /></label>
            </div>
          </div>
        </div>
      </div>`;
  }

  // =========================================================================
  // RENDER & EVENT WIRING
  // =========================================================================
  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gym-nutrition-backup-${C.todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("💾 ส่งออกไฟล์สำรอง JSON เรียบร้อยแล้ว");
  }

  function render() {
    applyTheme(state.settings.theme);
    document.querySelectorAll("[data-module]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.module === ui.module);
    });

    const viewKey = `${ui.module}:${ui.workoutTab}:${ui.nutritionTab}:${ui.bodyTab}`;
    const viewChanged = viewKey !== lastViewKey;
    lastViewKey = viewKey;

    const root = document.getElementById("app-root");
    if (ui.module === "dashboard") root.innerHTML = renderDashboard();
    else if (ui.module === "workout") root.innerHTML = renderWorkout();
    else if (ui.module === "nutrition") root.innerHTML = renderNutrition();
    else if (ui.module === "body") root.innerHTML = renderBody();
    else if (ui.module === "analytics") root.innerHTML = renderAnalytics();
    else if (ui.module === "settings") root.innerHTML = renderSettings();

    if (!viewChanged) {
      root.querySelectorAll(".anim-page, .stagger-1, .stagger-2, .stagger-3, .stagger-4").forEach((el) => {
        el.style.animation = "none";
      });
    }

    renderFloatingTimer();
    renderThemePopover();
    wireEvents();
  }

  function wireEvents() {
    const root = document.getElementById("app-root");

    root.querySelectorAll("[data-goto]").forEach((el) => {
      el.addEventListener("click", () => {
        ui.module = el.dataset.goto;
        if (el.dataset.subtab && ui.module === "nutrition") ui.nutritionTab = el.dataset.subtab;
        render();
      });
    });

    // Dashboard
    document.getElementById("dash-add-water")?.addEventListener("click", () => {
      const today = C.todayStr();
      const prev = dayNutrition(today);
      state.waterLogs.push({ id: uid("wt"), date: today, amountMl: 500 });
      save(); render(); toast("💧 บันทึกน้ำดื่ม +500 ml แล้ว");
      checkNutritionMilestones(today, prev.agg.totals.protein || 0, prev.waterMl);
    });
    document.getElementById("reopen-session-btn")?.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      if (!sess) return;
      sess.status = "in_progress";
      save(); render(); toast("🔓 เปิดเซสชันกลับมาแก้ไขแล้ว");
    });
    document.getElementById("delete-session-btn")?.addEventListener("click", () => {
      if (!confirm("ลบเซสชันการซ้อมนี้ใช่หรือไม่? (กดย้อนกลับได้)")) return;
      state.sessions = state.sessions.filter((s) => s.id !== ui.activeSessionId);
      ui.activeSessionId = null;
      ui.workoutTab = "hub";
      save(); render(); toast("ลบเซสชันการซ้อมแล้ว");
    });
    document.getElementById("sub-water-btn")?.addEventListener("click", () => {
      const dayEntries = state.waterLogs.filter((w) => w.date === ui.selectedDate);
      if (!dayEntries.length) return toast("ยังไม่มีรายการน้ำดื่มในวันนี้", false);
      const last = dayEntries[dayEntries.length - 1];
      state.waterLogs = state.waterLogs.filter((w) => w.id !== last.id);
      save(); render(); toast(`💧 ลบรายการน้ำล่าสุด (${last.amountMl} ml) แล้ว`);
    });
    root.querySelectorAll("[data-del-wlog]").forEach((b) => b.addEventListener("click", () => {
      state.waterLogs = state.waterLogs.filter((w) => w.id !== b.dataset.delWlog);
      save(); render(); toast("💧 ลบรายการน้ำดื่มแล้ว");
    }));
    root.querySelectorAll("[data-del-custom-food]").forEach((b) => b.addEventListener("click", () => {
      if (!confirm("ลบอาหารที่เพิ่มเองรายการนี้? (ประวัติที่เคยบันทึกในอดีตจะไม่เปลี่ยนแปลง)")) return;
      state.customFoods = state.customFoods.filter((f) => f.id !== b.dataset.delCustomFood);
      save(); render(); toast("ลบรายการอาหารที่เพิ่มเองแล้ว");
    }));
    document.getElementById("act-prev-day")?.addEventListener("click", () => {
      ui.activityDate = C.addDays(ui.activityDate || C.todayStr(), -1);
      render();
    });
    document.getElementById("act-next-day")?.addEventListener("click", () => {
      ui.activityDate = C.addDays(ui.activityDate || C.todayStr(), 1);
      render();
    });
    document.getElementById("act-today-btn")?.addEventListener("click", () => {
      ui.activityDate = C.todayStr();
      render();
    });
    document.getElementById("act-date")?.addEventListener("change", (e) => {
      if (e.target.value) {
        ui.activityDate = e.target.value;
        render();
      }
    });
    root.querySelectorAll("[data-pick-act-date]").forEach((b) => b.addEventListener("click", () => {
      ui.activityDate = b.dataset.pickActDate;
      render();
    }));
    root.querySelectorAll("[data-del-act-date]").forEach((b) => b.addEventListener("click", () => {
      const d = b.dataset.delActDate;
      if (state.activityLogs && state.activityLogs[d]) {
        delete state.activityLogs[d];
        save(); render(); toast(`ลบกิจกรรมวันที่ ${d} แล้ว`);
      }
    }));
    // Dashboard 1-tap theme bubbles + live activity kcal preview
    root.querySelectorAll("[data-quick-theme]").forEach((b) => b.addEventListener("click", () => {
      state.settings.theme = b.dataset.quickTheme;
      save(); render();
      const picked = currentThemeDef();
      toast(`${picked.emoji} เปลี่ยนเป็นธีม ${picked.name} (${picked.sub}) แล้ว`, false);
    }));
    const updateDashActPreview = () => {
      const el = document.getElementById("dash-act-preview");
      const typeEl = document.getElementById("dash-act-type");
      const valEl = document.getElementById("dash-act-val");
      if (!el || !typeEl || !valEl) return;
      const type = typeEl.value;
      const v = Number(valEl.value) || 0;
      valEl.placeholder = type === "custom_kcal" ? "kcal" : "นาที";
      const { weightKg } = getUserBmrAndWeight();
      if (type === "custom_kcal") {
        el.textContent = v > 0 ? `= ${Math.round(v)} kcal` : "กรอก kcal";
      } else if (!weightKg) {
        el.textContent = "กรอกน้ำหนักในโปรไฟล์";
      } else {
        const est = C.calcActivityItemKcal({ type, minutes: v }, weightKg, { netOnly: true });
        el.textContent = `≈ ${est} Net`;
      }
    };
    document.getElementById("dash-act-type")?.addEventListener("change", updateDashActPreview);
    document.getElementById("dash-act-val")?.addEventListener("input", updateDashActPreview);

    // TDEE Mode Switcher (Mode A: Activity Multiplier vs Mode B: Component-Based)
    root.querySelectorAll("[data-toggle-tdee-mode]").forEach((b) => b.addEventListener("click", () => {
      state.settings.tdeeMode = state.settings.tdeeMode === "component_based" ? "activity_multiplier" : "component_based";
      save(); render();
      toast(
        state.settings.tdeeMode === "component_based"
          ? "🔄 สลับเป็น Component-Based Mode (ฐาน Sedentary + บวก Net Active แยก)"
          : "🔄 สลับเป็น Activity Multiplier Mode (รวมกิจกรรมในตัวคูณ TDEE ไม่บวกซ้ำ)"
      );
    }));

    // Apple Health JSON / CSV Import (iPhone Shortcuts / Export — No Apple Watch required)
    document.getElementById("toggle-ah-import-btn")?.addEventListener("click", () => {
      ui.showAppleHealthImport = !ui.showAppleHealthImport;
      render();
    });
    const importAppleHealthText = (txt) => {
      try {
        const rows = C.parseAppleHealthPayload(txt);
        for (const r of rows) {
          const prev = state.activityLogs[r.date] || { activities: [] };
          state.activityLogs[r.date] = {
            ...prev,
            steps: r.steps != null ? r.steps : prev.steps,
            distanceKm: r.distanceKm != null ? r.distanceKm : prev.distanceKm,
            appleHealthActiveKcal: r.appleHealthActiveKcal != null ? r.appleHealthActiveKcal : prev.appleHealthActiveKcal,
            appleHealthRestingKcal: r.appleHealthRestingKcal != null ? r.appleHealthRestingKcal : prev.appleHealthRestingKcal,
            source: "Apple Health"
          };
        }
        ui.showAppleHealthImport = false;
        save(); render();
        toast(`🍎 นำเข้าข้อมูล Apple Health สำเร็จ ${rows.length} วันแล้ว (ไม่บวกซ้ำกับค่าประมาณแอป)`);
      } catch (err) {
        alert(err.message);
      }
    };
    document.getElementById("ah-import-apply-btn")?.addEventListener("click", () => {
      const txt = document.getElementById("ah-import-text")?.value || "";
      importAppleHealthText(txt);
    });
    document.getElementById("ah-import-file")?.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => importAppleHealthText(reader.result);
      reader.readAsText(file);
    });

    document.getElementById("toggle-day-act-panel")?.addEventListener("click", () => {
      ui.showDayActivityPanel = !ui.showDayActivityPanel;
      render();
    });
    document.getElementById("dash-add-act-item")?.addEventListener("click", () => {
      const targetDate = document.getElementById("act-date")?.value || ui.activityDate || C.todayStr();
      const type = document.getElementById("dash-act-type")?.value || "brisk_walk";
      const val = Number(document.getElementById("dash-act-val")?.value || 0);
      if (!val || val <= 0) return alert("กรุณาใส่จำนวนนาทีหรือแคลอรี่มากกว่า 0");
      const preset = C.ACTIVITY_PRESETS.find((p) => p.id === type);
      const curr = state.activityLogs[targetDate] || { steps: "", activeMin: "", note: "", activities: [] };
      const list = Array.isArray(curr.activities) ? [...curr.activities] : [];
      list.push({
        id: uid("act"),
        type,
        label: preset?.label || type,
        minutes: type === "custom_kcal" ? null : val,
        met: preset?.met ?? null,
        customKcal: type === "custom_kcal" ? val : null
      });
      state.activityLogs[targetDate] = { ...curr, activities: list };
      save(); render(); toast(`🏃 เพิ่มกิจกรรมวันที่ ${targetDate} แล้ว`);
    });
    root.querySelectorAll(".add-act-item-form").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const targetDate = f.dataset.actTargetDate;
      const type = f.elements.type.value;
      const mins = f.elements.minutes.value ? Number(f.elements.minutes.value) : null;
      const customKcal = f.elements.customKcal.value ? Number(f.elements.customKcal.value) : null;
      const steps = f.elements.steps.value;
      const distanceKm = f.elements.distanceKm?.value ? Number(f.elements.distanceKm.value) : null;
      const appleHealthActiveKcal = f.elements.appleHealthActiveKcal?.value ? Number(f.elements.appleHealthActiveKcal.value) : null;
      const appleHealthRestingKcal = f.elements.appleHealthRestingKcal?.value ? Number(f.elements.appleHealthRestingKcal.value) : null;
      const preset = C.ACTIVITY_PRESETS.find((p) => p.id === type);
      const curr = state.activityLogs[targetDate] || { steps: "", activeMin: "", note: "", activities: [] };
      const list = Array.isArray(curr.activities) ? [...curr.activities] : [];
      if (type && ((type === "custom_kcal" && customKcal > 0) || (type !== "custom_kcal" && (mins > 0 || customKcal > 0)))) {
        list.push({
          id: uid("act"),
          type,
          label: preset?.label || type,
          minutes: type === "custom_kcal" ? null : mins,
          met: preset?.met ?? null,
          customKcal: customKcal > 0 ? customKcal : null
        });
      }
      state.activityLogs[targetDate] = {
        ...curr,
        steps,
        distanceKm,
        appleHealthActiveKcal,
        appleHealthRestingKcal,
        activities: list
      };
      save(); render(); toast(`🏃 บันทึกข้อมูลกิจกรรมวันที่ ${targetDate} และประเมินพลังงานใหม่แล้ว`);
    }));
    root.querySelectorAll("[data-del-act-item]").forEach((b) => b.addEventListener("click", () => {
      const [d, aid] = b.dataset.delActItem.split("::");
      const curr = state.activityLogs[d];
      if (!curr || !Array.isArray(curr.activities)) return;
      curr.activities = curr.activities.filter((x) => x.id !== aid);
      save(); render(); toast("ลบรายการกิจกรรมแล้ว");
    }));
    document.getElementById("dash-activity-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const targetDate = document.getElementById("act-date")?.value || ui.activityDate || C.todayStr();
      ui.activityDate = targetDate;
      const steps = document.getElementById("act-steps").value;
      const distanceKm = document.getElementById("act-dist")?.value ? Number(document.getElementById("act-dist").value) : null;
      const appleHealthActiveKcal = document.getElementById("act-ah-kcal")?.value ? Number(document.getElementById("act-ah-kcal").value) : null;
      const activeMin = document.getElementById("act-min").value;
      const existing = state.activityLogs[targetDate] || {};
      const activities = Array.isArray(existing.activities) ? existing.activities : [];
      if (!steps && !distanceKm && !appleHealthActiveKcal && !activeMin && activities.length === 0) {
        delete state.activityLogs[targetDate];
        save(); render(); toast(`ลบข้อมูลกิจกรรมวันที่ ${targetDate} แล้ว`);
        return;
      }
      state.activityLogs[targetDate] = {
        ...existing,
        steps,
        distanceKm,
        appleHealthActiveKcal,
        activeMin,
        activities
      };
      save(); render(); toast(`✓ บันทึกก้าวเดิน/Apple Health วันที่ ${targetDate} แล้ว`);
    });

    // Workout tabs & tools
    root.querySelectorAll("[data-wtab]").forEach((b) => b.addEventListener("click", () => { ui.workoutTab = b.dataset.wtab; render(); }));
    document.getElementById("back-workout-hub")?.addEventListener("click", () => { ui.workoutTab = "hub"; render(); });
    document.getElementById("pl-target")?.addEventListener("change", (e) => { ui.plateTarget = Number(e.target.value) || 0; render(); });
    document.getElementById("pl-bar")?.addEventListener("change", (e) => { ui.plateBar = Number(e.target.value) || 0; render(); });
    document.getElementById("rm-w")?.addEventListener("change", (e) => { ui.calc1rmW = Number(e.target.value) || 0; render(); });
    document.getElementById("rm-r")?.addEventListener("change", (e) => { ui.calc1rmR = Number(e.target.value) || 1; render(); });

    const exSearch = document.getElementById("ex-search-input");
    exSearch?.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      ui.exSearch = e.target.value; render();
      const el = document.getElementById("ex-search-input");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    document.getElementById("ex-muscle-filter")?.addEventListener("change", (e) => { ui.exMuscle = e.target.value; render(); });
    document.getElementById("ex-equip-filter")?.addEventListener("change", (e) => { ui.exEquip = e.target.value; render(); });
    document.getElementById("ex-grip-filter")?.addEventListener("change", (e) => { ui.exGrip = e.target.value; render(); });
    document.getElementById("ex-clear-filters")?.addEventListener("click", () => {
      ui.exSearch = ""; ui.exGroup = "all"; ui.exMuscle = "all"; ui.exEquip = "all"; ui.exGrip = "all";
      render();
    });
    root.querySelectorAll("[data-ex-group]").forEach((b) => b.addEventListener("click", () => {
      ui.exGroup = b.dataset.exGroup;
      ui.exMuscle = "all";
      render();
    }));
    root.querySelectorAll("[data-day-ex-group]").forEach((b) => b.addEventListener("click", () => {
      const [dayId, grpId] = b.dataset.dayExGroup.split(":");
      ui.dayExGroupMap[dayId] = grpId;
      render();
    }));
    root.querySelectorAll("[data-day-ex-search]").forEach((inp) => inp.addEventListener("input", (e) => {
      const dayId = inp.dataset.dayExSearch;
      const pos = e.target.selectionStart;
      ui.dayExSearchMap[dayId] = e.target.value;
      render();
      const el = document.getElementById(`day-ex-search-${dayId}`);
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    }));
    root.querySelectorAll("[data-day-ex-equip]").forEach((sel) => sel.addEventListener("change", (e) => {
      ui.dayExEquipMap[sel.dataset.dayExEquip] = e.target.value;
      render();
    }));
    root.querySelectorAll("[data-day-ex-grip]").forEach((sel) => sel.addEventListener("change", (e) => {
      ui.dayExGripMap[sel.dataset.dayExGrip] = e.target.value;
      render();
    }));
    root.querySelectorAll("[data-quick-add-day-ex]").forEach((b) => b.addEventListener("click", () => {
      const [dayId, exId] = b.dataset.quickAddDayEx.split(":");
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      const day = prog?.days.find((d) => d.id === dayId);
      if (!day || !exId) return;
      const form = root.querySelector(`.add-day-ex-form[data-day-id="${dayId}"]`);
      const sets = Number(form?.elements?.sets?.value) || 3;
      const reps = form?.elements?.reps?.value || "8-12";
      day.exercises.push({ exerciseId: exId, targetSets: sets, targetReps: reps });
      ui.dayExSearchMap[dayId] = "";
      save(); render(); toast("✓ เพิ่มท่าเข้าวันซ้อมแล้ว");
    }));
    root.querySelectorAll("[data-quick-create-day-ex]").forEach((b) => b.addEventListener("click", () => {
      const dayId = b.dataset.quickCreateDayEx;
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      const day = prog?.days.find((d) => d.id === dayId);
      const rawName = (ui.dayExSearchMap[dayId] || "").trim();
      if (!day || !rawName) return;
      const ex = findOrCreateCustomExercise(rawName, {
        groupId: ui.dayExGroupMap[dayId] || "all",
        equip: ui.dayExEquipMap[dayId] || "all",
        grip: ui.dayExGripMap[dayId] || "all"
      });
      if (!ex) return;
      const form = root.querySelector(`.add-day-ex-form[data-day-id="${dayId}"]`);
      const sets = Number(form?.elements?.sets?.value) || 3;
      const reps = form?.elements?.reps?.value || "8-12";
      day.exercises.push({ exerciseId: ex.id, targetSets: sets, targetReps: reps });
      ui.dayExSearchMap[dayId] = "";
      save(); render(); toast(`✍️ เพิ่มท่า "${ex.name}" เข้าวันซ้อมแล้ว`);
    }));
    root.querySelectorAll(".add-day-custom-ex-form").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const dayId = f.dataset.dayId;
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      const day = prog?.days.find((d) => d.id === dayId);
      const rawName = f.elements.customName.value.trim();
      if (!day || !rawName) return;
      const ex = findOrCreateCustomExercise(rawName, {
        groupId: ui.dayExGroupMap[dayId] || "all",
        primary: f.elements.primary?.value || null,
        equip: ui.dayExEquipMap[dayId] || "all",
        grip: ui.dayExGripMap[dayId] || "all"
      });
      if (!ex) return;
      day.exercises.push({
        exerciseId: ex.id,
        targetSets: Number(f.elements.sets.value) || 3,
        targetReps: f.elements.reps.value || "8-12"
      });
      save(); render(); toast(`✍️ เพิ่มท่า "${ex.name}" เข้าวันซ้อมแล้ว`);
    }));
    root.querySelectorAll("[data-rename-custom-ex]").forEach((b) => b.addEventListener("click", () => {
      const ex = state.customExercises.find((e) => e.id === b.dataset.renameCustomEx);
      if (!ex) return;
      const nextName = prompt("แก้ไขชื่อท่าออกกำลังกาย:", ex.name);
      if (!nextName || !nextName.trim()) return;
      ex.name = nextName.trim();
      save(); render(); toast(`✏️ เปลี่ยนชื่อท่าเป็น "${ex.name}" แล้ว`);
    }));
    root.querySelectorAll("[data-sess-ex-group]").forEach((b) => b.addEventListener("click", () => {
      ui.sessionExGroup = b.dataset.sessExGroup;
      render();
    }));
    const sessSearch = document.getElementById("session-ex-search");
    sessSearch?.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      ui.sessionExSearch = e.target.value;
      render();
      const el = document.getElementById("session-ex-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    document.getElementById("session-ex-equip")?.addEventListener("change", (e) => { ui.sessionExEquip = e.target.value; render(); });
    document.getElementById("session-ex-grip")?.addEventListener("change", (e) => { ui.sessionExGrip = e.target.value; render(); });
    root.querySelectorAll("[data-quick-add-sess-ex]").forEach((b) => b.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const exId = b.dataset.quickAddSessEx;
      if (!sess || !exId) return;
      sess.sets.push({ id: uid("set"), exerciseId: exId, setType: "working", weightKg: null, reps: null, rir: null, completed: false });
      ui.sessionExSearch = "";
      save(); render(); toast("✓ เพิ่มท่าเข้าเซสชันแล้ว");
    }));
    document.getElementById("quick-create-sess-ex")?.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const rawName = (ui.sessionExSearch || "").trim();
      if (!sess || !rawName) return;
      const ex = findOrCreateCustomExercise(rawName, {
        groupId: ui.sessionExGroup,
        equip: ui.sessionExEquip,
        grip: ui.sessionExGrip
      });
      if (!ex) return;
      sess.sets.push({ id: uid("set"), exerciseId: ex.id, setType: "working", weightKg: null, reps: null, rir: null, completed: false });
      ui.sessionExSearch = "";
      save(); render(); toast(`✍️ เพิ่มท่า "${ex.name}" เข้าเซสชันแล้ว`);
    });
    document.getElementById("session-custom-ex-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const rawName = document.getElementById("session-custom-ex-name")?.value.trim();
      if (!sess || !rawName) return;
      const ex = findOrCreateCustomExercise(rawName, {
        groupId: ui.sessionExGroup,
        primary: document.getElementById("session-custom-ex-primary")?.value || null,
        equip: ui.sessionExEquip,
        grip: ui.sessionExGrip
      });
      if (!ex) return;
      sess.sets.push({ id: uid("set"), exerciseId: ex.id, setType: "working", weightKg: null, reps: null, rir: null, completed: false });
      save(); render(); toast(`✍️ เพิ่มท่า "${ex.name}" เข้าเซสชันแล้ว`);
    });

    document.getElementById("toggle-add-ex-btn")?.addEventListener("click", () => {
      ui.showAddExerciseForm = !ui.showAddExerciseForm;
      render();
    });
    document.getElementById("toggle-add-food-btn")?.addEventListener("click", () => {
      if (ui.editingFoodId) ui.editingFoodId = null;
      ui.showAddFoodForm = !ui.showAddFoodForm;
      render();
    });
    document.getElementById("toggle-recipe-builder-btn")?.addEventListener("click", () => {
      ui.showRecipeBuilder = !ui.showRecipeBuilder;
      render();
    });
    document.getElementById("toggle-body-form-btn")?.addEventListener("click", () => {
      ui.showBodyForm = !ui.showBodyForm;
      render();
    });
    document.getElementById("toggle-body-profile-btn")?.addEventListener("click", () => {
      ui.showBodyProfileForm = !ui.showBodyProfileForm;
      render();
    });
    root.querySelectorAll("[data-settings-theme]").forEach((b) => b.addEventListener("click", () => {
      state.settings.theme = b.dataset.settingsTheme;
      save(); render();
      const picked = currentThemeDef();
      toast(`🎨 เปลี่ยนเป็นธีม ${picked.name} (${picked.sub}) แล้ว`, false);
    }));

    document.getElementById("add-exercise-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.customExercises.push({
        id: uid("ex"),
        name: document.getElementById("ex-name").value.trim(),
        alt: [],
        equipment: document.getElementById("ex-equip").value,
        grip: document.getElementById("ex-grip")?.value || "standard",
        type: "strength",
        compound: document.getElementById("ex-compound").value === "true",
        primary: document.getElementById("ex-primary").value,
        secondary: [],
        instructions: document.getElementById("ex-inst").value.trim(),
        isRef: false
      });
      ui.showAddExerciseForm = false;
      save(); render(); toast("✓ เพิ่มท่าออกกำลังกายใหม่แล้ว");
    });

    document.getElementById("create-program-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const prog = {
        id: uid("prog"),
        name: document.getElementById("prog-name").value.trim(),
        split: document.getElementById("prog-split").value.trim(),
        isActive: state.programs.length === 0,
        days: []
      };
      state.programs.push(prog);
      ui.selectedProgramId = prog.id; ui.workoutTab = "program";
      save(); render(); toast("✓ สร้างโปรแกรมใหม่แล้ว");
    });

    root.querySelectorAll("[data-activate-prog]").forEach((b) => b.addEventListener("click", () => {
      state.programs.forEach((p) => { p.isActive = p.id === b.dataset.activateProg; });
      save(); render(); toast("✓ ตั้งเป็นโปรแกรมหลักแล้ว");
    }));
    root.querySelectorAll("[data-dup-prog]").forEach((b) => b.addEventListener("click", () => {
      const src = state.programs.find((p) => p.id === b.dataset.dupProg);
      if (!src) return;
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = uid("prog"); copy.name += " (Copy)"; copy.isActive = false;
      copy.days.forEach((d) => { d.id = uid("day"); });
      state.programs.push(copy);
      save(); render(); toast("📋 คัดลอกโปรแกรมแล้ว");
    }));
    root.querySelectorAll("[data-edit-prog]").forEach((b) => b.addEventListener("click", () => {
      ui.selectedProgramId = b.dataset.editProg; ui.workoutTab = "program"; render();
    }));
    root.querySelectorAll("[data-del-prog]").forEach((b) => b.addEventListener("click", () => {
      if (!confirm("ลบโปรแกรมนี้ใช่หรือไม่? (ประวัติการซ้อมเก่าจะยังคงอยู่)")) return;
      state.programs = state.programs.filter((p) => p.id !== b.dataset.delProg);
      save(); render(); toast("ลบโปรแกรมแล้ว");
    }));

    document.getElementById("add-day-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      if (!prog) return;
      prog.days.push({ id: uid("day"), name: document.getElementById("day-name").value.trim(), exercises: [] });
      save(); render(); toast("✓ เพิ่มวันซ้อมแล้ว");
    });
    root.querySelectorAll("[data-del-day]").forEach((b) => b.addEventListener("click", () => {
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      if (!prog) return;
      prog.days = prog.days.filter((d) => d.id !== b.dataset.delDay);
      save(); render();
    }));
    root.querySelectorAll(".add-day-ex-form").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      const day = prog?.days.find((d) => d.id === f.dataset.dayId);
      if (!day || !f.elements.exerciseId.value) return;
      day.exercises.push({
        exerciseId: f.elements.exerciseId.value,
        targetSets: Number(f.elements.sets.value) || 3,
        targetReps: f.elements.reps.value || "8-12"
      });
      save(); render(); toast("✓ เพิ่มท่าเข้าวันซ้อมแล้ว");
    }));
    root.querySelectorAll("[data-move-ex]").forEach((b) => b.addEventListener("click", () => {
      const [dayId, idxStr, dirStr] = b.dataset.moveEx.split(":");
      const idx = Number(idxStr), dir = Number(dirStr);
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      const day = prog?.days.find((d) => d.id === dayId);
      if (!day) return;
      const swap = idx + dir;
      if (swap < 0 || swap >= day.exercises.length) return;
      [day.exercises[idx], day.exercises[swap]] = [day.exercises[swap], day.exercises[idx]];
      save(); render();
    }));
    root.querySelectorAll("[data-rem-ex]").forEach((b) => b.addEventListener("click", () => {
      const [dayId, idxStr] = b.dataset.remEx.split(":");
      const prog = state.programs.find((p) => p.id === ui.selectedProgramId);
      const day = prog?.days.find((d) => d.id === dayId);
      if (!day) return;
      day.exercises.splice(Number(idxStr), 1);
      save(); render();
    }));

    // Workout Session
    document.getElementById("quick-blank-workout")?.addEventListener("click", () => {
      const s = { id: uid("sess"), title: "Freestyle Workout", date: C.todayStr(), status: "in_progress", sets: [] };
      state.sessions.push(s);
      ui.activeSessionId = s.id; ui.workoutTab = "session";
      save(); render(); toast("🏋️ เริ่มเซสชันการซ้อมแล้ว");
    });
    root.querySelectorAll("[data-start-day]").forEach((b) => b.addEventListener("click", () => {
      const prog = state.programs.find((p) => p.id === b.dataset.progId);
      const day = prog?.days.find((d) => d.id === b.dataset.startDay);
      if (!day) return;
      const sets = day.exercises.flatMap((de) =>
        Array.from({ length: de.targetSets }, () => ({
          id: uid("set"), exerciseId: de.exerciseId, setType: "working", weightKg: null, reps: null, rir: null, completed: false
        }))
      );
      const s = { id: uid("sess"), title: `${prog.name} — ${day.name}`, date: C.todayStr(), status: "in_progress", sets };
      state.sessions.push(s);
      ui.activeSessionId = s.id; ui.workoutTab = "session";
      save(); render(); toast(`🏋️ เริ่มซ้อม ${day.name} แล้ว`);
    }));
    root.querySelectorAll("[data-open-session]").forEach((b) => b.addEventListener("click", () => {
      ui.activeSessionId = b.dataset.openSession; ui.workoutTab = "session"; render();
    }));
    document.getElementById("session-add-ex-btn")?.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const exId = document.getElementById("session-add-ex-select").value;
      if (!sess || !exId) return;
      sess.sets.push({ id: uid("set"), exerciseId: exId, setType: "working", weightKg: null, reps: null, rir: null, completed: false });
      save(); render();
    });
    root.querySelectorAll("[data-add-set]").forEach((b) => b.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      if (!sess) return;
      sess.sets.push({ id: uid("set"), exerciseId: b.dataset.addSet, setType: "working", weightKg: null, reps: null, rir: null, completed: false });
      save(); render();
    }));
    root.querySelectorAll("[data-set-field]").forEach((el) => el.addEventListener("change", () => {
      const [setId, field] = el.dataset.setField.split(":");
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const st = sess?.sets.find((x) => x.id === setId);
      if (!st) return;
      if (field === "setType") st.setType = el.value;
      else if (field === "weight") st.weightKg = C.toKg(el.value, state.settings.weightUnit);
      else if (field === "reps") st.reps = el.value === "" ? null : Number(el.value);
      else if (field === "rir") st.rir = el.value === "" ? null : Number(el.value);
      save(); render();
    }));
    root.querySelectorAll("[data-toggle-set]").forEach((b) => b.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const st = sess?.sets.find((x) => x.id === b.dataset.toggleSet);
      if (!st) return;
      const wasDone = st.completed;
      // Check previous best weight for live PR celebration when lifting heavier!
      let prevMaxW = 0;
      if (!wasDone && C.isWorkingSet(st.setType) && st.weightKg > 0 && st.reps > 0) {
        for (const sPrev of state.sessions) {
          for (const ps of sPrev.sets || []) {
            if (ps.id !== st.id && ps.exerciseId === st.exerciseId && ps.completed && C.isWorkingSet(ps.setType) && ps.weightKg > prevMaxW) {
              prevMaxW = ps.weightKg;
            }
          }
        }
      }
      st.completed = !st.completed;
      save();
      render();
      if (st.completed && state.settings.defaultRestSec > 0) startRestTimer(state.settings.defaultRestSec);
      if (st.completed && prevMaxW > 0 && st.weightKg > prevMaxW && C.isWorkingSet(st.setType) && st.reps > 0) {
        const wu = state.settings.weightUnit;
        const exName = allExercises().find((e) => e.id === st.exerciseId)?.name || "Exercise";
        const diffDisp = C.dispWeight(st.weightKg - prevMaxW, wu);
        launchCelebration({
          mode: "fireworks",
          tone: "gold",
          emoji: "🎆",
          title: `NEW PR! ยกหนักขึ้นกว่าเดิม!`,
          subtitle: `${exName}: ${C.fmt(C.dispWeight(st.weightKg, wu), 1)} ${wu} × ${st.reps} (+${C.fmt(diffDisp, 1)} ${wu} จากสถิติเดิม)`
        });
      }
    }));
    root.querySelectorAll("[data-del-set]").forEach((b) => b.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      if (!sess) return;
      sess.sets = sess.sets.filter((x) => x.id !== b.dataset.delSet);
      save(); render();
    }));
    root.querySelectorAll("[data-copy-prev]").forEach((b) => b.addEventListener("click", () => {
      const exId = b.dataset.copyPrev;
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      const prevSess = state.sessions
        .filter((s) => s.status === "completed" && s.id !== sess.id && s.sets.some((st) => st.exerciseId === exId && st.completed))
        .sort((a, b2) => b2.date.localeCompare(a.date))[0];
      if (!sess || !prevSess) return;
      const prevSets = prevSess.sets.filter((st) => st.exerciseId === exId && st.completed);
      const currSets = sess.sets.filter((st) => st.exerciseId === exId);
      for (let i = 0; i < Math.min(currSets.length, prevSets.length); i++) {
        currSets[i].weightKg = prevSets[i].weightKg;
        currSets[i].reps = prevSets[i].reps;
        currSets[i].rir = prevSets[i].rir;
      }
      save(); render(); toast("📋 คัดลอกน้ำหนักและครั้งจากเซสชันก่อนหน้าแล้ว");
    }));
    document.getElementById("toggle-pause-session")?.addEventListener("click", () => {
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      if (!sess) return;
      sess.status = sess.status === "paused" ? "in_progress" : "paused";
      save(); render();
    });
    document.getElementById("finish-session-btn")?.addEventListener("click", () => {
      if (!confirm("จบการซ้อมและบันทึกสถิติใช่หรือไม่?")) return;
      const sess = state.sessions.find((s) => s.id === ui.activeSessionId);
      if (!sess) return;
      const newPrs = C.detectPRs(sess.sets, state.prs, sess.date, state.settings.oneRmFormula);
      const m = C.sessionMetrics(sess.sets);
      const wu = state.settings.weightUnit;
      if (newPrs.length) {
        state.prs.push(...newPrs);
        launchCelebration({
          mode: "fireworks",
          tone: "gold",
          emoji: "🏆",
          title: `ทำลายสถิติส่วนตัว (PR) ใหม่ ${newPrs.length} รายการ!`,
          subtitle: `Working Volume รวม ${C.fmt(C.dispWeight(m.workingVolumeKg, wu), 0)} ${wu} (${m.workingSets} เซต)`
        });
      } else {
        launchCelebration({
          mode: "confetti",
          tone: "emerald",
          emoji: "🔥",
          title: "ซ้อมจบครบเซสชันแล้ว!",
          subtitle: `${sess.title} · Volume รวม ${C.fmt(C.dispWeight(m.workingVolumeKg, wu), 0)} ${wu}`
        });
      }
      sess.status = "completed";
      save(); render();
    });

    // Nutrition Tabs & Searchable Diary Picker
    root.querySelectorAll("[data-ntab]").forEach((b) => b.addEventListener("click", () => {
      ui.nutritionTab = b.dataset.ntab;
      ui.editingLogId = null;
      render();
    }));
    document.getElementById("nutr-prev-day")?.addEventListener("click", () => { ui.selectedDate = C.addDays(ui.selectedDate, -1); render(); });
    document.getElementById("nutr-next-day")?.addEventListener("click", () => { ui.selectedDate = C.addDays(ui.selectedDate, 1); render(); });
    document.getElementById("nutr-date-picker")?.addEventListener("change", (e) => { ui.selectedDate = e.target.value; render(); });
    root.querySelectorAll("[data-add-water]").forEach((b) => b.addEventListener("click", () => {
      const amt = Number(b.dataset.addWater);
      const prev = dayNutrition(ui.selectedDate);
      state.waterLogs.push({ id: uid("wt"), date: ui.selectedDate, amountMl: amt });
      save(); render(); toast(`💧 บันทึกน้ำดื่ม +${amt} ml`);
      checkNutritionMilestones(ui.selectedDate, prev.agg.totals.protein || 0, prev.waterMl);
    }));

    document.getElementById("copy-yesterday-btn")?.addEventListener("click", () => {
      const prevDate = C.addDays(ui.selectedDate, -1);
      const prevLogs = state.foodLogs.filter((l) => l.date === prevDate);
      if (!prevLogs.length) return toast("⚠️ ไม่มีรายการอาหารของเมื่อวานให้คัดลอก");
      for (const pl of prevLogs) {
        state.foodLogs.push({ ...JSON.parse(JSON.stringify(pl)), id: uid("fl"), date: ui.selectedDate });
      }
      save(); render(); toast(`📋 คัดลอกอาหารจาก ${prevDate} (${prevLogs.length} รายการ) แล้ว`);
    });

    const diarySearchEl = document.getElementById("diary-food-search");
    diarySearchEl?.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      ui.diarySearch = e.target.value; render();
      const el = document.getElementById("diary-food-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    document.getElementById("diary-cat-filter")?.addEventListener("change", (e) => { ui.diaryCat = e.target.value; render(); });
    document.getElementById("diary-fav-toggle")?.addEventListener("click", () => { ui.diaryFavOnly = !ui.diaryFavOnly; render(); });

    root.querySelectorAll("[data-quick-pick]").forEach((b) => b.addEventListener("click", () => {
      const [kind, fid, q, u] = b.dataset.quickPick.split(":");
      ui.pickedItemKey = `${kind}:${fid}`;
      ui.diaryQty = Number(q);
      ui.diaryUnit = u;
      render();
    }));

    root.querySelectorAll("[data-switch-pair]").forEach((b) => b.addEventListener("click", () => {
      const pairId = b.dataset.switchPair;
      const pairFood = allFoods().find((x) => x.id === pairId);
      if (!pairFood) return;
      ui.pickedItemKey = `food:${pairFood.id}`;
      render();
      toast(`🔄 สลับเป็น ${pairFood.name} แล้ว`);
    }));

    root.querySelectorAll("[data-pick-item]").forEach((el) => el.addEventListener("click", (e) => {
      if (e.target.dataset.inlineFav) return;
      const key = el.dataset.pickItem;
      ui.pickedItemKey = key;
      const [kind, id] = key.split(":");
      if (kind === "food") {
        const f = allFoods().find((x) => x.id === id);
        if (f) {
          if (f.servingUnit === "g") { ui.diaryUnit = "g"; ui.diaryQty = f.servingSize; }
          else { ui.diaryUnit = "serving"; ui.diaryQty = f.id === "fd_soy_pro" ? 2 : 1; }
        }
      } else {
        ui.diaryUnit = "serving"; ui.diaryQty = 1;
      }
      render();
    }));

    root.querySelectorAll("[data-inline-fav], [data-toggle-fav]").forEach((el) => el.addEventListener("click", (e) => {
      e.stopPropagation();
      const fid = el.dataset.inlineFav || el.dataset.toggleFav;
      if (isFavFood(fid)) state.favoriteFoodIds = state.favoriteFoodIds.filter((x) => x !== fid);
      else state.favoriteFoodIds.push(fid);
      save(); render();
    }));

    document.getElementById("lf-meal")?.addEventListener("change", (e) => { ui.diaryMeal = e.target.value; });
    document.getElementById("lf-qty")?.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      ui.diaryQty = e.target.value; render();
      const el = document.getElementById("lf-qty");
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
    });
    document.getElementById("lf-unit")?.addEventListener("change", (e) => { ui.diaryUnit = e.target.value; render(); });
    root.querySelectorAll("[data-quick-qty]").forEach((b) => b.addEventListener("click", () => {
      const [q, u] = b.dataset.quickQty.split(":");
      ui.diaryQty = Number(q); ui.diaryUnit = u; render();
    }));

    document.getElementById("log-food-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const prevDay = dayNutrition(ui.selectedDate);
      const meal = document.getElementById("lf-meal").value;
      const [kind, id] = ui.pickedItemKey.split(":");
      const qty = Number(document.getElementById("lf-qty").value);
      const unit = document.getElementById("lf-unit").value;
      const foods = allFoods();

      try {
        if (kind === "food") {
          const food = foods.find((f) => f.id === id);
          if (!food) throw new Error("กรุณาเลือกรายการอาหารก่อน");
          if (foodQualityInfo(food).missing) {
            throw new Error("อาหารรายการนี้ยังไม่มีข้อมูลโภชนาการ (Needs Nutrition Data) กรุณากดแก้ไขเพื่อกรอกค่าจากฉลากก่อน");
          }
          const scaled = C.scaleFood(food, qty, unit);
          const displayUnit = unit === "serving" ? food.servingUnit : unit;
          const candidate = { date: ui.selectedDate, meal, foodName: food.name, qty, unit: displayUnit };
          if (C.detectDuplicateFoodLog(state.foodLogs, candidate)) {
            if (!confirm(`พบรายการ "${food.name} (${qty} ${displayUnit})" ในมื้อ ${meal} วันนี้แล้ว — ต้องการบันทึกซ้ำใช่หรือไม่?`)) return;
          }
          state.foodLogs.push({
            id: uid("fl"), date: ui.selectedDate, meal, qty, unit: displayUnit,
            rawUnit: unit, foodId: food.id,
            foodName: food.name, foodState: food.state,
            sourceLabel: foodQualityInfo(food).label,
            loggedAt: new Date().toISOString(),
            snapshot: scaled.nutrients
          });
          toast(`🥗 บันทึก ${food.name} (${qty} ${displayUnit}) แล้ว`);
        } else {
          const rec = state.recipes.find((r) => r.id === id);
          if (!rec) throw new Error("กรุณาเลือกสูตรอาหาร");
          const calc = C.calcRecipe(rec.ingredients.map((i) => ({ food: foods.find((f) => f.id === i.foodId), quantity: i.qty, unit: i.unit })).filter((x) => x.food), rec.servings, rec.finalCookedWeightG);
          const base = unit === "g" ? calc.per100g : calc.perServing;
          const mult = unit === "g" ? qty / 100 : qty;
          if (!base) throw new Error("สูตรนี้ไม่มีน้ำหนักกรัม กรุณาบันทึกเป็น serving");
          const snap = {};
          for (const k of Object.keys(base)) snap[k] = base[k] == null ? null : base[k] * mult;
          const candidate = { date: ui.selectedDate, meal, foodName: rec.name, qty, unit };
          if (C.detectDuplicateFoodLog(state.foodLogs, candidate)) {
            if (!confirm(`พบเมนู "${rec.name}" ปริมาณเดียวกันในมื้อนี้แล้ว — ต้องการบันทึกซ้ำใช่หรือไม่?`)) return;
          }
          state.foodLogs.push({
            id: uid("fl"), date: ui.selectedDate, meal, qty, unit,
            rawUnit: unit, recipeId: rec.id,
            foodName: rec.name, foodState: "homemade",
            sourceLabel: "Saved Meal",
            loggedAt: new Date().toISOString(),
            snapshot: snap
          });
          toast(`🍲 บันทึกเมนู ${rec.name} แล้ว`);
        }
        save(); render();
        checkNutritionMilestones(ui.selectedDate, prevDay.agg.totals.protein || 0, prevDay.waterMl);
      } catch (err) {
        alert(err.message);
      }
    });

    // Inline Edit & Delete Food Log Items
    root.querySelectorAll("[data-start-edit-flog]").forEach((b) => b.addEventListener("click", () => {
      ui.editingLogId = b.dataset.startEditFlog;
      render();
    }));
    document.getElementById("cancel-edit-flog")?.addEventListener("click", () => {
      ui.editingLogId = null; render();
    });
    root.querySelectorAll(".edit-flog-form").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const logId = f.dataset.editFlogId;
      const log = state.foodLogs.find((x) => x.id === logId);
      if (!log) return;
      const newQty = Number(f.elements.qty.value);
      const newMeal = f.elements.meal.value;
      if (!Number.isFinite(newQty) || newQty <= 0) return alert("กรุณาใส่ปริมาณมากกว่า 0");
      const ratio = log.qty > 0 ? newQty / log.qty : 1;
      const newSnap = {};
      for (const k of Object.keys(log.snapshot || {})) {
        newSnap[k] = log.snapshot[k] == null ? null : log.snapshot[k] * ratio;
      }
      log.qty = newQty;
      log.meal = newMeal;
      log.snapshot = newSnap;
      log.updatedAt = new Date().toISOString();
      ui.editingLogId = null;
      save(); render(); toast("✓ แก้ไขรายการอาหารเรียบร้อยแล้ว");
    }));

    root.querySelectorAll("[data-del-flog]").forEach((b) => b.addEventListener("click", () => {
      state.foodLogs = state.foodLogs.filter((l) => l.id !== b.dataset.delFlog);
      save(); render(); toast("ลบรายการอาหารแล้ว");
    }));

    // Per-Meal Notes + Quick Extra Calories
    root.querySelectorAll("[data-toggle-meal-note]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.toggleMealNote;
      ui.openMealNoteKey = ui.openMealNoteKey === k ? null : k;
      render();
    }));
    root.querySelectorAll("[data-cancel-meal-note]").forEach((b) => b.addEventListener("click", () => {
      ui.openMealNoteKey = null;
      render();
    }));
    root.querySelectorAll("[data-del-meal-note]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.delMealNote;
      if (state.mealNotes && state.mealNotes[k]) {
        delete state.mealNotes[k];
        if (ui.openMealNoteKey === k) ui.openMealNoteKey = null;
        save(); render(); toast("ลบหมายเหตุมื้ออาหารแล้ว");
      }
    }));
    root.querySelectorAll(".meal-note-form").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const date = f.dataset.mealNoteDate;
      const meal = f.dataset.mealNoteMeal;
      const key = mealNoteKey(date, meal);
      const note = f.elements.note.value.trim();
      const pNum = (el) => {
        const v = (el?.value || "").trim();
        if (v === "") return null;
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? n : null;
      };
      const extraCalories = pNum(f.elements.extraCalories);
      const extraProtein = pNum(f.elements.extraProtein);
      const extraCarbs = pNum(f.elements.extraCarbs);
      const extraFat = pNum(f.elements.extraFat);
      if (!state.mealNotes) state.mealNotes = {};
      if (!note && !extraCalories && !extraProtein && !extraCarbs && !extraFat) {
        delete state.mealNotes[key];
        ui.openMealNoteKey = null;
        save(); render(); toast("ลบหมายเหตุว่างแล้ว");
        return;
      }
      state.mealNotes[key] = {
        date,
        meal,
        note,
        extraCalories,
        extraProtein,
        extraCarbs,
        extraFat,
        updatedAt: new Date().toISOString()
      };
      ui.openMealNoteKey = null;
      save(); render();
      toast(extraCalories > 0 ? `📝 บันทึกหมายเหตุและเพิ่ม +${C.fmt(extraCalories, 0)} kcal ในมื้อ ${meal} แล้ว` : `📝 บันทึกหมายเหตุมื้อ ${meal} แล้ว`);
    }));

    document.getElementById("add-meal-cat-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("new-meal-name").value.trim();
      if (!name || state.meals.includes(name)) return;
      state.meals.push(name);
      save(); render(); toast(`✓ เพิ่มมื้อ "${name}" แล้ว`);
    });

    // Favorites Quick Add & Jump to Log
    document.getElementById("fav-quick-meal")?.addEventListener("change", (e) => { ui.favQuickMeal = e.target.value; });
    root.querySelectorAll("[data-fav-quick-add]").forEach((b) => b.addEventListener("click", () => {
      const [fid, unit] = b.dataset.favQuickAdd.split(":");
      const food = allFoods().find((x) => x.id === fid);
      if (!food) return;
      if (foodQualityInfo(food).missing) {
        ui.editingFoodId = food.id;
        ui.nutritionTab = "foods";
        render();
        return toast("⚠️ กรุณากรอกข้อมูลจากฉลากก่อนบันทึก", false);
      }
      const qtyInput = document.getElementById(`fav-qty-${fid}`);
      const qty = Number(qtyInput?.value) || 1;
      try {
        const scaled = C.scaleFood(food, qty, unit);
        const displayUnit = unit === "serving" ? food.servingUnit : unit;
        const meal = ui.favQuickMeal || state.meals[0];
        const candidate = { date: ui.selectedDate, meal, foodName: food.name, qty, unit: displayUnit };
        if (C.detectDuplicateFoodLog(state.foodLogs, candidate)) {
          if (!confirm(`พบ "${food.name} (${qty} ${displayUnit})" ในมื้อ ${meal} แล้ว — ต้องการบันทึกซ้ำหรือไม่?`)) return;
        }
        state.foodLogs.push({
          id: uid("fl"), date: ui.selectedDate, meal, qty, unit: displayUnit,
          rawUnit: unit, foodId: food.id, foodName: food.name, foodState: food.state,
          sourceLabel: foodQualityInfo(food).label,
          loggedAt: new Date().toISOString(),
          snapshot: scaled.nutrients
        });
        save(); render(); toast(`⚡ บันทึก ${food.name} (${qty} ${displayUnit}) เข้า ${meal} แล้ว`);
      } catch (err) {
        alert(err.message);
      }
    }));

    root.querySelectorAll("[data-jump-log]").forEach((b) => b.addEventListener("click", () => {
      const fid = b.dataset.jumpLog;
      const food = allFoods().find((x) => x.id === fid);
      if (!food) return;
      ui.pickedItemKey = `food:${food.id}`;
      ui.diaryUnit = food.servingUnit === "g" ? "g" : "serving";
      ui.diaryQty = food.id === "fd_soy_pro" ? 2 : food.servingUnit === "g" ? food.servingSize : 1;
      ui.nutritionTab = "diary";
      render();
    }));

    // Food DB search, filter, create & edit (including reference food overrides)
    const fdbSearch = document.getElementById("food-db-search");
    fdbSearch?.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      ui.foodSearch = e.target.value; render();
      const el = document.getElementById("food-db-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    document.getElementById("food-db-cat")?.addEventListener("change", (e) => { ui.foodCat = e.target.value; render(); });
    document.getElementById("food-db-state")?.addEventListener("change", (e) => { ui.foodStateFilter = e.target.value; render(); });
    document.getElementById("food-needs-data-toggle")?.addEventListener("click", () => { ui.foodNeedsDataOnly = !ui.foodNeedsDataOnly; render(); });

    root.querySelectorAll("[data-edit-food]").forEach((b) => b.addEventListener("click", () => {
      ui.editingFoodId = b.dataset.editFood;
      ui.nutritionTab = "foods";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }));
    document.getElementById("cancel-edit-food-btn")?.addEventListener("click", () => {
      ui.editingFoodId = null;
      ui.showAddFoodForm = false;
      render();
    });
    document.getElementById("reset-food-override-btn")?.addEventListener("click", (e) => {
      const fid = e.target.dataset.foodId;
      if (state.foodOverrides && state.foodOverrides[fid]) {
        delete state.foodOverrides[fid];
        ui.editingFoodId = null;
        save(); render(); toast("↩️ รีเซ็ตข้อมูลอาหารกลับเป็นค่าเริ่มต้นแล้ว");
      }
    });

    document.getElementById("add-food-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const pOpt = (id) => { const v = document.getElementById(id).value.trim(); return v === "" ? null : Number(v); };
      const sz = Number(document.getElementById("fd-size").value);
      const u = document.getElementById("fd-unit").value.trim();
      const gps = pOpt("fd-gps") || (u.toLowerCase() === "g" ? sz : null);
      const cal = pOpt("fd-cal"), pro = pOpt("fd-pro"), carb = pOpt("fd-carb"), fat = pOpt("fd-fat");
      const nowIso = new Date().toISOString();
      const hasAnyMacro = cal !== null || pro !== null || carb !== null || fat !== null;
      const fields = {
        cat: document.getElementById("fd-cat").value,
        name: document.getElementById("fd-name").value.trim(),
        brand: document.getElementById("fd-brand")?.value.trim() || "",
        state: document.getElementById("fd-state").value,
        source: document.getElementById("fd-source").value,
        servingSize: sz,
        servingUnit: u,
        gramsPerServing: gps,
        calories: cal, protein: pro, carbs: carb, fat: fat,
        fiber: pOpt("fd-fib"), sugar: pOpt("fd-sug"), sodium: pOpt("fd-sod"),
        needsNutritionData: !hasAnyMacro,
        updatedAt: nowIso
      };

      if (ui.editingFoodId) {
        const isCustom = state.customFoods.some((f) => f.id === ui.editingFoodId);
        if (isCustom) {
          state.customFoods = state.customFoods.map((f) => (f.id === ui.editingFoodId ? { ...f, ...fields } : f));
        } else {
          if (!state.foodOverrides) state.foodOverrides = {};
          state.foodOverrides[ui.editingFoodId] = fields;
        }
        ui.editingFoodId = null;
        ui.showAddFoodForm = false;
        save(); render(); toast("💾 บันทึกการแก้ไขข้อมูลอาหารแล้ว (ประวัติเก่าไม่ถูกเปลี่ยนแปลง)");
      } else {
        state.customFoods.push({
          id: uid("fd"),
          ...fields,
          cholesterol: null,
          createdAt: nowIso,
          isRef: false
        });
        ui.showAddFoodForm = false;
        save(); render(); toast("✓ เพิ่มรายการอาหารใหม่เข้าคลังแล้ว");
      }
    });

    // Saved Meals & Recipe Builder
    root.querySelectorAll("[data-add-starter-rec]").forEach((b) => b.addEventListener("click", () => {
      const sr = REF.starterRecipes[Number(b.dataset.addStarterRec)];
      if (!sr) return;
      state.recipes.push({
        id: uid("rec"),
        name: sr.name,
        servings: sr.servings,
        finalCookedWeightG: sr.finalCookedWeightG,
        ingredients: sr.ingredients.map((i) => ({ ...i })),
        createdAt: new Date().toISOString()
      });
      save(); render(); toast(`🍲 เพิ่มเมนู "${sr.name.split(" (")[0]}" เข้า Saved Meals แล้ว`);
    }));
    document.getElementById("rec-name")?.addEventListener("input", (e) => { ui.recDraftName = e.target.value; });
    document.getElementById("rec-servings")?.addEventListener("change", (e) => { ui.recDraftServings = Number(e.target.value) || 1; render(); });
    document.getElementById("rec-cooked-w")?.addEventListener("change", (e) => { ui.recDraftCookedW = e.target.value; render(); });

    document.getElementById("rec-add-ing-btn")?.addEventListener("click", () => {
      ui.recDraftName = document.getElementById("rec-name")?.value || ui.recDraftName;
      ui.recDraftServings = Number(document.getElementById("rec-servings")?.value) || 1;
      ui.recDraftCookedW = document.getElementById("rec-cooked-w")?.value || "";
      ui.draftRecipeIngs.push({
        foodId: document.getElementById("rec-ing-food").value,
        qty: Number(document.getElementById("rec-ing-qty").value) || 100,
        unit: document.getElementById("rec-ing-unit").value
      });
      render();
    });
    root.querySelectorAll("[data-rem-ing]").forEach((b) => b.addEventListener("click", () => {
      ui.draftRecipeIngs.splice(Number(b.dataset.remIng), 1); render();
    }));
    document.getElementById("save-recipe-btn")?.addEventListener("click", () => {
      const name = (document.getElementById("rec-name")?.value || ui.recDraftName).trim();
      if (!name) return alert("กรุณาใส่ชื่อเมนู / สูตรอาหาร");
      state.recipes.push({
        id: uid("rec"),
        name,
        servings: Number(document.getElementById("rec-servings")?.value) || 1,
        finalCookedWeightG: Number(document.getElementById("rec-cooked-w")?.value) || null,
        ingredients: [...ui.draftRecipeIngs],
        createdAt: new Date().toISOString()
      });
      ui.draftRecipeIngs = [];
      ui.recDraftName = "";
      ui.recDraftServings = 1;
      ui.recDraftCookedW = "";
      ui.showRecipeBuilder = false;
      save(); render(); toast("🍲 บันทึกเมนูเข้า Saved Meals แล้ว");
    });
    document.getElementById("rec-log-meal")?.addEventListener("change", (e) => { ui.recipeLogMeal = e.target.value; });
    root.querySelectorAll("[data-rec-srv]").forEach((el) => el.addEventListener("input", (e) => {
      const rid = el.dataset.recSrv;
      const val = Number(e.target.value);
      if (val > 0) {
        const pos = e.target.selectionStart;
        ui.recipeServingsMap[rid] = val;
        render();
        const nextEl = document.querySelector(`[data-rec-srv="${rid}"]`);
        if (nextEl) { nextEl.focus(); try { nextEl.setSelectionRange(pos, pos); } catch {} }
      }
    }));
    root.querySelectorAll("[data-log-recipe-now]").forEach((b) => b.addEventListener("click", () => {
      const rid = b.dataset.logRecipeNow;
      const rec = state.recipes.find((r) => r.id === rid);
      if (!rec) return;
      const foods = allFoods();
      const srvQty = ui.recipeServingsMap[rid] ?? 1;
      const calc = C.calcRecipe(
        rec.ingredients.map((i) => ({ food: foods.find((f) => f.id === i.foodId), quantity: i.qty, unit: i.unit })).filter((x) => x.food),
        rec.servings,
        rec.finalCookedWeightG
      );
      const snap = {};
      for (const k of Object.keys(calc.perServing)) {
        snap[k] = calc.perServing[k] == null ? null : calc.perServing[k] * srvQty;
      }
      const meal = ui.recipeLogMeal || state.meals[0];
      const candidate = { date: ui.selectedDate, meal, foodName: rec.name, qty: srvQty, unit: "serving" };
      if (C.detectDuplicateFoodLog(state.foodLogs, candidate)) {
        if (!confirm(`พบเมนู "${rec.name} (${srvQty} serving)" ในมื้อ ${meal} วันนี้แล้ว — ต้องการบันทึกซ้ำหรือไม่?`)) return;
      }
      state.foodLogs.push({
        id: uid("fl"), date: ui.selectedDate, meal, qty: srvQty, unit: "serving",
        rawUnit: "serving", recipeId: rec.id, foodName: rec.name, foodState: "homemade",
        sourceLabel: "Saved Meal",
        loggedAt: new Date().toISOString(),
        snapshot: snap
      });
      save(); render(); toast(`🍲 เพิ่ม "${rec.name}" (${srvQty} เสิร์ฟ) ลง ${meal} แล้ว`);
    }));
    root.querySelectorAll("[data-del-recipe]").forEach((b) => b.addEventListener("click", () => {
      if (!confirm("ลบเมนูที่บันทึกไว้นี้ใช่หรือไม่?")) return;
      state.recipes = state.recipes.filter((r) => r.id !== b.dataset.delRecipe);
      save(); render(); toast("ลบเมนูที่บันทึกไว้แล้ว");
    }));

    // Nutrition Analytics toggle, Body Profile, Universal TDEE Calculator, Apply Recommendation & Manual Goals
    root.querySelectorAll("[data-na-days]").forEach((b) => b.addEventListener("click", () => {
      ui.nutrAnalyticsDays = Number(b.dataset.naDays) || 7;
      render();
    }));

    document.getElementById("sync-profile-body-btn")?.addEventListener("click", () => {
      const latestInBody = [...(state.inbodyLogs || [])].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0] || null;
      const latestBody = state.bodyMeasurements.slice().sort((a, b) => b.date.localeCompare(a.date))[0] || null;
      if (latestInBody) {
        state.settings.defaultWeightKg = latestInBody.weightKg;
        state.settings.bodyFatPct = latestInBody.pbfPct ?? state.settings.bodyFatPct;
        if (latestInBody.smmKg && latestInBody.weightKg) {
          state.settings.musclePct = Number(((latestInBody.smmKg / latestInBody.weightKg) * 100).toFixed(1));
        }
        state.settings.measuredBmr = latestInBody.bmrKcal ?? state.settings.measuredBmr;
        save(); render(); toast("🔄 ดึงน้ำหนัก / % ไขมัน / BMR ล่าสุดจาก InBody เข้า Body Profile แล้ว");
      } else if (latestBody) {
        if (latestBody.weightKg != null) state.settings.defaultWeightKg = latestBody.weightKg;
        if (latestBody.bodyFatPct != null) state.settings.bodyFatPct = latestBody.bodyFatPct;
        if (latestBody.muscleMassKg && latestBody.weightKg) {
          state.settings.musclePct = Number(((latestBody.muscleMassKg / latestBody.weightKg) * 100).toFixed(1));
        }
        save(); render(); toast("🔄 ดึงข้อมูลร่างกายล่าสุดเข้า Body Profile แล้ว");
      }
    });

    document.getElementById("body-profile-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const pNum = (id) => {
        const v = (document.getElementById(id)?.value || "").trim();
        return v === "" ? null : Number(v);
      };
      state.settings.sex = document.getElementById("bp-sex").value || null;
      state.settings.age = pNum("bp-age");
      state.settings.heightCm = pNum("bp-ht");
      state.settings.defaultWeightKg = pNum("bp-wt");
      state.settings.activityLevel = document.getElementById("bp-act").value || null;
      state.settings.primaryGoal = document.getElementById("bp-goal").value || null;
      state.settings.experienceLevel = document.getElementById("bp-exp").value || null;
      state.settings.bodyFatPct = pNum("bp-bf");
      state.settings.musclePct = pNum("bp-mpct");
      state.settings.measuredBmr = pNum("bp-bmr");
      if (state.settings.primaryGoal && C.GOAL_PRESETS[state.settings.primaryGoal]) {
        ui.calcGoalType = state.settings.primaryGoal;
        ui.calcIntensity = C.GOAL_PRESETS[state.settings.primaryGoal].defaultIntensity;
      }
      ui.showBodyProfileForm = false;
      save(); render(); toast("💾 บันทึก Body Profile เรียบร้อยแล้ว (Active Goal เดิมไม่ถูกเปลี่ยนแปลง)");
    });

    document.getElementById("calc-bmr-formula")?.addEventListener("change", (e) => {
      ui.calcBmrFormula = e.target.value;
      render();
    });
    document.getElementById("calc-goal-type")?.addEventListener("change", (e) => {
      ui.calcGoalType = e.target.value;
      ui.calcIntensity = C.GOAL_PRESETS[e.target.value]?.defaultIntensity || "moderate";
      ui.calcCustomPct = "";
      render();
    });
    document.getElementById("calc-intensity")?.addEventListener("change", (e) => {
      ui.calcIntensity = e.target.value;
      ui.calcCustomPct = "";
      render();
    });
    document.getElementById("calc-custom-pct")?.addEventListener("change", (e) => {
      ui.calcCustomPct = e.target.value.trim();
      render();
    });

    document.getElementById("apply-recommendation-btn")?.addEventListener("click", () => {
      const s = state.settings;
      const goalKey = ui.calcGoalType && C.GOAL_PRESETS[ui.calcGoalType] ? ui.calcGoalType : (s.primaryGoal || "fat_loss");
      const rec = C.calculateTDEE({
        sex: s.sex,
        age: s.age,
        heightCm: s.heightCm,
        weightKg: s.defaultWeightKg,
        activityLevel: s.activityLevel,
        goalType: goalKey,
        intensity: ui.calcIntensity,
        customAdjustmentPct: ui.calcCustomPct === "" ? null : Number(ui.calcCustomPct),
        bodyFatPct: s.bodyFatPct,
        musclePct: s.musclePct,
        measuredBmr: s.measuredBmr,
        bmrFormula: ui.calcBmrFormula || "auto",
        experienceLevel: s.experienceLevel
      });
      if (!rec.ok) return alert("ข้อมูล Body Profile ยังไม่ครบสำหรับคำนวณ");

      const eff = ui.selectedDate || C.todayStr();
      const current = activeNutritionGoalFor(eff);
      const confirmMsg = `ยืนยันการนำคำแนะนำไปใช้เป็น Active Nutrition Goal?\n\n` +
        `• มีผลตั้งแต่วันที่: ${eff}\n` +
        `• เป้าหมาย: ${C.GOAL_PRESETS[rec.goalType].label} (${rec.adjustmentPct > 0 ? `+${rec.adjustmentPct}%` : `${rec.adjustmentPct}%`})\n` +
        `• แคลอรี่ใหม่: ${rec.calories} kcal (ช่วง ${rec.caloriesMin}–${rec.caloriesMax} kcal)\n` +
        `• มาโครใหม่: โปรตีน ${rec.protein}g / คาร์บ ${rec.carbs}g / ไขมัน ${rec.fat}g / ใยอาหาร ${rec.fiber}g\n` +
        (current ? `\n(เป้าปัจจุบัน: ${formatCalorieTarget(current)} kcal [${current.source}] — ประวัติเดิมและ Food Logs เก่าจะไม่ถูกแก้ไข)` : "");
      if (!confirm(confirmMsg)) return;

      const nowIso = new Date().toISOString();
      const newGoal = {
        id: uid("ng"),
        effectiveFrom: eff,
        goalType: rec.goalType,
        source: "recommended",
        calories: rec.calories,
        caloriesMin: rec.caloriesMin,
        caloriesMax: rec.caloriesMax,
        protein: rec.protein,
        carbs: rec.carbs,
        fat: rec.fat,
        fiber: rec.fiber,
        sodium: current?.sodium ?? 2300,
        waterMl: rec.waterMl,
        adjustmentPct: rec.adjustmentPct,
        bmrSnapshot: rec.bmr,
        tdeeSnapshot: rec.tdee,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      state.nutritionGoals = state.nutritionGoals.filter((x) => x.effectiveFrom !== eff);
      state.nutritionGoals.push(newGoal);
      if (!Array.isArray(state.goalHistory)) state.goalHistory = [];
      state.goalHistory.push({ ...newGoal });
      save(); render(); toast(`✅ ใช้คำแนะนำ ${rec.caloriesMin}–${rec.caloriesMax} kcal (P ${rec.protein}g) เป็นเป้าหมายจริงแล้ว`);
    });

    root.querySelectorAll("[data-macro-ratio]").forEach((b) => b.addEventListener("click", () => {
      const [pPct, cPct, fPct] = b.dataset.macroRatio.split(":").map(Number);
      const minC = Number(document.getElementById("g-cal-min")?.value || 0);
      const maxC = Number(document.getElementById("g-cal-max")?.value || minC);
      const cal = Math.round((minC + maxC) / 2);
      if (!cal || cal < 800) return alert("กรุณากรอกแคลอรี่ Min/Max ก่อนจัดสัดส่วนมาโคร");
      document.getElementById("g-pro").value = Math.round((cal * (pPct / 100)) / 4);
      document.getElementById("g-carb").value = Math.round((cal * (cPct / 100)) / 4);
      document.getElementById("g-fat").value = Math.round((cal * (fPct / 100)) / 9);
      toast(`ปรับสัดส่วน ${pPct}P / ${cPct}C / ${fPct}F ลงในฟอร์มแล้ว กดบันทึกเพื่อยืนยัน`, false);
    }));

    document.getElementById("save-goal-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const eff = document.getElementById("g-date").value;
      const calMin = Number(document.getElementById("g-cal-min").value);
      const calMax = Number(document.getElementById("g-cal-max").value);
      if (calMax < calMin) return alert("แคลอรี่สูงสุด (Max) ต้องมากกว่าหรือเท่ากับแคลอรี่ต่ำสุด (Min)");
      const calories = Math.round((calMin + calMax) / 2);
      const protein = Number(document.getElementById("g-pro").value);
      const carbs = Number(document.getElementById("g-carb").value);
      const fat = Number(document.getElementById("g-fat").value);
      const mCheck = C.verifyMacroCalories(protein, carbs, fat, calories);
      if (!mCheck.consistent) {
        if (!confirm(`⚠️ แคลอรี่รวมจากมาโคร (${mCheck.macroCalories} kcal) ต่างจากแคลอรี่เป้าหมาย (${calories} kcal) อยู่ ${Math.abs(mCheck.diff)} kcal — ต้องการบันทึกต่อหรือไม่?`)) {
          return;
        }
      }
      const nowIso = new Date().toISOString();
      const existingSameDate = state.nutritionGoals.find((x) => x.effectiveFrom === eff);
      const g = {
        id: existingSameDate?.id || uid("ng"),
        effectiveFrom: eff,
        goalType: document.getElementById("g-type").value,
        source: "manual",
        calories,
        caloriesMin: calMin,
        caloriesMax: calMax,
        protein,
        carbs,
        fat,
        fiber: document.getElementById("g-fib").value ? Number(document.getElementById("g-fib").value) : null,
        sodium: document.getElementById("g-sod").value ? Number(document.getElementById("g-sod").value) : null,
        waterMl: document.getElementById("g-water").value ? Number(document.getElementById("g-water").value) : null,
        createdAt: existingSameDate?.createdAt || nowIso,
        updatedAt: nowIso
      };
      state.nutritionGoals = state.nutritionGoals.filter((x) => x.effectiveFrom !== eff);
      state.nutritionGoals.push(g);
      if (!Array.isArray(state.goalHistory)) state.goalHistory = [];
      state.goalHistory.push({ ...g });
      save(); render(); toast(`🎯 บันทึก Manual Goal (${formatCalorieTarget(g)} kcal · P ${g.protein}g) เรียบร้อยแล้ว`);
    });

    // Body Progress & InBody Analytics
    root.querySelectorAll("[data-btab]").forEach((b) => b.addEventListener("click", () => { ui.bodyTab = b.dataset.btab; render(); }));
    root.querySelectorAll("[data-brange]").forEach((b) => b.addEventListener("click", () => { ui.bodyRange = b.dataset.brange; render(); }));

    document.getElementById("toggle-inbody-form-btn")?.addEventListener("click", () => {
      ui.inbodyFormOpen = !ui.inbodyFormOpen;
      if (!ui.inbodyFormOpen) ui.inbodyEditId = null;
      render();
    });
    document.getElementById("cancel-inbody-form-btn")?.addEventListener("click", () => {
      ui.inbodyFormOpen = false; ui.inbodyEditId = null; render();
    });
    document.getElementById("ib-cmp-prev")?.addEventListener("change", (e) => { ui.inbodyCmpPrevId = e.target.value; render(); });
    document.getElementById("ib-cmp-curr")?.addEventListener("change", (e) => { ui.inbodyCmpCurrId = e.target.value; render(); });
    root.querySelectorAll("[data-edit-inbody]").forEach((b) => b.addEventListener("click", () => {
      ui.inbodyEditId = b.dataset.editInbody; ui.inbodyFormOpen = true; render();
    }));
    root.querySelectorAll("[data-del-inbody]").forEach((b) => b.addEventListener("click", () => {
      if (!confirm("ลบบันทึกผล InBody รายการนี้ใช่หรือไม่?")) return;
      state.inbodyLogs = (state.inbodyLogs || []).filter((l) => l.id !== b.dataset.delInbody);
      save(); render(); toast("ลบบันทึก InBody แล้ว");
    }));
    document.getElementById("inbody-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const pN = (id) => { const v = document.getElementById(id).value.trim(); return v === "" ? null : Number(v); };
      const pB = (id) => { const v = document.getElementById(id).value; return v === "true" ? true : v === "false" ? false : null; };
      const wt = Number(document.getElementById("ib-wt").value);
      const smm = Number(document.getElementById("ib-smm").value);
      const bfm = Number(document.getElementById("ib-bfm").value);
      const pbf = Number(document.getElementById("ib-pbf").value);
      if (smm >= wt || bfm >= wt || smm + bfm > wt * 1.15) {
        return alert("ค่ามวลกล้ามเนื้อหรือมวลไขมันไม่สอดคล้องกับน้ำหนักตัวรวม กรุณาตรวจสอบใบผล InBody อีกครั้ง");
      }
      const impliedPbf = (bfm / wt) * 100;
      if (Math.abs(impliedPbf - pbf) > 5) {
        return alert(`ค่า PBF (${pbf}%) ต่างจาก BFM/Weight (${impliedPbf.toFixed(1)}%) มากเกินไป กรุณาตรวจสอบตัวเลขอีกครั้ง`);
      }
      const record = {
        id: ui.inbodyEditId || uid("ib"),
        measuredAt: document.getElementById("ib-dt").value,
        weightKg: wt, smmKg: smm, bfmKg: bfm, pbfPct: pbf,
        tbwKg: pN("ib-tbw"), bmi: pN("ib-bmi"), bmrKcal: pN("ib-bmr"),
        proteinKg: pN("ib-prot"), mineralKg: pN("ib-min"),
        visceralFat: pN("ib-vf"), inbodyScore: pN("ib-score"),
        mealHrs: pN("ib-meal"), waterMins: pN("ib-water"),
        exercisedBefore: pB("ib-ex"), restroomBefore: pB("ib-rr"),
        condNotes: document.getElementById("ib-cnotes").value.trim() || null,
        notes: document.getElementById("ib-notes").value.trim() || null
      };
      if (!Array.isArray(state.inbodyLogs)) state.inbodyLogs = [];
      const prevInBody = [...state.inbodyLogs]
        .filter((l) => l.id !== record.id && l.measuredAt < record.measuredAt)
        .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0] || null;
      if (ui.inbodyEditId) {
        state.inbodyLogs = state.inbodyLogs.map((l) => (l.id === ui.inbodyEditId ? record : l));
        toast("✓ อัปเดตผล InBody เรียบร้อยแล้ว");
      } else {
        state.inbodyLogs.push(record);
        toast("🧬 บันทึกผล InBody ใหม่เรียบร้อยแล้ว");
        if (prevInBody) {
          const pbfDiff = record.pbfPct - prevInBody.pbfPct;
          const smmDiff = record.smmKg - prevInBody.smmKg;
          if (pbfDiff <= -0.2) {
            launchCelebration({
              mode: "fireworks",
              tone: "emerald",
              emoji: "🔥",
              title: `แนวโน้ม % ไขมันลดลง ${Math.abs(pbfDiff).toFixed(1)} pp!`,
              subtitle: `PBF ${prevInBody.pbfPct}% → ${record.pbfPct}%${smmDiff >= 0 ? ` · กล้ามเนื้อ (SMM) ${smmDiff > 0 ? `+${smmDiff.toFixed(1)} kg` : "คงที่"} (ผล BIA ขึ้นกับเงื่อนไขการวัด)` : ""}`
            });
          } else if (smmDiff >= 0.2) {
            launchCelebration({
              mode: "fireworks",
              tone: "gold",
              emoji: "💪",
              title: `มวลกล้ามเนื้อ (SMM) เพิ่มขึ้น +${smmDiff.toFixed(1)} kg!`,
              subtitle: `${prevInBody.smmKg} kg → ${record.smmKg} kg (ติดตามแนวโน้มระยะยาวร่วมกับแรงยก)`
            });
          }
        }
      }
      ui.inbodyFormOpen = false; ui.inbodyEditId = null;
      save(); render();
    });
    document.getElementById("add-body-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const wu = state.settings.weightUnit, lu = state.settings.lengthUnit;
      const fm = C.toKg(document.getElementById("b-fm").value, wu);
      const newRec = {
        id: uid("bm"),
        date: document.getElementById("b-date").value,
        weightKg: C.toKg(document.getElementById("b-weight").value, wu),
        bodyFatPct: document.getElementById("b-bf").value ? Number(document.getElementById("b-bf").value) : null,
        fatMassKg: fm,
        fatMassSource: fm !== null ? "measured" : null,
        muscleMassKg: C.toKg(document.getElementById("b-mm").value, wu),
        waistCm: C.toCm(document.getElementById("b-waist").value, lu),
        chestCm: C.toCm(document.getElementById("b-chest").value, lu),
        device: document.getElementById("b-device").value
      };
      const prevBfRec = [...state.bodyMeasurements]
        .filter((m) => m.date < newRec.date && m.bodyFatPct != null)
        .sort((a, b) => b.date.localeCompare(a.date))[0] || null;
      state.bodyMeasurements.push(newRec);
      ui.showBodyForm = false;
      save(); render(); toast("⚖️ บันทึกสัดส่วนร่างกายแล้ว");
      if (prevBfRec && newRec.bodyFatPct != null && newRec.bodyFatPct <= prevBfRec.bodyFatPct - 0.2) {
        launchCelebration({
          mode: "fireworks",
          tone: "emerald",
          emoji: "🔥",
          title: `% ไขมันลดลง ${(prevBfRec.bodyFatPct - newRec.bodyFatPct).toFixed(1)} pp!`,
          subtitle: `${prevBfRec.bodyFatPct}% → ${newRec.bodyFatPct}% — ทำได้ดีมาก รักษาวินัยต่อไป!`
        });
      }
    });
    root.querySelectorAll("[data-del-body]").forEach((b) => b.addEventListener("click", () => {
      state.bodyMeasurements = state.bodyMeasurements.filter((m) => m.id !== b.dataset.delBody);
      save(); render();
    }));

    document.getElementById("upload-photo-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const file = document.getElementById("ph-file").files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.progressPhotos.push({
          id: uid("ph"),
          date: document.getElementById("ph-date").value,
          category: document.getElementById("ph-cat").value,
          dataUrl: reader.result
        });
        save(); render(); toast("📷 บันทึกรูปความก้าวหน้าแล้ว");
      };
      reader.readAsDataURL(file);
    });
    root.querySelectorAll("[data-del-photo]").forEach((b) => b.addEventListener("click", () => {
      state.progressPhotos = state.progressPhotos.filter((p) => p.id !== b.dataset.delPhoto);
      save(); render();
    }));

    // Analytics
    root.querySelectorAll("[data-dismiss-rec]").forEach((b) => b.addEventListener("click", () => {
      state.dismissedRecs[b.dataset.dismissRec] = true;
      save(); render();
    }));

    // Settings
    document.getElementById("settings-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.settings.displayName = document.getElementById("s-name").value.trim() || "Athlete";
      state.settings.age = document.getElementById("s-age")?.value ? Number(document.getElementById("s-age").value) : null;
      state.settings.heightCm = document.getElementById("s-ht").value ? Number(document.getElementById("s-ht").value) : null;
      state.settings.defaultWeightKg = document.getElementById("s-wt")?.value ? Number(document.getElementById("s-wt").value) : null;
      state.settings.weightUnit = document.getElementById("s-wu").value;
      state.settings.lengthUnit = document.getElementById("s-lu").value;
      state.settings.waterUnit = document.getElementById("s-water").value;
      state.settings.defaultRestSec = Number(document.getElementById("s-rest").value) || 90;
      state.settings.oneRmFormula = document.getElementById("s-1rm").value;
      if (document.getElementById("s-celeb")) {
        state.settings.enableCelebrations = document.getElementById("s-celeb").value === "true";
      }
      save(); render(); toast("⚙️ บันทึกการตั้งค่าเรียบร้อยแล้ว");
    });
    document.getElementById("test-fireworks-btn")?.addEventListener("click", () => {
      launchCelebration({
        mode: "fireworks",
        tone: "gold",
        emoji: "🎆",
        title: "NEW PR! ยกหนักขึ้นกว่าเดิม!",
        subtitle: "ตัวอย่างเอฟเฟกต์พลุเมื่อทำลายสถิติ PR, % ไขมันลด หรือทำเป้าสำเร็จ"
      });
    });
    document.getElementById("add-reminder-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.reminders.push({
        id: uid("rem"),
        title: document.getElementById("rem-title").value.trim(),
        time: document.getElementById("rem-time").value,
        enabled: true
      });
      save(); render(); toast("🔔 เพิ่มการเตือนความจำแล้ว");
    });
    root.querySelectorAll("[data-toggle-rem]").forEach((b) => b.addEventListener("click", () => {
      const r = state.reminders.find((x) => x.id === b.dataset.toggleRem);
      if (r) r.enabled = !r.enabled;
      save(); render();
    }));
    root.querySelectorAll("[data-del-rem]").forEach((b) => b.addEventListener("click", () => {
      state.reminders = state.reminders.filter((x) => x.id !== b.dataset.delRem);
      save(); render();
    }));
    document.getElementById("export-json-btn")?.addEventListener("click", exportBackup);
    document.getElementById("import-json-input")?.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          state = mergeLoadedState(parsed);
          save(); render(); toast("📂 นำเข้าข้อมูลสำรองสำเร็จ (ครบทั้ง Food DB, Favorites, Recipes และประวัติทั้งหมด)!");
        } catch {
          alert("ไฟล์ JSON ไม่ถูกต้อง");
        }
      };
      reader.readAsText(file);
    });
  }

  // Global sidebar & theme listeners
  document.querySelectorAll("[data-module]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.module = btn.dataset.module;
      render();
    });
  });
  document.getElementById("undo-btn")?.addEventListener("click", performUndo);
  document.getElementById("redo-btn")?.addEventListener("click", performRedo);
  document.getElementById("mobile-undo-btn")?.addEventListener("click", performUndo);
  document.getElementById("mobile-redo-btn")?.addEventListener("click", performRedo);
  document.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) performRedo();
      else performUndo();
    }
  });
  const toggleThemePicker = (e) => {
    e.stopPropagation();
    ui.themePickerOpen = !ui.themePickerOpen;
    renderThemePopover();
  };
  document.getElementById("toggle-theme-btn")?.addEventListener("click", toggleThemePicker);
  document.getElementById("mobile-theme-btn")?.addEventListener("click", toggleThemePicker);
  document.addEventListener("click", (e) => {
    if (!ui.themePickerOpen) return;
    const pop = document.getElementById("theme-popover-box");
    if (pop && !pop.contains(e.target)) {
      ui.themePickerOpen = false;
      renderThemePopover();
    }
  });
  document.getElementById("quick-export-btn")?.addEventListener("click", exportBackup);

  updateUndoButtons();
  render();
})();
