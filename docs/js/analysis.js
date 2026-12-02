// Turns a computed chart into readable findings: headline, sums, patterns, transits, phrases.
import { signOf, sep, norm, nowPositions, returns, ASPECT_DEFS } from "./ephemeris.js";
import { SIGNS, PLANETS, PLANET_SIGN, HOUSES, ATYPE, ANGLE_NOUN, DIGNITY, DIGNITY_WORD, MOON_PHASES, TRAD_RULER, MODERN_RULER, ORDER, NOT_PLANETS, PERSONAL, OUTER, RISING_FIRST_IMPRESSION, cap } from "./content.js";

export const ord = (n) => n + (["th", "st", "nd", "rd"][((n % 100) - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
export const sName = (lon) => SIGNS[signOf(lon)].name;
export const an = (w) => (/^[AEIOU]/.test(w) ? "an " : "a ") + w;
export const the = (n) => (n === "Sun" || n === "Moon" ? "the " + n : n);
const list = (a) => a.length < 2 ? a.join("") : a.length === 2 ? `${a[0]} and ${a[1]}` : `${a.slice(0, -1).join(", ")}, and ${a[a.length - 1]}`;
const TEN = ORDER.slice(0, 10);

export function dignityOf(planet, lon) {
  const d = DIGNITY[planet]; if (!d) return null;
  const s = signOf(lon);
  for (const k of ["dom", "ex", "det", "fall"]) if (d[k].includes(s)) return k;
  return null;
}
const angleNear = (c, lon, orb = 5) => {
  if (!c.timeKnown) return null;
  const pts = { Ascendant: c.asc, Midheaven: c.mc, Descendant: norm(c.asc + 180), IC: norm(c.mc + 180) };
  for (const [k, v] of Object.entries(pts)) { const d = sep(lon, v); if (d <= orb) return { angle: k, orb: d }; }
  return null;
};

/* ---------- headline + big three ---------- */
export function headline(c) {
  const sun = sName(c.planets.Sun.lon), moon = sName(c.planets.Moon.lon);
  let parts = sun === moon ? [`Double ${sun}`] : [`${sun} Sun`, `${moon} Moon`];
  const rising = c.timeKnown ? `<em>${sName(c.asc)} rising</em>` : null;
  const sunAng = angleNear(c, c.planets.Sun.lon, 3);
  const flourish = sunAng ? ({ Midheaven: "a Sun parked at the top of the sky", Ascendant: "a Sun rising over the horizon", Descendant: "a Sun setting on the horizon", IC: "a Sun at the very bottom of the sky" })[sunAng.angle] : null;
  if (rising) parts.push(rising);
  if (flourish) return `${parts.join(", ")}, and ${flourish}.`;
  if (parts.length === 1) return `${parts[0]}.`;
  if (!rising) return `${parts.join(", ")}.`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}.`;
}
export function bigThree(c) {
  const sun = signOf(c.planets.Sun.lon), moon = signOf(c.planets.Moon.lon);
  const out = [
    { k: "Sun · who you are at the core", g: "☉", v: SIGNS[sun].name, p: SIGNS[sun].desc },
    { k: "Moon · what you need to feel okay", g: "☽", v: SIGNS[moon].name,
      p: sun === moon ? `Same sign as your Sun, so you are a "double ${SIGNS[sun].name}." What you want and what you need line up.` : PLANET_SIGN.Moon[moon].replace(/^In \w+, /, (m) => "") .replace(/^./, (x) => x.toUpperCase()) },
  ];
  if (c.timeKnown) { const a = signOf(c.asc); out.push({ k: "Rising · how people read you at first", g: SIGNS[a].g, v: SIGNS[a].name, p: `The sign coming up over the eastern horizon when you were born. ${RISING_FIRST_IMPRESSION[a]}` }); }
  else out.push({ k: "Rising · how people read you at first", g: "?", v: "Needs a birth time", p: "The Rising sign changes about every two hours, so it needs your birth time. Add one to see it, along with your houses." });
  return out;
}

/* ---------- per-planet sums ---------- */
export function planetSum(c, name) {
  const p = c.planets[name], s = signOf(p.lon), sign = SIGNS[s], info = PLANETS[name];
  const bits = [];
  if (name === "North Node") {
    const south = SIGNS[(s + 6) % 12].name;
    const sh = c.timeKnown ? ` in the ${ord(((p.house + 5) % 12) + 1)} house` : "";
    return `Your growth is ${c.timeKnown ? `in ${HOUSES[p.house - 1].theme}, ` : ""}approached the ${sign.name} way. Your South Node is in ${south}${sh}: that's the comfort zone you're meant to grow past, not abandon.`;
  }
  if (name === "Lilith") {
    bits.push(`Your Lilith works ${sign.style}${c.timeKnown ? `, and it's most raw around ${HOUSES[p.house - 1].theme}` : ""}.`);
    bits.push(`Lilith spends about nine months in each sign, so everyone born near you shares the sign.${c.timeKnown ? " The house is the personal part." : ""}`);
    const conj = c.aspects.find((a) => (a.a === name || a.b === name) && a.type === "Conjunction" && !["Ascendant", "Midheaven"].includes(a.a === name ? a.b : a.a));
    if (conj) { const other = conj.a === name ? conj.b : conj.a; bits.push(`It sits right on your ${other} (${conj.orb.toFixed(2)}°), so that part of you carries Lilith's defiant streak.`); }
    return bits.join(" ");
  }
  if (name === "Vertex" || name === "Anti-Vertex") {
    const vx = name === "Vertex", opp = c.planets[vx ? "Anti-Vertex" : "Vertex"];
    bits.push(vx ? `Turning points tend to arrive through ${HOUSES[p.house - 1].theme}, in ${an(sign.name)} way.` : `When life changes course, you lean on ${HOUSES[p.house - 1].theme}, and you handle it the ${sign.name} way.`);
    bits.push(`Its partner, the ${vx ? "Anti-Vertex" : "Vertex"}, sits directly opposite in ${sName(opp.lon)} in your ${ord(opp.house)} house.`);
    const on = ORDER.filter((n) => !NOT_PLANETS.includes(n) && sep(c.planets[n].lon, p.lon) <= 2);
    if (on.length) bits.push(`Your ${list(on)} ${on.length > 1 ? "sit" : "sits"} within 2° of it. Astrologers say that ties ${on.length > 1 ? "those planets" : "that planet"} to the fated encounters in your life.`);
    return bits.join(" ");
  }
  const generational = OUTER.includes(name);
  if (generational) bits.push(`The sign is your whole generation.${c.timeKnown ? ` The house is yours: ${HOUSES[p.house - 1].theme} is where this planet's energy plays out for you.` : ""}`);
  else bits.push(`Your ${name} works ${sign.style}${c.timeKnown ? `, and shows up most around ${HOUSES[p.house - 1].theme}` : ""}.`);
  const d = dignityOf(name, p.lon);
  if (d === "dom" || d === "ex") bits.push(`This planet is strong here (${DIGNITY_WORD[d].split(" (")[0]}).`);
  if (d === "det" || d === "fall") bits.push(`This planet is a bit uncomfortable here (${DIGNITY_WORD[d].split(" (")[0]}), which just means it gets the job done in a less obvious way.`);
  const ang = angleNear(c, p.lon, name === "Sun" || name === "Moon" ? 5 : 3);
  if (ang) bits.push(`It sits ${ang.orb.toFixed(2)}° from your ${ang.angle}, one of the four most powerful spots in a chart, so it's loud.`);
  if (p.retro && PERSONAL.includes(name)) bits.push(`It was retrograde when you were born, which astrologers read as this energy turned inward: more reflective, sometimes slower to show.`);
  const tight = c.aspects.find((a) => (a.a === name || a.b === name) && a.orb < 1 && !(OUTER.includes(a.a) && OUTER.includes(a.b)) && !(ang && [a.a, a.b].includes(ang.angle)));
  if (tight) { const other = tight.a === name ? tight.b : tight.a; bits.push(`Its tightest link is a nearly exact ${tight.type.toLowerCase()} to your ${other} (${tight.orb.toFixed(2)}°).`); }
  if (c.timeKnown) {
    const ruled = SIGNS.map((x, i) => i).filter((i) => TRAD_RULER[i] === name || MODERN_RULER[i] === name);
    if (ruled.includes(signOf(c.asc)) && TRAD_RULER[signOf(c.asc)] === name) bits.push(`It rules your Rising sign, which makes it your chart ruler. Pay extra attention to this one.`);
  }
  return bits.join(" ");
}
export function houseLine(c, name) {
  const h = c.planets[name].house; return `${PLANETS[name].where} ${HOUSES[h - 1].theme}.`;
}

/* ---------- aspects ---------- */
const nounOf = (n) => PLANETS[n] ? PLANETS[n].noun : ANGLE_NOUN[n];
export function aspectMeaning(asp) {
  const t = ATYPE[asp.type];
  const gen = (OUTER.includes(asp.a) && OUTER.includes(asp.b)) || ([asp.a, asp.b].every((x) => ["Jupiter", "Saturn", ...OUTER].includes(x)) && asp.a !== "Jupiter" && asp.b !== "Jupiter");
  let s = t.tmpl(nounOf(asp.a), nounOf(asp.b));
  if (asp.orb < 1) s = "Nearly exact, so this is a loud one. " + s;
  if (gen) s += " This is shared by almost everyone born within a few years of you, so it's barely personal.";
  else if ([asp.a, asp.b].includes("Jupiter") && [asp.a, asp.b].some((x) => ["Saturn", ...OUTER].includes(x))) s += " Mostly shared with people born within a few months of you.";
  return s;
}

/* ---------- balance ---------- */
export function balance(c) {
  const count = (key) => { const m = {}; TEN.forEach((n) => { const k = SIGNS[signOf(c.planets[n].lon)][key]; (m[k] = m[k] || []).push(n); }); return m; };
  const els = count("el"), mods = count("mode");
  const top = (m, keys) => keys.slice().sort((a, b) => (m[b] || []).length - (m[a] || []).length);
  const elKeys = ["Fire", "Earth", "Air", "Water"], modKeys = ["Cardinal", "Fixed", "Mutable"];
  const elWord = { Fire: "Fire (action, passion)", Earth: "Earth (practical, grounded)", Air: "Air (ideas, talk)", Water: "Water (feelings, intuition)" };
  const modWord = { Cardinal: "Cardinal (starters, initiators)", Fixed: "Fixed (steady, determined, stubborn)", Mutable: "Mutable (adaptable, good at pivoting)" };
  const et = top(els, elKeys), mt = top(mods, modKeys);
  const missing = elKeys.filter((k) => !(els[k] || []).length);
  const sunEl = SIGNS[signOf(c.planets.Sun.lon)].el, moonEl = SIGNS[signOf(c.planets.Moon.lon)].el;
  let elText = `Counting the ten planets, your strongest element is <b>${elWord[et[0]]}</b>, with ${(els[et[0]] || []).length}.`;
  if (missing.length) elText += ` You have no planets in ${list(missing)}. Astrologers read a missing element as something you seek out in other people, or have to learn on purpose.`;
  else elText += ` The weakest is ${et[3]}, with ${(els[et[3]] || []).length}.`;
  elText += ` But the Sun and Moon count the most, and yours are ${sunEl === moonEl ? `both ${sunEl}` : `${sunEl} and ${moonEl}`}.`;
  const genInTop = (mods[mt[0]] || []).filter((n) => OUTER.includes(n)).length;
  let modText = `Mostly <b>${modWord[mt[0]]}</b>${genInTop >= 2 ? `, though ${genInTop} of those are generational planets` : ""}.`;
  const coreMode = SIGNS[signOf(c.planets.Sun.lon)].mode;
  modText += ` Your Sun is ${coreMode}${c.timeKnown ? ` and your Ascendant is ${SIGNS[signOf(c.asc)].mode}` : ""}, which shape your personal style most.`;
  return { els, mods, elText, modText };
}

/* ---------- patterns ---------- */
export function patterns(c) {
  const out = [];
  const P = c.planets;
  const sunS = signOf(P.Sun.lon), moonS = signOf(P.Moon.lon);
  // Chart ruler
  if (c.timeKnown) {
    const ascS = signOf(c.asc), ruler = TRAD_RULER[ascS];
    const runs = [["Sun", sunS], ["Moon", moonS]].filter(([, s]) => TRAD_RULER[s] === ruler).map(([n]) => n);
    const rp = P[ruler];
    const where = `Your ${ruler} sits in ${sName(rp.lon)} in the ${ord(rp.house)} house, so ${HOUSES[rp.house - 1].theme} is a major theme of your life.`;
    if (runs.length === 2) out.push(["Big picture", `${cap(the(ruler))} runs the show`, `${cap(the(ruler))} rules your Rising sign <b>and</b> the signs of your Sun and Moon. One planet is in charge of all three of your big three. It's your <b>chart ruler</b> and the <b>dispositor</b> (the "landlord") of your Sun and Moon. ${where}`]);
    else out.push(["Big picture", `${cap(the(ruler))} is your chart ruler`, `The planet that rules your Rising sign (${SIGNS[ascS].name}) is ${the(ruler)}. That makes it your <b>chart ruler</b>, the planet astrologers check first to see what your life is "about." ${where}${runs.length ? ` It also rules your ${runs[0]} sign, which doubles its importance.` : ""}`]);
  }
  // Moon phase
  const ph = norm(P.Moon.lon - P.Sun.lon), phase = MOON_PHASES.find((m) => ph < m.max);
  const hrs = Math.round(ph / 12.2 * 24);
  out.push(["Big picture", `A ${phase.name} baby`, `Your Moon is ${ph.toFixed(1)}° ahead of your Sun${ph < 30 ? `, so you were born roughly ${hrs} hours after a New Moon` : ph > 165 && ph < 195 ? ", so you were born near a Full Moon" : ph > 330 ? ", almost a full lap, so you were born shortly before a New Moon" : ""}. The phase of the Moon at birth is a classic advanced topic. ${phase.read}`]);
  // Hemispheres
  if (c.timeKnown) {
    const above = TEN.filter((n) => P[n].house >= 7), below = TEN.filter((n) => P[n].house <= 6);
    const east = TEN.filter((n) => P[n].house >= 10 || P[n].house <= 3), west = TEN.filter((n) => P[n].house >= 4 && P[n].house <= 9);
    if (above.length >= 7) out.push(["Big picture", "Most of your planets are above the horizon", `The top half of the wheel (houses 7 to 12) holds ${above.length} of your 10 planets. Charts weighted to the top are read as outward-facing: a life lived publicly, through other people and the world.`]);
    else if (below.length >= 7) out.push(["Big picture", "Most of your planets are below the horizon", `The bottom half of the wheel (houses 1 to 6) holds ${below.length} of your 10 planets. Charts weighted to the bottom are read as private and self-built: you develop in your own space before you show the world.`]);
    if (east.length >= 7) out.push(["Big picture", "An eastern-heavy chart", `${east.length} of your planets are on the left (eastern) side of the wheel, near the Ascendant. Astrologers read this as self-directed: you make your own path rather than waiting on others.`]);
    else if (west.length >= 7) out.push(["Big picture", "A western-heavy chart", `${west.length} of your planets are on the right (western) side, near the Descendant. Astrologers read this as relationship-driven: other people shape your path a lot.`]);
  }
  // Sect
  if (c.timeKnown) {
    const day = P.Sun.house >= 7;
    out.push(["Advanced", `A ${day ? "day" : "night"} chart (sect)`, `Your Sun was ${day ? "above" : "below"} the horizon, so this is a <b>${day ? "day" : "night"} chart</b>. In traditional astrology, <b>sect</b> changes how the "difficult" planets behave. In a ${day ? "day" : "night"} chart, ${day ? "Saturn" : "Mars"} is better-behaved and ${day ? "Mars" : "Saturn"} is the more troublesome one. Your ${day ? "Mars" : "Saturn"} is in ${sName(P[day ? "Mars" : "Saturn"].lon)} in the ${ord(P[day ? "Mars" : "Saturn"].house)} house, so that's where to look for friction.`]);
  }
  // Dignity
  const dig = TEN.map((n) => [n, dignityOf(n, P[n].lon)]).filter(([, d]) => d);
  if (dig.length) out.push(["Advanced", "Strong and weak spots (dignity)", `Planets have signs where they work well and signs where they struggle. Yours: ${dig.map(([n, d]) => `<b>${n} in ${sName(P[n].lon)}</b>, ${DIGNITY_WORD[d]}`).join(". ")}. The rest are neutral.`]);
  // Stelliums
  const bySign = {}; TEN.forEach((n) => { const s = signOf(P[n].lon); (bySign[s] = bySign[s] || []).push(n); });
  for (const [s, ns] of Object.entries(bySign)) if (ns.length >= 3) {
    const gen = ns.filter((n) => OUTER.includes(n) || n === "Saturn").length;
    out.push(["Advanced", cap(`${an(SIGNS[s].name)} stellium`), `A <b>stellium</b> is three or more planets in one sign. You have ${list(ns)} in ${SIGNS[s].name}.${gen >= 2 ? " Several of those are slow movers, so part of this is generational." : ns.filter((n) => PERSONAL.includes(n)).length >= 2 ? " These are mostly personal planets, so this sign is a big part of your personality." : " It mixes personal and slower planets, so it's partly yours and partly your age group's."}`]);
  }
  if (c.timeKnown) {
    const byHouse = {}; TEN.forEach((n) => { (byHouse[P[n].house] = byHouse[P[n].house] || []).push(n); });
    for (const [h, ns] of Object.entries(byHouse)) if (ns.length >= 3) out.push(["Advanced", `A packed ${ord(+h)} house`, `${list(ns)} all sit in your ${ord(+h)} house (${HOUSES[h - 1].theme}). A crowded house is a crowded room in your life: lots of your energy goes here.`]);
  }
  // Aspect shapes
  const has = (a, b, type) => c.aspects.some((x) => x.type === type && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  const pts = c.aspects.length ? [...new Set(c.aspects.flatMap((x) => [x.a, x.b]))] : [];
  const seen = new Set();
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
    const [a, b, d] = [pts[i], pts[j], pts[k]];
    if (has(a, b, "Trine") && has(b, d, "Trine") && has(a, d, "Trine")) {
      const key = "gt" + [a, b, d].sort(); if (seen.has(key)) continue; seen.add(key);
      const el = SIGNS[signOf(a === "Ascendant" ? c.asc : a === "Midheaven" ? c.mc : P[a].lon)].el;
      out.push(["Advanced", `A ${el.toLowerCase()} grand trine`, `${list([a, b, d])} are each about 120° apart, making a triangle of easy flow. A <b>grand trine</b> is a closed loop of talent: things in this area come so easily you may not notice them.`]);
    }
    for (const [x, y, z] of [[a, b, d], [a, d, b], [b, d, a]]) if (has(x, y, "Opposition") && has(x, z, "Square") && has(y, z, "Square")) {
      const key = "ts" + [x, y].sort() + z; if (seen.has(key)) continue; seen.add(key);
      out.push(["Advanced", "A T-square", `Your ${x} and ${y} oppose each other, and both square your ${z}. That's a <b>T-square</b>, a triangle of tension with ${z} at the pressure point. Astrologers read it as a source of drive: stress that makes you productive.`]);
    }
  }
  // Angular planets
  const ang = TEN.map((n) => [n, angleNear(c, P[n].lon, 4)]).filter(([, a]) => a);
  if (ang.length) out.push(["Advanced", "Planets on the angles", `Planets close to the four angles are the loudest in a chart. Yours: ${ang.map(([n, a]) => `<b>${n}</b> ${a.orb.toFixed(1)}° from the ${a.angle}`).join(", ")}. Traditional astrologers would put ${ang.length > 1 ? "these" : "this"} front and center in any reading.`]);
  // Retro personal
  const retro = PERSONAL.filter((n) => P[n].retro);
  if (retro.length) out.push(["Advanced", `Retrograde ${list(retro)}`, `${list(retro)} ${retro.length > 1 ? "were" : "was"} retrograde at your birth. Outer planets go retrograde all the time, but a retrograde personal planet is more notable. It's read as that energy turned inward: reflective, revisiting, doing things its own way.`]);
  return out;
}

/* ---------- house system comparison ---------- */
export function houseSystemNote(c) {
  if (!c.timeKnown) return null;
  if (c.houseSystem === "Whole Sign") return `You were born far enough from the equator that Placidus houses can't be calculated (the math breaks near the poles). This chart uses <b>Whole Sign</b> houses instead, where each sign is one whole house.`;
  const diff = ORDER.filter((n) => !NOT_PLANETS.includes(n) || n === "North Node").filter((n) => c.planets[n].house !== c.planets[n].wsHouse);
  if (!diff.length) return `<b>An advanced point you can bring up:</b> there are several ways to divide the sky into houses. The two big ones are <b>Placidus</b> (used here, the most common in modern Western astrology) and <b>Whole Sign</b> (older, very popular now), where each sign is simply one whole house. <b>Every one of your planets lands in the same house under both systems.</b> Your chart reads the same no matter which camp is at the table.`;
  return `<b>An advanced point you can bring up:</b> there are several ways to divide the sky into houses. The two big ones are <b>Placidus</b> (used here) and <b>Whole Sign</b> (older, very popular now), where each sign is simply one whole house. In Whole Sign, ${list(diff.map((n) => `${n} moves to the ${ord(c.planets[n].wsHouse)}`))}. If someone at the table uses Whole Sign, that's why their reading of your houses might differ.`;
}

/* ---------- transits ---------- */
export function transits(c, now = new Date()) {
  const sky = nowPositions(now);
  const targets = { Sun: c.planets.Sun.lon, Moon: c.planets.Moon.lon };
  if (c.timeKnown) { targets.Ascendant = c.asc; targets.Midheaven = c.mc; }
  const hits = [];
  for (const t of ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]) for (const [n, lon] of Object.entries(targets)) {
    const d = sep(sky[t].lon, lon);
    for (const a of ASPECT_DEFS) { const orb = Math.abs(d - a.deg); if (orb <= (t === "Jupiter" ? 1.5 : 2)) hits.push({ t, n, type: a.name, orb, at: sky[t].lon }); }
  }
  const W = ["Conjunction", "Opposition", "Square", "Trine", "Sextile"];
  hits.sort((x, y) => W.indexOf(x.type) - W.indexOf(y.type) || ["Pluto", "Neptune", "Uranus", "Saturn", "Jupiter"].indexOf(x.t) - ["Pluto", "Neptune", "Uranus", "Saturn", "Jupiter"].indexOf(y.t) || x.orb - y.orb);
  // returns
  const age = (now - c.date) / (365.25 * 864e5);
  const fmt = (d) => d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  const milestones = [];
  const from = new Date(c.date.getTime() + 365 * 864e5);
  const satR = returns("Saturn", c.planets.Saturn.lon, from, new Date(now.getTime() + 3 * 365 * 864e5));
  const clusters = (hs) => hs.reduce((acc, d) => { const last = acc[acc.length - 1]; if (last && d - last[last.length - 1] < 400 * 864e5) last.push(d); else acc.push([d]); return acc; }, []);
  if (satR.length) {
    const cl = clusters(satR), pastCl = cl.filter((g) => g[0] <= now);
    const past = pastCl.length ? pastCl[pastCl.length - 1] : [], fut = cl.filter((g) => g[0] > now).map((g) => g[0]);
    if (past.length) milestones.push(`Your ${pastCl.length > 1 ? ord(pastCl.length) + " " : ""}<b>Saturn return</b> (Saturn coming back to where it was when you were born, a famous "growing up" moment around age 29) was ${past.length > 1 ? "first " : ""}exact on <span class="mono">${fmt(past[0])}</span>.`);
    else if (fut.length) milestones.push(`Your <b>Saturn return</b> (Saturn coming back to where it was when you were born, a famous "growing up" moment around age 29) is coming up: first exact on <span class="mono">${fmt(fut[0])}</span>.`);
  }
  const jupR = returns("Jupiter", c.planets.Jupiter.lon, new Date(now.getTime() - 2 * 365 * 864e5), new Date(now.getTime() + 2 * 365 * 864e5));
  if (jupR.length) {
    const n = Math.round((jupR[0] - c.date) / (11.86 * 365.25 * 864e5));
    milestones.push(`Your ${ord(n)} <b>Jupiter return</b> (every ~12 years, said to bring growth and luck) ${jupR[0] <= now ? "was" : "will be"} exact on <span class="mono">${fmt(jupR[0])}</span>.`);
  }
  return { sky, hits, milestones, age, monthLabel: now.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
}
const TRANSIT_READ = {
  Jupiter: "growth, luck, and expansion", Saturn: "pressure, structure, and growing up", Uranus: "sudden change and breaking free",
  Neptune: "dreams, dissolving boundaries, and some fog", Pluto: "deep, slow transformation",
};
export function transitText(tr) {
  if (!tr.hits.length) return { title: "No big outer-planet transits right now.", paras: ["\"Transits\" are where the planets are today compared to your birth chart. Right now none of the slow outer planets are closely aspecting your Sun, Moon" + ", or angles. Astrologers would call this a quieter stretch for big life themes."] };
  const h = tr.hits[0];
  const verb = { Conjunction: "sitting on", Opposition: "opposite", Square: "square to", Trine: "trine to", Sextile: "sextile to" }[h.type];
  const title = `${h.t} is ${verb} your ${h.n}.`;
  const paras = [`"Transits" are where the planets are <i>today</i> compared to your birth chart. Right now ${h.t}, the planet of ${TRANSIT_READ[h.t]}, is at about ${Math.round(h.at % 30)}° ${sName(h.at)}, within ${h.orb.toFixed(1)}° of an exact ${h.type.toLowerCase()} to your ${h.n}. ${h.type === "Conjunction" || h.type === "Opposition" || h.type === "Square" ? "That's one of the transits astrologers watch most closely." : "That's read as a supportive, opportunity-giving transit."}`];
  const rest = tr.hits.slice(1, 4);
  if (rest.length) paras.push(`Also right now: ${rest.map((x) => `${x.t} makes a ${x.type.toLowerCase()} to your ${x.n} (${x.orb.toFixed(1)}° orb)`).join("; ")}.${tr.hits.length >= 3 ? " Several slow planets aimed at your chart at once. Anyone who follows transits will notice that." : ""}`);
  return { title, paras };
}

/* ---------- phrasebook ---------- */
export function phrases(c, pats, tr) {
  const P = c.planets, out = [];
  const sun = sName(P.Sun.lon), moon = sName(P.Moon.lon);
  const intro = sun === moon ? `I'm a double ${sun}` : `I'm ${an(sun)} Sun with ${an(moon)} Moon`;
  if (c.timeKnown) {
    const ruler = TRAD_RULER[signOf(c.asc)];
    out.push([`${intro}, ${sName(c.asc)} rising, so ${the(ruler)} is my chart ruler.`, "Knowing your chart ruler sounds fluent. It's the planet that rules your Rising sign."]);
  } else out.push([`${intro}. I don't know my birth time, so my Rising sign is a mystery.`, "Honest, and astrologers respect it. Without a time, nobody can know your houses."]);
  const tight = c.aspects.find((a) => !(OUTER.includes(a.a) && OUTER.includes(a.b)));
  if (tight) out.push([`My ${tight.a}–${tight.b} ${tight.type.toLowerCase()} is ${tight.orb < 1 ? "almost exact" : "tight"}, like ${tight.orb.toFixed(2)} degrees.`, "Tight orbs are what advanced folks pay attention to."]);
  const ph = pats.find((p) => p[1].endsWith("baby")); if (ph) out.push([`I'm a ${ph[1].replace(/^A /, "").replace(" baby", "")} baby.`, "Shows you know about lunar phases."]);
  if (tr.hits.length) { const h = tr.hits[0]; out.push([`${h.t} is ${({ Conjunction: "transiting", Opposition: "opposing", Square: "squaring", Trine: "trining", Sextile: "sextiling" })[h.type]} my ${h.n} right now.`, "Shows you know about transits. Also true right now."]); }
  const hs = houseSystemNote(c);
  if (hs && hs.includes("same house under both")) out.push(["My chart reads the same in Placidus and Whole Sign, so I don't have to pick a side.", "House systems are a real debate among serious astrologers. This lets you skip it."]);
  const st = pats.find((p) => p[1].includes("stellium")); if (st) out.push([`I have ${st[1].replace(/^An? /, (m) => m.toLowerCase())}.`, "Stelliums are a favorite topic. Mention whether it's generational."]);
  const sect = pats.find((p) => p[1].includes("chart (sect)"));
  const dig = TEN.find((n) => dignityOf(n, P[n].lon) === "dom" && !OUTER.includes(n));
  if (sect && dig) out.push([`${cap(sect[1].split(" ")[1])} chart, ${dig} in domicile.`, "Sect plus dignity. This is deep-cut traditional astrology."]);
  return out;
}
