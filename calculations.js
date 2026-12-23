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

  // ---- TDEE & BARBELL PLATE CALCULATORS ----
  function calculateTDEE({ sex, weightKg, heightCm, age, activityMult, goalType, bodyFatPct = null, musclePct = null, measuredBmr = null }) {
    if (!weightKg || weightKg <= 0) return null;

    const validHeight = heightCm && heightCm > 0;
    const validAge = age && age > 0;
    const mifflinBmr = validHeight && validAge
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "female" ? -161 : 5)
      : null;

    const hasBf = bodyFatPct !== null && bodyFatPct !== "" && Number.isFinite(Number(bodyFatPct)) && Number(bodyFatPct) >= 3 && Number(bodyFatPct) <= 65;
    const bfNum = hasBf ? Number(bodyFatPct) : null;
    const fatMassKg = bfNum !== null ? weightKg * (bfNum / 100) : null;
    const lbmKg = fatMassKg !== null ? weightKg - fatMassKg : null;
    // Katch-McArdle BMR from Lean Body Mass (FFM)
    const katchBmr = lbmKg !== null && lbmKg > 0 ? 370 + 21.6 * lbmKg : null;

    const hasMuscle = musclePct !== null && musclePct !== "" && Number.isFinite(Number(musclePct)) && Number(musclePct) >= 10 && Number(musclePct) <= 75;
    const muscleMassKg = hasMuscle ? weightKg * (Number(musclePct) / 100) : null;

    const hasMeasuredBmr = measuredBmr !== null && measuredBmr !== "" && Number.isFinite(Number(measuredBmr)) && Number(measuredBmr) >= 600 && Number(measuredBmr) <= 5000;
    const measuredBmrNum = hasMeasuredBmr ? Number(measuredBmr) : null;

    let bmr = null;
    let bmrMethod = "mifflin_st_jeor";
    let bmrLabel = "Mifflin-St Jeor (จากน้ำหนัก/ส่วนสูง/อายุ)";

    if (measuredBmrNum !== null) {
      bmr = measuredBmrNum;
      bmrMethod = "measured";
      bmrLabel = "BMR จากเครื่องวัดโดยตรง (Measured / InBody)";
    } else if (katchBmr !== null) {
      bmr = katchBmr;
      bmrMethod = "katch_mcardle";
      bmrLabel = "Katch-McArdle (จาก % ไขมัน / มวลไร้ไขมัน LBM)";
    } else if (mifflinBmr !== null) {
      bmr = mifflinBmr;
    } else {
      return null;
    }

    const tdee = bmr * (activityMult || 1.55);
    let calories = tdee;
    if (goalType === "fat_loss") calories = Math.max(1200, tdee - 400);
    else if (goalType === "muscle_gain") calories = tdee + 250;
    else if (goalType === "recomposition") calories = tdee - 150;

    // Protein: when LBM is known via Body Fat %, anchor to LBM (more accurate for higher BF%); else total weight
    let protein;
    let proteinBasis;
    if (lbmKg !== null && lbmKg > 0) {
      const factor = goalType === "fat_loss" ? 2.3 : 2.1;
      protein = Math.round(lbmKg * factor);
      proteinBasis = `${factor} g/kg LBM (${lbmKg.toFixed(1)} kg)`;
    } else {
      const factor = goalType === "fat_loss" ? 2.0 : 1.8;
      protein = Math.round(weightKg * factor);
      proteinBasis = `${factor} g/kg น้ำหนักตัว (${weightKg.toFixed(1)} kg)`;
    }

    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(50, Math.round((calories - protein * 4 - fat * 9) / 4));
    return {
      bmr: Math.round(bmr),
      bmrMethod,
      bmrLabel,
      mifflinBmr: mifflinBmr !== null ? Math.round(mifflinBmr) : null,
      katchBmr: katchBmr !== null ? Math.round(katchBmr) : null,
      lbmKg: lbmKg !== null ? Number(lbmKg.toFixed(1)) : null,
      fatMassKg: fatMassKg !== null ? Number(fatMassKg.toFixed(1)) : null,
      muscleMassKg: muscleMassKg !== null ? Number(muscleMassKg.toFixed(1)) : null,
      proteinBasis,
      tdee: Math.round(tdee),
      calories: Math.round(calories),
      protein,
      carbs,
      fat,
      waterMl: Math.round(weightKg * 35)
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

  return {
    todayStr, addDays, diffDays, weekStart,
    dispWeight, toKg, dispLen, toCm, dispWater, fmt,
    setVolume, isWorkingSet, sessionMetrics, est1RM, detectPRs, analyzeOverload,
    scaleFood, sumNutrients, calcRecipe,
    resolveBody, weeklyWeightAvgs, weeklyWeightRate, bodyDelta,
    generateRecommendations, calculateTDEE, calculateBarbellPlates,
    buildInBodyCards, evaluateInBodyConsistency,
    mergeMealNotesIntoAgg, computeWeeklyNutritionAnalytics, detectDuplicateFoodLog
  };
})();
