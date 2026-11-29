// Entry form, place search, URL state.
import { computeChart, localToUTC, zoneAbbrev, moonRange } from "./ephemeris.js";
import { render } from "./render.js";

const $ = (s) => document.querySelector(s);
let place = null; // {label, lat, lon, tz}

/* ---------- URL state: everything lives in the hash, never sent to a server ---------- */
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.get("d") || !p.get("lat") || !p.get("lon") || !p.get("tz")) return null;
  return { name: p.get("n") || "", date: p.get("d"), time: p.get("t") || "", lat: +p.get("lat"), lon: +p.get("lon"), tz: p.get("tz"), place: p.get("p") || "" };
}
function writeHash(s) {
  const p = new URLSearchParams();
  if (s.name) p.set("n", s.name);
  p.set("d", s.date); if (s.time) p.set("t", s.time);
  p.set("lat", s.lat.toFixed(4)); p.set("lon", s.lon.toFixed(4)); p.set("tz", s.tz); if (s.place) p.set("p", s.place);
  location.hash = p.toString();
}

/* ---------- show a chart ---------- */
function showChart(s) {
  const [y, mo, d] = s.date.split("-").map(Number);
  const timeKnown = !!s.time;
  const [h, mi] = timeKnown ? s.time.split(":").map(Number) : [12, 0];
  const { date } = localToUTC(y, mo, d, h, mi, s.tz);
  const chart = computeChart({ date, lat: s.lat, lon: s.lon, timeKnown });
  const meta = {
    name: s.name, place: s.place || `${s.lat.toFixed(2)}, ${s.lon.toFixed(2)}`, tz: s.tz,
    dateLabel: new Date(Date.UTC(y, mo - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }),
    timeLabel: timeKnown ? new Date(Date.UTC(2000, 0, 1, h, mi)).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" }) : "",
    zone: zoneAbbrev(date, s.tz),
  };
  if (!timeKnown) meta.moonRange = moonRange(localToUTC(y, mo, d, 0, 0, s.tz).date, localToUTC(y, mo, d, 23, 59, s.tz).date);
  $("#entry").hidden = true; $("#guide").hidden = false;
  render(chart, meta);
  window.scrollTo(0, 0);
}
function showForm() { $("#guide").hidden = true; $("#entry").hidden = false; document.title = "Birth Chart Field Guide"; }

function route() {
  const s = readHash();
  if (!s) return showForm();
  try { showChart(s); } catch (e) { console.error(e); showForm(); $("#err").textContent = "That link didn't work. Try entering the details again."; }
}
window.addEventListener("hashchange", route);

/* ---------- place search (Open-Meteo geocoding, free, no key) ---------- */
let timer = null, lastQ = "";
$("#place").addEventListener("input", (e) => {
  const q = e.target.value.trim();
  clearTimeout(timer);
  if (q.length < 2) { $("#results").innerHTML = ""; return; }
  timer = setTimeout(() => search(q), 300);
});
async function search(q) {
  lastQ = q;
  const name = q.split(",")[0].trim();
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=en&format=json`);
    const j = await r.json();
    if (q !== lastQ) return;
    const hint = q.includes(",") ? q.split(",").slice(1).join(",").trim().toLowerCase() : "";
    let res = (j.results || []).filter((x) => x.timezone);
    if (hint) res = res.sort((a, b) => (+[b.admin1, b.country, b.country_code].join(" ").toLowerCase().includes(hint)) - (+[a.admin1, a.country, a.country_code].join(" ").toLowerCase().includes(hint)));
    $("#results").innerHTML = res.length ? "" : `<li class="picked">No matches. Try a nearby larger town, or enter coordinates by hand below.</li>`;
    res.forEach((x) => {
      const label = [x.name, x.admin1, x.country].filter(Boolean).join(", ");
      const li = document.createElement("li"); const b = document.createElement("button"); b.type = "button";
      b.innerHTML = `${esc(label)} <small>${x.latitude.toFixed(2)}, ${x.longitude.toFixed(2)} · ${esc(x.timezone)}</small>`;
      b.addEventListener("click", () => pick({ label, lat: x.latitude, lon: x.longitude, tz: x.timezone }));
      li.appendChild(b); $("#results").appendChild(li);
    });
  } catch { $("#results").innerHTML = `<li class="picked">Place search isn't reachable right now. Enter coordinates by hand below.</li>`; $("#manual").open = true; }
}
function pick(p) {
  place = p; $("#results").innerHTML = ""; $("#place").value = p.label;
  $("#picked").innerHTML = `Using <b>${esc(p.label)}</b> · ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)} · ${esc(p.tz)}`;
  $("#lat").value = p.lat; $("#lon").value = p.lon; $("#tz").value = p.tz;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ---------- time zone list for manual entry ---------- */
try { $("#tzlist").innerHTML = Intl.supportedValuesOf("timeZone").map((z) => `<option value="${z}">`).join(""); } catch {}

$("#share").addEventListener("click", (e) => {
  const b = e.currentTarget;
  navigator.clipboard.writeText(location.href).then(() => { b.textContent = "Link copied"; setTimeout(() => (b.textContent = "Copy link to this chart"), 1600); })
    .catch(() => { prompt("Copy this link:", location.href); });
});

$("#notime").addEventListener("change", (e) => { $("#tm").disabled = e.target.checked; });

/* ---------- submit ---------- */
$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  const err = (m) => { $("#err").textContent = m; };
  const date = $("#dt").value, noTime = $("#notime").checked, time = noTime ? "" : $("#tm").value;
  if (!date) return err("Add your birth date.");
  if (!noTime && !time) return err("Add your birth time, or check \"I don't know my birth time.\"");
  const lat = parseFloat($("#lat").value), lon = parseFloat($("#lon").value), tz = $("#tz").value.trim();
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return err("Pick a birth place from the list, or enter coordinates by hand.");
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch { return err("That time zone isn't recognized. Use a name like America/Chicago."); }
  err("");
  const label = place && place.lat === lat && place.lon === lon ? place.label : ($("#place").value.trim() || "");
  writeHash({ name: $("#nm").value.trim(), date, time, lat, lon, tz, place: label });
});

route();
