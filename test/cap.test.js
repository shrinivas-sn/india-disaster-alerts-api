import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCap } from "../ingest/cap.js";
import { toGeoJSON } from "../ingest/polygon.js";
import { mapAreasToLgd } from "../ingest/area.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(__dirname, "fixtures");

function readFixture(name) {
  return fs.readFileSync(path.join(fixturesDir, name), "utf8");
}

test("parseCap parses Karaikal fixture 1796266813396041 accurately", () => {
  const xml = readFixture("1796266813396041.cap.xml");
  const alert = parseCap(xml);
  assert.equal(alert.id, "IN-1796266813396041_41");
  assert.equal(alert.sender, "Puducherry-SDMA");
  assert.equal(alert.status, "Actual");
  assert.equal(alert.msgType, "Update");
  assert.ok(alert.references.length >= 1);
  assert.equal(alert.info[0].severity, "Moderate");
  assert.equal(alert.info[0].event, "Moderate Rain");
  assert.equal(alert.info[0].expires, "2026-12-03T11:00:00+05:30");
  assert.match(alert.info[0].areas[0].areaDesc, /Karaikal/);
  assert.ok(alert.info[0].areas[0].polygonUrl.includes("1796266813396041"));
});

test("parseCap preserves Hindi headline byte-for-byte", () => {
  const xml = readFixture("1796195073074038.cap.xml");
  const alert = parseCap(xml);
  const hindi = alert.info.find((i) => i.language === "HI");
  assert.ok(hindi, "expected HI info block");
  const expectedHeadline =
    "अंडमान और निकोबार तट पर और उसके आसपास 40-60 किमी/घंटे  की रफ्तार से हवा चलने तथा समुद्र की स्थितियाँ उग्र होने की सम्भावना है। मछुआरों को सलाह दी जाती है कि वे 02 दिसम्बर तक समुद्र में न जाएं।";
  assert.equal(hindi.headline, expectedHeadline);
});

test("toGeoJSON converts SACHET lat,lon polygon XML into closed [lon, lat] FeatureCollection", () => {
  for (const file of ["1796266813396041.polygon.xml", "1796132687644029.polygon.xml"]) {
    const fc = toGeoJSON(readFixture(file));
    assert.equal(fc.type, "FeatureCollection");
    assert.ok(fc.features.length >= 1);
    for (const feat of fc.features) {
      assert.equal(feat.type, "Feature");
      assert.equal(feat.geometry.type, "Polygon");
      const ring = feat.geometry.coordinates[0];
      assert.ok(ring.length >= 4);
      const [lon0, lat0] = ring[0];
      const [lonN, latN] = ring[ring.length - 1];
      assert.equal(lon0, lonN);
      assert.equal(lat0, latN);
      // Verify [lon, lat] order for India (lon ~68..98, lat ~6..38)
      assert.ok(lon0 >= 65 && lon0 <= 100, `expected lon in India range, got ${lon0}`);
      assert.ok(lat0 >= 5 && lat0 <= 40, `expected lat in India range, got ${lat0}`);
    }
  }
});

test("all 10 CAP fixtures cover >=3 senders and <10% unmatched LGD areas", () => {
  const capFiles = fs.readdirSync(fixturesDir).filter((f) => f.endsWith(".cap.xml"));
  assert.equal(capFiles.length, 10);

  const senders = new Set();
  const languages = new Set();
  const msgTypes = new Set();
  let totalAreas = 0;
  let unmatchedAreas = 0;

  for (const f of capFiles) {
    const alert = parseCap(readFixture(f));
    senders.add(alert.sender);
    msgTypes.add(alert.msgType);
    for (const info of alert.info) {
      languages.add(info.language);
      const mapped = mapAreasToLgd(info.areas);
      for (const m of mapped) {
        totalAreas += 1;
        if (!m.lgd) unmatchedAreas += 1;
      }
    }
  }

  console.log(`[lgd-match] totalAreas=${totalAreas} unmatchedAreas=${unmatchedAreas}`);
  assert.ok(senders.size >= 3, `expected >=3 senders, got ${senders.size}`);
  assert.ok(msgTypes.has("Update"), "expected Update msgType");
  assert.ok(languages.has("HI") && languages.has("en-IN"), "expected English and Hindi");
  assert.ok(totalAreas > 0);
  assert.ok(
    unmatchedAreas / totalAreas < 0.1,
    `unmatched LGD rate ${(unmatchedAreas / totalAreas).toFixed(3)} >= 10%`
  );
});
