import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LGD_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "lgd-areas.json"
);

const lgdData = JSON.parse(fs.readFileSync(LGD_PATH, "utf8"));

const DISTRICT_ALIASES = new Map([
  ["us nagar", "udham singh nagar"],
  ["u s nagar", "udham singh nagar"],
  ["dharashiv", "osmanabad"],
  ["pondicherry", "puducherry"],
  ["nicobars", "nicobar"],
  ["south andamans", "south andaman"],
  ["north and middle andaman", "north and middle andaman"],
  ["pauri", "pauri garhwal"],
  ["tehri", "tehri garhwal"],
]);

const STATE_ALIASES = new Map([
  ["andaman and nicobar islands", "andaman and nicobar islands"],
  ["uttarakhand", "uttarakhand"],
  ["puducherry", "puducherry"],
  ["tamil nadu", "tamil nadu"],
  ["maharashtra", "maharashtra"],
  ["kerala", "kerala"],
  ["punjab", "punjab"],
  ["ladakh", "ladakh"],
]);

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const stateByNorm = new Map();
const stateByCode = new Map();
for (const st of lgdData.states) {
  stateByNorm.set(norm(st.name), st);
  stateByCode.set(st.code, st);
}

const districtByCode = new Map();
const districtsByNorm = new Map();
for (const d of lgdData.districts) {
  districtByCode.set(d.code, d);
  const k = norm(d.name);
  if (!districtsByNorm.has(k)) districtsByNorm.set(k, []);
  districtsByNorm.get(k).push(d);
}

function findState(stateText) {
  const n = norm(stateText);
  const mapped = STATE_ALIASES.get(n) || n;
  return stateByNorm.get(mapped) || null;
}

function findDistrict(name, stateCode = null) {
  const raw = norm(name);
  const canonical = DISTRICT_ALIASES.get(raw) || raw;
  const candidates = districtsByNorm.get(canonical) || districtsByNorm.get(raw) || [];
  if (!candidates.length) return null;
  if (stateCode) {
    const scoped = candidates.find((c) => c.state_code === stateCode);
    if (scoped) return scoped;
  }
  return candidates[0];
}

/** Maps a CAP areaDesc + optional geocodes to LGD state and district codes. */
export function resolveAreaLgd(area) {
  const desc = String(area?.areaDesc || "").trim();
  const geocodes = Array.isArray(area?.geocodes) ? area.geocodes : [];

  // Extract "<districts list> district(s) of <State>"
  const m = desc.match(/^(.+?)\s+districts?\s+of\s+(.+)$/i);
  const stateObj = m ? findState(m[2]) : findState(desc);
  const distPart = m ? m[1] : desc;
  const distNames = distPart
    .split(",")
    .map((x) => x.replace(/\bdistricts?\b/gi, "").trim())
    .filter(Boolean);

  const matchedDistricts = [];
  for (const dName of distNames) {
    const found = findDistrict(dName, stateObj?.code || null);
    if (found) {
      const st = stateByCode.get(found.state_code);
      matchedDistricts.push({
        code: found.code,
        name: found.name,
        state_code: found.state_code,
        state: st?.name || null,
      });
    }
  }

  // Fallback to CAP LGD District Code geocodes when name matching missed any
  if (!matchedDistricts.length && geocodes.length) {
    for (const g of geocodes) {
      if (g.name.toLowerCase().includes("lgd district")) {
        const found = districtByCode.get(g.value);
        if (found) {
          const st = stateByCode.get(found.state_code);
          matchedDistricts.push({
            code: found.code,
            name: found.name,
            state_code: found.state_code,
            state: st?.name || null,
          });
        }
      }
    }
  }

  const inferredState =
    stateObj || (matchedDistricts[0] ? stateByCode.get(matchedDistricts[0].state_code) : null);

  const lgd =
    inferredState || matchedDistricts.length
      ? {
          state_code: inferredState?.code || null,
          state: inferredState?.name || null,
          districts: matchedDistricts,
        }
      : null;

  return {
    ...area,
    lgd,
  };
}

export function mapAreasToLgd(areas) {
  return (areas || []).map(resolveAreaLgd);
}
