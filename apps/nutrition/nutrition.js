import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import {
    getAuth,
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

import {
    defaultFoodDatabase,
    categoryList,
    mealNames,
    RUNNING_PHASES
} from "./foods-default.js";

// ============================================================================
// FIREBASE CONFIGURATION (PRESERVED VERBATIM FOR ZERO DATA LOSS)
// ============================================================================
const firebaseConfig = {
    apiKey: "AIzaSyCThEoSc3A7PXLhOVklkKgeZz7OI_Y5z4c",
    authDomain: "journal-nutritionnel.firebaseapp.com",
    projectId: "journal-nutritionnel",
    storageBucket: "journal-nutritionnel.firebasestorage.app",
    messagingSenderId: "1088532363504",
    appId: "1:1088532363504:web:de37ed4c00940d29d26a35"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// ============================================================================
// STORAGE KEYS & APPLICATION STATE
// ============================================================================
const LS_HISTORY = "appHistory";
const LS_WEIGHT = "weightHistory";
const LS_DB = "combinedDatabase";
const LS_RUNNING = "nutritionRunningSettings";

const MEAL_ICONS = {
    "Petit-déjeuner": "☀️",
    "Déjeuner": "🍽️",
    "Collation": "🍎",
    "Dîner": "🌙"
};

let combinedDatabase = {};
let appHistory = {};
let weightHistory = {};
let currentDate = "";
let activeTab = "editor";
let myChart = null;
let lastChartArgs = null;
let editingOriginalName = null;
let mealClipboard = null; // { mealName, date, items }

let runningSettings = getDefaultRunningSettings();

// Per-meal combobox UI state (not persisted)
const mealComboboxState = {};

// ============================================================================
// UTILITIES
// ============================================================================
function getDefaultRunningSettings() {
    return {
        phase: "maintien",
        refWeight: null,
        autoSyncWeight: true,
        customRatios: {
            kcalPerKg: 36,
            carbsPerKg: 5.5,
            protPerKg: 1.5,
            fatPerKg: 0.9,
            fiberMax: null
        },
        dailyRuns: {}
    };
}

function toLocalISODate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function shiftDate(dateStr, days) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return toLocalISODate(dt);
}

function formatDateFR(dateStr) {
    if (!dateStr || !dateStr.includes("-")) return dateStr || "";
    const [y, m, d] = dateStr.split("-");
    return `${d}/${m}/${y}`;
}

function normalizeText(str) {
    return String(str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getMealCardId(meal) {
    return "coll-meal-" + meal.replace(/[^a-zA-Z]/g, "");
}

function createEmptyDay() {
    return {
        "Petit-déjeuner": [],
        "Déjeuner": [],
        "Collation": [],
        "Dîner": []
    };
}

function showToast(message, type = "info") {
    const container = document.getElementById("nutri-toasts");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `nutri-toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transition = "opacity 0.25s ease";
        setTimeout(() => toast.remove(), 260);
    }, 2800);
}

function safeJsonParse(raw, fallback) {
    if (!raw) return fallback;
    try {
        const parsed = JSON.parse(raw);
        return parsed !== null && typeof parsed === "object" ? parsed : fallback;
    } catch {
        return fallback;
    }
}

function updateSyncStatus(user) {
    const pill = document.getElementById("sync-status");
    const label = document.getElementById("sync-status-label");
    if (!pill || !label) return;
    if (user) {
        pill.classList.add("synced");
        label.textContent = "Cloud synchronisé";
        pill.title = `Connecté en tant que ${user.displayName || user.email}`;
    } else {
        pill.classList.remove("synced");
        label.textContent = "Stockage local";
        pill.title = "Mode hors-ligne (localStorage)";
    }
}

// ============================================================================
// PERSISTENCE & FIREBASE SYNCHRONIZATION
// ============================================================================
function loadRunningSettingsFromLocal() {
    const saved = safeJsonParse(localStorage.getItem(LS_RUNNING), null);
    const defaults = getDefaultRunningSettings();
    if (!saved) {
        runningSettings = defaults;
        return;
    }
    runningSettings = {
        ...defaults,
        ...saved,
        customRatios: {
            ...defaults.customRatios,
            ...(saved.customRatios || {})
        },
        dailyRuns: {
            ...(saved.dailyRuns || {})
        }
    };
    if (!RUNNING_PHASES[runningSettings.phase]) {
        runningSettings.phase = "maintien";
    }
}

function saveRunningSettings(syncCloud = false) {
    try {
        localStorage.setItem(LS_RUNNING, JSON.stringify(runningSettings));
    } catch (e) {
        console.error("Erreur sauvegarde nutritionRunningSettings:", e);
    }
    if (syncCloud && auth.currentUser) {
        saveMenu();
    }
}

function loadDataFromLocalStorage() {
    const localFoods = safeJsonParse(localStorage.getItem(LS_DB), null);
    combinedDatabase = localFoods ? localFoods : { ...defaultFoodDatabase };
    appHistory = safeJsonParse(localStorage.getItem(LS_HISTORY), {});
    weightHistory = safeJsonParse(localStorage.getItem(LS_WEIGHT), {});
    loadRunningSettingsFromLocal();
}

async function loadDataFromFirestore(uid) {
    try {
        const userDocRef = doc(db, "users", uid);
        const userDocSnap = await getDoc(userDocRef);
        if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            appHistory = data.appHistory || {};
            weightHistory = data.weightHistory || {};
            if (data.runningSettings && typeof data.runningSettings === "object") {
                const defaults = getDefaultRunningSettings();
                runningSettings = {
                    ...defaults,
                    ...data.runningSettings,
                    customRatios: {
                        ...defaults.customRatios,
                        ...(data.runningSettings.customRatios || {})
                    },
                    dailyRuns: {
                        ...(data.runningSettings.dailyRuns || {})
                    }
                };
                localStorage.setItem(LS_RUNNING, JSON.stringify(runningSettings));
            }
        } else {
            appHistory = safeJsonParse(localStorage.getItem(LS_HISTORY), {});
            weightHistory = safeJsonParse(localStorage.getItem(LS_WEIGHT), {});
            await saveMenu();
        }

        combinedDatabase = { ...defaultFoodDatabase };
        const querySnapshot = await getDocs(collection(db, "globalFoods"));
        querySnapshot.forEach((documentShared) => {
            const data = documentShared.data();
            if (data.isDeleted) {
                delete combinedDatabase[documentShared.id];
            } else {
                combinedDatabase[documentShared.id] = data;
            }
        });

        // Refresh local cache for offline continuity
        localStorage.setItem(LS_HISTORY, JSON.stringify(appHistory));
        localStorage.setItem(LS_WEIGHT, JSON.stringify(weightHistory));
        localStorage.setItem(LS_DB, JSON.stringify(combinedDatabase));
    } catch (error) {
        console.error("Erreur de lecture Firestore:", error);
        showToast("Erreur de lecture cloud — bascule sur le cache local.", "warning");
        loadDataFromLocalStorage();
    }
}

async function saveMenu() {
    localStorage.setItem(LS_HISTORY, JSON.stringify(appHistory));
    localStorage.setItem(LS_WEIGHT, JSON.stringify(weightHistory));
    localStorage.setItem(LS_DB, JSON.stringify(combinedDatabase));
    localStorage.setItem(LS_RUNNING, JSON.stringify(runningSettings));

    if (auth.currentUser) {
        try {
            await setDoc(doc(db, "users", auth.currentUser.uid), {
                appHistory,
                weightHistory,
                runningSettings,
                lastUpdated: new Date()
            });
        } catch (error) {
            console.error("Erreur de sauvegarde du menu:", error);
            showToast("Sauvegarde cloud échouée (données conservées en local).", "warning");
        }
    }
}

async function toggleAuth() {
    if (auth.currentUser) {
        if (confirm("Voulez-vous vous déconnecter ? L'application rebasculera sur les données locales.")) {
            await signOut(auth);
            showToast("Déconnecté — retour au stockage local.");
        }
    } else {
        try {
            await signInWithPopup(auth, googleProvider);
            showToast("Connexion Google réussie !", "success");
        } catch (error) {
            console.error("Erreur d'authentification Google:", error);
            alert("Impossible de se connecter : " + error.message);
        }
    }
}

// ============================================================================
// NUTRITION MATH (EXACT ORIGINAL FORMULAS PRESERVED)
// ============================================================================
function getItemInfo(item) {
    if (item.custom && item.customMacros) {
        const m = item.customMacros;
        return {
            kcal: m.kcal || 0,
            proteines: m.proteines || 0,
            glucides: m.glucides || 0,
            sucre: m.sucre || 0,
            lipides: m.lipides || 0,
            sat: m.sat || 0,
            fibres: m.fibres || 0,
            sel: m.sel || 0
        };
    }
    return combinedDatabase[item.name] || {
        kcal: 0,
        proteines: 0,
        glucides: 0,
        sucre: 0,
        lipides: 0,
        sat: 0,
        fibres: 0,
        sel: 0
    };
}

function calculateDayTotals(dateStr) {
    const meals = appHistory[dateStr];
    const totals = {
        kcal: 0,
        prot: 0,
        carbs: 0,
        sucre: 0,
        fat: 0,
        sat: 0,
        fiber: 0,
        sel: 0,
        isEmpty: true
    };
    if (!meals) return totals;

    mealNames.forEach((meal) => {
        if (meals[meal] && meals[meal].length > 0) totals.isEmpty = false;
        (meals[meal] || []).forEach((item) => {
            const info = getItemInfo(item);
            const factor = item.weight / 100;
            totals.kcal += Math.round(info.kcal * factor);
            totals.prot += info.proteines * factor;
            totals.carbs += info.glucides * factor;
            totals.sucre += (info.sucre || 0) * factor;
            totals.fat += info.lipides * factor;
            totals.sat += (info.sat || 0) * factor;
            totals.fiber += (info.fibres || 0) * factor;
            totals.sel += (info.sel || 0) * factor;
        });
    });
    return totals;
}

// ============================================================================
// RUNNING GOALS CALCULATOR (CHARGE / AFFÛTAGE / SURCHARGE GLUCIDIQUE)
// ============================================================================
function getLatestWeightEntry(upToDate = null) {
    const dates = Object.keys(weightHistory)
        .filter((d) => typeof weightHistory[d] === "number" && weightHistory[d] > 0)
        .sort((a, b) => b.localeCompare(a));
    if (dates.length === 0) return null;

    if (upToDate) {
        const match = dates.find((d) => d <= upToDate);
        if (match) return { date: match, weight: weightHistory[match] };
    }
    return { date: dates[0], weight: weightHistory[dates[0]] };
}

function getEffectiveRefWeight() {
    const latest = getLatestWeightEntry(currentDate);
    if (runningSettings.autoSyncWeight || !runningSettings.refWeight || runningSettings.refWeight <= 0) {
        if (latest) return { weight: latest.weight, source: latest.date, isDefault: false };
        if (runningSettings.refWeight && runningSettings.refWeight > 0) {
            return { weight: runningSettings.refWeight, source: null, isDefault: false };
        }
        return { weight: 70, source: null, isDefault: true };
    }
    return { weight: runningSettings.refWeight, source: null, isDefault: false };
}

function getActiveRatios() {
    const phaseId = runningSettings.phase || "maintien";
    if (phaseId === "custom") {
        const c = runningSettings.customRatios || {};
        return {
            kcalPerKg: Number(c.kcalPerKg) || 36,
            carbsPerKg: Number(c.carbsPerKg) || 5.5,
            protPerKg: Number(c.protPerKg) || 1.5,
            fatPerKg: Number(c.fatPerKg) || 0.9,
            fiberMax: c.fiberMax !== null && c.fiberMax !== "" && Number(c.fiberMax) > 0 ? Number(c.fiberMax) : null
        };
    }
    return RUNNING_PHASES[phaseId] || RUNNING_PHASES.maintien;
}

function getTodayRunKm() {
    const km = runningSettings.dailyRuns && runningSettings.dailyRuns[currentDate];
    return typeof km === "number" && km > 0 ? km : 0;
}

function renderRunningTargets(dayTotals) {
    const phaseId = runningSettings.phase || "maintien";
    const phaseMeta = RUNNING_PHASES[phaseId] || RUNNING_PHASES.maintien;
    const ratios = getActiveRatios();
    const refInfo = getEffectiveRefWeight();
    const weight = refInfo.weight;
    const km = getTodayRunKm();

    // Session bonuses: + weight * km * 1.0 kcal, + 0.15 * km * weight g carbs
    const extraKcal = Math.round(weight * km * 1.0);
    const extraCarbs = +(weight * km * 0.15).toFixed(1);

    const targetKcal = Math.round(weight * ratios.kcalPerKg + extraKcal);
    const targetCarbs = +(weight * ratios.carbsPerKg + extraCarbs).toFixed(1);
    const targetCarbsPerKg = +(targetCarbs / weight).toFixed(1);
    const targetProt = +(weight * ratios.protPerKg).toFixed(1);
    const targetFat = +(weight * ratios.fatPerKg).toFixed(1);
    const fiberMax = ratios.fiberMax;

    // Update phase pills active state & description
    document.querySelectorAll("#running-phase-pills .phase-pill").forEach((btn) => {
        const isActive = btn.dataset.phase === phaseId;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
    });

    const descEl = document.getElementById("running-phase-desc");
    if (descEl) {
        descEl.textContent = `${phaseMeta.description} (${ratios.kcalPerKg} kcal/kg · G ${ratios.carbsPerKg} g/kg · P ${ratios.protPerKg} g/kg · L ${ratios.fatPerKg} g/kg${fiberMax ? ` · Fibres < ${fiberMax} g` : ""})`;
    }

    // Custom panel visibility & input sync
    const customPanel = document.getElementById("running-custom-panel");
    if (customPanel) {
        customPanel.hidden = phaseId !== "custom";
        if (phaseId === "custom") {
            setInputIfUnfocused("run-custom-kcal", ratios.kcalPerKg);
            setInputIfUnfocused("run-custom-carbs", ratios.carbsPerKg);
            setInputIfUnfocused("run-custom-prot", ratios.protPerKg);
            setInputIfUnfocused("run-custom-fat", ratios.fatPerKg);
            setInputIfUnfocused("run-custom-fiber", ratios.fiberMax ?? "");
        }
    }

    // Ref weight input & hint
    setInputIfUnfocused("run-ref-weight", weight);
    const weightHint = document.getElementById("run-weight-hint");
    if (weightHint) {
        if (refInfo.source) {
            weightHint.textContent = `Auto (${formatDateFR(refInfo.source)})`;
        } else if (refInfo.isDefault) {
            weightHint.textContent = "Défaut (aucun poids loggé)";
        } else {
            weightHint.textContent = "Manuel";
        }
    }

    // Session km input & quick chips
    setInputIfUnfocused("run-session-km", km > 0 ? km : "");
    const bonusHint = document.getElementById("run-session-bonus-hint");
    if (bonusHint) {
        bonusHint.textContent = km > 0
            ? `+${extraKcal} kcal · +${extraCarbs.toFixed(0)} g gluc.`
            : "+0 kcal · +0 g gluc.";
    }
    document.querySelectorAll(".km-chip").forEach((chip) => {
        const chipKm = parseFloat(chip.dataset.km);
        chip.classList.toggle("active", chipKm === km);
    });

    // Actual values & g/kg
    const actKcal = dayTotals.kcal;
    const actCarbs = dayTotals.carbs;
    const actProt = dayTotals.prot;
    const actFat = dayTotals.fat;
    const actFiber = dayTotals.fiber;

    const actCarbsKg = actCarbs / weight;
    const actProtKg = actProt / weight;
    const actFatKg = actFat / weight;

    // Header meta & sticky bar phase pill
    const runningMeta = document.getElementById("running-meta");
    if (runningMeta) {
        runningMeta.textContent = `${phaseMeta.shortLabel} · ${actKcal}/${targetKcal} kcal · G ${actCarbsKg.toFixed(1)}/${targetCarbsPerKg.toFixed(1)} g/kg`;
    }
    const smbPhase = document.getElementById("smb-phase-pill");
    if (smbPhase) {
        smbPhase.textContent = `🏃 ${phaseMeta.shortLabel} · G ${actCarbsKg.toFixed(1)}/${targetCarbsPerKg.toFixed(1)} g/kg`;
    }

    // Dashboard g/kg sub-labels
    setText("sub-kcal", `${Math.round(actKcal / weight)} kcal/kg · cible ${targetKcal}`);
    setText("sub-prot", `${actProtKg.toFixed(2)} g/kg`);
    setText("sub-glu", `${actCarbsKg.toFixed(2)} g/kg`);
    setText("sub-lip", `${actFatKg.toFixed(2)} g/kg`);
    setText("sub-fib", fiberMax ? `cible < ${fiberMax} g` : "");

    // Build target comparison cards
    const grid = document.getElementById("running-targets-grid");
    if (grid) {
        const kcalDelta = actKcal - targetKcal;
        const carbsDelta = actCarbs - targetCarbs;
        const protDelta = actProt - targetProt;
        const fatDelta = actFat - targetFat;

        const pct = (val, target) => (target > 0 ? Math.min(100, Math.round((val / target) * 100)) : 0);
        const deltaBadge = (delta, unit, tolerance) => {
            const sign = delta > 0 ? "+" : "";
            const cls = Math.abs(delta) <= tolerance ? "ok" : delta < 0 ? "under" : "over";
            const formatted = unit === "kcal" ? Math.round(delta) : delta.toFixed(1);
            return `<span class="target-delta ${cls}">${sign}${formatted} ${unit}</span>`;
        };

        // Fiber card logic
        let fiberCardClass = "target-card";
        let fiberBadge = `<span class="target-delta ok">${actFiber.toFixed(1)} g</span>`;
        let fiberGoalLabel = "Repère : 25–30 g/j";
        let fiberBarPct = pct(actFiber, 30);
        let fiberBarClass = "fill-fib";

        if (fiberMax) {
            fiberGoalLabel = `Recommandé : < ${fiberMax} g`;
            fiberBarPct = pct(actFiber, fiberMax);
            if (phaseId === "surcharge" && actFiber > 25) {
                fiberCardClass += " target-warn";
                fiberBadge = `<span class="target-delta over">⚠️ > 25 g</span>`;
                fiberBarClass = "fill-warn";
            } else if (actFiber > fiberMax) {
                fiberBadge = `<span class="target-delta over">+${(actFiber - fiberMax).toFixed(1)} g</span>`;
                fiberBarClass = "fill-warn";
            } else {
                fiberBadge = `<span class="target-delta ok">OK (&lt; ${fiberMax} g)</span>`;
            }
        }

        grid.innerHTML = `
            <div class="target-card">
                <div class="target-top">
                    <span class="target-name">🔥 Énergie</span>
                    ${deltaBadge(kcalDelta, "kcal", Math.max(100, targetKcal * 0.05))}
                </div>
                <div class="target-numbers">
                    <span class="target-actual">${actKcal} kcal</span>
                    <span class="target-goal">/ ${targetKcal} kcal</span>
                </div>
                <div class="target-per-kg">${(actKcal / weight).toFixed(1)} kcal/kg · cible ${(targetKcal / weight).toFixed(1)} kcal/kg${km > 0 ? ` (incl. ${km} km)` : ""}</div>
                <div class="target-bar-track"><div class="target-bar-fill fill-kcal" style="width:${pct(actKcal, targetKcal)}%"></div></div>
            </div>

            <div class="target-card target-highlight">
                <div class="target-top">
                    <span class="target-name">⚡ Glucides</span>
                    ${deltaBadge(carbsDelta, "g", Math.max(15, targetCarbs * 0.06))}
                </div>
                <div class="target-numbers">
                    <span class="target-actual">${actCarbs.toFixed(1)} g</span>
                    <span class="target-goal">/ ${targetCarbs.toFixed(0)} g</span>
                </div>
                <div class="target-per-kg"><strong>${actCarbsKg.toFixed(1)} g/kg</strong> / cible ${targetCarbsPerKg.toFixed(1)} g/kg</div>
                <div class="target-bar-track"><div class="target-bar-fill fill-glu" style="width:${pct(actCarbs, targetCarbs)}%"></div></div>
            </div>

            <div class="target-card">
                <div class="target-top">
                    <span class="target-name">💪 Protéines</span>
                    ${deltaBadge(protDelta, "g", Math.max(8, targetProt * 0.08))}
                </div>
                <div class="target-numbers">
                    <span class="target-actual">${actProt.toFixed(1)} g</span>
                    <span class="target-goal">/ ${targetProt.toFixed(0)} g</span>
                </div>
                <div class="target-per-kg"><strong>${actProtKg.toFixed(2)} g/kg</strong> / cible ${ratios.protPerKg.toFixed(1)} g/kg</div>
                <div class="target-bar-track"><div class="target-bar-fill fill-prot" style="width:${pct(actProt, targetProt)}%"></div></div>
            </div>

            <div class="target-card">
                <div class="target-top">
                    <span class="target-name">🥑 Lipides</span>
                    ${deltaBadge(fatDelta, "g", Math.max(8, targetFat * 0.1))}
                </div>
                <div class="target-numbers">
                    <span class="target-actual">${actFat.toFixed(1)} g</span>
                    <span class="target-goal">/ ${targetFat.toFixed(0)} g</span>
                </div>
                <div class="target-per-kg">${actFatKg.toFixed(2)} g/kg / cible ${ratios.fatPerKg.toFixed(1)} g/kg</div>
                <div class="target-bar-track"><div class="target-bar-fill fill-lip" style="width:${pct(actFat, targetFat)}%"></div></div>
            </div>

            <div class="${fiberCardClass}">
                <div class="target-top">
                    <span class="target-name">🌿 Fibres</span>
                    ${fiberBadge}
                </div>
                <div class="target-numbers">
                    <span class="target-actual">${actFiber.toFixed(1)} g</span>
                    <span class="target-goal">${fiberGoalLabel}</span>
                </div>
                <div class="target-per-kg">${phaseId === "surcharge" ? "Modération recommandée avant course" : "Confort digestif & transit"}</div>
                <div class="target-bar-track"><div class="target-bar-fill ${fiberBarClass}" style="width:${fiberBarPct}%"></div></div>
            </div>
        `;
    }

    // Digestive comfort amber alert during Surcharge glucidique
    const alertEl = document.getElementById("running-digestive-alert");
    if (alertEl) {
        if (phaseId === "surcharge" && actFiber > 25) {
            alertEl.hidden = false;
            alertEl.innerHTML = `<span aria-hidden="true">⚠️</span> <span><strong>Confort digestif :</strong> ${actFiber.toFixed(1)} g de fibres aujourd'hui (&gt; 25 g). En surcharge glucidique (J-3 → J-1), visez &lt; 20 g de fibres (riz basmati, pâtes blanches, pain au lait) pour limiter l'inconfort digestif le jour J.</span>`;
        } else if (phaseId === "surcharge" && actFiber > 20) {
            alertEl.hidden = false;
            alertEl.innerHTML = `<span aria-hidden="true">ℹ️</span> <span><strong>Vigilance fibres :</strong> ${actFiber.toFixed(1)} g (seuil conseillé &lt; 20 g en surcharge glucidique).</span>`;
        } else {
            alertEl.hidden = true;
            alertEl.innerHTML = "";
        }
    }
}

function setInputIfUnfocused(id, value) {
    const el = document.getElementById(id);
    if (!el || document.activeElement === el) return;
    el.value = value;
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

// ============================================================================
// COLLAPSIBLE CARDS (PRESERVES sessionStorage["coll:<cardId>"])
// ============================================================================
function toggleCard(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const isCollapsed = el.classList.toggle("collapsed");
    const header = el.querySelector(".coll-header");
    if (header) header.setAttribute("aria-expanded", String(!isCollapsed));

    if (id === "coll-hist-chart" && myChart && !isCollapsed) {
        setTimeout(() => myChart.resize(), 120);
    }

    try {
        sessionStorage.setItem("coll:" + id, isCollapsed ? "1" : "0");
    } catch {
        // Ignore storage quota errors
    }
}

function restoreCollapsedState(id) {
    try {
        const val = sessionStorage.getItem("coll:" + id);
        const el = document.getElementById(id);
        if (!el) return;
        if (val === "1") {
            el.classList.add("collapsed");
            const header = el.querySelector(".coll-header");
            if (header) header.setAttribute("aria-expanded", "false");
        }
    } catch {
        // Ignore
    }
}

// ============================================================================
// DATE & TAB NAVIGATION
// ============================================================================
function initDate() {
    const dateInput = document.getElementById("date-selector");
    if (dateInput && !dateInput.value) {
        dateInput.value = toLocalISODate();
    }
    currentDate = dateInput ? dateInput.value : toLocalISODate();
    if (!appHistory[currentDate]) {
        appHistory[currentDate] = createEmptyDay();
    }
    populateModalCategories();
    populateDatabaseCategoryFilter();
}

function changeDate(newDate = null) {
    const dateInput = document.getElementById("date-selector");
    if (newDate && dateInput) {
        dateInput.value = newDate;
    }
    currentDate = dateInput ? dateInput.value : toLocalISODate();
    if (!appHistory[currentDate]) {
        appHistory[currentDate] = createEmptyDay();
    }
    renderMeals();
}

function editPastDate(dateStr) {
    changeDate(dateStr);
    switchTab("editor");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deletePastDate(dateStr) {
    if (!confirm(`Voulez-vous vraiment supprimer les données du ${formatDateFR(dateStr)} ?`)) return;
    if (appHistory[dateStr]) delete appHistory[dateStr];
    if (weightHistory[dateStr] !== undefined) delete weightHistory[dateStr];
    await saveMenu();
    renderHistory();
    if (currentDate === dateStr) {
        appHistory[currentDate] = createEmptyDay();
        renderMeals();
    }
    showToast(`Données du ${formatDateFR(dateStr)} supprimées.`);
}

async function clearCurrentDay() {
    if (!confirm(`Voulez-vous vraiment réinitialiser la journée du ${formatDateFR(currentDate)} ?`)) return;
    appHistory[currentDate] = createEmptyDay();
    await saveMenu();
    renderMeals();
    showToast("Journée réinitialisée.");
}

function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".nutri-tabs .tab-btn").forEach((btn) => {
        const isActive = btn.dataset.tab === tab;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", String(isActive));
    });
    document.querySelectorAll(".tab-content").forEach((content) => {
        content.classList.toggle("active", content.id === `tab-${tab}`);
    });

    const stickyBar = document.getElementById("sticky-macro-bar");
    if (stickyBar) {
        stickyBar.classList.toggle("hidden-bar", tab !== "editor");
    }

    if (tab === "editor") {
        renderMeals();
    } else if (tab === "history") {
        renderHistory();
    } else if (tab === "database") {
        renderDatabase();
    }
}

// ============================================================================
// MEALS RENDERING & SEARCHABLE FOOD COMBOBOX
// ============================================================================
function getSortedFoodNames(filterCat = "all", searchQuery = "") {
    const normQuery = normalizeText(searchQuery);
    return Object.keys(combinedDatabase)
        .filter((name) => {
            const foodCat = combinedDatabase[name].category || "Personnalisé";
            if (filterCat !== "all" && foodCat !== filterCat) return false;
            if (!normQuery) return true;
            return normalizeText(name).includes(normQuery) || normalizeText(foodCat).includes(normQuery);
        })
        .sort((a, b) => {
            if (normQuery) {
                const aStarts = normalizeText(a).startsWith(normQuery);
                const bStarts = normalizeText(b).startsWith(normQuery);
                if (aStarts !== bStarts) return aStarts ? -1 : 1;
            }
            return a.localeCompare(b, "fr");
        });
}

function renderMeals() {
    const container = document.getElementById("meals-container");
    if (!container) return;
    container.innerHTML = "";

    const dayMeals = appHistory[currentDate] || createEmptyDay();
    const globalTotals = {
        kcal: 0,
        prot: 0,
        carbs: 0,
        sucre: 0,
        fat: 0,
        sat: 0,
        fiber: 0,
        sel: 0
    };

    const hasCB = mealClipboard && mealClipboard.items.length > 0;
    const cbLabel = hasCB
        ? `Coller (${mealClipboard.mealName} du ${formatDateFR(mealClipboard.date)})`
        : "";

    mealNames.forEach((meal) => {
        const cardId = getMealCardId(meal);
        const items = dayMeals[meal] || [];
        let mealKcal = 0;
        let mealProt = 0;
        let mealCarbs = 0;
        let mealFat = 0;
        let itemsHtml = "";

        items.forEach((item, index) => {
            const info = getItemInfo(item);
            const factor = item.weight / 100;

            const calcKcal = Math.round(info.kcal * factor);
            const calcProt = (info.proteines * factor).toFixed(1);
            const calcCarbs = (info.glucides * factor).toFixed(1);
            const calcSucre = ((info.sucre || 0) * factor).toFixed(1);
            const calcFat = (info.lipides * factor).toFixed(1);
            const calcSat = ((info.sat || 0) * factor).toFixed(1);
            const calcFiber = ((info.fibres || 0) * factor).toFixed(1);
            const calcSel = ((info.sel || 0) * factor).toFixed(1);

            mealKcal += calcKcal;
            mealProt += parseFloat(calcProt);
            mealCarbs += parseFloat(calcCarbs);
            mealFat += parseFloat(calcFat);

            globalTotals.kcal += calcKcal;
            globalTotals.prot += parseFloat(calcProt);
            globalTotals.carbs += parseFloat(calcCarbs);
            globalTotals.sucre += parseFloat(calcSucre);
            globalTotals.fat += parseFloat(calcFat);
            globalTotals.sat += parseFloat(calcSat);
            globalTotals.fiber += parseFloat(calcFiber);
            globalTotals.sel += parseFloat(calcSel);

            const isCustom = Boolean(item.custom);
            let displayWeight = isCustom
                ? '<span class="item-badge-quick">rapide</span>'
                : `${item.weight} g`;
            if (!isCustom && item.qty && item.unitWeight && item.qty !== 1) {
                displayWeight = `${item.qty} × ${item.unitWeight}g (${item.weight}g)`;
            }

            itemsHtml += `
                <tr>
                    <td><strong class="${isCustom ? "item-custom-name" : ""}">${isCustom ? "⚡ " : ""}${escapeHtml(item.name)}</strong></td>
                    <td>${displayWeight}</td>
                    <td class="val-kcal">${calcKcal} kcal</td>
                    <td class="item-macros-cell">
                        P:${calcProt}g · G:${calcCarbs}g<small>(s:${calcSucre})</small> · L:${calcFat}g<small>(sat:${calcSat})</small> · F:${calcFiber}g · Sel:${calcSel}g
                    </td>
                    <td style="text-align:right;">
                        <button type="button" class="remove-btn" data-remove-meal="${escapeHtml(meal)}" data-remove-index="${index}" title="Retirer cet aliment" aria-label="Retirer ${escapeHtml(item.name)}">&times;</button>
                    </td>
                </tr>`;
        });

        let catOptionsHtml = '<option value="all">Toutes catégories</option>';
        categoryList.forEach((cat) => {
            catOptionsHtml += `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`;
        });

        const icon = MEAL_ICONS[meal] || "🍴";
        const subtotal = mealKcal > 0
            ? `${mealKcal} kcal — P:${mealProt.toFixed(1)}g G:${mealCarbs.toFixed(1)}g L:${mealFat.toFixed(1)}g`
            : "Vide";

        const mealCard = document.createElement("section");
        mealCard.className = "coll-section";
        mealCard.id = cardId;

        let wasCollapsed = false;
        try {
            wasCollapsed = sessionStorage.getItem("coll:" + cardId) === "1";
        } catch {
            wasCollapsed = false;
        }
        if (wasCollapsed) mealCard.classList.add("collapsed");

        const safeMeal = escapeHtml(meal);

        mealCard.innerHTML = `
            <div class="coll-header" data-toggle-card="${cardId}" role="button" tabindex="0" aria-expanded="${!wasCollapsed}">
                <span class="coll-title"><span aria-hidden="true">${icon}</span> ${safeMeal}</span>
                <span class="coll-meta">${subtotal}</span>
                <span class="meal-actions">
                    ${items.length > 0 ? `<button type="button" class="btn-copy" data-copy-meal="${safeMeal}" title="Copier ce repas">📋 Copier</button>` : ""}
                    ${hasCB ? `<button type="button" class="btn-paste" data-paste-meal="${safeMeal}" title="${escapeHtml(cbLabel)}">📥 Coller</button>` : ""}
                </span>
                <span class="coll-chevron" aria-hidden="true">▼</span>
            </div>
            <div class="coll-body">
                <div class="meal-body">
                    ${items.length > 0
                        ? `<div class="table-responsive"><table class="meal-items-table"><thead><tr><th>Aliment</th><th>Qté</th><th>Calories</th><th>Macros</th><th></th></tr></thead><tbody>${itemsHtml}</tbody></table></div>`
                        : '<p class="meal-empty-msg">Aucun aliment ajouté pour ce repas.</p>'
                    }
                    <div class="add-item-form" id="form-${safeMeal}" data-meal-form="${safeMeal}">
                        <select class="select cat-select" id="cat-${safeMeal}" data-cat-meal="${safeMeal}" aria-label="Filtrer par catégorie pour ${safeMeal}">${catOptionsHtml}</select>
                        <div class="food-combobox" id="combo-${safeMeal}" data-combo-meal="${safeMeal}">
                            <input type="text" class="input food-combobox-input" id="search-${safeMeal}" placeholder="Rechercher un aliment..." autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="listbox-${safeMeal}">
                            <button type="button" class="food-combobox-clear" data-clear-combo="${safeMeal}" aria-label="Effacer la recherche" title="Effacer">✕</button>
                            <ul class="food-combobox-list" id="listbox-${safeMeal}" role="listbox"></ul>
                        </div>
                        <div class="qty-weight-group">
                            <input type="number" class="input qty-input" id="qty-${safeMeal}" value="1" min="0.1" step="0.1" title="Portions" aria-label="Nombre de portions">
                            <span class="times-sep">×</span>
                            <input type="number" class="input weight-unit-input" id="weight-${safeMeal}" placeholder="g" min="1" step="1" title="Poids par portion (g)" aria-label="Poids par portion en grammes">
                            <span class="unit-tag">g</span>
                        </div>
                        <span class="item-kcal-preview" id="preview-${safeMeal}"></span>
                        <button type="button" class="btn btn-primary btn-sm" data-add-meal="${safeMeal}">+ Ajouter</button>
                        <button type="button" class="quick-meal-toggle" data-toggle-qm="${safeMeal}" title="Saisie rapide d'un repas complet">⚡ Repas rapide</button>
                    </div>
                    <div class="quick-meal-form" id="qm-form-${safeMeal}">
                        <div class="qm-grid">
                            <div class="qm-field qm-span-2">
                                <label for="qm-name-${safeMeal}">Nom du repas *</label>
                                <input type="text" class="input" id="qm-name-${safeMeal}" placeholder="ex: Plateau cantine, Pasta party...">
                            </div>
                            <div class="qm-field">
                                <label for="qm-kcal-${safeMeal}">Calories (kcal) *</label>
                                <input type="number" class="input" id="qm-kcal-${safeMeal}" placeholder="kcal" min="0">
                            </div>
                            <div class="qm-field">
                                <label for="qm-prot-${safeMeal}">Protéines (g)</label>
                                <input type="number" class="input" id="qm-prot-${safeMeal}" placeholder="0" min="0" step="0.1">
                            </div>
                            <div class="qm-field">
                                <label for="qm-carbs-${safeMeal}">Glucides (g)</label>
                                <input type="number" class="input" id="qm-carbs-${safeMeal}" placeholder="0" min="0" step="0.1">
                            </div>
                            <div class="qm-field">
                                <label for="qm-sucre-${safeMeal}">dont Sucres (g)</label>
                                <input type="number" class="input" id="qm-sucre-${safeMeal}" placeholder="0" min="0" step="0.1">
                            </div>
                            <div class="qm-field">
                                <label for="qm-fat-${safeMeal}">Lipides (g)</label>
                                <input type="number" class="input" id="qm-fat-${safeMeal}" placeholder="0" min="0" step="0.1">
                            </div>
                            <div class="qm-field">
                                <label for="qm-sat-${safeMeal}">dont Saturés (g)</label>
                                <input type="number" class="input" id="qm-sat-${safeMeal}" placeholder="0" min="0" step="0.1">
                            </div>
                            <div class="qm-field">
                                <label for="qm-fiber-${safeMeal}">Fibres (g)</label>
                                <input type="number" class="input" id="qm-fiber-${safeMeal}" placeholder="0" min="0" step="0.1">
                            </div>
                            <div class="qm-field">
                                <label for="qm-sel-${safeMeal}">Sel (g)</label>
                                <input type="number" class="input" id="qm-sel-${safeMeal}" placeholder="0" min="0" step="0.01">
                            </div>
                        </div>
                        <button type="button" class="btn-quick-add" data-add-qm="${safeMeal}">⚡ Ajouter ce repas rapide</button>
                    </div>
                </div>
            </div>`;

        container.appendChild(mealCard);
        initMealCombobox(meal);
    });

    // Update Daily Dashboard totals
    setText("total-kcal", `${globalTotals.kcal} kcal`);
    setText("total-prot", `${globalTotals.prot.toFixed(1)} g`);
    setText("total-glu", `${globalTotals.carbs.toFixed(1)} g`);
    setText("total-sucre", `${globalTotals.sucre.toFixed(1)} g`);
    setText("total-lip", `${globalTotals.fat.toFixed(1)} g`);
    setText("total-sat", `${globalTotals.sat.toFixed(1)} g`);
    setText("total-fib", `${globalTotals.fiber.toFixed(1)} g`);
    setText("total-sel", `${globalTotals.sel.toFixed(1)} g`);

    setText(
        "dashboard-meta",
        `${globalTotals.kcal} kcal · P:${globalTotals.prot.toFixed(0)}g G:${globalTotals.carbs.toFixed(0)}g L:${globalTotals.fat.toFixed(0)}g`
    );

    // Update Sticky Macro Bar
    setText("smb-kcal", `${globalTotals.kcal} kcal`);
    setText("smb-glu", `${globalTotals.carbs.toFixed(1)} g`);
    setText("smb-prot", `${globalTotals.prot.toFixed(1)} g`);
    setText("smb-lip", `${globalTotals.fat.toFixed(1)} g`);
    setText("smb-fib", `${globalTotals.fiber.toFixed(1)} g`);

    // Update DB badge count
    setText("db-count-badge", String(Object.keys(combinedDatabase).length));

    updateWeightDisplay();
    renderRunningTargets(globalTotals);
}

function initMealCombobox(meal) {
    mealComboboxState[meal] = {
        selectedFood: "",
        highlightedIndex: -1,
        options: []
    };

    const catSelect = document.getElementById(`cat-${meal}`);
    const input = document.getElementById(`search-${meal}`);
    const list = document.getElementById(`listbox-${meal}`);
    const wrapper = document.getElementById(`combo-${meal}`);
    const qtyInput = document.getElementById(`qty-${meal}`);
    const weightInput = document.getElementById(`weight-${meal}`);
    if (!input || !list || !wrapper) return;

    const renderOptions = (openList = true) => {
        const filterCat = catSelect ? catSelect.value : "all";
        const query = input.value;
        const matches = getSortedFoodNames(filterCat, query);
        const state = mealComboboxState[meal];
        state.options = matches;
        state.highlightedIndex = matches.length > 0 ? 0 : -1;

        wrapper.classList.toggle("has-value", query.length > 0);

        if (matches.length === 0) {
            list.innerHTML = '<li class="food-combobox-empty">Aucun aliment trouvé</li>';
        } else {
            list.innerHTML = matches
                .slice(0, 80)
                .map((name, idx) => {
                    const f = combinedDatabase[name];
                    return `
                        <li class="food-combobox-option${idx === 0 ? " highlighted" : ""}" role="option" data-option-food="${escapeHtml(name)}" data-option-idx="${idx}">
                            <span class="food-opt-main">
                                <span class="food-opt-name">${escapeHtml(name)}</span>
                                <span class="food-opt-cat">${escapeHtml(f.category || "Personnalisé")} · ${f.defaultWeight || 100}g</span>
                            </span>
                            <span class="food-opt-meta">${f.kcal} kcal</span>
                        </li>`;
                })
                .join("");
        }

        if (openList) {
            list.classList.add("open");
            input.setAttribute("aria-expanded", "true");
        }
    };

    const closeList = () => {
        list.classList.remove("open");
        input.setAttribute("aria-expanded", "false");
    };

    const selectFood = (foodName) => {
        const state = mealComboboxState[meal];
        state.selectedFood = foodName;
        input.value = foodName;
        wrapper.classList.add("has-value");
        closeList();

        if (qtyInput) qtyInput.value = 1;
        if (weightInput && combinedDatabase[foodName]) {
            weightInput.value = combinedDatabase[foodName].defaultWeight || 100;
        }
        updateItemPreview(meal);
    };

    const updateHighlight = (newIdx) => {
        const items = list.querySelectorAll(".food-combobox-option");
        if (items.length === 0) return;
        const clamped = (newIdx + items.length) % items.length;
        mealComboboxState[meal].highlightedIndex = clamped;
        items.forEach((li, i) => li.classList.toggle("highlighted", i === clamped));
        items[clamped].scrollIntoView({ block: "nearest" });
    };

    input.addEventListener("focus", () => {
        renderOptions(true);
    });

    input.addEventListener("input", () => {
        const val = input.value.trim();
        if (combinedDatabase[val]) {
            mealComboboxState[meal].selectedFood = val;
        } else {
            mealComboboxState[meal].selectedFood = "";
        }
        updateItemPreview(meal);
        renderOptions(true);
    });

    input.addEventListener("keydown", (e) => {
        const isOpen = list.classList.contains("open");
        if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!isOpen) renderOptions(true);
            else updateHighlight(mealComboboxState[meal].highlightedIndex + 1);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (isOpen) updateHighlight(mealComboboxState[meal].highlightedIndex - 1);
        } else if (e.key === "Enter") {
            e.preventDefault();
            const state = mealComboboxState[meal];
            if (isOpen && state.highlightedIndex >= 0 && state.options[state.highlightedIndex]) {
                selectFood(state.options[state.highlightedIndex]);
                if (weightInput) weightInput.focus();
            } else if (state.selectedFood) {
                addItem(meal);
            }
        } else if (e.key === "Escape") {
            closeList();
        }
    });

    list.addEventListener("mousedown", (e) => {
        const opt = e.target.closest(".food-combobox-option");
        if (!opt) return;
        e.preventDefault();
        selectFood(opt.dataset.optionFood);
    });

    input.addEventListener("blur", () => {
        setTimeout(() => closeList(), 130);
    });

    if (catSelect) {
        catSelect.addEventListener("change", () => {
            const state = mealComboboxState[meal];
            const filterCat = catSelect.value;
            if (state.selectedFood && filterCat !== "all") {
                const foodCat = (combinedDatabase[state.selectedFood] || {}).category || "Personnalisé";
                if (foodCat !== filterCat) {
                    state.selectedFood = "";
                    input.value = "";
                    wrapper.classList.remove("has-value");
                    if (weightInput) weightInput.value = "";
                    if (qtyInput) qtyInput.value = 1;
                    updateItemPreview(meal);
                }
            }
            renderOptions(true);
            input.focus();
        });
    }

    const onQtyOrWeightKey = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            addItem(meal);
        }
    };

    if (qtyInput) {
        qtyInput.addEventListener("input", () => updateItemPreview(meal));
        qtyInput.addEventListener("keydown", onQtyOrWeightKey);
    }
    if (weightInput) {
        weightInput.addEventListener("input", () => updateItemPreview(meal));
        weightInput.addEventListener("keydown", onQtyOrWeightKey);
    }
}

function updateItemPreview(meal) {
    const preview = document.getElementById(`preview-${meal}`);
    if (!preview) return;
    const state = mealComboboxState[meal];
    const foodName = state ? state.selectedFood : "";
    const qty = parseFloat(document.getElementById(`qty-${meal}`)?.value) || 0;
    const unitW = parseFloat(document.getElementById(`weight-${meal}`)?.value) || 0;

    if (foodName && combinedDatabase[foodName] && qty > 0 && unitW > 0) {
        const totalW = Math.round(unitW * qty);
        const kcal = Math.round(combinedDatabase[foodName].kcal * (totalW / 100));
        preview.textContent = `≈ ${kcal} kcal`;
    } else {
        preview.textContent = "";
    }
}

async function addItem(meal) {
    const state = mealComboboxState[meal];
    const searchInput = document.getElementById(`search-${meal}`);
    const weightInput = document.getElementById(`weight-${meal}`);
    const qtyInput = document.getElementById(`qty-${meal}`);

    let foodName = state ? state.selectedFood : "";
    if (!foodName && searchInput) {
        const typed = searchInput.value.trim();
        if (combinedDatabase[typed]) {
            foodName = typed;
        } else {
            // Exact case/accent-insensitive match convenience
            const norm = normalizeText(typed);
            const exact = Object.keys(combinedDatabase).find((k) => normalizeText(k) === norm);
            if (exact) foodName = exact;
        }
    }

    const unitWeight = parseFloat(weightInput?.value);
    const qty = parseFloat(qtyInput?.value) || 1;

    if (!foodName || !combinedDatabase[foodName] || isNaN(unitWeight) || unitWeight <= 0 || qty <= 0) {
        showToast("Sélectionnez un aliment valide et renseignez le poids.", "warning");
        if (searchInput && !foodName) searchInput.focus();
        return;
    }

    if (!appHistory[currentDate]) appHistory[currentDate] = createEmptyDay();
    if (!appHistory[currentDate][meal]) appHistory[currentDate][meal] = [];

    appHistory[currentDate][meal].push({
        name: foodName,
        weight: Math.round(unitWeight * qty),
        qty,
        unitWeight
    });

    await saveMenu();
    renderMeals();
    showToast(`${foodName} ajouté à ${meal}.`, "success");
}

async function removeItem(meal, index) {
    if (!appHistory[currentDate] || !appHistory[currentDate][meal]) return;
    appHistory[currentDate][meal].splice(index, 1);
    await saveMenu();
    renderMeals();
}

function toggleQuickMealForm(meal) {
    const form = document.getElementById(`qm-form-${meal}`);
    if (!form) return;
    const isOpen = form.classList.toggle("open");
    if (isOpen) {
        const nameInput = document.getElementById(`qm-name-${meal}`);
        if (nameInput) nameInput.focus();
    }
}

async function addQuickMeal(meal) {
    const nameInput = document.getElementById(`qm-name-${meal}`);
    const kcalInput = document.getElementById(`qm-kcal-${meal}`);
    let name = (nameInput?.value || "").trim();
    const kcal = parseFloat(kcalInput?.value);

    if (!name) {
        showToast("Veuillez donner un nom au repas rapide.", "warning");
        nameInput?.focus();
        return;
    }
    if (isNaN(kcal) || kcal < 0) {
        showToast("Veuillez renseigner les calories.", "warning");
        kcalInput?.focus();
        return;
    }

    // Ensure unique name across the whole day (exact original behavior)
    const allDayItems = [];
    const dayData = appHistory[currentDate] || {};
    mealNames.forEach((m) => (dayData[m] || []).forEach((it) => allDayItems.push(it.name)));
    const baseName = name;
    let suffix = 1;
    while (allDayItems.includes(name)) {
        suffix++;
        name = `${baseName} (${suffix})`;
    }

    if (!appHistory[currentDate]) appHistory[currentDate] = createEmptyDay();
    if (!appHistory[currentDate][meal]) appHistory[currentDate][meal] = [];

    appHistory[currentDate][meal].push({
        name,
        weight: 100, // factor = 1, absolute totals
        qty: 1,
        unitWeight: 100,
        custom: true,
        customMacros: {
            kcal,
            proteines: parseFloat(document.getElementById(`qm-prot-${meal}`)?.value) || 0,
            glucides: parseFloat(document.getElementById(`qm-carbs-${meal}`)?.value) || 0,
            sucre: parseFloat(document.getElementById(`qm-sucre-${meal}`)?.value) || 0,
            lipides: parseFloat(document.getElementById(`qm-fat-${meal}`)?.value) || 0,
            sat: parseFloat(document.getElementById(`qm-sat-${meal}`)?.value) || 0,
            fibres: parseFloat(document.getElementById(`qm-fiber-${meal}`)?.value) || 0,
            sel: parseFloat(document.getElementById(`qm-sel-${meal}`)?.value) || 0
        }
    });

    await saveMenu();
    renderMeals();
    showToast(`Repas rapide « ${name} » ajouté !`, "success");
}

function copyMeal(meal) {
    const items = (appHistory[currentDate] && appHistory[currentDate][meal]) || [];
    if (items.length === 0) return;
    mealClipboard = {
        mealName: meal,
        date: currentDate,
        items: JSON.parse(JSON.stringify(items))
    };
    renderMeals();
    showToast(`${meal} copié (${items.length} élément${items.length > 1 ? "s" : ""}).`, "success");
}

async function pasteMeal(meal) {
    if (!mealClipboard || mealClipboard.items.length === 0) return;
    const src = `${mealClipboard.mealName} du ${formatDateFR(mealClipboard.date)}`;
    if (!confirm(`Coller le contenu de « ${src} » dans ${meal} du ${formatDateFR(currentDate)} ?`)) return;

    if (!appHistory[currentDate]) appHistory[currentDate] = createEmptyDay();
    if (!appHistory[currentDate][meal]) appHistory[currentDate][meal] = [];

    const clonedItems = JSON.parse(JSON.stringify(mealClipboard.items));
    appHistory[currentDate][meal].push(...clonedItems);

    await saveMenu();
    renderMeals();
    showToast(`Repas collé dans ${meal}.`, "success");
}

// ============================================================================
// DAILY BODY WEIGHT
// ============================================================================
async function saveWeight() {
    const input = document.getElementById("weight-input");
    const val = parseFloat(input?.value);
    if (isNaN(val) || val <= 0) {
        showToast("Veuillez entrer un poids valide.", "warning");
        return;
    }
    weightHistory[currentDate] = val;
    await saveMenu();
    updateWeightDisplay();
    renderRunningTargets(calculateDayTotals(currentDate));
    showToast(`Poids enregistré : ${val.toFixed(1)} kg`, "success");
}

async function deleteWeight() {
    if (weightHistory[currentDate] === undefined) return;
    delete weightHistory[currentDate];
    await saveMenu();
    updateWeightDisplay();
    renderRunningTargets(calculateDayTotals(currentDate));
    showToast("Poids du jour supprimé.");
}

function updateWeightDisplay() {
    const input = document.getElementById("weight-input");
    const display = document.getElementById("weight-current");
    const meta = document.getElementById("weight-meta");
    const deltaEl = document.getElementById("weight-delta");
    const w = weightHistory[currentDate];

    if (w !== undefined) {
        if (input) input.value = w;
        if (display) display.textContent = `${w.toFixed(1)} kg`;
        if (meta) meta.textContent = `${w.toFixed(1)} kg`;

        // Compare with previous logged weight
        const prevDates = Object.keys(weightHistory)
            .filter((d) => d < currentDate && typeof weightHistory[d] === "number")
            .sort((a, b) => b.localeCompare(a));
        if (deltaEl) {
            if (prevDates.length > 0) {
                const prev = weightHistory[prevDates[0]];
                const diff = w - prev;
                const sign = diff > 0 ? "+" : "";
                deltaEl.textContent = `(${sign}${diff.toFixed(1)} kg vs ${formatDateFR(prevDates[0])})`;
            } else {
                deltaEl.textContent = "";
            }
        }
    } else {
        if (input) input.value = "";
        if (display) display.textContent = "";
        if (meta) meta.textContent = "Non renseigné";
        if (deltaEl) deltaEl.textContent = "";
    }
}

// ============================================================================
// HISTORY & CHART.JS (THEME-AWARE)
// ============================================================================
function setHistoryDateRange(range) {
    const toInput = document.getElementById("hist-date-to");
    const fromInput = document.getElementById("hist-date-from");
    if (!toInput || !fromInput) return;

    if (range === "all") {
        fromInput.value = "";
        toInput.value = "";
    } else {
        const days = Number(range) || 14;
        const today = new Date();
        const from = new Date(today);
        from.setDate(today.getDate() - (days - 1));
        toInput.value = toLocalISODate(today);
        fromInput.value = toLocalISODate(from);
    }

    document.querySelectorAll("[data-hist-range]").forEach((btn) => {
        const active = btn.dataset.histRange === String(range);
        btn.classList.toggle("btn-secondary", active);
        btn.classList.toggle("btn-ghost", !active);
    });
}

function getValidHistoryDates(applyDateFilter = false) {
    const fromVal = document.getElementById("hist-date-from")?.value || null;
    const toVal = document.getElementById("hist-date-to")?.value || null;

    const allDates = Array.from(new Set([...Object.keys(appHistory), ...Object.keys(weightHistory)]));
    return allDates
        .filter((d) => {
            const hasMeals = appHistory[d] && !calculateDayTotals(d).isEmpty;
            const hasWeight = weightHistory[d] !== undefined;
            if (!hasMeals && !hasWeight) return false;
            if (applyDateFilter) {
                if (fromVal && d < fromVal) return false;
                if (toVal && d > toVal) return false;
            }
            return true;
        })
        .sort((a, b) => b.localeCompare(a));
}

function renderHistory() {
    const tbody = document.getElementById("history-table-body");
    if (!tbody) return;
    tbody.innerHTML = "";

    const validDates = getValidHistoryDates(false);
    const filteredDatesAsc = getValidHistoryDates(true).reverse();

    const chartDates = [];
    const chartKcal = [];
    const chartProt = [];
    const chartCarbs = [];
    const chartFat = [];
    const chartWeight = [];

    let sumKcal = 0;
    let sumProt = 0;
    let sumCarbs = 0;
    let mealDaysCount = 0;
    let sumWeight = 0;
    let weightDaysCount = 0;

    filteredDatesAsc.forEach((dateStr) => {
        const totals = calculateDayTotals(dateStr);
        chartDates.push(formatDateFR(dateStr));
        chartKcal.push(totals.kcal);
        chartProt.push(Number(totals.prot.toFixed(1)));
        chartCarbs.push(Number(totals.carbs.toFixed(1)));
        chartFat.push(Number(totals.fat.toFixed(1)));

        const w = weightHistory[dateStr];
        chartWeight.push(w !== undefined ? w : null);

        if (!totals.isEmpty) {
            sumKcal += totals.kcal;
            sumProt += totals.prot;
            sumCarbs += totals.carbs;
            mealDaysCount++;
        }
        if (w !== undefined) {
            sumWeight += w;
            weightDaysCount++;
        }
    });

    // Summary strip for selected period
    const summaryStrip = document.getElementById("history-summary-strip");
    if (summaryStrip) {
        if (filteredDatesAsc.length === 0) {
            summaryStrip.innerHTML = "<span>Aucune donnée sur la période sélectionnée.</span>";
        } else {
            const avgKcal = mealDaysCount ? Math.round(sumKcal / mealDaysCount) : 0;
            const avgProt = mealDaysCount ? (sumProt / mealDaysCount).toFixed(1) : "0.0";
            const avgCarbs = mealDaysCount ? (sumCarbs / mealDaysCount).toFixed(1) : "0.0";
            const avgW = weightDaysCount ? `${(sumWeight / weightDaysCount).toFixed(1)} kg` : "—";
            summaryStrip.innerHTML = `
                <span class="hist-kpi">Jours : <strong>${filteredDatesAsc.length}</strong></span>
                <span class="hist-kpi">Moy. Énergie : <strong>${avgKcal} kcal</strong></span>
                <span class="hist-kpi">Moy. Protéines : <strong>${avgProt} g</strong></span>
                <span class="hist-kpi">Moy. Glucides : <strong>${avgCarbs} g</strong></span>
                <span class="hist-kpi">Moy. Poids : <strong>${avgW}</strong></span>
            `;
        }
    }

    setText("hist-period-meta", `${filteredDatesAsc.length} jour${filteredDatesAsc.length > 1 ? "s" : ""}`);
    setText("hist-table-meta", `${validDates.length} jour${validDates.length > 1 ? "s" : ""} au total`);

    if (validDates.length === 0) {
        tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; color:var(--text-muted); padding:1.5rem;">Aucun historique pour le moment.</td></tr>';
    } else {
        const frag = document.createDocumentFragment();
        validDates.forEach((dateStr) => {
            const totals = calculateDayTotals(dateStr);
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${formatDateFR(dateStr)}</strong></td>
                <td class="val-kcal">${totals.kcal} kcal</td>
                <td>${totals.prot.toFixed(1)} g</td>
                <td>${totals.carbs.toFixed(1)} g</td>
                <td class="val-sucre">${totals.sucre.toFixed(1)} g</td>
                <td>${totals.fat.toFixed(1)} g</td>
                <td class="val-sat">${totals.sat.toFixed(1)} g</td>
                <td class="val-fib">${totals.fiber.toFixed(1)} g</td>
                <td class="val-sel">${totals.sel.toFixed(1)} g</td>
                <td class="val-weight">${weightHistory[dateStr] !== undefined ? weightHistory[dateStr].toFixed(1) + " kg" : "—"}</td>
                <td>
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-date="${dateStr}">Éditer</button>
                    <button type="button" class="remove-btn" data-delete-date="${dateStr}" title="Supprimer cette journée" aria-label="Supprimer ${formatDateFR(dateStr)}">🗑️</button>
                </td>
            `;
            frag.appendChild(tr);
        });
        tbody.appendChild(frag);
    }

    lastChartArgs = [chartDates, chartKcal, chartProt, chartCarbs, chartFat, chartWeight];
    renderChart(...lastChartArgs);
}

function getChartThemePalette() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return isDark
        ? {
              text: "#cbd5e1",
              muted: "#94a3b8",
              grid: "rgba(148, 163, 184, 0.14)",
              tooltipBg: "#1e293b",
              tooltipBorder: "#334155",
              kcalBg: "rgba(251, 146, 60, 0.72)",
              kcalBorder: "#fb923c",
              prot: "#60a5fa",
              carbs: "#facc15",
              fat: "#f87171",
              weight: "#a78bfa"
          }
        : {
              text: "#334155",
              muted: "#64748b",
              grid: "rgba(15, 23, 42, 0.08)",
              tooltipBg: "#0f172a",
              tooltipBorder: "#1e293b",
              kcalBg: "rgba(234, 88, 12, 0.72)",
              kcalBorder: "#ea580c",
              prot: "#2563eb",
              carbs: "#ca8a04",
              fat: "#dc2626",
              weight: "#7c3aed"
          };
}

function renderChart(labels, kcal, prot, carbs, fat, weight) {
    const canvas = document.getElementById("historyChart");
    if (!canvas || typeof Chart === "undefined") return;
    const ctx = canvas.getContext("2d");
    if (myChart) myChart.destroy();

    const palette = getChartThemePalette();
    const isMobile = window.innerWidth < 600;
    const validWeights = (weight || []).filter((v) => typeof v === "number" && v !== null);

    let weightMin = 0;
    let weightMax = 100;
    if (validWeights.length > 0) {
        weightMin = Math.floor(Math.min(...validWeights)) - 1;
        weightMax = Math.ceil(Math.max(...validWeights)) + 1;
    }

    myChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: isMobile ? "kcal" : "Énergie (kcal)",
                    data: kcal,
                    backgroundColor: palette.kcalBg,
                    borderColor: palette.kcalBorder,
                    borderWidth: 1,
                    borderRadius: 4,
                    yAxisID: "yKcal"
                },
                {
                    label: isMobile ? "Prot." : "Protéines (g)",
                    data: prot,
                    type: "line",
                    borderColor: palette.prot,
                    backgroundColor: palette.prot,
                    borderWidth: 2,
                    pointRadius: isMobile ? 3 : 4,
                    fill: false,
                    yAxisID: "yMacros",
                    tension: 0.3
                },
                {
                    label: isMobile ? "Gluc." : "Glucides (g)",
                    data: carbs,
                    type: "line",
                    borderColor: palette.carbs,
                    backgroundColor: palette.carbs,
                    borderWidth: 2,
                    pointRadius: isMobile ? 3 : 4,
                    fill: false,
                    yAxisID: "yMacros",
                    tension: 0.3
                },
                {
                    label: isMobile ? "Lip." : "Lipides (g)",
                    data: fat,
                    type: "line",
                    borderColor: palette.fat,
                    backgroundColor: palette.fat,
                    borderWidth: 2,
                    pointRadius: isMobile ? 3 : 4,
                    fill: false,
                    yAxisID: "yMacros",
                    tension: 0.3
                },
                {
                    label: isMobile ? "Poids" : "Poids (kg)",
                    data: weight || [],
                    type: "line",
                    borderColor: palette.weight,
                    backgroundColor: palette.weight,
                    borderWidth: 2.5,
                    borderDash: [6, 3],
                    pointRadius: isMobile ? 4 : 5,
                    pointBackgroundColor: palette.weight,
                    fill: false,
                    yAxisID: "yWeight",
                    tension: 0.3,
                    spanGaps: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: {
                    position: isMobile ? "bottom" : "top",
                    align: "start",
                    labels: {
                        color: palette.text,
                        font: { size: isMobile ? 10 : 12 },
                        boxWidth: isMobile ? 10 : 14,
                        padding: isMobile ? 8 : 12
                    }
                },
                tooltip: {
                    backgroundColor: palette.tooltipBg,
                    borderColor: palette.tooltipBorder,
                    borderWidth: 1,
                    titleColor: "#f8fafc",
                    bodyColor: "#e2e8f0",
                    callbacks: {
                        label: (c) => `${c.dataset.label}: ${c.parsed.y}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        color: palette.muted,
                        font: { size: isMobile ? 9 : 11 },
                        maxRotation: isMobile ? 45 : 0,
                        autoSkip: true,
                        maxTicksLimit: isMobile ? 5 : 14
                    }
                },
                yKcal: {
                    type: "linear",
                    display: true,
                    position: "left",
                    grid: { color: palette.grid },
                    title: {
                        display: !isMobile,
                        text: "Calories",
                        color: palette.muted,
                        font: { size: 11 }
                    },
                    ticks: {
                        color: palette.muted,
                        font: { size: isMobile ? 9 : 11 },
                        maxTicksLimit: 6
                    }
                },
                yMacros: {
                    type: "linear",
                    display: true,
                    position: "right",
                    title: {
                        display: !isMobile,
                        text: "g (Macros)",
                        color: palette.muted,
                        font: { size: 11 }
                    },
                    ticks: {
                        color: palette.muted,
                        font: { size: isMobile ? 9 : 11 },
                        maxTicksLimit: 6
                    },
                    grid: { drawOnChartArea: false }
                },
                yWeight: {
                    type: "linear",
                    display: validWeights.length > 0,
                    position: "right",
                    min: weightMin,
                    max: weightMax,
                    title: {
                        display: !isMobile,
                        text: "Poids (kg)",
                        font: { size: 11 },
                        color: palette.weight
                    },
                    ticks: {
                        font: { size: isMobile ? 9 : 11 },
                        maxTicksLimit: 5,
                        color: palette.weight
                    },
                    grid: { drawOnChartArea: false }
                }
            }
        }
    });
}

// ============================================================================
// DATABASE TAB & FOOD CRUD MODAL
// ============================================================================
function populateModalCategories() {
    const select = document.getElementById("cf-cat");
    if (!select) return;
    select.innerHTML = categoryList
        .map((cat) => `<option value="${escapeHtml(cat)}"${cat === "Personnalisé" ? " selected" : ""}>${escapeHtml(cat)}</option>`)
        .join("");
}

function populateDatabaseCategoryFilter() {
    const select = document.getElementById("db-cat-filter");
    if (!select) return;
    const current = select.value || "all";
    select.innerHTML =
        '<option value="all">Toutes les catégories</option>' +
        categoryList.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join("");
    select.value = current;
}

function renderDatabase() {
    const tbody = document.getElementById("db-table-body");
    if (!tbody) return;
    tbody.innerHTML = "";

    const searchQuery = document.getElementById("db-search-input")?.value || "";
    const catFilter = document.getElementById("db-cat-filter")?.value || "all";

    const totalCount = Object.keys(combinedDatabase).length;
    setText("db-count-badge", String(totalCount));

    const names = getSortedFoodNames(catFilter, searchQuery);
    setText(
        "db-filter-summary",
        `${names.length} aliment${names.length > 1 ? "s" : ""} affiché${names.length > 1 ? "s" : ""} sur ${totalCount} · valeurs pour 100 g`
    );

    if (names.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding:1.5rem;">Aucun aliment ne correspond à votre recherche.</td></tr>';
        return;
    }

    const frag = document.createDocumentFragment();
    names.forEach((name) => {
        const f = combinedDatabase[name];
        const sucre = f.sucre !== undefined ? f.sucre : 0;
        const sat = f.sat !== undefined ? f.sat : 0;
        const fibres = f.fibres !== undefined ? f.fibres : 0;
        const sel = f.sel !== undefined ? f.sel : 0;
        const safeName = escapeHtml(name);

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${safeName}</strong></td>
            <td><span class="cat-badge">${escapeHtml(f.category || "Personnalisé")}</span></td>
            <td class="val-kcal">${f.kcal}</td>
            <td>${f.proteines} g</td>
            <td>${f.glucides} g <small style="color:var(--text-muted);">(${sucre}g)</small></td>
            <td>${f.lipides} g <small style="color:var(--text-muted);">(${sat}g)</small></td>
            <td><span class="val-fib">${fibres}g</span> / ${sel}g</td>
            <td>${f.defaultWeight || 100} g</td>
            <td>
                <button type="button" class="btn btn-secondary btn-sm" data-edit-food="${safeName}">Éditer</button>
                <button type="button" class="remove-btn" data-delete-food="${safeName}" title="Supprimer ${safeName}" aria-label="Supprimer ${safeName}">🗑️</button>
            </td>
        `;
        frag.appendChild(tr);
    });
    tbody.appendChild(frag);
}

function openFoodModal(editName = null) {
    editingOriginalName = editName;
    const modal = document.getElementById("food-modal");
    const title = document.getElementById("modal-title");
    if (!modal || !title) return;

    if (editName && combinedDatabase[editName]) {
        title.textContent = "Éditer l'aliment (pour 100 g)";
        const food = combinedDatabase[editName];
        document.getElementById("cf-name").value = editName;
        document.getElementById("cf-cat").value = food.category || "Personnalisé";
        document.getElementById("cf-kcal").value = food.kcal;
        document.getElementById("cf-weight").value = food.defaultWeight || 100;
        document.getElementById("cf-prot").value = food.proteines || 0;
        document.getElementById("cf-carbs").value = food.glucides || 0;
        document.getElementById("cf-sucre").value = food.sucre || 0;
        document.getElementById("cf-fat").value = food.lipides || 0;
        document.getElementById("cf-sat").value = food.sat || 0;
        document.getElementById("cf-fibres").value = food.fibres || 0;
        document.getElementById("cf-sel").value = food.sel || 0;
    } else {
        title.textContent = "Ajouter un nouvel aliment (pour 100 g)";
        document.getElementById("cf-name").value = "";
        document.getElementById("cf-cat").value = "Personnalisé";
        document.getElementById("cf-kcal").value = "";
        document.getElementById("cf-weight").value = 100;
        document.getElementById("cf-prot").value = 0;
        document.getElementById("cf-carbs").value = 0;
        document.getElementById("cf-sucre").value = 0;
        document.getElementById("cf-fat").value = 0;
        document.getElementById("cf-sat").value = 0;
        document.getElementById("cf-fibres").value = 0;
        document.getElementById("cf-sel").value = 0;
    }

    modal.hidden = false;
    document.getElementById("cf-name").focus();
}

function closeFoodModal() {
    const modal = document.getElementById("food-modal");
    if (modal) modal.hidden = true;
    editingOriginalName = null;
}

async function saveCustomFood(event) {
    if (event) event.preventDefault();
    const name = document.getElementById("cf-name").value.trim().replace(/\//g, "-");
    const kcal = parseFloat(document.getElementById("cf-kcal").value);

    if (!name || isNaN(kcal)) {
        showToast("Veuillez au moins renseigner un nom et les calories.", "warning");
        return;
    }

    const prevFood = (editingOriginalName && combinedDatabase[editingOriginalName]) || {};
    const selVal = parseFloat(document.getElementById("cf-sel").value) || 0;

    const foodData = {
        kj: prevFood.kj !== undefined && prevFood.kcal === kcal ? prevFood.kj : Math.round(kcal * 4.184),
        kcal,
        proteines: parseFloat(document.getElementById("cf-prot").value) || 0,
        glucides: parseFloat(document.getElementById("cf-carbs").value) || 0,
        sucre: parseFloat(document.getElementById("cf-sucre").value) || 0,
        lipides: parseFloat(document.getElementById("cf-fat").value) || 0,
        sat: parseFloat(document.getElementById("cf-sat").value) || 0,
        fibres: parseFloat(document.getElementById("cf-fibres").value) || 0,
        sel: selVal,
        sodium: prevFood.sodium !== undefined && prevFood.sel === selVal ? prevFood.sodium : +(selVal * 0.4).toFixed(3),
        pct_fl: prevFood.pct_fl !== undefined ? prevFood.pct_fl : 0,
        defaultWeight: parseFloat(document.getElementById("cf-weight").value) || 100,
        category: document.getElementById("cf-cat").value,
        createdBy: auth.currentUser ? auth.currentUser.uid : "local"
    };

    // Handle cascading rename across appHistory + Firestore tombstone
    if (editingOriginalName && editingOriginalName !== name) {
        if (auth.currentUser) {
            try {
                await setDoc(doc(db, "globalFoods", editingOriginalName), { isDeleted: true });
            } catch {
                alert("Droits insuffisants pour modifier cet aliment.");
                return;
            }
        }
        delete combinedDatabase[editingOriginalName];

        Object.keys(appHistory).forEach((d) => {
            mealNames.forEach((m) => {
                (appHistory[d][m] || []).forEach((item) => {
                    if (!item.custom && item.name === editingOriginalName) {
                        item.name = name;
                    }
                });
            });
        });
        await saveMenu();
    }

    if (auth.currentUser) {
        try {
            await setDoc(doc(db, "globalFoods", name), foodData);
        } catch (error) {
            console.error(error);
            alert("Erreur : Seul l'administrateur peut modifier un aliment existant.");
            await loadDataFromFirestore(auth.currentUser.uid);
            closeFoodModal();
            return;
        }
    }

    combinedDatabase[name] = foodData;
    localStorage.setItem(LS_DB, JSON.stringify(combinedDatabase));

    closeFoodModal();
    renderMeals();
    if (activeTab === "database") renderDatabase();
    showToast(`Aliment « ${name} » enregistré.`, "success");
}

async function deleteCustomFood(name) {
    if (!confirm(`Voulez-vous vraiment supprimer l'aliment "${name}" de la base commune ?`)) return;
    if (auth.currentUser) {
        try {
            await setDoc(doc(db, "globalFoods", name), { isDeleted: true });
        } catch {
            alert("Action refusée : Vous n'avez pas l'autorisation de supprimer cet aliment.");
            return;
        }
    }
    delete combinedDatabase[name];
    localStorage.setItem(LS_DB, JSON.stringify(combinedDatabase));
    renderDatabase();
    renderMeals();
    showToast(`Aliment « ${name} » supprimé.`);
}

// ============================================================================
// EXPORTS & CSV IMPORT (EXACT ORIGINAL FORMATS PRESERVED)
// ============================================================================
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportDailyMenu() {
    let text = `=== MENU DU ${formatDateFR(currentDate)} ===\n\n`;
    const dayMeals = appHistory[currentDate];
    let globalKcal = 0, globalProt = 0, globalCarbs = 0, globalSucre = 0;
    let globalFat = 0, globalSat = 0, globalFiber = 0, globalSel = 0;

    mealNames.forEach((meal) => {
        text += `[${meal.toUpperCase()}]\n`;
        const items = dayMeals ? dayMeals[meal] : [];
        if (!items || items.length === 0) {
            text += "  Aucun aliment\n";
        } else {
            items.forEach((item) => {
                const info = getItemInfo(item);
                const factor = item.weight / 100;
                const kcal = Math.round(info.kcal * factor);
                const p = (info.proteines * factor).toFixed(1);
                const g = (info.glucides * factor).toFixed(1);
                const s = ((info.sucre || 0) * factor).toFixed(1);
                const l = (info.lipides * factor).toFixed(1);
                const sat = ((info.sat || 0) * factor).toFixed(1);
                const fib = ((info.fibres || 0) * factor).toFixed(1);
                const sel = ((info.sel || 0) * factor).toFixed(1);

                let displayWeightText = `${item.weight}g`;
                if (item.qty && item.unitWeight && item.qty !== 1) {
                    displayWeightText = `${item.qty} x ${item.unitWeight}g (${item.weight}g)`;
                }

                text += `  - ${item.name} : ${displayWeightText}\n`;
                text += `      Calories : ${kcal} kcal\n`;
                text += `      Protéines: ${p}g | Glucides: ${g}g (dont sucres: ${s}g)\n`;
                text += `      Lipides  : ${l}g (dont saturés: ${sat}g) | Fibres: ${fib}g | Sel: ${sel}g\n`;

                globalKcal += kcal;
                globalProt += parseFloat(p);
                globalCarbs += parseFloat(g);
                globalSucre += parseFloat(s);
                globalFat += parseFloat(l);
                globalSat += parseFloat(sat);
                globalFiber += parseFloat(fib);
                globalSel += parseFloat(sel);
            });
        }
        text += "\n";
    });

    text += "=====================\n";
    text += `TOTAL JOURNALIER :\n`;
    text += `Calories        : ${globalKcal} kcal\n`;
    text += `Protéines       : ${globalProt.toFixed(1)} g\n`;
    text += `Glucides        : ${globalCarbs.toFixed(1)} g\n`;
    text += `  dont Sucres   : ${globalSucre.toFixed(1)} g\n`;
    text += `Lipides         : ${globalFat.toFixed(1)} g\n`;
    text += `  dont Saturés  : ${globalSat.toFixed(1)} g\n`;
    text += `Fibres          : ${globalFiber.toFixed(1)} g\n`;
    text += `Sel             : ${globalSel.toFixed(1)} g\n`;

    const dayWeight = weightHistory[currentDate];
    if (dayWeight !== undefined) {
        text += `Poids           : ${dayWeight.toFixed(1)} kg\n`;
    }

    downloadFile(text, `menu_${currentDate}.txt`, "text/plain;charset=utf-8");
    showToast(`Exporté : menu_${currentDate}.txt`, "success");
}

function exportHistoryCSV() {
    const filterFrom = document.getElementById("hist-date-from")?.value || null;
    const filterTo = document.getElementById("hist-date-to")?.value || null;
    const validDates = getValidHistoryDates(true).reverse();

    let csv = "Date;Calories(kcal);Proteines(g);Glucides(g);dont_Sucres(g);Lipides(g);dont_Satures(g);Fibres(g);Sel(g);Poids(kg)\n";
    validDates.forEach((dateStr) => {
        const t = calculateDayTotals(dateStr);
        const w = weightHistory[dateStr];
        csv += `${formatDateFR(dateStr)};${t.kcal};${t.prot.toFixed(1)};${t.carbs.toFixed(1)};${t.sucre.toFixed(1)};${t.fat.toFixed(1)};${t.sat.toFixed(1)};${t.fiber.toFixed(1)};${t.sel.toFixed(1)};${w !== undefined ? w.toFixed(1) : ""}\n`;
    });

    const suffix = filterFrom && filterTo ? `${filterFrom}_to_${filterTo}` : toLocalISODate();
    downloadFile("\uFEFF" + csv, `historique_nutritionnel_${suffix}.csv`, "text/csv;charset=utf-8;");
    showToast("Historique (totaux CSV) exporté.", "success");
}

function exportHistoryDetailCSV() {
    const filterFrom = document.getElementById("hist-date-from")?.value || null;
    const filterTo = document.getElementById("hist-date-to")?.value || null;
    const validDates = getValidHistoryDates(true).reverse();

    const SEP = ";";
    const header = [
        "Date", "Repas", "Aliment", "Poids(g)",
        "Calories(kcal)", "Proteines(g)", "Glucides(g)", "dont_Sucres(g)",
        "Lipides(g)", "dont_Satures(g)", "Fibres(g)", "Sel(g)", "Poids_Corporel(kg)", "Type"
    ].join(SEP);

    let csv = header + "\n";

    validDates.forEach((dateStr) => {
        const dayMeals = appHistory[dateStr];
        const currentWeight = weightHistory[dateStr] !== undefined ? weightHistory[dateStr].toFixed(1) : "";
        let dayKcal = 0, dayProt = 0, dayCarbs = 0, daySucre = 0;
        let dayFat = 0, daySat = 0, dayFiber = 0, daySel = 0;

        mealNames.forEach((meal) => {
            const items = (dayMeals && dayMeals[meal]) || [];
            let mKcal = 0, mProt = 0, mCarbs = 0, mSucre = 0;
            let mFat = 0, mSat = 0, mFiber = 0, mSel = 0;

            items.forEach((item) => {
                const info = getItemInfo(item);
                const f = item.weight / 100;
                const kcal = Math.round((info.kcal || 0) * f);
                const prot = +((info.proteines || 0) * f).toFixed(1);
                const carbs = +((info.glucides || 0) * f).toFixed(1);
                const sucre = +((info.sucre || 0) * f).toFixed(1);
                const fat = +((info.lipides || 0) * f).toFixed(1);
                const sat = +((info.sat || 0) * f).toFixed(1);
                const fiber = +((info.fibres || 0) * f).toFixed(1);
                const sel = +((info.sel || 0) * f).toFixed(1);

                csv += [
                    formatDateFR(dateStr), meal, `"${item.name.replace(/"/g, '""')}"`, item.weight,
                    kcal, prot, carbs, sucre, fat, sat, fiber, sel, "", "aliment"
                ].join(SEP) + "\n";

                mKcal += kcal; mProt += prot; mCarbs += carbs; mSucre += sucre;
                mFat += fat; mSat += sat; mFiber += fiber; mSel += sel;
            });

            if (items.length > 0) {
                csv += [
                    formatDateFR(dateStr), meal, `"[Total ${meal}]"`, "",
                    mKcal, mProt.toFixed(1), mCarbs.toFixed(1), mSucre.toFixed(1),
                    mFat.toFixed(1), mSat.toFixed(1), mFiber.toFixed(1), mSel.toFixed(1), "", "sous-total repas"
                ].join(SEP) + "\n";

                dayKcal += mKcal; dayProt += mProt; dayCarbs += mCarbs; daySucre += mSucre;
                dayFat += mFat; daySat += mSat; dayFiber += mFiber; daySel += mSel;
            }
        });

        csv += [
            formatDateFR(dateStr), "", `"[TOTAL JOURNEE]"`, "",
            dayKcal, dayProt.toFixed(1), dayCarbs.toFixed(1), daySucre.toFixed(1),
            dayFat.toFixed(1), daySat.toFixed(1), dayFiber.toFixed(1), daySel.toFixed(1), currentWeight, "total jour"
        ].join(SEP) + "\n";

        csv += SEP.repeat(13) + "\n";
    });

    const suffix = filterFrom && filterTo ? `${filterFrom}_to_${filterTo}` : toLocalISODate();
    downloadFile("\uFEFF" + csv, `historique_detail_${suffix}.csv`, "text/csv;charset=utf-8;");
    showToast("Historique détaillé (CSV) exporté.", "success");
}

function exportDatabaseCSV() {
    let csv = "Nom;Categorie;Kcal;Proteines(g);Glucides(g);dont_Sucres(g);Lipides(g);dont_Satures(g);Fibres(g);Sel(g);Poids_Defaut(g)\n";
    Object.keys(combinedDatabase)
        .sort((a, b) => a.localeCompare(b, "fr"))
        .forEach((name) => {
            const f = combinedDatabase[name];
            const cleanName = name.replace(/"/g, '""');
            csv += `"${cleanName}";"${f.category || ""}";${f.kcal};${f.proteines};${f.glucides};${f.sucre || 0};${f.lipides};${f.sat || 0};${f.fibres || 0};${f.sel || 0};${f.defaultWeight}\n`;
        });

    downloadFile("\uFEFF" + csv, `base_aliments_${toLocalISODate()}.csv`, "text/csv;charset=utf-8;");
    showToast("Base d'aliments (CSV) exportée.", "success");
}

async function importDatabaseCSV(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        const raw = String(e.target.result || "").replace(/^\uFEFF/, "");
        const lines = raw.split(/\r?\n/);

        if (lines.length <= 1) {
            alert("Le fichier CSV semble vide ou invalide.");
            return;
        }

        let importCount = 0;
        let errorCount = 0;

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            const tokens = line.split(";");
            if (tokens.length < 3) continue;

            const name = tokens[0].replace(/^"|"$/g, "").replace(/""/g, '"').trim().replace(/\//g, "-");
            const category = tokens[1].replace(/^"|"$/g, "").trim() || "Personnalisé";
            const kcal = parseFloat(tokens[2]);

            if (!name || isNaN(kcal)) continue;

            const selVal = parseFloat(tokens[9]) || 0;
            const foodData = {
                kj: Math.round(kcal * 4.184),
                category,
                kcal,
                proteines: parseFloat(tokens[3]) || 0,
                glucides: parseFloat(tokens[4]) || 0,
                sucre: parseFloat(tokens[5]) || 0,
                lipides: parseFloat(tokens[6]) || 0,
                sat: parseFloat(tokens[7]) || 0,
                fibres: parseFloat(tokens[8]) || 0,
                sel: selVal,
                sodium: +(selVal * 0.4).toFixed(3),
                pct_fl: 0,
                defaultWeight: parseFloat(tokens[10]) || 100,
                createdBy: auth.currentUser ? auth.currentUser.uid : "import"
            };

            combinedDatabase[name] = foodData;

            if (auth.currentUser) {
                try {
                    await setDoc(doc(db, "globalFoods", name), foodData);
                } catch (err) {
                    console.error(`Erreur lors de l'import de l'aliment: ${name}`, err);
                    errorCount++;
                }
            }
            importCount++;
        }

        localStorage.setItem(LS_DB, JSON.stringify(combinedDatabase));

        if (errorCount > 0) {
            alert(`${importCount - errorCount} aliments importés. ${errorCount} erreurs de permissions.`);
        } else {
            showToast(`${importCount} aliments importés avec succès !`, "success");
        }

        renderMeals();
        if (activeTab === "database") renderDatabase();
    };

    reader.readAsText(file, "UTF-8");
    event.target.value = "";
}

// ============================================================================
// EVENT BINDING & BOOTSTRAP
// ============================================================================
function bindEvents() {
    // Auth
    document.getElementById("auth-btn")?.addEventListener("click", toggleAuth);

    // Tabs
    document.querySelectorAll(".nutri-tabs .tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Date navigation
    document.getElementById("date-selector")?.addEventListener("change", () => changeDate());
    document.getElementById("date-prev-btn")?.addEventListener("click", () => changeDate(shiftDate(currentDate, -1)));
    document.getElementById("date-next-btn")?.addEventListener("click", () => changeDate(shiftDate(currentDate, 1)));
    document.getElementById("date-today-btn")?.addEventListener("click", () => changeDate(toLocalISODate()));

    // Editor toolbar actions
    document.getElementById("btn-export-daily")?.addEventListener("click", exportDailyMenu);
    document.getElementById("btn-clear-day")?.addEventListener("click", clearCurrentDay);

    // Daily Weight
    document.getElementById("btn-save-weight")?.addEventListener("click", saveWeight);
    document.getElementById("btn-delete-weight")?.addEventListener("click", deleteWeight);
    document.getElementById("weight-input")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            saveWeight();
        }
    });

    // Running Calculator controls
    document.getElementById("running-phase-pills")?.addEventListener("click", (e) => {
        const btn = e.target.closest(".phase-pill");
        if (!btn) return;
        runningSettings.phase = btn.dataset.phase;
        saveRunningSettings(true);
        renderRunningTargets(calculateDayTotals(currentDate));
    });

    document.getElementById("run-ref-weight")?.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        if (!isNaN(val) && val > 20 && val <= 250) {
            runningSettings.refWeight = val;
            runningSettings.autoSyncWeight = false;
            saveRunningSettings(false);
            renderRunningTargets(calculateDayTotals(currentDate));
        }
    });
    document.getElementById("run-ref-weight")?.addEventListener("change", () => saveRunningSettings(true));

    document.getElementById("run-sync-weight-btn")?.addEventListener("click", () => {
        runningSettings.autoSyncWeight = true;
        const latest = getLatestWeightEntry(currentDate);
        runningSettings.refWeight = latest ? latest.weight : null;
        saveRunningSettings(true);
        renderRunningTargets(calculateDayTotals(currentDate));
        showToast(
            latest
                ? `Poids de référence synchronisé (${latest.weight.toFixed(1)} kg).`
                : "Aucun poids loggé — valeur par défaut (70 kg).",
            "info"
        );
    });

    const updateSessionKm = (val, syncCloud = false) => {
        if (!runningSettings.dailyRuns) runningSettings.dailyRuns = {};
        if (isNaN(val) || val <= 0) {
            delete runningSettings.dailyRuns[currentDate];
        } else {
            runningSettings.dailyRuns[currentDate] = val;
        }
        saveRunningSettings(syncCloud);
        renderRunningTargets(calculateDayTotals(currentDate));
    };

    document.getElementById("run-session-km")?.addEventListener("input", (e) => {
        updateSessionKm(parseFloat(e.target.value), false);
    });
    document.getElementById("run-session-km")?.addEventListener("change", (e) => {
        updateSessionKm(parseFloat(e.target.value), true);
    });

    document.querySelectorAll(".km-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            const km = parseFloat(chip.dataset.km);
            const kmInput = document.getElementById("run-session-km");
            if (kmInput) kmInput.value = km > 0 ? km : "";
            updateSessionKm(km, true);
        });
    });

    // Custom running ratios
    const customFields = [
        ["run-custom-kcal", "kcalPerKg"],
        ["run-custom-carbs", "carbsPerKg"],
        ["run-custom-prot", "protPerKg"],
        ["run-custom-fat", "fatPerKg"],
        ["run-custom-fiber", "fiberMax"]
    ];
    customFields.forEach(([id, key]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const handler = (syncCloud) => {
            const raw = el.value.trim();
            if (key === "fiberMax") {
                runningSettings.customRatios[key] = raw === "" ? null : parseFloat(raw);
            } else {
                const v = parseFloat(raw);
                if (!isNaN(v) && v > 0) runningSettings.customRatios[key] = v;
            }
            saveRunningSettings(syncCloud);
            renderRunningTargets(calculateDayTotals(currentDate));
        };
        el.addEventListener("input", () => handler(false));
        el.addEventListener("change", () => handler(true));
    });

    // History controls
    document.getElementById("hist-date-from")?.addEventListener("change", renderHistory);
    document.getElementById("hist-date-to")?.addEventListener("change", renderHistory);
    document.querySelectorAll("[data-hist-range]").forEach((btn) => {
        btn.addEventListener("click", () => {
            setHistoryDateRange(btn.dataset.histRange);
            renderHistory();
        });
    });
    document.getElementById("btn-export-hist-csv")?.addEventListener("click", exportHistoryCSV);
    document.getElementById("btn-export-hist-detail")?.addEventListener("click", exportHistoryDetailCSV);

    // Database controls
    document.getElementById("btn-create-food")?.addEventListener("click", () => openFoodModal());
    document.getElementById("btn-import-csv")?.addEventListener("click", () => {
        document.getElementById("csv-file-input")?.click();
    });
    document.getElementById("csv-file-input")?.addEventListener("change", importDatabaseCSV);
    document.getElementById("btn-export-csv")?.addEventListener("click", exportDatabaseCSV);
    document.getElementById("db-search-input")?.addEventListener("input", renderDatabase);
    document.getElementById("db-cat-filter")?.addEventListener("change", renderDatabase);

    // Modal controls
    document.getElementById("food-modal-form")?.addEventListener("submit", saveCustomFood);
    document.getElementById("btn-cancel-modal")?.addEventListener("click", closeFoodModal);
    document.getElementById("btn-close-modal-x")?.addEventListener("click", closeFoodModal);
    document.getElementById("food-modal")?.addEventListener("click", (e) => {
        if (e.target.id === "food-modal") closeFoodModal();
    });
    document.addEventListener("keydown", (e) => {
        const modal = document.getElementById("food-modal");
        if (e.key === "Escape" && modal && !modal.hidden) {
            closeFoodModal();
        }
    });

    // Global delegated clicks (collapsible headers, meal actions, history/db table actions)
    document.querySelector(".nutri-app")?.addEventListener("click", (e) => {
        // Copy / Paste buttons inside coll-header must NOT toggle collapse
        const copyBtn = e.target.closest("[data-copy-meal]");
        if (copyBtn) {
            e.stopPropagation();
            copyMeal(copyBtn.dataset.copyMeal);
            return;
        }
        const pasteBtn = e.target.closest("[data-paste-meal]");
        if (pasteBtn) {
            e.stopPropagation();
            pasteMeal(pasteBtn.dataset.pasteMeal);
            return;
        }

        // Collapsible card header toggle
        const toggleHeader = e.target.closest("[data-toggle-card]");
        if (toggleHeader) {
            toggleCard(toggleHeader.dataset.toggleCard);
            return;
        }

        // Meal item actions
        const removeBtn = e.target.closest("[data-remove-meal]");
        if (removeBtn) {
            removeItem(removeBtn.dataset.removeMeal, Number(removeBtn.dataset.removeIndex));
            return;
        }

        const addBtn = e.target.closest("[data-add-meal]");
        if (addBtn) {
            addItem(addBtn.dataset.addMeal);
            return;
        }

        const clearComboBtn = e.target.closest("[data-clear-combo]");
        if (clearComboBtn) {
            const meal = clearComboBtn.dataset.clearCombo;
            const input = document.getElementById(`search-${meal}`);
            const weightInput = document.getElementById(`weight-${meal}`);
            if (mealComboboxState[meal]) mealComboboxState[meal].selectedFood = "";
            if (input) {
                input.value = "";
                input.focus();
                input.dispatchEvent(new Event("input"));
            }
            if (weightInput) weightInput.value = "";
            updateItemPreview(meal);
            return;
        }

        const toggleQmBtn = e.target.closest("[data-toggle-qm]");
        if (toggleQmBtn) {
            toggleQuickMealForm(toggleQmBtn.dataset.toggleQm);
            return;
        }

        const addQmBtn = e.target.closest("[data-add-qm]");
        if (addQmBtn) {
            addQuickMeal(addQmBtn.dataset.addQm);
            return;
        }

        // History row actions
        const editDateBtn = e.target.closest("[data-edit-date]");
        if (editDateBtn) {
            editPastDate(editDateBtn.dataset.editDate);
            return;
        }

        const deleteDateBtn = e.target.closest("[data-delete-date]");
        if (deleteDateBtn) {
            deletePastDate(deleteDateBtn.dataset.deleteDate);
            return;
        }

        // Database row actions
        const editFoodBtn = e.target.closest("[data-edit-food]");
        if (editFoodBtn) {
            openFoodModal(editFoodBtn.dataset.editFood);
            return;
        }

        const deleteFoodBtn = e.target.closest("[data-delete-food]");
        if (deleteFoodBtn) {
            deleteCustomFood(deleteFoodBtn.dataset.deleteFood);
            return;
        }
    });

    // Keyboard accessibility for collapsible headers
    document.querySelector(".nutri-app")?.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const header = e.target.closest("[data-toggle-card]");
        if (!header || e.target.closest("button")) return;
        e.preventDefault();
        toggleCard(header.dataset.toggleCard);
    });

    // React to shared Light/Dark themechange event (dispatched on document by layout.js)
    document.addEventListener("themechange", () => {
        if (lastChartArgs && activeTab === "history") {
            renderChart(...lastChartArgs);
        }
    });
}

// ============================================================================
// INIT & FIREBASE AUTH OBSERVER
// ============================================================================
function initApp() {
    loadDataFromLocalStorage();
    initDate();
    setHistoryDateRange(14);
    bindEvents();
    renderMeals();

    // Restore collapse states for static cards (exact sessionStorage keys)
    [
        "coll-running",
        "coll-dashboard",
        "coll-weight",
        "coll-hist-filters",
        "coll-hist-chart",
        "coll-hist-table"
    ].forEach(restoreCollapsedState);

    onAuthStateChanged(auth, async (user) => {
        const authBtn = document.getElementById("auth-btn");
        updateSyncStatus(user);
        if (user) {
            if (authBtn) {
                authBtn.textContent = `Déconnexion (${user.displayName || "Compte"})`;
                authBtn.classList.remove("btn-primary");
                authBtn.classList.add("btn-danger");
            }
            await loadDataFromFirestore(user.uid);
        } else {
            if (authBtn) {
                authBtn.textContent = "Connexion Google";
                authBtn.classList.remove("btn-danger");
                authBtn.classList.add("btn-primary");
            }
            loadDataFromLocalStorage();
        }
        initDate();
        renderMeals();
        if (activeTab === "history") renderHistory();
        if (activeTab === "database") renderDatabase();
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}
