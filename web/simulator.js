"use strict";
// Every value shown is computed by the server engines. Scenarios only build REQUEST bodies.
const API = "/api/v5";
const now = () => Math.floor(Date.now() / 1000);
const bus = (id, km, speed, extra = {}) => ({ bus_id: id, distance_to_checkpoint_km: km, speed_kmh: speed, ...extra });

const FLOW_SCENARIOS = [
  { key: "normal", label: "تدفق متوازن", desc: "ثلاث حافلات بتباعد منتظم (2.2 كم) وسرعة 45 كم/س — فاصل ≈ 176 ث مقابل مستهدف 180 ث.",
    body: () => ({ telemetry_list: [bus("B101", 0.3, 45), bus("B102", 2.5, 45), bus("B103", 4.7, 45), bus("B104", 7.4, 50)] }) },
  { key: "congestion", label: "ازدحام ممر مشبع", desc: "ممر بتشبع 86% وسرعات أقل من 20 كم/س مع ممرين موازيين. حافلتان ممتلئتان ومتأخرتان.",
    body: () => ({ corridor_saturation_pct: 86, telemetry_list: [
      bus("B101", 0.8, 16, { passenger_count: 42, delay_minutes: 4 }), bus("B102", 2.6, 18, { passenger_count: 20, delay_minutes: 1 }),
      bus("B103", 4.2, 17, { passenger_count: 38, delay_minutes: 3.5 })],
      parallel_corridors: [{ corridor_id: "PARALLEL_A", saturation_pct: 55 }, { corridor_id: "PARALLEL_B", saturation_pct: 70 }] }) },
  { key: "bunching", label: "تقارب حافلات", desc: "حافلتان على بعد 200 م فقط من بعضهما، وثالثة بعيدة.",
    body: () => ({ telemetry_list: [bus("B101", 1.0, 40), bus("B102", 1.2, 40), bus("B103", 4.0, 40)] }) },
  { key: "rail", label: "مزامنة قطار قادم", desc: "قطار يصل بعد 10 دقائق ومعه 850 راكباً.",
    body: () => ({ incoming_rail_passengers: 850, rail_eta_minutes: 10, telemetry_list: [bus("B101", 1.5, 35), bus("B102", 3.5, 35)] }) },
  { key: "rain", label: "أمطار", desc: "تدفق منتظم مع معامل أمان للأمطار (×1.25).",
    body: () => ({ weather_condition: "RAIN", telemetry_list: [bus("B101", 0.6, 35), bus("B102", 2.4, 35), bus("B103", 4.2, 35)] }) },
  { key: "stale", label: "انقطاع البث", desc: "آخر بيانات عمرها دقيقتان، أي أقدم من الحد المسموح (30 ثانية).",
    body: () => ({ feed_generated_at_epoch: now() - 120, telemetry_list: [bus("B101", 1, 30)] }) },
];

const GEO_SCENARIOS = [
  { key: "out", label: "خارج المنطقة (جدة)", desc: "موقع في جدة، بدقة GPS جيدة وتوقيت حديث.",
    body: () => ({ lat: 21.5433217, lon: 39.1728415, accuracy_m: 8, observed_at_epoch: now() - 3, location_provider: "gps",
                   is_mock_location: false, liveness_verified: true, cell_tower_match: true }) },
  { key: "in", label: "داخل المنطقة", desc: "موقع داخل المنطقة التجريبية بعيداً عن حدودها. هذه إشارة موقع فقط، وليست مخالفة.",
    body: () => ({ lat: 21.4225113, lon: 39.8262417, accuracy_m: 8, observed_at_epoch: now() - 3, location_provider: "gps",
                   is_mock_location: false, liveness_verified: true, cell_tower_match: true }) },
  { key: "buffer", label: "قرب الحد (≤500م)", desc: "موقع على بعد حوالي 280 م خارج الحد، مثل منطقة أنفاق ينحرف فيها GPS.",
    body: () => ({ lat: 21.4875213, lon: 39.8500317, accuracy_m: 15, observed_at_epoch: now() - 3, location_provider: "gps",
                   is_mock_location: false, liveness_verified: true, cell_tower_match: true }) },
  { key: "spoof", label: "قفزة موقع مستحيلة", desc: "انتقال من جدة إلى داخل المنطقة خلال دقيقة، أي أكثر من 4000 كم/س.",
    body: () => ({ lat: 21.4225113, lon: 39.8262417, accuracy_m: 8, observed_at_epoch: now() - 2, location_provider: "gps",
                   is_mock_location: false, liveness_verified: true, cell_tower_match: true,
                   previous_fix: { lat: 21.5433217, lon: 39.1728415, observed_at_epoch: now() - 62, accuracy_m: 8 } }) },
  { key: "mock", label: "موقع وهمي معلن", desc: "الجهاز نفسه يعلن تفعيل الموقع الوهمي، والبرج الخلوي لا يطابق الموقع.",
    body: () => ({ lat: 21.5433217, lon: 39.1728415, accuracy_m: 8, observed_at_epoch: now() - 3, location_provider: "gps",
                   is_mock_location: true, cell_tower_match: false }) },
  { key: "battery", label: "بطارية 3%", desc: "داخل المنطقة والبطارية 3%. في V5 كان هذا يُحسب امتثالاً تلقائياً، والآن يظهر كملاحظة للمراجع فقط.",
    body: () => ({ lat: 21.4225113, lon: 39.8262417, accuracy_m: 8, observed_at_epoch: now() - 3, battery_pct: 3,
                   location_provider: "gps", is_mock_location: false, liveness_verified: true, cell_tower_match: true }) },
];

const AR = {
  ADVISORY_NORMAL_FLOW: "تدفق طبيعي", ADVISORY_CONGESTION_SLOWDOWN: "تباطؤ/ازدحام", ADVISORY_ANTI_BUNCHING_ADJUST: "معالجة تقارب",
  ADVISORY_RAIL_SYNC_SURGE: "ضخ مزامنة قطار", ADVISORY_MEGA_EVENT_SURGE: "فعالية كبرى", ADVISORY_SMART_METERING_HOLD: "تخزين مؤقت",
  FALLBACK_STANDARD_SCHEDULE: "جدول احتياطي", INSIDE: "داخل المنطقة", OUTSIDE: "خارج المنطقة", NEAR_BOUNDARY: "قرب الحد",
  BOUNDARY_UNCERTAIN: "حد غير مؤكد", INTEGRITY_SUSPECT: "سلامة الموقع موضع شك", LOW_CONFIDENCE: "ثقة منخفضة",
  NOT_CONFIGURED: "لا حدود مهيأة", REVIEW_REQUIRED: "إحالة لمراجعة بشرية", LOCATION_SIGNAL_ONLY: "إشارة موقع فقط",
  UNATTESTED_NO_ANOMALY: "لا شذوذ (غير موثّق)", UNATTESTED_WEAK_SIGNALS: "إشارات ضعيفة", UNATTESTED_SUSPICIOUS: "مشبوه",
  NEAR_BOUNDARY_BUFFER: "ضمن النطاق العازل قرب الحد", WITHIN_GPS_ACCURACY_OF_BOUNDARY: "الحد ضمن هامش دقة GPS",
  ON_BOUNDARY: "على الحد", LOW_GPS_ACCURACY: "دقة GPS ضعيفة", LOCATION_INTEGRITY_SIGNAL: "إشارة تلاعب بالموقع",
  GEOFENCE_NOT_CONFIGURED: "لم تُحمّل حدود معتمدة", LOW_BATTERY_REPORTED: "بطارية منخفضة (ادعاء من الجهاز) — مهلة السماح قرار بشري",
  LOW_COORDINATE_PRECISION: "دقة أرقام الإحداثيات منخفضة", FIX_TIMESTAMP_MISSING: "لا يوجد توقيت للقراءة", PROVIDER_UNKNOWN: "مصدر الموقع غير معروف",
  MOCK_LOCATION_REPORTED: "موقع وهمي معلن", IMPOSSIBLE_SPEED: "سرعة انتقال مستحيلة", CELL_TOWER_MISMATCH: "عدم تطابق البرج الخلوي",
  LIVENESS_NOT_VERIFIED: "لم يُتحقق من الحيوية", STALE_FIX: "قراءة قديمة",
};
const t = (k) => AR[k] || k;
const $ = (id) => document.getElementById(id);

function setText(id, v, review = false) { const el = $(id); el.textContent = v; el.classList.toggle("review", review); }
function list(id, items) {
  const ul = $(id); ul.replaceChildren();
  (items.length ? items : ["لا يوجد"]).forEach((x) => { const li = document.createElement("li"); li.textContent = x; ul.appendChild(li); });
}
function showError(msg) { const e = $("err"); e.textContent = msg; e.hidden = !msg; }

async function post(path, body) {
  const r = await fetch(API + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${JSON.stringify(data.detail || data)}`);
  return data;
}

function drawLane(telemetry, res) {
  const lane = $("lane"); lane.replaceChildren();
  const hold = new Set((res.spacing_pairs || []).filter((p) => p.action === "HOLD").map((p) => p.follower_bus_id));
  telemetry.forEach((b) => {
    const el = document.createElement("div");
    const inRange = b.distance_to_checkpoint_km <= 5;
    el.className = "bus" + (hold.has(b.bus_id) ? " hold" : "") + (inRange ? "" : " out");
    el.style.right = Math.min(90, (b.distance_to_checkpoint_km / 5) * 86 + 2) + "%";
    el.textContent = inRange ? b.bus_id : `${b.bus_id} ←`;
    if (!inRange) { el.style.right = "auto"; el.style.left = "4px"; }
    el.title = `${b.distance_to_checkpoint_km} كم • ${b.speed_kmh} كم/س`;
    lane.appendChild(el);
  });
}

async function runFlow(s) {
  const body = { corridor_id: "DEMO_CORRIDOR", feed_generated_at_epoch: now() - 2, data_source_mode: "SYNTHETIC", ...s.body() };
  $("flowDesc").textContent = s.desc;
  const r = await post("/advisory/flow", body);
  drawLane(body.telemetry_list, r);
  setText("fAction", t(r.advisory_action), r.advisory_action !== "ADVISORY_NORMAL_FLOW");
  setText("fRule", r.rule_fired);
  setText("fHeadway", `${r.recommended_headway_sec} ث`);
  setText("fHov", r.dynamic_hov_lane_recommended ? "مرشّح للتوصية" : "غير مطلوب");
  setText("fTsp", String((r.tsp_signal_priority_requests || []).length));
  const esg = r.esg_estimate;
  setText("fEsg", esg ? `≤ ${esg.co2_kg_upper_bound} كجم CO₂` : "غير محسوب");
  const tb = $("fRules"); tb.replaceChildren();
  (r.rules_evaluated || []).forEach((x) => {
    const tr = document.createElement("tr");
    const a = document.createElement("td"); a.textContent = x.rule;
    const b = document.createElement("td"); b.textContent = x.matched ? "نعم" : "لا"; b.className = x.matched ? "yes" : "no";
    const c = document.createElement("td"); c.className = "ev";
    Object.entries(x.evidence || {}).forEach(([k, v]) => {
      const chip = document.createElement("span"); chip.className = "chip";
      chip.textContent = `${k}: ${v === null ? "—" : v}`; c.appendChild(chip);
    });
    tr.append(a, b, c); tb.appendChild(tr);
  });
  const notes = [...(r.notes_ar || [])];
  if (r.anti_spillover_split && r.anti_spillover_split.shares_pct) {
    notes.push("توزيع الطلب الجديد حسب السعة المتبقية: " +
      Object.entries(r.anti_spillover_split.shares_pct).map(([k, v]) => `${k} ${v}%`).join(" • ") + " (تقدير أولي).");
  }
  list("fNotes", notes);
  $("flowJson").textContent = JSON.stringify(r, null, 2);
}

async function runGeo(s) {
  $("geoDesc").textContent = s.desc;
  const r = await post("/advisory/geofence", s.body());
  const review = r.decision === "REVIEW_REQUIRED";
  setText("gResult", t(r.location_result), review);
  setText("gDecision", t(r.decision), review);
  setText("gDist", formatDistance(r.nearest_boundary_distance_m));
  setText("gTrust", t(r.location_trust.trust_level), r.location_trust.trust_level === "UNATTESTED_SUSPICIOUS");
  list("gReasons", (r.review_reasons || []).map(t));
  const notes = [...(r.location_trust.strong_signals || []), ...(r.location_trust.weak_signals || [])].map(t);
  if ((r.location_trust.checks_not_provided || []).length) notes.push("فحوصات لم تُرسل: " + r.location_trust.checks_not_provided.join("، "));
  list("gNotes", notes);
  $("geoJson").textContent = JSON.stringify(r, null, 2);
  if (r.location_result === "NOT_CONFIGURED") showError("لم تُهيأ منطقة جغرافية على الخادم. شغّل الخادم مع MISBAR_GEOFENCE_FILE=examples/demo_zone.geojson");
}

function buttons(containerId, scenarios, run) {
  const box = $(containerId);
  scenarios.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = s.label;
    b.addEventListener("click", async () => {
      box.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active"); showError("");
      try { await run(s); } catch (e) { showError("تعذر الاتصال بالمحرك: " + e.message); }
    });
    box.appendChild(b);
    if (i === 0) setTimeout(() => b.click(), 0);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  buttons("flowButtons", FLOW_SCENARIOS, runFlow);
  buttons("geoButtons", GEO_SCENARIOS, runGeo);
});

function formatDistance(m) {
  if (m == null) return "—";
  if (m >= 1000) return `${(m / 1000).toFixed(1)} كم`;
  return `${Math.round(m)} م`;
}
