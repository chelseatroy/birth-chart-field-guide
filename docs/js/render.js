// Draws the field guide for one computed chart.
import { signOf, norm, sep, risingWindow } from "./ephemeris.js";
import { SIGNS, PLANETS, PLANET_SIGN, HOUSES, HOUSE_TYPE, ANGLES, ATYPE, GLOSS, ORDER, NOT_PLANETS, TRAD_RULER, RISING_FIRST_IMPRESSION, MC_PUBLIC, DESC_PARTNER, IC_HOME } from "./content.js";
import { ord, headline, bigThree, planetSum, houseLine, aspectMeaning, balance, patterns, houseSystemNote, transits, transitText, phrases } from "./analysis.js";

const EL = { Fire: "var(--fire)", Earth: "var(--earth)", Air: "var(--air)", Water: "var(--water)" };
const T = "︎";
const NS = "http://www.w3.org/2000/svg";
const $ = (s) => document.querySelector(s);
// Planet glyph as HTML. Vertex points use letters ("Vx"), set in the mono font.
const gl = (n) => { const g = PLANETS[n].g; return g.length > 1 ? `<span class="glyph pt">${g}</span>` : `<span class="glyph">${g}${T}</span>`; };
const dm = (l) => { const d = ((l % 30) + 30) % 30; return `${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, "0")}′`; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function el(tag, attrs = {}, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

export function render(c, meta) {
  const P = c.planets, names = ORDER.filter((n) => P[n]);
  const known = c.timeKnown;
  const hOf = (n) => P[n].house;
  const posOf = (n) => n === "Ascendant" ? c.asc : n === "Midheaven" ? c.mc : P[n].lon;
  const aspects = c.aspects.map((a) => ({ ...a, text: aspectMeaning(a) }));

  /* ---------- hero ---------- */
  document.title = meta.name ? `${meta.name}'s Birth Chart` : "Birth Chart Field Guide";
  $("#headline").innerHTML = headline(c);
  const utc = c.date.toISOString().slice(11, 16);
  $("#birth").innerHTML = [meta.dateLabel, known ? `${meta.timeLabel} ${meta.zone} (${utc} UTC)` : "Birth time unknown (using noon)", `${esc(meta.place)} · ${Math.abs(c.lat).toFixed(2)}°${c.lat >= 0 ? "N" : "S"} ${Math.abs(c.lon).toFixed(2)}°${c.lon >= 0 ? "E" : "W"}`, `Tropical zodiac · ${known ? c.houseSystem + " houses" : "no houses"}`].map((x) => `<span>${x}</span>`).join("");
  $("#big3").innerHTML = bigThree(c).map((b) => `<div class="b3"><span class="k">${b.k}</span><span class="v"><span class="glyph">${b.g}${T}</span>${b.v}</span><p>${b.p}</p></div>`).join("");

  /* ---------- wheel ---------- */
  const svg = $("#svg"); svg.innerHTML = "";
  const C = 320, R0 = 300, R1 = 262, R2 = 226, R3 = 150, RA = 140;
  const left = known ? c.asc : 0;
  const ang = (l) => Math.PI / 180 * (180 + (l - left));
  const pt = (r, l) => [C + r * Math.cos(ang(l)), C - r * Math.sin(ang(l))];
  const arcPath = (r1, r2, a, b) => { const [x1, y1] = pt(r2, a), [x2, y2] = pt(r2, b), [x3, y3] = pt(r1, b), [x4, y4] = pt(r1, a); const lg = norm(b - a) > 180 ? 1 : 0; return `M${x1},${y1} A${r2},${r2} 0 ${lg} 0 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 ${lg} 1 ${x4},${y4}Z`; };
  let selected = null;
  const select = (node, fn) => { if (selected) selected.classList.remove("sel"); selected = node; if (node) node.classList.add("sel"); fn(); };
  const clickable = (g, fn, label) => { g.classList.add("hot"); g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", label);
    g.addEventListener("click", () => select(g, fn)); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(g, fn); } }); };

  el("circle", { cx: C, cy: C, r: R0, fill: "var(--wheel-ring)", stroke: "var(--rule)" }, svg);
  el("circle", { cx: C, cy: C, r: R2, fill: "var(--wheel-bg)", stroke: "var(--rule)" }, svg);
  SIGNS.forEach((s, i) => { const g = el("g", {}, svg);
    el("path", { d: arcPath(R1, R0, i * 30, i * 30 + 30), class: "hit", fill: "var(--wheel-ring)", stroke: "var(--rule)" }, g);
    const [x, y] = pt((R0 + R1) / 2, i * 30 + 15);
    const t = el("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 22, class: "glyph", style: `fill:${EL[s.el]}` }, g); t.textContent = s.g + T;
    clickable(g, () => showSign(i), s.name); });
  el("circle", { cx: C, cy: C, r: R1, fill: "none", stroke: "var(--rule)" }, svg);
  if (known) {
    c.cusps.forEach((cu, i) => { const next = c.cusps[(i + 1) % 12]; const g = el("g", {}, svg);
      el("path", { d: arcPath(R2, R1, cu, next), class: "hit", fill: "var(--wheel-bg)", stroke: "none" }, g);
      const mid = cu + norm(next - cu) / 2; const [x, y] = pt((R1 + R2) / 2, mid);
      const t = el("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 13, "font-family": "var(--f-mono)", style: "fill:var(--muted)" }, g); t.textContent = i + 1;
      clickable(g, () => showHouse(i), "House " + (i + 1)); });
    c.cusps.forEach((cu, i) => { const angular = i % 3 === 0; const [x1, y1] = pt(angular ? R0 + 8 : R1, cu), [x2, y2] = pt(R3, cu);
      el("line", { x1, y1, x2, y2, stroke: angular ? "var(--ink)" : "var(--rule)", "stroke-width": angular ? 2 : 1 }, svg); });
  } else {
    for (let i = 0; i < 12; i++) { const [x1, y1] = pt(R1, i * 30), [x2, y2] = pt(R3, i * 30); el("line", { x1, y1, x2, y2, stroke: "var(--rule)" }, svg); }
  }
  el("circle", { cx: C, cy: C, r: R3, fill: "var(--wheel-bg)", stroke: "var(--rule)" }, svg);
  if (known) [["Ascendant", c.asc], ["Descendant", norm(c.asc + 180)], ["Midheaven", c.mc], ["IC", norm(c.mc + 180)]].forEach(([n, l]) => {
    const g = el("g", {}, svg); const [lx, ly] = pt(R2 - 20, l);
    el("circle", { cx: lx, cy: ly, r: 13, class: "hit", fill: "var(--wheel-bg)", stroke: "var(--ink)", "stroke-width": 1.5 }, g);
    const t = el("text", { x: lx, y: ly, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 10, "font-weight": 700, "font-family": "var(--f-mono)" }, g); t.textContent = ANGLES[n].g;
    clickable(g, () => showAngle(n), n); });
  const aspG = el("g", {}, svg), aspEls = [];
  aspects.forEach((a, i) => { const t = ATYPE[a.type]; if (a.type === "Conjunction") return;
    const [x1, y1] = pt(RA, posOf(a.a)), [x2, y2] = pt(RA, posOf(a.b));
    const ln = el("line", { x1, y1, x2, y2, stroke: t.c, "stroke-width": a.orb < 2 ? 2.6 : 1.6, opacity: Math.max(.35, 1 - a.orb / 8), class: "aspline", "stroke-dasharray": t.cls === "hard" ? "" : "6 4", "data-cls": t.cls, "data-i": i }, aspG);
    ln.setAttribute("tabindex", "0"); ln.setAttribute("aria-label", `${a.a} ${a.type} ${a.b}`);
    ln.addEventListener("click", () => select(ln, () => showAspect(i)));
    ln.addEventListener("keydown", (e) => { if (e.key === "Enter") select(ln, () => showAspect(i)); }); aspEls.push(ln); });
  aspects.forEach((a, i) => { if (a.type !== "Conjunction") return; const l1 = posOf(a.a), l2 = posOf(a.b);
    let s = Math.min(l1, l2), e = Math.max(l1, l2); if (e - s > 180) [s, e] = [e, s + 360];
    const p = el("path", { d: arcPath(R3 - 6, R3, s - 1, e + 1), fill: "var(--conj)", opacity: .55, class: "aspline", "data-cls": "conj", "data-i": i }, aspG);
    p.setAttribute("aria-label", `${a.a} ${a.type} ${a.b}`);
    p.addEventListener("click", () => select(p, () => showAspect(i))); aspEls.push(p); });
  const disp = names.map((n) => ({ n, l: P[n].lon, d: P[n].lon })).sort((a, b) => a.l - b.l);
  for (let k = 0; k < 40; k++) for (let i = 0; i < disp.length; i++) { const a = disp[i], b = disp[(i + 1) % disp.length]; const gap = norm(b.d - a.d); if (gap < 9) { const push = (9 - gap) / 2; a.d -= push; b.d += push; } }
  disp.forEach((p) => { const g = el("g", {}, svg); const R = (R2 + R3) / 2 + 6;
    const [tx, ty] = pt(R2, p.l), [tx2, ty2] = pt(R2 - 8, p.l); el("line", { x1: tx, y1: ty, x2: tx2, y2: ty2, stroke: "var(--ink)", "stroke-width": 1.5 }, svg);
    const [ix, iy] = pt(R3 + 2, p.l); el("circle", { cx: ix, cy: iy, r: 2.5, fill: "var(--ink)" }, svg);
    const [x, y] = pt(R, p.d);
    el("circle", { cx: x, cy: y, r: 17, class: "hit", fill: "var(--wheel-bg)", stroke: "var(--rule)" }, g);
    const gl = PLANETS[p.n].g, word = gl.length > 1;
    const t = el("text", word ? { x, y: y - 1, "text-anchor": "middle", "dominant-baseline": "central", "font-size": gl.length > 2 ? 10 : 12, "font-weight": 700, "font-family": "var(--f-mono)" } : { x, y: y - 2, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 20, class: "glyph" }, g); t.textContent = word ? gl : gl + T;
    const [dx, dy] = pt(R - 29, p.d);
    const t2 = el("text", { x: dx, y: dy, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 10, "font-family": "var(--f-mono)", style: "fill:var(--ink-2)" }, g);
    t2.textContent = Math.floor(p.l % 30) + "°" + (P[p.n].retro && p.n !== "North Node" ? "R" : "");
    clickable(g, () => showPlanet(p.n), p.n); });
  const cap = el("text", { x: C, y: C - 6, "text-anchor": "middle", "font-size": 12, "font-family": "var(--f-mono)", style: "fill:var(--muted)" }, svg); cap.textContent = "tap a line";
  const cap2 = el("text", { x: C, y: C + 10, "text-anchor": "middle", "font-size": 12, "font-family": "var(--f-mono)", style: "fill:var(--muted)" }, svg); cap2.textContent = "to see an aspect";
  document.querySelectorAll(".chip").forEach((b) => { b.onclick = () => {
    document.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", x === b));
    const f = b.dataset.f; aspEls.forEach((e) => { e.style.display = (f === "all" || e.dataset.cls === f) ? "" : "none"; }); }; });
  if (!known) $("#wheel-lede").textContent = "This is a map of the sky on the day you were born, flattened into a circle. Without a birth time we can't place the horizon, so the wheel starts at 0° Aries on the left and there are no houses. Tap a planet, a sign, or one of the lines in the middle, and the panel explains it.";

  /* ---------- explainer ---------- */
  const ex = $("#ex");
  const panel = (tag, title, blocks, hint) => { ex.innerHTML = `<span class="tag">${tag}</span><div class="big">${title}</div>` + blocks.map(([k, v, y]) => `<div class="block ${y ? "yours" : ""}"><span class="k">${k}</span><p>${v}</p></div>`).join("") + (hint ? `<p class="hint">${hint}</p>` : ""); };
  const intro = () => panel("How to read this", "Start here", [
    ["Outer ring", "The 12 <b>signs</b>, colored by element: <span style=\"color:var(--fire)\">fire</span>, <span style=\"color:var(--earth)\">earth</span>, <span style=\"color:var(--air)\">air</span>, <span style=\"color:var(--water)\">water</span>."],
    known ? ["Numbered ring", "The 12 <b>houses</b>. House 1 starts at the left (AC), and they count counter-clockwise."] : ["Inner ring", "Normally the 12 <b>houses</b> go here. They need a birth time, so this chart skips them."],
    ["Symbols", "Your <b>planets</b>, with their degree in their sign. \"R\" means retrograde. A small tick shows each planet's exact spot."],
    ["Lines in the middle", "<b>Aspects</b>. <span style=\"color:var(--soft)\">Teal dashed</span> = easy (trine, sextile). <span style=\"color:var(--hard)\">Red solid</span> = tense (square, opposition). <span style=\"color:var(--conj)\">Purple arcs</span> = conjunctions. Thicker and darker = tighter orb."],
    ...(known ? [["AC · MC · DC · IC", "The four <b>angles</b>: eastern horizon, top of the sky, western horizon, bottom of the sky."]] : [])], "Tap anything on the wheel. Rows in the aspect table below open here too.");
  function showPlanet(n) { const p = P[n], info = PLANETS[n], si = signOf(p.lon), s = SIGNS[si];
    panel("Planet", `${gl(n)} ${n} in ${s.name}`, [
      ["What is " + (["North Node", "Vertex", "Anti-Vertex", "Sun", "Moon"].includes(n) ? "the " + n : n) + "?", info.what],
      [`In ${s.name} ${s.g}${T}`, PLANET_SIGN[n][si]],
      ...(known ? [[`In the ${ord(p.house)} house`, houseLine(c, n)]] : []),
      ["Put together, for you", planetSum(c, n), true]], `<span class="mono">${dm(p.lon)} ${s.name}${p.retro && n !== "North Node" ? " · retrograde" : ""}</span>`); }
  function showSign(i) { const s = SIGNS[i]; const here = names.filter((n) => signOf(P[n].lon) === i);
    panel("Sign", `<span class="glyph" style="color:${EL[s.el]}">${s.g}${T}</span> ${s.name}`, [
      ["What it's like", s.desc], ["Element · mode · ruler", `${s.el} · ${s.mode} · ruled by ${s.ruler}`],
      ["In your chart", here.length ? `You have ${here.join(", ")} here.` : `No planets here${known ? ", but this sign still colors whichever house it covers" : ""}.`, true]]); }
  function showHouse(i) { const h = HOUSES[i]; const here = names.filter((n) => hOf(n) === i + 1); const cs = SIGNS[signOf(c.cusps[i])];
    panel("House", `${ord(i + 1)} house: ${h.name}`, [["What it covers", h.desc], ["Type", HOUSE_TYPE[h.type]],
      ["In your chart", `Starts in ${cs.name} ${cs.g}${T}. ` + (here.length ? `Planets here: <b>${here.join(", ")}</b>.` : `It's empty. To read an empty house, look at its sign's ruler (${TRAD_RULER[signOf(c.cusps[i])]}) and where that planet sits: your ${TRAD_RULER[signOf(c.cusps[i])]} is in the ${ord(P[TRAD_RULER[signOf(c.cusps[i])]].house)} house.`), true]]); }
  const angleYours = (n) => { const lon = { Ascendant: c.asc, Midheaven: c.mc, Descendant: norm(c.asc + 180), IC: norm(c.mc + 180) }[n]; const s = signOf(lon);
    const near = names.filter((x) => !NOT_PLANETS.includes(x) && sep(P[x].lon, lon) <= 5);
    const base = { Ascendant: `${SIGNS[s].name} rising at ${Math.floor(lon % 30)}°. ${RISING_FIRST_IMPRESSION[s]}`, Midheaven: `${SIGNS[s].name} Midheaven at ${Math.floor(lon % 30)}°. ${MC_PUBLIC[s]}`, Descendant: `${SIGNS[s].name} Descendant. ${DESC_PARTNER[s]}`, IC: `${SIGNS[s].name} IC. ${IC_HOME[s]}` }[n];
    return { lon, text: base + (near.length ? ` Your ${near.join(" and ")} ${near.length > 1 ? "sit" : "sits"} right on it, which makes this angle extra loud.` : "") }; };
  function showAngle(n) { const y = angleYours(n); panel("Angle", `${ANGLES[n].g} · ${n}`, [["What it is", ANGLES[n].what], ["Yours", y.text, true]], `<span class="mono">${dm(y.lon)} ${SIGNS[signOf(y.lon)].name}</span>`); }
  function showAspect(i) { const a = aspects[i], t = ATYPE[a.type];
    panel(`Aspect · ${t.feel}`, `${a.a} <span class="glyph" style="color:${t.c}">${t.g}${T}</span> ${a.b}`, [
      [`What a ${a.type.toLowerCase()} is`, `Two planets about ${t.deg}° apart. ${t.short}`],
      ["Orb", `${a.orb.toFixed(2)}° off exact. ${a.orb < 1 ? "Basically exact, so this is a loud one." : a.orb < 3 ? "Tight, so this one is strong." : a.orb < 5 ? "A moderate one." : "Loose, so it's in the background."}`],
      ["For you", a.text, true]]); }
  intro();

  /* ---------- grammar sentence ---------- */
  const mS = SIGNS[signOf(P.Moon.lon)];
  const moonSun = aspects.find((a) => (a.a === "Sun" && a.b === "Moon") || (a.a === "Moon" && a.b === "Sun"));
  const moonAsp = moonSun || aspects.find((a) => a.a === "Moon" || a.b === "Moon");
  const mOther = moonAsp ? (moonAsp.a === "Moon" ? moonAsp.b : moonAsp.a) : null;
  const typeGloss = { Conjunction: "fused with", Sextile: "friendly with", Square: "in friction with", Trine: "flowing with", Opposition: "pulling against" };
  $("#sentence").innerHTML = `Your <b>Moon</b> <span class="s">(feelings)</span> is in <b>${mS.name}</b> <span class="s">(${mS.desc.split(". ")[1].replace(/\.$/, "").toLowerCase()})</span>` +
    (known ? ` in the <b>${ord(P.Moon.house)} house</b> <span class="s">(${HOUSES[P.Moon.house - 1].theme})</span>` : "") +
    (moonAsp ? `, and it's <b>${moonAsp.type.toLowerCase()}</b> <span class="s">(${typeGloss[moonAsp.type]})</span> your <b>${mOther}</b> <span class="s">(${PLANETS[mOther] ? PLANETS[mOther].short : "an angle"})</span>` : "") + ".";

  /* ---------- planet rows ---------- */
  const plist = $("#plist"); plist.innerHTML = "";
  names.forEach((n) => { const info = PLANETS[n], p = P[n], si = signOf(p.lon), s = SIGNS[si];
    if (info.tier) { const t = document.createElement("div"); t.className = "tier"; t.textContent = info.tier; plist.appendChild(t); }
    const d = document.createElement("div"); d.className = "prow";
    d.innerHTML = `<div class="who">${gl(n)}${n}<span class="mono" style="font-size:.78rem;color:var(--muted);font-weight:400">${dm(p.lon)} ${s.name}${p.retro && n !== "North Node" ? " R" : ""}</span></div>
      <div${known ? "" : ' style="grid-column:span 1"'}><span class="k">The planet</span><p class="t">${info.what}</p></div>
      <div${known ? "" : ' style="grid-column:span 2"'}><span class="k">The sign · <span style="color:${EL[s.el]}">${s.name}</span></span><p class="t">${PLANET_SIGN[n][si]}</p></div>
      ${known ? `<div><span class="k">The house · ${ord(p.house)}</span><p class="t">${houseLine(c, n)}</p></div>` : ""}
      <div class="sum"><span class="k">Put together</span><p>${planetSum(c, n)}</p></div>`; plist.appendChild(d); });
  if (known) { const t = document.createElement("div"); t.className = "tier"; t.textContent = "The angles: points on the wheel, not planets"; plist.appendChild(t);
    ["Ascendant", "Midheaven"].forEach((n) => { const y = angleYours(n), s = SIGNS[signOf(y.lon)]; const d = document.createElement("div"); d.className = "prow";
      d.innerHTML = `<div class="who"><span class="mono" style="font-size:1.4rem;color:var(--accent)">${ANGLES[n].g}</span>${n}<span class="mono" style="font-size:.78rem;color:var(--muted);font-weight:400">${dm(y.lon)} ${s.name}</span></div>
        <div style="grid-column:span 3"><span class="k">What it is</span><p class="t">${ANGLES[n].what}</p></div>
        <div class="sum"><span class="k">Yours</span><p>${y.text}</p></div>`; plist.appendChild(d); }); }

  /* ---------- signs + balance ---------- */
  const sg = $("#signgrid"); sg.innerHTML = "";
  SIGNS.forEach((s, i) => { const here = names.filter((n) => signOf(P[n].lon) === i);
    const extra = known ? [signOf(c.asc) === i ? "Ascendant" : null, signOf(c.mc) === i ? "Midheaven" : null].filter(Boolean) : [];
    const all = here.concat(extra);
    const d = document.createElement("div"); d.className = "sign"; d.style.setProperty("--el", EL[s.el]);
    d.innerHTML = `<div class="n"><span class="glyph">${s.g}${T}</span>${s.name}</div><div class="m">${s.el} · ${s.mode} · ${s.ruler}</div><p>${s.desc}</p>${all.length ? `<div class="has">Yours: ${all.join(", ")}</div>` : ""}`; sg.appendChild(d); });
  const bal = balance(c);
  const bar = (k, arr, col) => `<div class="bar"><span>${k}</span><div class="track"><div class="fill" style="width:${(arr || []).length * 10}%;background:${col}"></div></div><span class="who">${(arr || []).length} · ${(arr || []).join(", ") || "none"}</span></div>`;
  $("#balance").innerHTML = `<div class="bal"><h3>Your elements</h3>${["Fire", "Earth", "Air", "Water"].map((k) => bar(k, bal.els[k], EL[k])).join("")}<p>${bal.elText}</p></div>
    <div class="bal"><h3>Your modes</h3>${["Cardinal", "Fixed", "Mutable"].map((k) => bar(k, bal.mods[k], "var(--accent)")).join("")}<p>${bal.modText}</p></div>`;

  /* ---------- houses ---------- */
  const hg = $("#hgrid"); hg.innerHTML = "";
  if (known) HOUSES.forEach((h, i) => { const here = names.filter((n) => hOf(n) === i + 1); const cs = SIGNS[signOf(c.cusps[i])];
    const d = document.createElement("div"); d.className = "house" + (here.length ? " full" : "");
    d.innerHTML = `<div class="num">${i + 1}</div><div class="n">${h.name}</div><p>${h.desc}</p><div class="ang">${h.type} · starts in ${cs.name}</div><div class="occ">${here.length ? `<b>${here.map((n) => `${gl(n)} ${n}`).join(", ")}</b>` : `<span style="color:var(--muted)">Empty</span>`}</div>`; hg.appendChild(d); });
  else HOUSES.forEach((h, i) => { const d = document.createElement("div"); d.className = "house"; d.innerHTML = `<div class="num">${i + 1}</div><div class="n">${h.name}</div><p>${h.desc}</p>`; hg.appendChild(d); });
  $("#hcaveat").innerHTML = known ? houseSystemNote(c) : "<b>Your houses need a birth time.</b> The houses depend on which part of the sky was rising at the exact minute you were born, and that changes every few minutes. If you can find your time (a birth certificate, a baby book, a parent's memory), come back and add it.";

  /* ---------- aspect types ---------- */
  const at = $("#atypes"); at.innerHTML = "";
  Object.entries(ATYPE).forEach(([n, t]) => { const d = document.createElement("div"); d.className = "atype";
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 120 120");
    el("circle", { cx: 60, cy: 60, r: 46, fill: "none", stroke: "var(--rule)", "stroke-width": 2 }, s);
    const a1 = Math.PI * (150 / 180), a2 = a1 - t.deg * Math.PI / 180;
    const p1 = [60 + 46 * Math.cos(a1), 60 - 46 * Math.sin(a1)], p2 = [60 + 46 * Math.cos(a2), 60 - 46 * Math.sin(a2)];
    if (t.deg > 0) { el("line", { x1: 60, y1: 60, x2: p1[0], y2: p1[1], stroke: "var(--muted)", "stroke-width": 1 }, s); el("line", { x1: 60, y1: 60, x2: p2[0], y2: p2[1], stroke: "var(--muted)", "stroke-width": 1 }, s);
      el("line", { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: t.c, "stroke-width": 3, "stroke-dasharray": t.cls === "hard" ? "" : "6 4" }, s); }
    el("circle", { cx: p1[0], cy: p1[1], r: 7, fill: t.c }, s); el("circle", { cx: p2[0] + (t.deg ? 0 : 9), cy: p2[1] + (t.deg ? 0 : 5), r: 7, fill: t.c, opacity: t.deg ? 1 : .7 }, s);
    const lab = el("text", { x: 60, y: 64, "text-anchor": "middle", "font-size": 13, "font-family": "var(--f-mono)", style: "fill:var(--ink)" }, s); lab.textContent = t.deg + "°";
    const mine = aspects.filter((a) => a.type === n).length;
    d.innerHTML = `<div class="n">${n}<span class="glyph" style="color:${t.c};font-size:1.2rem">${t.g}${T}</span></div>`; d.appendChild(s);
    d.insertAdjacentHTML("beforeend", `<span class="pill" style="color:${t.c}">${t.feel} · ${t.deg}° · ${["1", "1/6", "1/4", "1/3", "1/2"][[0, 60, 90, 120, 180].indexOf(t.deg)]} circle</span><p>${t.short}</p><p><b>You have ${mine}.</b></p>`); at.appendChild(d); });

  /* ---------- orb demo (uses your tightest non-conjunction aspect) ---------- */
  const notPl = ["Ascendant", "Midheaven", ...NOT_PLANETS];
  const demo = aspects.find((a) => a.type !== "Conjunction" && !notPl.includes(a.a) && !notPl.includes(a.b)) || null;
  const s = $("#orbsvg"); s.innerHTML = "";
  if (demo) {
    const t = ATYPE[demo.type], allow = { Sextile: 4, Square: 7, Trine: 7, Opposition: 8 }[demo.type];
    const cx = 150, cy = 200, r = 170; const Pp = (deg, rr = r) => [cx + rr * Math.cos(deg * Math.PI / 180), cy - rr * Math.sin(deg * Math.PI / 180)];
    const base = demo.type === "Opposition" ? 0 : 30, exact = base + t.deg, actual = base + demo.angle;
    const w1 = Pp(exact - allow), w2 = Pp(exact + allow);
    el("path", { d: `M${cx},${cy} L${w1[0]},${w1[1]} A${r},${r} 0 0 0 ${w2[0]},${w2[1]} Z`, fill: t.c, opacity: .18 }, s);
    el("path", { d: `M${Pp(0)[0]},${Pp(0)[1]} A${r},${r} 0 0 0 ${Pp(180)[0]},${Pp(180)[1]}`, fill: "none", stroke: "var(--rule)", "stroke-width": 2 }, s);
    const e1 = Pp(exact); el("line", { x1: cx, y1: cy, x2: e1[0], y2: e1[1], stroke: t.c, "stroke-width": 1.5, "stroke-dasharray": "4 4" }, s);
    const b = Pp(base); el("line", { x1: cx, y1: cy, x2: b[0], y2: b[1], stroke: "var(--muted)" }, s);
    const m = Pp(actual); el("line", { x1: cx, y1: cy, x2: m[0], y2: m[1], stroke: "var(--ink)", "stroke-width": 2 }, s);
    for (const [pp, n] of [[b, demo.b], [m, demo.a]]) { el("circle", { cx: pp[0], cy: pp[1], r: 12, fill: "var(--paper)", stroke: "var(--ink)" }, s);
      const tt = el("text", { x: pp[0], y: pp[1], "text-anchor": "middle", "dominant-baseline": "central", "font-size": 14, class: "glyph" }, s); tt.textContent = PLANETS[n].g + T; }
    const tt = el("text", { x: cx, y: cy - 14, "text-anchor": "middle", "font-size": 11, "font-family": "var(--f-mono)" }, s); tt.textContent = `${demo.angle.toFixed(1)}° apart → ${demo.orb.toFixed(1)}° orb`;
    const lt = Pp(exact, r - 40); const t3 = el("text", { x: lt[0], y: lt[1] - 8, "text-anchor": "middle", "font-size": 11, "font-family": "var(--f-mono)", style: `fill:${t.c}` }, s); t3.textContent = `±${allow}° window`;
    const sa = SIGNS[signOf(P[demo.a].lon)].name, sb = SIGNS[signOf(P[demo.b].lon)].name;
    $("#orbexample").innerHTML = `Example from your chart: your <b>${demo.a}</b> is at ${Math.floor(P[demo.a].lon % 30)}° ${sa} and your <b>${demo.b}</b> is at ${Math.floor(P[demo.b].lon % 30)}° ${sb}. That's ${demo.angle.toFixed(1)}° apart. A ${demo.type.toLowerCase()} is ${t.deg}°, so this one has an <b>orb of ${demo.orb.toFixed(1)}°</b>. ${demo.orb < 1 ? "Basically exact, so it's a loud one." : demo.orb < 3 ? "Tight, so it counts as a strong one." : "Moderate, so it's there but not shouting."}`;
  }

  /* ---------- aspect table ---------- */
  $("#acount").textContent = `All ${aspects.length} aspects in your chart, tightest first`;
  const tb = $("#atable"); tb.innerHTML = "";
  aspects.forEach((a, i) => { const t = ATYPE[a.type]; const tr = document.createElement("tr");
    tr.innerHTML = `<td><b>${a.a}</b> – <b>${a.b}</b></td><td><span class="pill" style="color:${t.c}"><span class="glyph">${t.g}${T}</span>${a.type}</span></td>
      <td><div class="orbbar"><span class="tr"><i style="width:${Math.max(4, 100 - a.orb / 8 * 100)}%;background:${t.c}"></i></span><span class="mono">${a.orb.toFixed(2)}°</span></div></td><td>${a.text}</td>`;
    tr.addEventListener("click", () => { const node = aspEls.find((e) => +e.dataset.i === i); select(node || null, () => showAspect(i)); $("#wheel").scrollIntoView({ behavior: "smooth" }); });
    tb.appendChild(tr); });

  /* ---------- patterns, transits, phrases, glossary ---------- */
  const pats = patterns(c);
  $("#pats").innerHTML = pats.map((p) => `<div class="pat"><span class="lvl">${p[0]}</span><h3>${p[1]}</h3><p>${p[2]}</p></div>`).join("");
  const tr = transits(c); const tt = transitText(tr);
  $("#now").innerHTML = `<div class="eyebrow" style="color:var(--accent)">Happening right now · ${tr.monthLabel}</div><h3>${tt.title}</h3>${tt.paras.map((p) => `<p>${p}</p>`).join("")}${tr.milestones.length ? `<p>${tr.milestones.join(" ")}</p>` : ""}`;
  const ph = phrases(c, pats, tr);
  $("#phrases").innerHTML = ph.map((p, i) => `<div class="phrase"><q>${p[0]}</q><button class="copy" data-i="${i}">Copy</button><span class="why">${p[1]}</span></div>`).join("");
  document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", () => { const txt = ph[b.dataset.i][0];
    navigator.clipboard.writeText(txt).then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1400); }).catch(() => { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }); }));
  $("#gloss").innerHTML = GLOSS.map((g) => `<div><b>${g[0]}.</b> ${g[1]}</div>`).join("");

  /* ---------- birth-time caveat ---------- */
  if (known) {
    const w = risingWindow(c.date, c.lat, c.lon);
    const clock = (mins) => { const d = new Date(c.date.getTime() + mins * 60000); return d.toLocaleTimeString("en-US", { timeZone: meta.tz, hour: "numeric", minute: "2-digit" }); };
    const bits = [];
    if (w.before) bits.push(`if you were actually born before about ${clock(-w.before.minutes)}, you'd be <b>${SIGNS[w.before.sign].name}</b> rising`);
    if (w.after) bits.push(`after about ${clock(w.after.minutes)}, you'd be <b>${SIGNS[w.after.sign].name}</b> rising`);
    const tight = Math.min(w.before ? w.before.minutes : 999, w.after ? w.after.minutes : 999);
    $("#tcaveat").innerHTML = `<b>About your birth time:</b> the Rising sign moves about 1° every 4 minutes. ${bits.length ? cap1(bits.join("; ")) + "." : ""} ${tight < 20 ? "That's close, so it's worth double-checking your birth certificate." : "You have some wiggle room, so a rounded birth time is probably fine."}`;
  } else {
    $("#tcaveat").innerHTML = `<b>About your birth time:</b> without it, this chart uses noon. The Moon moves about 13° a day, so ${meta.moonRange && meta.moonRange[0] !== meta.moonRange[1] ? `on your birthday it changed signs, from <b>${SIGNS[meta.moonRange[0]].name}</b> to <b>${SIGNS[meta.moonRange[1]].name}</b>. Your Moon sign could be either one.` : `it stayed in <b>${SIGNS[signOf(P.Moon.lon)].name}</b> all day, so your Moon sign is solid.`} Everything else (except the exact degrees) holds regardless.`;
  }
  $("#footer").textContent = `Positions computed in your browser with Astronomy Engine (accurate to well under a tenth of a degree) for ${c.date.toISOString().replace("T", " ").slice(0, 16)} UTC at ${c.lat.toFixed(4)}°, ${c.lon.toFixed(4)}°. Tropical zodiac, ${known ? c.houseSystem + " houses, " : ""}true lunar node. Interpretations are the standard Western-astrology meanings, written in plain English. For fun, not for decisions.`;
}
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
