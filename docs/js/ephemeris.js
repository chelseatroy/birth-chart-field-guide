// Chart math: planet positions, angles, houses, aspects.
// Runs in the browser and in Node (for tests). No network.
import * as A from "./vendor/astronomy.js";

export const BODIES = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const norm = (x) => ((x % 360) + 360) % 360;
export const signOf = (lon) => Math.floor(norm(lon) / 30);
export const sep = (a, b) => { const d = Math.abs(norm(a) - norm(b)) % 360; return d > 180 ? 360 - d : d; };

/* ---------- time zones ---------- */
// Offset (ms) of an IANA zone at a UTC instant, using the browser's tz database.
function tzOffset(ms, tz) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms;
}
// Local wall-clock time in a zone -> UTC Date. Returns {date, offsetMin}.
export function localToUTC(y, mo, d, h, mi, tz) {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let utc = wall - tzOffset(wall, tz);
  utc = wall - tzOffset(utc, tz);
  return { date: new Date(utc), offsetMin: Math.round(tzOffset(utc, tz) / 60000) };
}
export function zoneAbbrev(date, tz) {
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(date);
    return (p.find((x) => x.type === "timeZoneName") || {}).value || "";
  } catch { return ""; }
}

/* ---------- positions ---------- */
function lonAt(body, t) {
  if (body === "Sun") return A.SunPosition(t).elon;
  if (body === "Moon") return A.EclipticGeoMoon(t).lon;
  const v = A.RotateVector(A.Rotation_EQJ_ECT(t), A.GeoVector(body, t, true));
  return norm(A.SphereFromVector(v).lon);
}
// True (osculating) lunar node from the Moon's geocentric state vector.
function trueNode(t) {
  const s = A.RotateState(A.Rotation_EQJ_ECT(t), A.GeoMoonState(t));
  const hx = s.y * s.vz - s.z * s.vy, hy = s.z * s.vx - s.x * s.vz;
  return norm(Math.atan2(hx, -hy) * R2D);
}
// Black Moon Lilith: the mean lunar apogee (Meeus, Astronomical Algorithms ch. 50: mean perigee + 180°).
function meanLilith(t) {
  const T = t.tt / 36525;
  return norm(83.3532465 + 4069.0137287 * T - 0.01032 * T * T - T ** 3 / 80053 + T ** 4 / 18999000 + 180);
}
function speed(fn, t) {
  const a = fn(t.AddDays(-0.5)), b = fn(t.AddDays(0.5));
  let d = b - a; if (d > 180) d -= 360; if (d < -180) d += 360;
  return d;
}
export function positions(date) {
  const t = A.MakeTime(date);
  const out = {};
  for (const b of BODIES) {
    const f = (tt) => lonAt(b, tt);
    const sp = speed(f, t);
    out[b] = { lon: f(t), speed: sp, retro: sp < 0 };
  }
  out["North Node"] = { lon: trueNode(t), speed: speed(trueNode, t), retro: true };
  out.Lilith = { lon: meanLilith(t), speed: speed(meanLilith, t), retro: false };
  return out;
}

/* ---------- angles & houses ---------- */
const atan2d = (y, x) => norm(Math.atan2(y, x) * R2D);
const raToLon = (ra, eps) => atan2d(Math.sin(ra * D2R), Math.cos(ra * D2R) * Math.cos(eps * D2R));

const ascOf = (ramc, eps, lat) => atan2d(Math.cos(ramc * D2R), -(Math.sin(eps * D2R) * Math.tan(lat * D2R) + Math.cos(eps * D2R) * Math.sin(ramc * D2R)));
export function angles(date, lat, lonEast) {
  const t = A.MakeTime(date);
  const eps = A.e_tilt(t).tobl;
  const ramc = norm(A.SiderealTime(t) * 15 + lonEast);
  const r = ramc * D2R, e = eps * D2R;
  const mc = atan2d(Math.sin(r), Math.cos(r) * Math.cos(e));
  const asc = ascOf(ramc, eps, lat);
  // Vertex: where the prime vertical meets the ecliptic in the west. Same formula as the
  // Ascendant, taken at the co-latitude with the RAMC turned half a circle.
  const vertex = ascOf(norm(ramc + 180), eps, 90 - lat);
  return { asc, mc, ramc, eps, vertex };
}

// Placidus cusps. Returns null where Placidus is undefined (polar latitudes).
function placidus(ramc, eps, lat, asc, mc) {
  const e = eps * D2R, tf = Math.tan(lat * D2R);
  const cusp = (frac, below) => {
    let lon = norm(mc + (below ? 180 : 0) + (below ? -1 : 1) * frac * 90);
    for (let i = 0; i < 60; i++) {
      const dec = Math.asin(Math.sin(e) * Math.sin(lon * D2R));
      const x = tf * Math.tan(dec);
      if (Math.abs(x) >= 1) return null;
      const ad = Math.asin(x) * R2D;
      const ra = below ? ramc + 180 - frac * (90 - ad) : ramc + frac * (90 + ad);
      const next = raToLon(norm(ra), eps);
      if (sep(next, lon) < 1e-7) return next;
      lon = next;
    }
    return lon;
  };
  const c11 = cusp(1 / 3, false), c12 = cusp(2 / 3, false);
  const c3 = cusp(1 / 3, true), c2 = cusp(2 / 3, true);
  if ([c11, c12, c2, c3].some((c) => c === null)) return null;
  const c = [asc, c2, c3, norm(mc + 180), norm(c11 + 180), norm(c12 + 180), norm(asc + 180), norm(c2 + 180), norm(c3 + 180), mc, c11, c12];
  return c;
}
const wholeSign = (asc) => Array.from({ length: 12 }, (_, i) => norm(signOf(asc) * 30 + i * 30));

export function houseOf(lon, cusps) {
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    if (norm(lon - a) < norm(b - a)) return i + 1;
  }
  return 12;
}

/* ---------- aspects ---------- */
export const ASPECT_DEFS = [
  { name: "Conjunction", deg: 0, orb: 8 },
  { name: "Sextile", deg: 60, orb: 4 },
  { name: "Square", deg: 90, orb: 7 },
  { name: "Trine", deg: 120, orb: 7 },
  { name: "Opposition", deg: 180, orb: 8 },
];
// Points (not planets) get 2° less orb. The Vertex only counts when it's within 2°, and the
// Anti-Vertex is left out (its aspects just mirror the Vertex's).
const POINTS = new Set(["Ascendant", "Midheaven", "North Node", "Lilith", "Vertex"]);
const ORB_CAP = { Vertex: 2 };
export function aspects(points) {
  const names = Object.keys(points), out = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = names[i], b = names[j];
    if (POINTS.has(a) && POINTS.has(b)) continue;
    if (a === "Anti-Vertex" || b === "Anti-Vertex") continue;
    const d = sep(points[a], points[b]);
    for (const asp of ASPECT_DEFS) {
      const allow = Math.min(asp.orb - (POINTS.has(a) || POINTS.has(b) ? 2 : 0), ORB_CAP[a] ?? 99, ORB_CAP[b] ?? 99);
      const orb = Math.abs(d - asp.deg);
      if (orb <= allow) { out.push({ a, b, type: asp.name, orb, angle: d }); break; }
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

/* ---------- full chart ---------- */
// input: {date (UTC Date), lat, lon, timeKnown}
export function computeChart({ date, lat, lon, timeKnown = true }) {
  const planets = positions(date);
  const chart = { date, lat, lon, timeKnown, planets, houseSystem: null, cusps: null, asc: null, mc: null };
  if (timeKnown) {
    const ang = angles(date, lat, lon);
    chart.asc = ang.asc; chart.mc = ang.mc;
    const p = placidus(ang.ramc, ang.eps, lat, ang.asc, ang.mc);
    chart.wholeSignCusps = wholeSign(ang.asc);
    chart.cusps = p || chart.wholeSignCusps;
    chart.houseSystem = p ? "Placidus" : "Whole Sign";
    planets.Vertex = { lon: ang.vertex, speed: 0, retro: false };
    planets["Anti-Vertex"] = { lon: norm(ang.vertex + 180), speed: 0, retro: false };
    for (const k in planets) {
      planets[k].house = houseOf(planets[k].lon, chart.cusps);
      planets[k].wsHouse = houseOf(planets[k].lon, chart.wholeSignCusps);
    }
  }
  const pts = Object.fromEntries(Object.entries(planets).map(([k, v]) => [k, v.lon]));
  if (timeKnown) { pts.Ascendant = chart.asc; pts.Midheaven = chart.mc; }
  chart.aspects = aspects(pts);
  return chart;
}

/* ---------- time-sensitivity & cycles ---------- */
// Minutes earlier/later at which the rising sign would change (searching up to 3 h).
export function risingWindow(date, lat, lon) {
  const s0 = signOf(angles(date, lat, lon).asc);
  const find = (dir) => {
    for (let m = 1; m <= 180; m++) {
      const d = new Date(date.getTime() + dir * m * 60000);
      const s = signOf(angles(d, lat, lon).asc);
      if (s !== s0) return { minutes: m, sign: s };
    }
    return null;
  };
  return { before: find(-1), after: find(1) };
}
// Moon sign at the start and end of the local day (for unknown birth times).
export function moonRange(dateStartUTC, dateEndUTC) {
  return [signOf(lonAt("Moon", A.MakeTime(dateStartUTC))), signOf(lonAt("Moon", A.MakeTime(dateEndUTC)))];
}
// Current sky (for transits).
export const nowPositions = (d = new Date()) => positions(d);

// Find the dates a slow planet returns to its natal longitude between two dates.
export function returns(body, natalLon, from, to) {
  const hits = []; const step = 2; // days
  let t = A.MakeTime(from), prev = norm(lonAt(body, t) - natalLon + 180) - 180;
  const end = A.MakeTime(to);
  while (t.ut < end.ut) {
    const t2 = t.AddDays(step);
    const cur = norm(lonAt(body, t2) - natalLon + 180) - 180;
    if (Math.sign(cur) !== Math.sign(prev) && Math.abs(cur - prev) < 30) {
      let lo = t, hi = t2, flo = prev;
      for (let i = 0; i < 30; i++) {
        const mid = A.MakeTime(new Date((lo.date.getTime() + hi.date.getTime()) / 2));
        const fm = norm(lonAt(body, mid) - natalLon + 180) - 180;
        if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else hi = mid;
      }
      hits.push(lo.date);
    }
    prev = cur; t = t2;
  }
  return hits;
}
