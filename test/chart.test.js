import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../docs/js/ephemeris.js";
import * as An from "../docs/js/analysis.js";

test("local time converts to UTC across DST", () => {
  assert.equal(E.localToUTC(2020, 7, 1, 12, 0, "America/New_York").date.toISOString(), "2020-07-01T16:00:00.000Z");
  assert.equal(E.localToUTC(2020, 1, 1, 12, 0, "America/New_York").date.toISOString(), "2020-01-01T17:00:00.000Z");
  assert.equal(E.localToUTC(2000, 6, 15, 9, 30, "Asia/Kolkata").date.toISOString(), "2000-06-15T04:00:00.000Z");
});

test("Sun sits near 0° Aries at the March equinox and 90° at the June solstice", () => {
  assert.ok(E.sep(E.positions(new Date("2024-03-20T03:06:00Z")).Sun.lon, 0) < 0.02);
  assert.ok(E.sep(E.positions(new Date("2024-06-20T20:51:00Z")).Sun.lon, 90) < 0.02);
});

test("Placidus cusps satisfy the semi-arc definition", () => {
  const D = Math.PI / 180, date = new Date("2010-10-10T10:10:00Z"), lat = 40, lon = -74;
  const c = E.computeChart({ date, lat, lon });
  const a = E.angles(date, lat, lon), e = a.eps * D, tf = Math.tan(lat * D);
  const check = (lam, f, below) => {
    const dec = Math.asin(Math.sin(e) * Math.sin(lam * D)), ad = Math.asin(tf * Math.tan(dec)) / D;
    const ra = Math.atan2(Math.sin(lam * D) * Math.cos(e), Math.cos(lam * D)) / D;
    const md = ((ra - (a.ramc + (below ? 180 : 0))) % 360 + 540) % 360 - 180;
    return below ? -md - f * (90 - ad) : md - f * (90 + ad);
  };
  assert.ok(Math.abs(check(c.cusps[10], 1 / 3, false)) < 1e-4);
  assert.ok(Math.abs(check(c.cusps[11], 2 / 3, false)) < 1e-4);
  assert.ok(Math.abs(check(c.cusps[1], 2 / 3, true)) < 1e-4);
  assert.ok(Math.abs(check(c.cusps[2], 1 / 3, true)) < 1e-4);
  assert.equal(c.cusps[0], c.asc); assert.equal(c.cusps[9], c.mc);
});

test("polar births fall back to Whole Sign houses", () => {
  const c = E.computeChart({ date: new Date("1975-12-01T07:30:00Z"), lat: 69.65, lon: 18.96 });
  assert.equal(c.houseSystem, "Whole Sign");
});

test("every part of the analysis runs on many random charts", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const date = new Date(Date.UTC(1930 + Math.floor(rnd() * 90), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24), Math.floor(rnd() * 60)));
    const c = E.computeChart({ date, lat: -60 + rnd() * 125, lon: -180 + rnd() * 360, timeKnown: rnd() > 0.2 });
    const pats = An.patterns(c), tr = An.transits(c, new Date("2026-01-01"));
    const text = [An.headline(c), ...An.bigThree(c).map((b) => b.p), ...Object.keys(c.planets).map((n) => An.planetSum(c, n)),
      ...c.aspects.map(An.aspectMeaning), ...pats.flat(), An.transitText(tr).title, ...An.phrases(c, pats, tr).flat(), An.balance(c).elText].join(" ");
    assert.doesNotMatch(text, /undefined|NaN|null|\ba [AEIOU]/, `chart ${date.toISOString()}`);
  }
});
