// Paint Day: can a hull be painted or antifouled in Malta today? Hour by hour, 07:00 to 18:00.
const LAT = 35.89, LON = 14.51, PLACE = "Malta", FIRST = 7, LAST = 18;   // work hours: 07:00 to 18:00 starts
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const P = (light, dark) => ({ light, dark });
const UI = system({ ground: P("#FFFFFF", "#11161E"), well: P("#EEF2F8", "#1C2430"), ink: P("#1B2A41", "#EEF2F8"), gray: P("#1B2A41B3", "#EEF2F8B3"), accent: P("#1F4E8C", "#8FB4EA"), muted: P("#1B2A419E", "#EEF2F88C") });
const { t, second, round } = UI;
const STATES = {
  good: { word: "Good", icon: "check-circle", color: P("#1E7B34", "#5BC97A"), head: "Good to paint" },
  fair: { word: "Marginal", icon: "warning", color: P("#9A5800", "#E8A94A"), head: "Marginal" },
  poor: { word: "No", icon: "x-circle", color: P("#B3261E", "#F2857D"), head: "No paint day" },
};
// Guidance used by most marine coating data sheets: surface 3 °C above dew point, humidity under 85%, no rain, light wind.
const rate = h => {
  const spread = h.temp - h.dew;
  if (h.temp >= 10 && h.temp <= 30 && h.rh <= 80 && h.wind <= 15 && h.rain <= 20 && spread >= 3) return "good";
  if (h.temp >= 5 && h.temp <= 35 && h.rh <= 85 && h.wind <= 20 && h.rain <= 40 && spread >= 2) return "fair";
  return "poor";
};
const hourOf = (ms, zone) => +formatOf("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: zone }).format(new Date(ms));
const hh = n => String(n).padStart(2, "0");
// The hours as 1 row of bars: good is solid, marginal faint, no is the empty track.
const bars = (data, size = 10) => HStack({ spacing: 3, height: size, maxWidth: "infinity", label: "Hours to paint" }, data.map(v => Capsule({ fill: v > 0 ? { color: UI.accent, opacity: v } : { color: UI.ink, opacity: 0.15 }, height: size, maxWidth: "infinity" })));
const run = (hours, ok) => { let best = null, cur = null; for (const h of hours) { if (ok(h.state)) { cur = cur ? { from: cur.from, to: h.hour } : { from: h.hour, to: h.hour }; if (!best || cur.to - cur.from > best.to - best.from) best = cur; } else cur = null; } return best; };

// The work day that matters now: today until 18:00, then tomorrow.
const plan = (ctx, w, after = 0) => {   // after 1: the work day after that one
  const zone = w.zone, today = dayOf(ctx.now, zone), nowHour = hourOf(ctx.now, zone);
  const tomorrow = nowHour >= LAST || after > 0;
  const day = (nowHour >= LAST ? today + 1 : today) + after;
  const light = (w.days ?? []).find(d => dayOf(d.rise, zone) === day);   // only hours in daylight: from sunrise to sunset
  const all = w.hours.filter(h => dayOf(h.at, zone) === day && h.hour >= FIRST && h.hour <= LAST && (!light || (h.at >= light.rise - 600000 && h.at + 3600000 <= light.set + 600000))).map(h => ({ ...h, state: rate(h) }));
  const left = tomorrow ? all : all.filter(h => h.hour >= nowHour);
  const good = run(left, s => s === "good"), fair = run(left, s => s !== "poor");
  const verdict = good && good.to - good.from >= 3 ? "good" : good || (fair && fair.to - fair.from >= 3) ? "fair" : "poor";
  const win = verdict === "good" ? good : verdict === "fair" ? (good ?? fair) : null;
  const now = left[0] ?? all[all.length - 1];
  return { tomorrow, all, left, verdict, win, now, nowHour };
};
const windowText = p => (p.win ? "Best " + hh(p.win.from) + ":00–" + hh(p.win.to + 1) + ":00" : "No window left");
const deg = (c, ctx) => (ctx.units.temperature === "fahrenheit" ? Math.round(c * 9 / 5 + 32) + "°F" : Math.round(c) + "°C");

widget = {
  layout: 2,
  initialState: { w: null },
  refreshMinutes: 60,
  async load(ctx) {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + LAT + "&longitude=" + LON
      + "&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,wind_speed_10m,precipitation_probability&daily=sunrise,sunset&wind_speed_unit=kn&forecast_days=2&timezone=Europe%2FMalta&timeformat=unixtime");
    if (!r.ok) throw new Error("HTTP " + r.status + " for forecast: " + (await r.text()).slice(0, 200));
    const d = await r.json(), H = d.hourly;
    if (!H || !Array.isArray(H.time)) throw new Error("No hourly data");
    const zone = d.timezone || "Europe/Malta";
    ctx.state.w = { zone, hours: H.time.map((s, i) => ({ at: s * 1000, hour: hourOf(s * 1000, zone), temp: H.temperature_2m[i] ?? 0, rh: H.relative_humidity_2m[i] ?? 100, dew: H.dew_point_2m[i] ?? 0, wind: H.wind_speed_10m[i] ?? 0, rain: H.precipitation_probability[i] ?? 0 })),
      days: (d.daily?.time ?? []).map((_, i) => ({ rise: d.daily.sunrise[i] * 1000, set: d.daily.sunset[i] * 1000 })) };
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / 3600000) * 3600000; return Array.from({ length: 6 }, (_, i) => ({ at: next + i * 3600000 + 1000, state: {} })); },
  render(ctx) {
    const f = ctx.family, w = ctx.state.w, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
    const root = (...kids) => VStack({ ...UI.root, align: "leading", spacing: 0 }, kids);
    if (!w || !plan(ctx, w).all.length) { const empty = bars(Array(LAST - FIRST + 1).fill(0));
      return root(VStack({ align: "leading", spacing: 6, ...LEFT }, second("Paint day · " + PLACE, 15), t(f === "small" ? "Checking" : "Checking forecast", f === "small" ? 17 : 28, "bold", { color: UI.accent, accentable: true }), second("Painting window", 15)), Spacer({ minLength: 8 }), empty); }
    const p = plan(ctx, w), S = STATES[p.verdict], label = (p.tomorrow ? "Tomorrow" : "Today") + " · " + PLACE;
    const head = (font) => HStack({ spacing: 8, ...LEFT }, Icon(S.icon, { font: font >= 28 ? 28 : 20, style: "fill", color: S.color, label: S.word }), t(S.head, font, "bold", { color: S.color, accentable: true, minScale: 0.7 }));
    const n = p.now;
    const reading = (v, name, font = 15) => VStack({ align: "leading", spacing: 6 }, t(v, font, "semibold", { monospacedDigit: true }), second(name, 13));
    const gap = n.temp - n.dew, gapText = (gap >= 0 ? "+" : "") + Math.round(ctx.units.temperature === "fahrenheit" ? gap * 9 / 5 : gap) + "°";
    const readings = (font = 15) => HStack({ spacing: 12, ...LEFT }, reading(deg(n.temp, ctx), "Air", font), reading(Math.round(n.rh) + "%", "Humidity", font), reading(Math.round(n.wind) + " kn", "Wind", font), reading(Math.round(n.rain) + "%", "Rain", font), reading(gapText, "Dew gap", font));
    const strip = (size = 10) => VStack({ spacing: 4, maxWidth: "infinity" }, bars(p.all.map(h => (h.state === "good" ? 1 : h.state === "fair" ? 0.45 : 0)), size),
      HStack({ maxWidth: "infinity" }, second(hh(p.all[0].hour) + ":00", 13), Spacer(), second("12:00", 13), Spacer(), second(hh(p.all[p.all.length - 1].hour) + ":00", 13)));
    const again = round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: "topTrailing" });
    if (f === "small") return root(second(p.tomorrow ? "Tomorrow" : "Paint today", 15), Spacer({ minLength: 4 }), Icon(S.icon, { font: 28, style: "fill", color: S.color, label: S.word }), t(S.head, 17, "bold", { color: S.color, accentable: true, minScale: 0.8 }),
      Spacer({ minLength: 4 }), VStack({ align: "leading", spacing: 6 }, t(windowText(p).replace(":00", "").replace(":00", ""), 15, "semibold"), second(Math.round(n.wind) + " kn · " + Math.round(n.rh) + "% RH", 13)));
    if (f === "medium") return root(HStack({ align: "top", ...LEFT }, VStack({ align: "leading", spacing: 0 }, second(label, 15), Spacer({ height: 4 }), head(28), Spacer({ height: 8 }), t(windowText(p), 15, "semibold")), Spacer({ minLength: 0 }), again), Spacer({ minLength: 8 }), strip(12));
    const top = (withAgain = true) => VStack({ align: "leading", spacing: 8, ...LEFT }, HStack({ align: "top", ...LEFT }, VStack({ align: "leading", spacing: 4 }, second(label, 15), head(28)), Spacer({ minLength: 0 }), withAgain ? again : null), t(windowText(p), 17, "semibold"));
    // The whole work day; hours already gone are faded and sorted last.
    const gone = h => !p.tomorrow && h.hour < p.nowHour, rows = [...p.all.filter(h => !gone(h)), ...p.all.filter(gone)], nRows = rows.length;
    const row = (h, rowH) => { const s = STATES[h.state]; return HStack({ spacing: 8, height: rowH, maxWidth: "infinity", opacity: gone(h) ? 0.7 : 1 },
      t(hh(h.hour) + ":00", 15, "semibold", { monospacedDigit: true, width: 52, frameAlign: "leading" }),
      HStack({ spacing: 6, width: 110, frameAlign: "leading" }, Icon(s.icon, { font: 17, style: "fill", color: s.color, label: s.word }), t(s.word, 15, "regular", { color: s.color })),
      second(Math.round(h.rh) + "% · " + Math.round(h.wind) + " kn", 15, { monospacedDigit: true, maxWidth: "infinity", frameAlign: "trailing" })); };
    const list = (room, withAgain = false) => { const avail = room; const per = Math.max(1, Math.min(nRows, Math.floor((avail - 32) / 32))), rowH = (avail - 32) / per;
      const l = List({ id: "hours", spacing: 0 }, Header({ height: 32, padding: { trailing: withAgain ? 32 : 0 } }, t("Hour by hour", 15, "semibold", { maxWidth: "infinity", frameAlign: "leading", minScale: 0.8 })), rows.map(h => row(h, rowH)));
      return withAgain ? ZStack({ align: "topTrailing", ...FULL }, l, round("arrow-clockwise", "Refresh", "refresh", {}, { height: 32, frameAlign: "trailing" })) : l; };
    const H = ctx.height - 32;
    // The next work day, for the 2 largest sizes.
    const q = plan(ctx, w, 1), Q = STATES[q.verdict], dayName = formatOf(ctx.locale, { weekday: "long", timeZone: w.zone }).format(new Date(ctx.now + (p.tomorrow ? 2 : 1) * DAY));
    const next = () => q.all.length ? VStack({ align: "leading", spacing: 8, ...LEFT }, second(dayName, 15),
      HStack({ spacing: 6 }, Icon(Q.icon, { font: 17, style: "fill", color: Q.color, label: Q.word }), t(Q.head, 15, "semibold", { color: Q.color }), second(q.win ? "· " + windowText(q) : "", 15)), bars(q.all.map(h => (h.state === "good" ? 1 : h.state === "fair" ? 0.45 : 0)), 8)) : null;
    if (f === "large") return root(top(), Spacer({ height: 12 }), strip(), Spacer({ height: 12 }), list(H - 86 - 12 - 30 - 12));
    if (f === "extraLarge") return root(top(), Spacer({ height: 16 }), readings(), Spacer({ height: 16 }), strip(), Spacer({ height: 16 }), next(), Spacer({ height: 12 }), list(H - 86 - 16 - 40 - 16 - 30 - 16 - 64 - 12));
    // extraWide: 2 columns of equal width
    const colW = (ctx.width - 40 - 32) / 2;
    return HStack({ ...UI.root, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" }, top(false), Spacer({ height: 16 }), readings(), Spacer({ height: 16 }), strip(), Spacer({ minLength: 16 }), next()),
      VStack({ spacing: 0, width: colW, maxHeight: "infinity" }, list(H, true)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const w = ctx.state.w; if (!w) return VStack({ spacing: 0 }, Icon("paint-roller", { font: 20, label: "Paint" }), Text("–", { font: 15 })); const p = plan(ctx, w); return VStack({ spacing: 0 }, Icon(STATES[p.verdict].icon, { font: 20, style: "fill", label: STATES[p.verdict].word }), Text(p.win ? hh(p.win.from) + "–" + hh(p.win.to + 1) : "None", { font: 13, lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const w = ctx.state.w, p = w ? plan(ctx, w) : null;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(p?.tomorrow ? "Paint tomorrow" : "Paint today", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(p ? STATES[p.verdict].head : "Loading", { font: 15, lineLimit: 1, minScale: 0.6 }), Text(p ? windowText(p) : PLACE, { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const w = ctx.state.w; if (!w) return Text("Paint day"); const p = plan(ctx, w); return Text("Paint: " + STATES[p.verdict].word + (p.win ? " " + hh(p.win.from) + "–" + hh(p.win.to + 1) : "")); },
  },
};
