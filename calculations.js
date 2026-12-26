// Pure Calculation Engine (Zero DOM/Storage I/O)
// Mirrors the exact calculation rules verified by the Vitest test suite.

window.CALC = (() => {
  const KG_PER_LB = 0.45359237;
  const CM_PER_IN = 2.54;
  const ML_PER_OZ = 29.5735295625;
  const NUTRIENT_KEYS = ["calories", "protein", "carbs", "fat", "fiber", "sugar", "sodium", "cholesterol"];

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDays(dateStr, delta) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return dt.toISOString().slice(0, 10);
  }

  function diffDays(startStr, endStr) {
    const [sy, sm, sd] = startStr.split("-").map(Number);
    const [ey, em, ed] = endStr.split("-").map(Number);
    return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000);
  }

  function weekStart(dateStr, startDay = 1) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return addDays(dateStr, -((dow - startDay + 7) % 7));
  }

  function dispWeight(kg, unit) {
    if (kg === null || kg === undefined || Number.isNaN(kg)) return null;
    return unit === "lb" ? kg / KG_PER_LB : kg;
  }

  function toKg(val, unit) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    return unit === "lb" ? n * KG_PER_LB : n;
  }

  function dispLen(cm, unit) {
    if (cm === null || cm === undefined || Number.isNaN(cm)) return null;
    return unit === "in" ? cm / CM_PER_IN : cm;
  }

  function toCm(val, unit) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    return unit === "in" ? n * CM_PER_IN : n;
  }

  function dispWater(ml, unit) {
    return unit === "oz" ? ml / ML_PER_OZ : ml;
  }

  function fmt(val, dec = 1, fallback = "—") {
    if (val === null || val === undefined || Number.isNaN(val)) return fallback;
    return Number(val.toFixed(dec)).toLocaleString("en-US", { maximumFractionDigits: dec });
  }

  // ---- WORKOUT ----
  function setVolume(weightKg, reps) {
    if (weightKg == null || reps == null || weightKg < 0 || reps <= 0) return 0;
    return weightKg * reps;
  }

  function isWorkingSet(setType) {
    return setType !== "warmup";
  }

  function sessionMetrics(sets) {
    let workingVolumeKg = 0, warmupVolumeKg = 0, workingSets = 0, warmupSets = 0, workingReps = 0;
    for (const s of sets) {
      if (!s.completed) continue;
      const vol = setVolume(s.weightKg, s.reps);
      if (isWorkingSet(s.setType)) {
        workingVolumeKg += vol;
        workingSets += 1;
        workingReps += s.reps > 0 ? s.reps : 0;
      } else {
        warmupVolumeKg += vol;
        warmupSets += 1;
      }
    }
    return { workingVolumeKg, warmupVolumeKg, workingSets, warmupSets, workingReps };
  }

  function est1RM(weightKg, reps, formula = "epley") {
    if (weightKg == null || reps == null || weightKg <= 0 || reps <= 0 || reps > 15) return null;
    if (reps === 1) return weightKg;
    return formula === "brzycki" ? (weightKg * 36) / (37 - reps) : weightKg * (1 + reps / 30);
  }

  function detectPRs(sessionSets, existingPrs, sessionDate, formula = "epley") {
    const best = new Map();
    for (const p of existingPrs) {
      const k = `${p.exerciseId}:${p.type}`;
      if (p.value > (best.get(k) || 0)) best.set(k, p.value);
    }
    const found = new Map();
    for (const s of sessionSets) {
      if (!s.completed || !isWorkingSet(s.setType) || !s.weightKg || !s.reps) continue;
      const cands = [
        { type: "max_weight", value: s.weightKg },
        { type: "max_volume_set", value: setVolume(s.weightKg, s.reps) }
      ];
      const e1 = est1RM(s.weightKg, s.reps, formula);
      if (e1 !== null) cands.push({ type: "estimated_1rm", value: e1 });
      for (const c of cands) {
        const k = `${s.exerciseId}:${c.type}`;
        if (c.value > (best.get(k) || 0) && c.value > (found.get(k)?.value || 0)) {
          found.set(k, {
            id: "pr_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
            exerciseId: s.exerciseId,
            type: c.type,
            value: Number(c.value.toFixed(2)),
            weightKg: s.weightKg,
            reps: s.reps,
            date: sessionDate
          });
        }
      }
    }
    return Array.from(found.values());
  }

  function analyzeOverload(chronologicalSummaries) {
    if (chronologicalSummaries.length < 2) {
      return { status: "insufficient_data", summary: "ต้องมีข้อมูลอย่างน้อย 2 เซสชันเพื่อประเมินพัฒนาการ", suggestion: "บันทึกการซ้อมเพิ่มอีก 1 ครั้ง" };
    }
    const prev = chronologicalSummaries[chronologicalSummaries.length - 2];
    const curr = chronologicalSummaries[chronologicalSummaries.length - 1];
    const wDiff = curr.topWeight - prev.topWeight;
    const vDiff = curr.volume - prev.volume;
    const vPct = prev.volume > 0 ? (vDiff / prev.volume) * 100 : 0;

    if ((wDiff > 0 && vPct >= -5) || vPct >= 2) {
      return {
        status: "progressed",
        summary: `พัฒนาขึ้นจาก ${prev.date} → ${curr.date} (น้ำหนักสูงสุด ${wDiff >= 0 ? "+" : ""}${wDiff.toFixed(1)} kg, Volume ${vDiff >= 0 ? "+" : ""}${vDiff.toFixed(0)} kg)`,
        suggestion: "รักษาวินัยและฟอร์มให้ดี หาก RIR ≥ 2.5 อาจลองเพิ่ม 1–2 ครั้งหรือน้ำหนักเล็กน้อยครั้งหน้า"
      };
    }
    if (wDiff < 0 || vPct <= -5) {
      return {
        status: "regressed",
        summary: `ผลงานลดลงจาก ${prev.date} (Volume ${vDiff.toFixed(0)} kg)`,
        suggestion: "ตรวจสอบการพักผ่อน โภชนาการ และความล้า คงน้ำหนักเดิมไว้ก่อน"
      };
    }
    return {
      status: "maintained",
      summary: `ผลงานคงที่ระหว่าง ${prev.date} และ ${curr.date}`,
      suggestion: "ลองตั้งเป้าเพิ่มอีก 1 ครั้งในเซตทำงานที่แข็งแรงที่สุดครั้งหน้า"
    };
  }

  // ---- NUTRITION ----
  function scaleNullable(v, f) {
    return v === null || v === undefined ? null : v * f;
  }

  function scaleFood(food, quantity, unit) {
    const u = unit.trim().toLowerCase();
    const baseU = food.servingUnit.trim().toLowerCase();
    let mult = 1;
    let grams = null;

    if (u === "serving" || u === "servings") {
      mult = quantity;
      grams = food.gramsPerServing ? quantity * food.gramsPerServing : baseU === "g" ? quantity * food.servingSize : null;
    } else if (u === "g" || u === "grams") {
      const gBase = food.gramsPerServing || (baseU === "g" ? food.servingSize : null);
      if (!gBase) throw new Error("อาหารนี้ไม่ได้ระบุน้ำหนักกรัมต่อหน่วยเสิร์ฟ กรุณาบันทึกเป็นจำนวน serving");
      mult = quantity / gBase;
      grams = quantity;
    } else {
      mult = quantity / food.servingSize;
    }

    const nutrients = {};
    for (const k of NUTRIENT_KEYS) nutrients[k] = scaleNullable(food[k], mult);
    return { mult, grams, nutrients };
  }

  function sumNutrients(items) {
    const totals = {};
    const missing = {};
    for (const k of NUTRIENT_KEYS) { totals[k] = null; missing[k] = 0; }
    for (const it of items) {
      for (const k of NUTRIENT_KEYS) {
        const v = it[k];
        if (v === null || v === undefined) missing[k] += 1;
        else totals[k] = (totals[k] ?? 0) + v;
      }
    }
    return { totals, missing, count: items.length };
  }

  function calcRecipe(ingredients, servingsCount, finalCookedWeightG) {
    const scaled = ingredients.map((i) => scaleFood(i.food, i.quantity, i.unit));
    const agg = sumNutrients(scaled.map((s) => s.nutrients));
    const allHaveG = scaled.length > 0 && scaled.every((s) => s.grams !== null);
    const rawWeightG = allHaveG ? scaled.reduce((a, b) => a + b.grams, 0) : null;

    const div = (obj, d) => {
      const out = {};
      for (const k of NUTRIENT_KEYS) out[k] = scaleNullable(obj[k], 1 / d);
      return out;
    };

    const perServing = div(agg.totals, servingsCount);
    const basis = finalCookedWeightG || rawWeightG;
    const per100g = basis ? div(agg.totals, basis / 100) : null;
    const yieldRatio = finalCookedWeightG && rawWeightG ? finalCookedWeightG / rawWeightG : null;
    return { total: agg.totals, perServing, per100g, rawWeightG, finalCookedWeightG, yieldRatio, missing: agg.missing };
  }

  // ---- BODY COMPOSITION ----
  function resolveBody(m) {
    let fatMassKg = null, fatMassSource = null;
    if (m.fatMassKg != null && m.fatMassSource === "measured") {
      fatMassKg = m.fatMassKg; fatMassSource = "measured";
    } else if (m.weightKg != null && m.bodyFatPct != null) {
      fatMassKg = m.weightKg * (m.bodyFatPct / 100); fatMassSource = "calculated";
    }
    const leanMassKg = m.weightKg != null && fatMassKg != null && m.weightKg >= fatMassKg ? m.weightKg - fatMassKg : null;
    return { weightKg: m.weightKg, bodyFatPct: m.bodyFatPct, fatMassKg, fatMassSource, leanMassKg, muscleMassKg: m.muscleMassKg };
  }

  function weeklyWeightAvgs(measurements, startDay = 1) {
    const buckets = new Map();
    for (const m of measurements) {
      if (m.weightKg == null) continue;
      const ws = weekStart(m.date, startDay);
      if (!buckets.has(ws)) buckets.set(ws, []);
      buckets.get(ws).push(m.weightKg);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ws, arr]) => ({
        weekStart: ws,
        avgKg: arr.reduce((s, x) => s + x, 0) / arr.length,
        count: arr.length
      }));
  }

  function weeklyWeightRate(avgs) {
    if (avgs.length < 2) return null;
    const first = avgs[0], last = avgs[avgs.length - 1];
    const days = diffDays(first.weekStart, last.weekStart);
    if (days <= 0) return null;
    return (last.avgKg - first.avgKg) / (days / 7);
  }

  function bodyDelta(chronological) {
    if (!chronological.length) return { deviceWarning: null, weight: null, bf: null, muscle: null, waist: null };
    const devices = Array.from(new Set(chronological.map((m) => m.device).filter(Boolean)));
    const hasComp = chronological.some((m) => m.bodyFatPct != null || m.fatMassKg != null || m.muscleMassKg != null);
    const deviceWarning = hasComp && devices.length > 1
      ? `พบข้อมูลจากอุปกรณ์วัดต่างชนิดกันในช่วงนี้ (${devices.join(", ")}) ไม่ควรนำค่า % ไขมันหรือมวลกล้ามเนื้อมาเปรียบเทียบตรงๆ`
      : null;

    const deltaOf = (arr) => {
      const valid = arr.filter((x) => x != null);
      return valid.length >= 2 ? valid[valid.length - 1] - valid[0] : null;
    };
    return {
      deviceWarning,
      weight: deltaOf(chronological.map((m) => m.weightKg)),
      bf: deltaOf(chronological.map((m) => m.bodyFatPct)),
      muscle: deltaOf(chronological.map((m) => m.muscleMassKg)),
      waist: deltaOf(chronological.map((m) => m.waistCm))
    };
  }

  // ---- RECOMMENDATIONS ----
  function generateRecommendations({ today, dailyNutr7d, activeGoal, weeklyWeights, workouts14d, workoutsPrior14d }) {
    const recs = [];
    const proDays = dailyNutr7d.filter((d) => d.count > 0 && d.totals.protein !== null);
    if (activeGoal && activeGoal.protein > 0 && proDays.length >= 4) {
      const avgP = proDays.reduce((s, d) => s + d.totals.protein, 0) / proDays.length;
      if (avgP / activeGoal.protein < 0.85) {
        recs.push({
          key: `pro_low_${weekStart(today)}`,
          domain: "Nutrition",
          confidence: proDays.length >= 6 ? "สูง" : "ปานกลาง",
          title: "โปรตีนเฉลี่ย 7 วันต่ำกว่าเป้าหมาย",
          summary: `เฉลี่ย ${avgP.toFixed(0)} g/วัน จาก ${proDays.length} วันที่บันทึก (เป้าหมาย ${activeGoal.protein} g/วัน) ลองเพิ่มแหล่งโปรตีนลีนอีก 1 มื้อ`,
          limitations: "คำนวณเฉพาะวันที่บันทึกอาหาร หากมีมื้อที่ไม่ได้บันทึกค่าจริงอาจสูงกว่านี้"
        });
      }
    }

    const calDays = dailyNutr7d.filter((d) => d.count > 0 && d.totals.calories !== null);
    if (activeGoal && activeGoal.calories > 0 && calDays.length >= 4) {
      const avgC = calDays.reduce((s, d) => s + d.totals.calories, 0) / calDays.length;
      const diff = avgC - activeGoal.calories;
      if (Math.abs(diff) / activeGoal.calories >= 0.12) {
        recs.push({
          key: `cal_off_${weekStart(today)}`,
          domain: "Nutrition",
          confidence: calDays.length >= 6 ? "สูง" : "ปานกลาง",
          title: diff > 0 ? "แคลอรี่เฉลี่ยสูงกว่าเป้าหมาย" : "แคลอรี่เฉลี่ยต่ำกว่าเป้าหมาย",
          summary: `เฉลี่ย ${avgC.toFixed(0)} kcal/วัน (${diff > 0 ? "+" : ""}${diff.toFixed(0)} kcal จากเป้า ${activeGoal.calories} kcal)`,
          limitations: "ไม่แนะนำให้ลดแคลอรี่แบบสุดโต่ง ตรวจสอบน้ำหนักอาหารที่ชั่งก่อนปรับเป้าด้วยตนเอง"
        });
      }
    }

    const recentW = weeklyWeights.slice(-4);
    const rate = weeklyWeightRate(recentW);
    if (activeGoal && rate !== null && recentW.length >= 2) {
      if (activeGoal.goalType === "fat_loss" && rate > -0.05) {
        recs.push({
          key: `wt_stall_${weekStart(today)}`,
          domain: "Body & Nutrition",
          confidence: recentW.length >= 3 ? "สูง" : "ต่ำ",
          title: "ค่าเฉลี่ยน้ำหนักรายสัปดาห์ยังไม่ลดลงตามเป้า Fat Loss",
          summary: `อัตราเปลี่ยนแปลง ${rate >= 0 ? "+" : ""}${rate.toFixed(2)} kg/สัปดาห์ (${recentW.length} สัปดาห์ล่าสุด) ตรวจสอบความแม่นยำการบันทึกและจำนวนก้าวเดินก่อนปรับลดเล็กน้อย 100–200 kcal`,
          limitations: "การกักเก็บน้ำ โซเดียม และเวลาชั่งน้ำหนักมีผลต่อค่าเฉลี่ยระยะสั้น"
        });
      } else if (activeGoal.goalType === "muscle_gain" && rate < 0) {
        recs.push({
          key: `wt_drop_bulk_${weekStart(today)}`,
          domain: "Body & Nutrition",
          confidence: recentW.length >= 3 ? "สูง" : "ต่ำ",
          title: "น้ำหนักเฉลี่ยรายสัปดาห์ลดลงระหว่างช่วง Muscle Gain",
          summary: `อัตราเปลี่ยนแปลง ${rate.toFixed(2)} kg/สัปดาห์ ลองเพิ่มพลังงานขึ้นเล็กน้อย +150–250 kcal หากแรงยกเริ่มตก`,
          limitations: "ควรชั่งน้ำหนักตอนเช้าหลังตื่นนอนอย่างสม่ำเสมอเพื่อให้ค่าเฉลี่ยแม่นยำ"
        });
      }
    }

    if (workoutsPrior14d >= 4 && workouts14d <= workoutsPrior14d * 0.65) {
      recs.push({
        key: `freq_drop_${weekStart(today)}`,
        domain: "Workout",
        confidence: "สูง",
        title: "ความถี่ในการออกกำลังกายลดลง",
        summary: `14 วันล่าสุดซ้อม ${workouts14d} ครั้ง เทียบกับ 14 วันก่อนหน้า ${workoutsPrior14d} ครั้ง`,
        limitations: "ไม่ได้หักกรณีตั้งใจพักฟื้น (Deload) หรือเดินทาง"
      });
    }

    return recs;
  }

  // ---- UNIVERSAL TDEE, PERSONALIZED MACROS & ADAPTIVE MAINTENANCE ENGINE ----
  const ACTIVITY_LEVELS = [
    { id: "sedentary", mult: 1.2, label: "Sedentary (1.20)", desc: "นั่งทำงาน/เรียน แทบไม่ได้ออกกำลังกาย (< 4,000 ก้าว/วัน)" },
    { id: "lightly_active", mult: 1.375, label: "Lightly Active (1.375)", desc: "ออกกำลังกายเบา 1–3 วัน/สัปดาห์ หรือเดินในชีวิตประจำวันพอประมาณ" },
    { id: "moderately_active", mult: 1.55, label: "Moderately Active (1.55)", desc: "เวทเทรนนิ่งหรือออกกำลังกายปานกลาง 3–5 วัน/สัปดาห์" },
    { id: "very_active", mult: 1.725, label: "Very Active (1.725)", desc: "ซ้อมหนัก 6–7 วัน/สัปดาห์ หรืองานที่ใช้แรงกายสูง" },
    { id: "extra_active", mult: 1.9, label: "Extra Active (1.90)", desc: "ซ้อมหนักมากวันละ 2 รอบ / นักกีฬา / งานใช้แรงหนักตลอดวัน" }
  ];

  const GOAL_PRESETS = {
    fat_loss: {
      label: "ลดไขมัน (Fat Loss)",
      description: "ลดไขมันโดยรักษามวลกล้ามเนื้อ",
      defaultIntensity: "moderate",
      intensities: {
        mild: { label: "Mild Deficit (-10%)", adjustmentPct: -10 },
        moderate: { label: "Moderate Deficit (-15%)", adjustmentPct: -15 },
        aggressive: { label: "Aggressive Deficit (-20%)", adjustmentPct: -20 }
      }
    },
    recomposition: {
      label: "ลีนสร้างกล้าม (Body Recomposition)",
      description: "ลดไขมันควบคู่กับการพัฒนามวลกล้ามเนื้อ",
      defaultIntensity: "mild",
      intensities: {
        mild: { label: "Mild Deficit (-5%)", adjustmentPct: -5 },
        moderate: { label: "Moderate Deficit (-10%)", adjustmentPct: -10 },
        maintenance: { label: "Maintenance (0%)", adjustmentPct: 0 }
      }
    },
    maintenance: {
      label: "คงน้ำหนัก (Maintenance)",
      description: "รักษาน้ำหนักและองค์ประกอบร่างกาย",
      defaultIntensity: "standard",
      intensities: {
        standard: { label: "Maintenance (0% / TDEE)", adjustmentPct: 0 }
      }
    },
    muscle_gain: {
      label: "เพิ่มกล้ามเนื้อ (Lean Muscle Gain)",
      description: "เพิ่มมวลกล้ามเนื้อโดยควบคุมการเพิ่มไขมัน",
      defaultIntensity: "mild",
      intensities: {
        mild: { label: "Mild Surplus (+5%)", adjustmentPct: 5 },
        moderate: { label: "Moderate Surplus (+10%)", adjustmentPct: 10 }
      }
    }
  };

  function verifyMacroCalories(protein, carbs, fat, calorieTarget) {
    const p = Number(protein) || 0;
    const c = Number(carbs) || 0;
    const f = Number(fat) || 0;
    const macroCalories = Math.round(p * 4 + c * 4 + f * 9);
    const diff = calorieTarget ? macroCalories - Math.round(calorieTarget) : 0;
    return {
      macroCalories,
      diff,
      consistent: Math.abs(diff) <= 35,
      proteinPct: macroCalories > 0 ? Math.round(((p * 4) / macroCalories) * 100) : 0,
      carbsPct: macroCalories > 0 ? Math.round(((c * 4) / macroCalories) * 100) : 0,
      fatPct: macroCalories > 0 ? Math.round(((f * 9) / macroCalories) * 100) : 0
    };
  }

  function calculateTDEE(input = {}) {
    const {
      sex = null,
      weightKg = null,
      heightCm = null,
      age = null,
      activityLevel = null,
      activityMult = null,
      goalType = null,
      intensity = null,
      customAdjustmentPct = null,
      bodyFatPct = null,
      musclePct = null,
      measuredBmr = null,
      bmrFormula = "auto",
      experienceLevel = null
    } = input || {};

    const missingFields = [];
    const warnings = [];

    const wt = weightKg !== null && weightKg !== "" && Number.isFinite(Number(weightKg)) ? Number(weightKg) : null;
    const ht = heightCm !== null && heightCm !== "" && Number.isFinite(Number(heightCm)) ? Number(heightCm) : null;
    const ageNum = age !== null && age !== "" && Number.isFinite(Number(age)) ? Number(age) : null;
    const validSex = sex === "male" || sex === "female" ? sex : null;

    if (wt === null || wt < 20 || wt > 400) missingFields.push("weightKg");

    const actObj = activityLevel ? ACTIVITY_LEVELS.find((a) => a.id === activityLevel) : null;
    const mult = activityMult !== null && activityMult !== "" && Number.isFinite(Number(activityMult))
      ? Number(activityMult)
      : actObj?.mult ?? null;
    if (mult === null || mult < 1.1 || mult > 2.4) missingFields.push("activityLevel");

    const goalKey = goalType && GOAL_PRESETS[goalType] ? goalType : null;
    if (!goalKey) missingFields.push("goalType");

    const hasBf = bodyFatPct !== null && bodyFatPct !== "" && Number.isFinite(Number(bodyFatPct)) && Number(bodyFatPct) >= 3 && Number(bodyFatPct) <= 65;
    const bfNum = hasBf ? Number(bodyFatPct) : null;
    const fatMassKg = wt !== null && bfNum !== null ? wt * (bfNum / 100) : null;
    const lbmKg = wt !== null && fatMassKg !== null ? wt - fatMassKg : null;
    const katchBmr = lbmKg !== null && lbmKg > 0 ? 370 + 21.6 * lbmKg : null;

    const hasMuscle = musclePct !== null && musclePct !== "" && Number.isFinite(Number(musclePct)) && Number(musclePct) >= 10 && Number(musclePct) <= 75;
    const muscleMassKg = wt !== null && hasMuscle ? wt * (Number(musclePct) / 100) : null;

    const hasMeasuredBmr = measuredBmr !== null && measuredBmr !== "" && Number.isFinite(Number(measuredBmr)) && Number(measuredBmr) >= 600 && Number(measuredBmr) <= 5000;
    const measuredBmrNum = hasMeasuredBmr ? Number(measuredBmr) : null;

    const mifflinReady = wt !== null && ht !== null && ht > 50 && ht < 300 && ageNum !== null && ageNum >= 10 && ageNum <= 110 && validSex !== null;
    const mifflinBmr = mifflinReady
      ? 10 * wt + 6.25 * ht - 5 * ageNum + (validSex === "female" ? -161 : 5)
      : null;

    let bmr = null;
    let bmrMethod = null;
    let bmrLabel = "";
    let bmrFormulaDetails = "";

    if (bmrFormula === "measured") {
      if (measuredBmrNum !== null) {
        bmr = measuredBmrNum;
        bmrMethod = "measured";
        bmrLabel = "Measured BMR (จากเครื่องวัดโดยตรง)";
        bmrFormulaDetails = `ใช้ค่า BMR ที่วัดได้จริงจากเครื่อง (${Math.round(measuredBmrNum)} kcal/วัน)`;
      } else {
        missingFields.push("measuredBmr");
      }
    } else if (bmrFormula === "katch_mcardle") {
      if (katchBmr !== null) {
        bmr = katchBmr;
        bmrMethod = "katch_mcardle";
        bmrLabel = "Katch-McArdle (จาก LBM / % ไขมัน)";
        bmrFormulaDetails = `370 + (21.6 × LBM ${lbmKg.toFixed(1)} kg)`;
      } else {
        missingFields.push("bodyFatPct");
      }
    } else if (bmrFormula === "mifflin_st_jeor") {
      if (mifflinBmr !== null) {
        bmr = mifflinBmr;
        bmrMethod = "mifflin_st_jeor";
        bmrLabel = "Mifflin-St Jeor";
        bmrFormulaDetails = `10×${wt} + 6.25×${ht} - 5×${ageNum} ${validSex === "female" ? "- 161" : "+ 5"}`;
      } else {
        if (!validSex) missingFields.push("sex");
        if (ageNum === null || ageNum < 10 || ageNum > 110) missingFields.push("age");
        if (ht === null || ht <= 50 || ht >= 300) missingFields.push("heightCm");
      }
    } else {
      // Auto priority: Measured BMR > Katch-McArdle (if BF% provided) > Mifflin-St Jeor
      if (measuredBmrNum !== null) {
        bmr = measuredBmrNum;
        bmrMethod = "measured";
        bmrLabel = "Measured BMR (จากเครื่องวัดโดยตรง)";
        bmrFormulaDetails = `ใช้ค่า BMR ที่วัดได้จริงจากเครื่อง (${Math.round(measuredBmrNum)} kcal/วัน)`;
      } else if (katchBmr !== null) {
        bmr = katchBmr;
        bmrMethod = "katch_mcardle";
        bmrLabel = "Katch-McArdle (จาก LBM / % ไขมัน)";
        bmrFormulaDetails = `370 + (21.6 × LBM ${lbmKg.toFixed(1)} kg)`;
      } else if (mifflinBmr !== null) {
        bmr = mifflinBmr;
        bmrMethod = "mifflin_st_jeor";
        bmrLabel = "Mifflin-St Jeor";
        bmrFormulaDetails = `10×${wt} + 6.25×${ht} - 5×${ageNum} ${validSex === "female" ? "- 161" : "+ 5"}`;
      } else {
        if (!validSex) missingFields.push("sex");
        if (ageNum === null || ageNum < 10 || ageNum > 110) missingFields.push("age");
        if (ht === null || ht <= 50 || ht >= 300) missingFields.push("heightCm");
      }
    }

    if (missingFields.length > 0 || bmr === null) {
      return {
        ok: false,
        missingFields: Array.from(new Set(missingFields)),
        warnings: ["ข้อมูลสำคัญยังไม่ครบ — กรุณากรอกข้อมูลร่างกาย กิจกรรม และเป้าหมายให้ครบก่อนคำนวณ (ระบบไม่เดาค่าแทนคุณ)"]
      };
    }

    // Youth & safety context checks
    const isYouth = ageNum !== null && ageNum < 19;
    if (isYouth) {
      warnings.push("ผู้ใช้อยู่ในวัยเจริญเติบโต (อายุต่ำกว่า 19 ปี): ควรหลีกเลี่ยงการลดแคลอรี่แบบหักโหม และเน้นโภชนาการครบถ้วนควบคู่การฝึกอย่างเหมาะสม");
    }

    const rawTdee = bmr * mult;
    const goalCfg = GOAL_PRESETS[goalKey];
    const resolvedIntensity = intensity && goalCfg.intensities[intensity] ? intensity : goalCfg.defaultIntensity;
    const presetObj = goalCfg.intensities[resolvedIntensity];
    const hasCustomPct = customAdjustmentPct !== null && customAdjustmentPct !== "" && Number.isFinite(Number(customAdjustmentPct));
    const adjustmentPct = hasCustomPct ? Number(customAdjustmentPct) : presetObj.adjustmentPct;

    if (adjustmentPct < -20) {
      warnings.push(`Deficit ${Math.abs(adjustmentPct)}% ค่อนข้างสูง อาจเสี่ยงต่อการสูญเสียมวลกล้ามเนื้อ ความล้า และไม่ยั่งยืน แนะนำช่วง 10–20%`);
    }
    if (isYouth && adjustmentPct < -15) {
      warnings.push("สำหรับวัยเจริญเติบโต ไม่แนะนำให้ลดพลังงานเกิน 15% ของ TDEE");
    }
    if (adjustmentPct > 15) {
      warnings.push(`Surplus +${adjustmentPct}% ค่อนข้างสูง อาจทำให้สะสมไขมันส่วนเกินเร็วกว่ากล้ามเนื้อ แนะนำ +5% ถึง +10%`);
    }

    const rawTargetCalories = rawTdee * (1 + adjustmentPct / 100);
    const safetyFloor = validSex === "female" ? 1200 : 1500;
    let clampedCalories = rawTargetCalories;
    if (clampedCalories < safetyFloor) {
      warnings.push(`พลังงานที่คำนวณได้ (${Math.round(rawTargetCalories)} kcal) ต่ำกว่าเกณฑ์ปลอดภัยขั้นต่ำ จึงปรับขึ้นเป็น ${safetyFloor} kcal เพื่อป้องกัน Extreme Calorie Restriction`);
      clampedCalories = safetyFloor;
    }

    // Round to practical 10 kcal increment
    const calories = Math.round(clampedCalories / 10) * 10;
    const caloriesMin = Math.max(safetyFloor, calories - 50);
    const caloriesMax = calories + 50;

    // Personalized macronutrients (never hardcoded to a fixed value like 160g)
    let protein;
    let proteinBasis;
    if (lbmKg !== null && lbmKg > 0) {
      const pFactor = goalKey === "fat_loss" || goalKey === "recomposition" ? 2.2 : goalKey === "muscle_gain" ? 2.0 : 1.9;
      protein = Math.round(lbmKg * pFactor);
      proteinBasis = `${pFactor} g/kg LBM (${lbmKg.toFixed(1)} kg)`;
    } else {
      const pFactor = goalKey === "fat_loss" ? 2.0 : goalKey === "recomposition" ? 1.9 : goalKey === "muscle_gain" ? 1.8 : 1.6;
      protein = Math.round(wt * pFactor);
      proteinBasis = `${pFactor} g/kg น้ำหนักตัว (${wt.toFixed(1)} kg)`;
    }
    // Cap protein at 40% of total calories to keep balanced fat/carb allocation
    const maxProteinG = Math.floor((calories * 0.4) / 4);
    if (protein > maxProteinG) {
      protein = maxProteinG;
      proteinBasis += " (จำกัดไม่เกิน 40% ของพลังงานรวม)";
    }

    // Fat: 25% of calories, ensuring physiological minimum >= 0.6 g/kg (capped at 35% of calories)
    const targetFatG = Math.round((calories * 0.25) / 9);
    const minFatG = Math.round(wt * 0.6);
    const maxFatG = Math.floor((calories * 0.35) / 9);
    const fat = Math.min(maxFatG, Math.max(targetFatG, minFatG));

    // Carbs: remaining calories / 4 so P*4 + C*4 + F*9 aligns tightly with Calorie Target
    const remainingForCarbs = Math.max(0, calories - protein * 4 - fat * 9);
    const carbs = Math.round(remainingForCarbs / 4);

    // Fiber: ~14g per 1,000 kcal (clamped 20-45g)
    const fiber = Math.min(45, Math.max(20, Math.round((calories / 1000) * 14)));
    const waterMl = Math.round((wt * 35) / 100) * 100;

    const macroCheck = verifyMacroCalories(protein, carbs, fat, calories);
    const rationale = `${goalCfg.label}: ใช้ ${bmrLabel} (${Math.round(bmr)} kcal) × Activity Factor ${mult} = TDEE ~${Math.round(rawTdee)} kcal แล้วปรับ ${adjustmentPct > 0 ? `+${adjustmentPct}%` : `${adjustmentPct}%`}${experienceLevel ? ` · ระดับประสบการณ์: ${experienceLevel}` : ""}`;

    return {
      ok: true,
      missingFields: [],
      warnings,
      bmr: Math.round(bmr),
      bmrMethod,
      bmrLabel,
      bmrFormulaDetails,
      mifflinBmr: mifflinBmr !== null ? Math.round(mifflinBmr) : null,
      katchBmr: katchBmr !== null ? Math.round(katchBmr) : null,
      lbmKg: lbmKg !== null ? Number(lbmKg.toFixed(1)) : null,
      fatMassKg: fatMassKg !== null ? Number(fatMassKg.toFixed(1)) : null,
      muscleMassKg: muscleMassKg !== null ? Number(muscleMassKg.toFixed(1)) : null,
      activityLevel: actObj?.id || activityLevel || "custom",
      activityMult: mult,
      goalType: goalKey,
      intensity: hasCustomPct ? "custom" : resolvedIntensity,
      adjustmentPct,
      tdee: Math.round(rawTdee),
      calories,
      caloriesMin,
      caloriesMax,
      protein,
      carbs,
      fat,
      fiber,
      waterMl,
      proteinBasis,
      macroCheck,
      rationale
    };
  }

  function resolveActiveNutritionGoal(goals, dateStr, systemRec = null) {
    const eligible = (goals || [])
      .filter((g) => g && g.effectiveFrom <= dateStr)
      .sort((a, b) => {
        const dCmp = b.effectiveFrom.localeCompare(a.effectiveFrom);
        if (dCmp !== 0) return dCmp;
        return (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "");
      });

    if (eligible.length > 0) {
      const top = eligible[0];
      const source = top.source || "manual";
      return { ...top, source };
    }
    if (systemRec && systemRec.ok) {
      return {
        effectiveFrom: dateStr,
        goalType: systemRec.goalType,
        source: "system_default",
        calories: systemRec.calories,
        caloriesMin: systemRec.caloriesMin,
        caloriesMax: systemRec.caloriesMax,
        protein: systemRec.protein,
        carbs: systemRec.carbs,
        fat: systemRec.fat,
        fiber: systemRec.fiber,
        sodium: 2300,
        waterMl: systemRec.waterMl
      };
    }
    return null;
  }

  function estimateAdaptiveTDEE({ today, foodLogs = [], mealNotes = {}, bodyMeasurements = [], inbodyLogs = [], activeGoal = null, weekStartDay = 1, weeks = 4 }) {
    const lookbackDays = weeks * 7;
    const startDate = addDays(today, -(lookbackDays - 1));

    // Combine weigh-ins from bodyMeasurements & inbodyLogs
    const weightMap = new Map();
    for (const m of bodyMeasurements || []) {
      if (m && m.date >= startDate && m.date <= today && m.weightKg != null) {
        weightMap.set(m.date, Number(m.weightKg));
      }
    }
    for (const ib of inbodyLogs || []) {
      const d = ib?.measuredAt?.slice(0, 10);
      if (d && d >= startDate && d <= today && ib.weightKg != null && !weightMap.has(d)) {
        weightMap.set(d, Number(ib.weightKg));
      }
    }
    const weightEntries = Array.from(weightMap.entries())
      .map(([date, weightKg]) => ({ date, weightKg }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const wAvgs = weeklyWeightAvgs(weightEntries, weekStartDay);
    const analytics = computeWeeklyNutritionAnalytics({
      today,
      foodLogs,
      mealNotes,
      bodyMeasurements: weightEntries,
      activeGoal,
      days: lookbackDays
    });

    const loggingConsistencyPct = (analytics.loggedDaysCount / lookbackDays) * 100;
    const weeklyWeightChangeKg = weeklyWeightRate(wAvgs);
    const spanWeeks = wAvgs.length >= 2 ? diffDays(wAvgs[0].weekStart, wAvgs[wAvgs.length - 1].weekStart) / 7 : 0;

    const currentTarget = activeGoal ? activeGoal.calories : null;

    if (wAvgs.length < 2 || spanWeeks < 2 || analytics.loggedDaysCount < 7 || analytics.avgCalories === null) {
      return {
        sufficient: false,
        confidence: "insufficient_data",
        confidenceLabel: "ข้อมูลยังไม่เพียงพอ",
        estimatedMaintenance: null,
        currentCalorieTarget: currentTarget,
        actualAvgIntake: analytics.avgCalories !== null ? Math.round(analytics.avgCalories) : null,
        weeklyWeightChangeKg: weeklyWeightChangeKg !== null ? Number(weeklyWeightChangeKg.toFixed(2)) : null,
        weeksAnalyzed: Number(spanWeeks.toFixed(1)),
        loggedDaysCount: analytics.loggedDaysCount,
        lookbackDays,
        loggingConsistencyPct: Math.round(loggingConsistencyPct),
        weightSamples: weightEntries.length,
        explanation: "ต้องมีข้อมูลน้ำหนักเฉลี่ยอย่างน้อย 2 สัปดาห์ และบันทึกอาหารอย่างน้อย 7 วัน (ไม่ปรับจากน้ำหนักวันเดียวเพื่อกันความผันผวนของน้ำในร่างกาย)",
        suggestion: null
      };
    }

    // 1 kg body weight trend ≈ 7,700 kcal => 1,100 kcal/day per 1 kg/week
    const dailyImbalance = weeklyWeightChangeKg * (7700 / 7);
    const estMaintRaw = analytics.avgCalories - dailyImbalance;
    const estimatedMaintenance = Math.round(estMaintRaw / 10) * 10;

    const avgWeighInsPerWeek = weightEntries.length / Math.max(1, spanWeeks);
    let confidence = "low";
    let confidenceLabel = "ต่ำ (Low)";
    if (spanWeeks >= 3 && loggingConsistencyPct >= 80 && avgWeighInsPerWeek >= 3) {
      confidence = "high";
      confidenceLabel = "สูง (High)";
    } else if (spanWeeks >= 2 && loggingConsistencyPct >= 60 && avgWeighInsPerWeek >= 2) {
      confidence = "medium";
      confidenceLabel = "ปานกลาง (Medium)";
    }

    let suggestion = null;
    if (activeGoal && confidence !== "low" && estimatedMaintenance >= 1000 && estimatedMaintenance <= 5500) {
      const diff = estimatedMaintenance - activeGoal.calories;
      if (activeGoal.goalType === "fat_loss" && weeklyWeightChangeKg > -0.1) {
        const nextCal = Math.max(1200, Math.round((estimatedMaintenance * 0.85) / 10) * 10);
        suggestion = `น้ำหนักเฉลี่ยรายสัปดาห์ค่อนข้างนิ่ง (${weeklyWeightChangeKg >= 0 ? "+" : ""}${weeklyWeightChangeKg.toFixed(2)} kg/สัปดาห์) ขณะที่ทานจริงเฉลี่ย ~${Math.round(analytics.avgCalories)} kcal/วัน หากยืนยันว่าบันทึกครบอาจพิจารณาลดเป้าเป็น ~${nextCal} kcal/วัน (ไม่ปรับอัตโนมัติ)`;
      } else if (activeGoal.goalType === "maintenance" && Math.abs(diff) >= 150) {
        suggestion = `ค่า Maintenance จากข้อมูลจริง (~${estimatedMaintenance} kcal) ต่างจากเป้าปัจจุบัน ${Math.abs(Math.round(diff))} kcal สามารถพิจารณาปรับเป้าเองได้`;
      } else if (activeGoal.goalType === "muscle_gain" && weeklyWeightChangeKg < 0.05) {
        const nextCal = Math.round((estimatedMaintenance * 1.07) / 10) * 10;
        suggestion = `น้ำหนักเฉลี่ยยังไม่ขยับขึ้นตามเป้า Muscle Gain อาจพิจารณาเพิ่มเป็น ~${nextCal} kcal/วัน`;
      }
    }

    return {
      sufficient: true,
      confidence,
      confidenceLabel,
      estimatedMaintenance,
      currentCalorieTarget: currentTarget,
      actualAvgIntake: Math.round(analytics.avgCalories),
      weeklyWeightChangeKg: Number(weeklyWeightChangeKg.toFixed(2)),
      weeksAnalyzed: Number(spanWeeks.toFixed(1)),
      loggedDaysCount: analytics.loggedDaysCount,
      lookbackDays,
      loggingConsistencyPct: Math.round(loggingConsistencyPct),
      weightSamples: weightEntries.length,
      explanation: `วิเคราะห์จากน้ำหนักเฉลี่ยรายสัปดาห์ตลอด ${spanWeeks.toFixed(1)} สัปดาห์ (${weightEntries.length} ครั้ง) เพื่อตัดความผันผวนของน้ำรายวัน ร่วมกับบันทึกอาหารจริง ${analytics.loggedDaysCount}/${lookbackDays} วัน (${Math.round(loggingConsistencyPct)}%)`,
      suggestion
    };
  }

  function calculateBarbellPlates(targetWeight, barWeight, unit = "kg") {
    const plates = unit === "lb" ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25];
    if (targetWeight <= barWeight) return { perSide: [], remainder: 0, total: barWeight };
    let side = (targetWeight - barWeight) / 2;
    const perSide = [];
    for (const p of plates) {
      while (side + 1e-6 >= p) {
        perSide.push(p);
        side -= p;
      }
    }
    const loaded = barWeight + perSide.reduce((s, p) => s + p, 0) * 2;
    return { perSide, remainder: Number((targetWeight - loaded).toFixed(2)), total: Number(loaded.toFixed(2)) };
  }

  // ---- INBODY ANALYTICS & MEASUREMENT CONSISTENCY ----
  const INBODY_SPECS = [
    { key: "weightKg", label: "Weight", unit: "kg", diffUnit: "kg", pp: false, dec: 1, stable: 0.2, meaningful: 0.5 },
    { key: "smmKg", label: "Skeletal Muscle Mass (SMM)", unit: "kg", diffUnit: "kg", pp: false, dec: 1, stable: 0.15, meaningful: 0.3 },
    { key: "bfmKg", label: "Body Fat Mass (BFM)", unit: "kg", diffUnit: "kg", pp: false, dec: 1, stable: 0.15, meaningful: 0.4 },
    { key: "pbfPct", label: "Percent Body Fat (PBF)", unit: "%", diffUnit: "pp", pp: true, dec: 1, stable: 0.25, meaningful: 0.5 },
    { key: "tbwKg", label: "Total Body Water (TBW)", unit: "kg", diffUnit: "kg", pp: false, dec: 1, stable: 0.25, meaningful: 0.5 },
    { key: "bmi", label: "BMI", unit: "kg/m²", diffUnit: "kg/m²", pp: false, dec: 1, stable: 0.1, meaningful: 0.3 },
    { key: "bmrKcal", label: "Basal Metabolic Rate (BMR)", unit: "kcal", diffUnit: "kcal", pp: false, dec: 0, stable: 10, meaningful: 25 }
  ];

  function inbodySentiment(key, trend) {
    if (trend === "stable" || trend === "unavailable") return "neutral";
    if (key === "smmKg") return trend === "increase" ? "favorable" : "caution";
    if (key === "bfmKg" || key === "pbfPct") return trend === "decrease" ? "favorable" : "caution";
    return "neutral";
  }

  function buildInBodyCards(latest, previous) {
    return INBODY_SPECS.map((sp) => {
      const lv = latest && latest[sp.key] != null ? Number(latest[sp.key]) : null;
      const pv = previous && previous[sp.key] != null ? Number(previous[sp.key]) : null;
      const diff = lv != null && pv != null ? lv - pv : null;
      const pct = !sp.pp && diff != null && pv ? (diff / pv) * 100 : null;
      const trend = diff == null ? "unavailable" : Math.abs(diff) < sp.stable ? "stable" : diff > 0 ? "increase" : "decrease";
      return { ...sp, latest: lv, previous: pv, diff, pct, trend, sentiment: inbodySentiment(sp.key, trend), meaningful: diff != null && Math.abs(diff) >= sp.meaningful };
    });
  }

  function evaluateInBodyConsistency(prev, curr) {
    if (!prev || !curr) return { level: "insufficient_data", headline: "บันทึกอย่างน้อย 2 ครั้งเพื่อประเมินความสม่ำเสมอ", reasons: [], warning: null };
    const reasons = [];
    let score = 0;
    const h1 = new Date(prev.measuredAt).getHours() + new Date(prev.measuredAt).getMinutes() / 60;
    const h2 = new Date(curr.measuredAt).getHours() + new Date(curr.measuredAt).getMinutes() / 60;
    const rawH = Math.abs(h2 - h1);
    const hDiff = Math.min(rawH, 24 - rawH);
    if (hDiff >= 2.5) { reasons.push(`เวลาที่วัดต่างกัน ~${hDiff.toFixed(1)} ชม.`); score += hDiff >= 4 ? 2 : 1; }
    if (prev.mealHrs != null && curr.mealHrs != null) {
      const fastMis = (prev.mealHrs < 2) !== (curr.mealHrs < 2);
      if (Math.abs(curr.mealHrs - prev.mealHrs) >= 2 || fastMis) {
        reasons.push(`ระยะห่างจากมื้ออาหารต่างกัน (${prev.mealHrs} ชม. vs ${curr.mealHrs} ชม.)`);
        score += fastMis ? 2 : 1;
      }
    }
    if (prev.waterMins != null && curr.waterMins != null && Math.abs(curr.waterMins - prev.waterMins) >= 60) {
      reasons.push(`ระยะห่างการดื่มน้ำต่างกัน (${prev.waterMins} นาที vs ${curr.waterMins} นาที)`);
      score += 1;
    }
    if (prev.exercisedBefore != null && curr.exercisedBefore != null && prev.exercisedBefore !== curr.exercisedBefore) {
      reasons.push("สถานะการออกกำลังกายก่อนวัดไม่เหมือนกัน");
      score += 2;
    } else if (curr.exercisedBefore === true) {
      reasons.push("ครั้งล่าสุดวัดหลังออกกำลังกาย ซึ่งทำให้ค่า BIA ผันผวนได้ง่าย");
      score += 2;
    }
    if (prev.restroomBefore != null && curr.restroomBefore != null && prev.restroomBefore !== curr.restroomBefore) {
      reasons.push("การเข้าห้องน้ำก่อนวัดต่างกัน");
      score += 1;
    }
    const notesTxt = `${prev.condNotes || ""} ${curr.condNotes || ""} ${prev.notes || ""} ${curr.notes || ""}`.toLowerCase();
    if (["dehydrat", "hydrat", "salty", "sodium", "alcohol", "creatine", "ขาดน้ำ", "บวมน้ำ", "เค็ม"].some((k) => notesTxt.includes(k))) {
      reasons.push("มีการระบุปัจจัยด้านน้ำ/เกลือแร่ในหมายเหตุ");
      score += 1;
    }
    if (score >= 3) {
      return { level: "significant_variance", headline: "เงื่อนไขการวัดแตกต่างกันมาก", reasons, warning: "เงื่อนไขการวัดต่างจากครั้งก่อนอย่างมีนัยสำคัญ การเปลี่ยนแปลงของน้ำในร่างกาย มื้ออาหาร และการออกกำลังกายอาจกระทบผล InBody" };
    }
    if (score >= 1) {
      return { level: "moderate_variance", headline: "เงื่อนไขการวัดต่างกันเล็กน้อย", reasons, warning: "เงื่อนไขก่อนวัดต่างกันเล็กน้อย ควรแปลผลการเปลี่ยนแปลงขนาดเล็กอย่างระมัดระวัง" };
    }
    return { level: "consistent", headline: "เงื่อนไขการวัดสม่ำเสมอดี", reasons: reasons.length ? reasons : ["เวลาและเงื่อนไขก่อนวัดใกล้เคียงกับครั้งก่อน"], warning: null };
  }

  // ---- MEAL NOTES WITH OPTIONAL QUICK CALORIES/MACROS ----
  function mergeMealNotesIntoAgg(agg, notes) {
    const totals = { ...agg.totals };
    let noteCalCount = 0;
    let noteCalories = 0;
    for (const n of notes || []) {
      if (!n) continue;
      const cal = n.extraCalories != null && Number.isFinite(Number(n.extraCalories)) ? Number(n.extraCalories) : null;
      const pro = n.extraProtein != null && Number.isFinite(Number(n.extraProtein)) ? Number(n.extraProtein) : null;
      const carb = n.extraCarbs != null && Number.isFinite(Number(n.extraCarbs)) ? Number(n.extraCarbs) : null;
      const fat = n.extraFat != null && Number.isFinite(Number(n.extraFat)) ? Number(n.extraFat) : null;
      const hasAny = (cal != null && cal > 0) || (pro != null && pro > 0) || (carb != null && carb > 0) || (fat != null && fat > 0);
      if (!hasAny) continue;
      noteCalCount += 1;
      if (cal != null && cal > 0) {
        totals.calories = (totals.calories ?? 0) + cal;
        noteCalories += cal;
      }
      if (pro != null && pro > 0) totals.protein = (totals.protein ?? 0) + pro;
      if (carb != null && carb > 0) totals.carbs = (totals.carbs ?? 0) + carb;
      if (fat != null && fat > 0) totals.fat = (totals.fat ?? 0) + fat;
    }
    return { ...agg, totals, count: agg.count + noteCalCount, noteCalories };
  }

  // ---- WEEKLY NUTRITION ANALYTICS & DUPLICATE DETECTION ----
  function computeWeeklyNutritionAnalytics({ today, foodLogs, mealNotes = {}, bodyMeasurements, activeGoal, days = 7 }) {
    const dayPoints = [];
    const loggedDays = [];
    let missingLogDays = 0;
    const allNotes = Object.values(mealNotes || {});

    for (let i = days - 1; i >= 0; i--) {
      const date = addDays(today, -i);
      const logsForDay = foodLogs.filter((l) => l.date === date);
      const notesForDay = allNotes.filter((n) => n && n.date === date);
      const baseAgg = sumNutrients(logsForDay.map((l) => l.snapshot));
      const agg = mergeMealNotesIntoAgg(baseAgg, notesForDay);
      if (agg.count === 0) {
        missingLogDays += 1;
        dayPoints.push({ date, logged: false, calories: null, protein: null, carbs: null, fat: null, fiber: null });
      } else {
        const pt = {
          date,
          logged: true,
          calories: agg.totals.calories,
          protein: agg.totals.protein,
          carbs: agg.totals.carbs,
          fat: agg.totals.fat,
          fiber: agg.totals.fiber
        };
        dayPoints.push(pt);
        loggedDays.push(pt);
      }
    }

    const avgOf = (key) => {
      const valid = loggedDays.map((d) => d[key]).filter((v) => v !== null && v !== undefined);
      if (!valid.length) return null;
      return valid.reduce((a, b) => a + b, 0) / valid.length;
    };

    const calMin = activeGoal ? (activeGoal.caloriesMin ?? activeGoal.calories) : null;
    const calMax = activeGoal ? (activeGoal.caloriesMax ?? activeGoal.calories) : null;
    const proTarget = activeGoal?.protein ?? null;

    let calCompliantDays = 0;
    let calEvaluatedDays = 0;
    let proCompliantDays = 0;
    let proEvaluatedDays = 0;

    for (const d of loggedDays) {
      if (d.calories !== null && calMin !== null && calMax !== null) {
        calEvaluatedDays += 1;
        // Allow ±50 kcal practical tolerance when min === max, exact range when min < max
        const lo = calMin === calMax ? calMin - 50 : calMin;
        const hi = calMin === calMax ? calMax + 50 : calMax;
        if (d.calories >= lo && d.calories <= hi) calCompliantDays += 1;
      }
      if (d.protein !== null && proTarget !== null && proTarget > 0) {
        proEvaluatedDays += 1;
        if (d.protein >= proTarget * 0.95) proCompliantDays += 1;
      }
    }

    const startDate = addDays(today, -(days - 1));
    const weightsInPeriod = (bodyMeasurements || [])
      .filter((m) => m.date >= startDate && m.date <= today && m.weightKg != null)
      .map((m) => m.weightKg);
    const weeklyAvgWeightKg = weightsInPeriod.length
      ? weightsInPeriod.reduce((a, b) => a + b, 0) / weightsInPeriod.length
      : null;

    return {
      daysAnalyzed: days,
      loggedDaysCount: loggedDays.length,
      missingLogDays,
      avgCalories: avgOf("calories"),
      avgProtein: avgOf("protein"),
      avgCarbs: avgOf("carbs"),
      avgFat: avgOf("fat"),
      avgFiber: avgOf("fiber"),
      weeklyAvgWeightKg,
      calorieCompliancePct: calEvaluatedDays ? (calCompliantDays / calEvaluatedDays) * 100 : null,
      calorieCompliantDays: calCompliantDays,
      calorieEvaluatedDays: calEvaluatedDays,
      proteinCompliancePct: proEvaluatedDays ? (proCompliantDays / proEvaluatedDays) * 100 : null,
      proteinCompliantDays: proCompliantDays,
      proteinEvaluatedDays: proEvaluatedDays,
      dayPoints
    };
  }

  function detectDuplicateFoodLog(existingLogs, candidate) {
    return existingLogs.some(
      (l) =>
        l.date === candidate.date &&
        l.meal === candidate.meal &&
        l.foodName === candidate.foodName &&
        Number(l.qty) === Number(candidate.qty) &&
        l.unit === candidate.unit
    );
  }

  // ---- DAILY ACTIVITY BURN & BMR / DAILY ENERGY BALANCE EVALUATION ----
  // Standard MET estimates (Compendium of Physical Activities). Always labeled as estimates.
  const ACTIVITY_PRESETS = [
    { id: "brisk_walk", label: "🚶 เดินเร็ว / เดินชัน (Brisk / Incline Walk)", met: 4.5 },
    { id: "jogging", label: "🏃 วิ่งจ็อกกิ้ง (Jogging)", met: 7.5 },
    { id: "cycling", label: "🚴 ปั่นจักรยาน (Cycling)", met: 6.8 },
    { id: "swimming", label: "🏊 ว่ายน้ำ (Swimming)", met: 7.0 },
    { id: "weights", label: "🏋️ เวทเทรนนิ่ง (Weight Training)", met: 5.0 },
    { id: "hiit", label: "🔥 HIIT / คาร์ดิโอหนัก (HIIT)", met: 8.5 },
    { id: "yoga_pilates", label: "🧘 โยคะ / พิลาทิส / ยืดเหยียด", met: 3.0 },
    { id: "sports", label: "🏸 กีฬา (แบดมินตัน / บาส / ฟุตบอล)", met: 6.5 },
    { id: "housework", label: "🧹 งานบ้าน / เดินทำงานหนัก", met: 3.3 },
    { id: "custom_kcal", label: "⌚ กรอกแคลอรี่เอง (เช่น จากนาฬิกา)", met: null }
  ];

  function calcActivityItemKcal(item, weightKg) {
    if (!item) return 0;
    if (item.customKcal != null && Number.isFinite(Number(item.customKcal)) && Number(item.customKcal) > 0) {
      return Math.round(Number(item.customKcal));
    }
    const mins = Number(item.minutes) || 0;
    const preset = ACTIVITY_PRESETS.find((p) => p.id === item.type);
    const met = item.met != null ? Number(item.met) : preset?.met ?? 4.5;
    if (mins <= 0 || !met || !weightKg || weightKg <= 0) return 0;
    // Standard MET formula: kcal = MET × weight(kg) × hours
    return Math.round(met * weightKg * (mins / 60));
  }

  function calcDailyActivityBurn(activityLog, weightKg) {
    if (!activityLog) {
      return { totalBurnKcal: 0, exerciseBurnKcal: 0, extraStepsBurnKcal: 0, extraSteps: 0, totalMinutes: 0, hasWeight: !!(weightKg && weightKg > 0) };
    }
    const wt = weightKg && Number(weightKg) > 0 ? Number(weightKg) : null;
    const list = Array.isArray(activityLog.activities) ? activityLog.activities : [];
    let exerciseBurnKcal = 0;
    let totalMinutes = 0;

    for (const item of list) {
      exerciseBurnKcal += calcActivityItemKcal(item, wt);
      totalMinutes += Number(item.minutes) || 0;
    }

    // Legacy activeMin support when no structured activities logged yet
    const legacyMin = Number(activityLog.activeMin) || 0;
    if (list.length === 0 && legacyMin > 0) {
      totalMinutes = legacyMin;
      if (wt) exerciseBurnKcal += Math.round(5.0 * wt * (legacyMin / 60));
    }

    // Extra steps above everyday baseline (6,000 steps): ~0.04 kcal/step scaled by weight/70
    const steps = Number(activityLog.steps) || 0;
    const extraSteps = Math.max(0, steps - 6000);
    const extraStepsBurnKcal = wt && extraSteps > 0 ? Math.round(extraSteps * 0.04 * (wt / 70)) : 0;

    return {
      totalBurnKcal: exerciseBurnKcal + extraStepsBurnKcal,
      exerciseBurnKcal,
      extraStepsBurnKcal,
      extraSteps,
      totalMinutes,
      hasWeight: !!wt
    };
  }

  function evaluateDailyEnergyBalance({ consumedCalories, bmr = null, activeGoal = null, activityLog = null, weightKg = null }) {
    const consumed = consumedCalories !== null && consumedCalories !== undefined ? Number(consumedCalories) : null;
    const bmrNum = bmr !== null && bmr !== undefined && Number(bmr) > 0 ? Math.round(Number(bmr)) : null;
    const burn = calcDailyActivityBurn(activityLog, weightKg);

    // Conservative optional allowance: 50% to 100% of extra logged activity burn (avoids overeating/double counting)
    const suggestedExtraMin = burn.totalBurnKcal >= 40 ? Math.round((burn.totalBurnKcal * 0.5) / 10) * 10 : 0;
    const suggestedExtraMax = burn.totalBurnKcal >= 40 ? Math.round(burn.totalBurnKcal / 10) * 10 : 0;

    const baseMin = activeGoal ? (activeGoal.caloriesMin ?? activeGoal.calories) : null;
    const baseMax = activeGoal ? (activeGoal.caloriesMax ?? activeGoal.calories) : null;
    const adjustedMin = baseMin !== null ? baseMin + suggestedExtraMin : null;
    const adjustedMax = baseMax !== null ? baseMax + suggestedExtraMax : null;

    const belowBmr = consumed !== null && consumed > 0 && bmrNum !== null && consumed < bmrNum;
    const bmrDeficitKcal = belowBmr ? Math.round(bmrNum - consumed) : 0;

    if (consumed === null || consumed <= 0) {
      return {
        status: "no_data",
        tone: "info",
        bmr: bmrNum,
        belowBmr: false,
        bmrDeficitKcal: 0,
        burn,
        suggestedExtraMin,
        suggestedExtraMax,
        adjustedMin,
        adjustedMax,
        headline: "ยังไม่มีบันทึกอาหารในวันนี้",
        detail: burn.totalBurnKcal > 0
          ? `วันนี้มีกิจกรรมเพิ่มโดยประมาณ ~${burn.totalBurnKcal} kcal${adjustedMax ? ` (อาจปรับช่วงทานเพิ่มได้เป็น ~${adjustedMin}–${adjustedMax} kcal หากกิจกรรมนี้ยังไม่รวมใน TDEE)` : ""}`
          : "บันทึกอาหารและกิจกรรมประจำวันเพื่อให้ระบบประเมินความเหมาะสมของพลังงานในวันนั้น"
      };
    }

    if (belowBmr) {
      return {
        status: "below_bmr",
        tone: "danger",
        bmr: bmrNum,
        belowBmr: true,
        bmrDeficitKcal,
        burn,
        suggestedExtraMin,
        suggestedExtraMax,
        adjustedMin,
        adjustedMax,
        headline: `⚠️ ทานต่ำกว่า BMR ขั้นต่ำ (${Math.round(consumed)} / ${bmrNum} kcal — ขาดอีก ${bmrDeficitKcal} kcal)`,
        detail: `พลังงานที่บันทึกไว้ต่ำกว่า BMR พื้นฐานของร่างกาย หากยังไม่ครบทุกมื้อควรทานเพิ่มให้ถึงอย่างน้อย BMR เพื่อป้องกันความล้าและเสียมวลกล้ามเนื้อ${burn.totalBurnKcal > 0 ? ` · ยิ่งวันนี้มีกิจกรรมเพิ่ม ~${burn.totalBurnKcal} kcal สามารถทานเพิ่มได้อีก` : ""}`
      };
    }

    if (baseMin === null || baseMax === null) {
      return {
        status: "no_goal",
        tone: "info",
        bmr: bmrNum,
        belowBmr: false,
        bmrDeficitKcal: 0,
        burn,
        suggestedExtraMin,
        suggestedExtraMax,
        adjustedMin,
        adjustedMax,
        headline: `ทานไปแล้ว ${Math.round(consumed)} kcal${bmrNum ? ` (สูงกว่า BMR ${bmrNum} kcal ✓)` : ""}`,
        detail: "ยังไม่ได้ตั้งเป้าหมายแคลอรี่รายวัน — ตั้งเป้าหมายในแท็บ 🎯 Goals & TDEE เพื่อให้ระบบประเมินว่าทานมากหรือน้อยไป"
      };
    }

    const tol = baseMin === baseMax ? 50 : 0;
    const effBaseMin = baseMin - tol;
    const effBaseMax = baseMax + tol;

    if (consumed < effBaseMin) {
      const underBy = Math.round(baseMin - consumed);
      return {
        status: "under_target",
        tone: "warn",
        bmr: bmrNum,
        belowBmr: false,
        bmrDeficitKcal: 0,
        burn,
        suggestedExtraMin,
        suggestedExtraMax,
        adjustedMin,
        adjustedMax,
        headline: `📉 วันนี้ทานน้อยกว่าเป้าหมายอยู่ ${underBy} kcal`,
        detail: `ทานแล้ว ${Math.round(consumed)} kcal (เป้า ${baseMin === baseMax ? baseMin : `${baseMin}–${baseMax}`} kcal)${burn.totalBurnKcal > 0 ? ` · วันนี้มีกิจกรรมเพิ่ม ~${burn.totalBurnKcal} kcal จึงมีพื้นที่ทานเพิ่มได้อีก ~${underBy + suggestedExtraMin}–${underBy + suggestedExtraMax} kcal` : ""}`
      };
    }

    if (consumed <= effBaseMax) {
      return {
        status: "on_target",
        tone: "success",
        bmr: bmrNum,
        belowBmr: false,
        bmrDeficitKcal: 0,
        burn,
        suggestedExtraMin,
        suggestedExtraMax,
        adjustedMin,
        adjustedMax,
        headline: `✅ ทานพอดีกับเป้าหมายวันนี้! (${Math.round(consumed)} kcal)`,
        detail: burn.totalBurnKcal > 0
          ? `วันนี้มีกิจกรรมเพิ่ม ~${burn.totalBurnKcal} kcal — หากหิวหรือซ้อมหนักกว่าปกติ สามารถปรับทานเพิ่มได้อย่างปลอดภัยอีก ~${suggestedExtraMin}–${suggestedExtraMax} kcal (ถึง ~${adjustedMax} kcal) โดยไม่จำเป็นต้องบวกซ้ำถ้า TDEE รวมไว้แล้ว`
          : `พลังงานอยู่ในช่วงเป้าหมายพอดีและสูงกว่า BMR${bmrNum ? ` (${bmrNum} kcal)` : ""} อย่างปลอดภัย`
      };
    }

    if (adjustedMax !== null && burn.totalBurnKcal >= 40 && consumed <= adjustedMax) {
      const overBase = Math.round(consumed - baseMax);
      return {
        status: "on_activity_adjusted",
        tone: "success",
        bmr: bmrNum,
        belowBmr: false,
        bmrDeficitKcal: 0,
        burn,
        suggestedExtraMin,
        suggestedExtraMax,
        adjustedMin,
        adjustedMax,
        headline: `💪 เกินเป้าฐาน +${overBase} kcal แต่ยังอยู่ในโควตากิจกรรมวันนี้`,
        detail: `วันนี้คุณขยับ/ออกกำลังกายเพิ่มประมาณ ~${burn.totalBurnKcal} kcal (ช่วงปรับตามกิจกรรมถึง ~${adjustedMax} kcal) จึงถือว่าสมดุลดี ไม่ต้องกังวลครับ`
      };
    }

    const overRef = adjustedMax !== null && burn.totalBurnKcal >= 40 ? adjustedMax : baseMax;
    const overBy = Math.round(consumed - overRef);
    return {
      status: "over_target",
      tone: "warn",
      bmr: bmrNum,
      belowBmr: false,
      bmrDeficitKcal: 0,
      burn,
      suggestedExtraMin,
      suggestedExtraMax,
      adjustedMin,
      adjustedMax,
      headline: `📈 วันนี้ทานเกินเป้าหมาย +${overBy} kcal`,
      detail: burn.totalBurnKcal > 0
        ? `ทานแล้ว ${Math.round(consumed)} kcal (เป้าฐาน ${baseMax} kcal · ช่วงรวมกิจกรรมวันนี้ ~${adjustedMax} kcal) — ไม่ต้องอดมื้อหน้า แค่กลับมากินตามเป้าปกติในวันถัดไป`
        : `ทานแล้ว ${Math.round(consumed)} kcal เกินเป้าฐาน (${baseMax} kcal) +${overBy} kcal — หากวันนี้มีกิจกรรมหรือเดินเพิ่ม ลองกรอกกิจกรรมเพื่อประเมินใหม่ได้`
    };
  }

  return {
    todayStr, addDays, diffDays, weekStart,
    dispWeight, toKg, dispLen, toCm, dispWater, fmt,
    setVolume, isWorkingSet, sessionMetrics, est1RM, detectPRs, analyzeOverload,
    scaleFood, sumNutrients, calcRecipe,
    resolveBody, weeklyWeightAvgs, weeklyWeightRate, bodyDelta,
    generateRecommendations,
    ACTIVITY_LEVELS, GOAL_PRESETS, verifyMacroCalories, calculateTDEE,
    resolveActiveNutritionGoal, estimateAdaptiveTDEE,
    ACTIVITY_PRESETS, calcActivityItemKcal, calcDailyActivityBurn, evaluateDailyEnergyBalance,
    calculateBarbellPlates,
    buildInBodyCards, evaluateInBodyConsistency,
    mergeMealNotesIntoAgg, computeWeeklyNutritionAnalytics, detectDuplicateFoodLog
  };
})();
