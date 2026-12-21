// Daily routine: water, today's workout and meals on 3 rings. Everything resets at midnight.
const GLASSES = 10, ML = 250;   // 10 glasses of 250 ml = 2.5 L
// The workout for each weekday, 0 is Sunday.
const PLAN = [
  { short: "Rest day", long: "Rest: easy walk" },
  { short: "Strength", long: "Strength: full body 30 min" },
  { short: "Walk or swim", long: "Walk or swim 30 min" },
  { short: "Strength", long: "Strength: full body 30 min" },
  { short: "Walk or swim", long: "Walk or swim 30 min" },
  { short: "Strength", long: "Strength: full body 30 min" },
  { short: "Get active", long: "Swim, hike or cycle" },
];
const MEALS = ["Breakfast", "Lunch", "Dinner"];
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const key = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const weekday = (ms, tz) => new Date(key(ms, tz) + "T12:00:00Z").getUTCDay();

const UI = system({ ground: { light: "#2046B4", dark: "#132D77" }, well: { light: "#173796", dark: "#0B1F5B" }, ink: "#FFFFFF", gray: { light: "#FFFFFFC7", dark: "#FFFFFFB8" }, accent: "#F6DA6F", muted: { light: "#FFFFFFBF", dark: "#FFFFFF9E" } });
const { t, second, main, quiet, hero, root, ground, well } = UI;
const WATER = "#7FD3FF", MOVE = "#F6DA6F", FOOD = "#8FE3A8", RIM = { color: "#FFFFFF", opacity: 0.14 };

// Today's values, or empty ones on a new day.
const today = ctx => { const s = ctx.state; return s.day === key(ctx.now, ctx.timeZone) ? s : { water: 0, workout: false, meals: [false, false, false] }; };
const fresh = ctx => { const s = ctx.state, k = key(ctx.now, ctx.timeZone); if (s.day !== k) { s.day = k; s.water = 0; s.workout = false; s.meals = [false, false, false]; } return s; };
const score = d => Math.min(1, d.water / GLASSES) / 3 + (d.workout ? 1 / 3 : 0) + d.meals.filter(Boolean).length / 9;
const save = (ctx, s) => { const k = s.day; s.log = Object.fromEntries([...Object.entries(s.log).filter(([d]) => d !== k).slice(-40), [k, Math.round(score(s) * 100)]]); };

widget = {
  layout: 2,
  leftOut: { small: ["spill", "move", "eat"], medium: ["move", "eat"] },
  initialState: { day: "", water: 0, workout: false, meals: [false, false, false], log: {} }, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    drink(ctx) { const s = fresh(ctx); s.water = Math.min(99, s.water + 1); save(ctx, s); },
    spill(ctx) { const s = fresh(ctx); s.water = Math.max(0, s.water - 1); save(ctx, s); },
    move(ctx, a) { const s = fresh(ctx); s.workout = a.value ?? !s.workout; save(ctx, s); },
    eat(ctx, a) { const s = fresh(ctx); s.meals = s.meals.map((v, i) => (i === a.i ? (a.value ?? !v) : v)); save(ctx, s); },
  },
  render(ctx) {
    const f = ctx.family, d = today(ctx), plan = PLAN[weekday(ctx.now, ctx.timeZone)], ate = d.meals.filter(Boolean).length;
    const LEFT = { maxWidth: "infinity", frameAlign: "leading" }, card = { ...root, spacing: 0, align: "leading" };
    // 3 rings: water outside, workout in the middle, meals inside.
    const arc = (size, k, color, w) => ZStack({ width: size, height: size }, Circle({ stroke: RIM, lineWidth: w, width: size - w, height: size - w }),
      k > 0 ? Circle({ trim: [0, Math.min(1, k)], stroke: color, lineWidth: w, lineCap: "round", rotation: -90, width: size - w, height: size - w }) : null);
    const rings = D => { const w = Math.max(6, Math.round(D * 0.11)), g = 2; return ZStack({ width: D, height: D, label: d.water + " of " + GLASSES + " glasses, workout " + (d.workout ? "done" : "to do") + ", " + ate + " of 3 meals" },
      arc(D, d.water / GLASSES, WATER, w), arc(D - 2 * (w + g), d.workout ? 1 : 0, MOVE, w), arc(D - 4 * (w + g), ate / 3, FOOD, w)); };
    const litres = String(d.water * ML / 1000) + " L";
    const key3 = (color, label) => HStack({ spacing: 8 }, Circle({ fill: color, width: 10, height: 10 }), second(label, 15));
    const glass = (h = 40) => main("Glass", "drink", {}, { icon: "plus", height: h });
    const less = (s = 40) => Button({ action: "spill", hidden: d.water === 0 }, Icon("minus", { label: "One glass less", font: 17, weight: "semibold", color: "#FFFFFF", width: s, height: s, border: { color: "#FFFFFF55", width: 1 }, clip: "circle" }));
    const waterLine = (font = 15) => t(d.water + " of " + GLASSES + " glasses", font, "semibold", { contentTransition: "numericText" });
    if (f === "small") return VStack(card, HStack({ align: "top", ...LEFT }, hero("Water", String(d.water), 34), Spacer({ minLength: 4 }), rings(56)),
      Spacer({ minLength: 8 }), main("Glass", "drink", {}, { icon: "plus", height: 36, maxWidth: "infinity" }));
    const row = (label, on, action, args, color, h) => Toggle({ isOn: on, action, args, style: "check", tint: color, height: h, maxWidth: "infinity" }, t(label, 15, "semibold", { ...LEFT, minScale: 0.8 }));
    if (f === "medium") return HStack({ ...card, spacing: 16, align: "center" }, rings(ctx.height - 40),
      VStack({ spacing: 0, align: "leading", ...FULL }, hero("Water", d.water + " of " + GLASSES, 28), Spacer({ minLength: 8 }), HStack({ spacing: 8, ...LEFT }, glass(36), less(36))));
    // Large and up: the rings with their keys, then a row for each part.
    const head = D => HStack({ spacing: 20, ...LEFT }, rings(D), VStack({ align: "leading", spacing: 6, ...LEFT }, hero("Water", d.water + " of " + GLASSES, 34), key3(MOVE, d.workout ? "Workout done" : "Workout to do"), key3(FOOD, ate + " of 3 meals")));
    const waterRow = HStack({ spacing: 8, ...LEFT }, HStack({ ...LEFT }, key3(WATER, litres + " of 2.5 L")), less(40), glass(40));
    const parts = h => [row(plan.long, d.workout, "move", {}, MOVE, h), MEALS.map((m, i) => row(m, d.meals[i], "eat", { i }, FOOD, h))];
    const now = new Date(ctx.now), past = i => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); return { x, v: i === 0 ? score(d) : (ctx.state.log[key(x.getTime(), ctx.timeZone)] ?? 0) / 100 }; };
    const full = [0, 1, 2, 3, 4, 5, 6].filter(i => past(i).v >= 0.99).length;
    const week = (s = 28) => ZStack({ maxWidth: "infinity", label: full + " of the last 7 days complete" }, HStack({ spacing: 0, maxWidth: "infinity" }, [6, 5, 4, 3, 2, 1, 0].map(i => { const p = past(i);
      return [VStack({ spacing: 4 }, arc(s, p.v, MOVE, 5), (i === 0 ? t : second)(new Intl.DateTimeFormat(ctx.locale, { weekday: "narrow" }).format(p.x), 13)), i ? Spacer({ minLength: 0 }) : null]; })));
    if (f === "large") return VStack(card, head(108), Spacer({ minLength: 12 }), waterRow, Spacer({ minLength: 8 }), VStack({ spacing: 0, ...LEFT }, parts(36)));
    if (f === "extraLarge") return VStack(card, head(128), Spacer({ minLength: 16 }), waterRow, Spacer({ minLength: 12 }), VStack({ spacing: 0, ...LEFT }, parts(44)), Spacer({ minLength: 16 }), week(30));
    // extraWide: rings and the week at the left, the rows at the right.
    const colW = Math.floor((ctx.width - 40 - 32) / 2);
    return HStack({ ...root, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" }, head(120), Spacer({ minLength: 16 }), week(28)),
      VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" }, waterRow, Spacer({ minLength: 8 }), parts(40)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const d = today(ctx); return Gauge({ value: Math.min(d.water, GLASSES), max: GLASSES, valueLabel: String(d.water), label: "Water", style: "circularCapacity" }); },
    rectangular: ctx => { const d = today(ctx), ate = d.meals.filter(Boolean).length;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Daily routine", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text("Water " + d.water + "/" + GLASSES, { font: 15, lineLimit: 1 }), Text((d.workout ? "Workout done" : "Workout to do") + " · " + ate + "/3 meals", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.7 })); },
    inline: ctx => { const d = today(ctx); return Text("Water " + d.water + "/" + GLASSES + (d.workout ? " · workout done" : "")); },
  },
  control: ctx => { const d = today(ctx); return { title: "Add a glass", value: d.water + "/" + GLASSES + " glasses", icon: "drop", action: "drink" }; },
};
