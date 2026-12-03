import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: true,
  removeNSPrefix: true,
  parseTagValue: false,
});

function asArray(val) {
  if (val === undefined || val === null || val === "") return [];
  return Array.isArray(val) ? val : [val];
}

function parseRing(polyText) {
  const tokens = String(polyText || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const coords = [];
  for (const tok of tokens) {
    const [latStr, lonStr] = tok.split(",");
    const lat = Number(latStr);
    const lon = Number(lonStr);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      // CAP polygon strings are lat,lon; GeoJSON requires [lon, lat]
      coords.push([lon, lat]);
    }
  }
  if (coords.length >= 3) {
    const [firstLon, firstLat] = coords[0];
    const [lastLon, lastLat] = coords[coords.length - 1];
    if (firstLon !== lastLon || firstLat !== lastLat) {
      coords.push([firstLon, firstLat]);
    }
  }
  return coords;
}

/** Converts SACHET polygon XML into a GeoJSON FeatureCollection with closed [lon, lat] rings. */
export function toGeoJSON(polygonXml) {
  const parsed = parser.parse(polygonXml);
  const root = parsed?.alert || parsed;
  const identifier = root?.identifier ? String(root.identifier).trim() : null;
  const rawPolygons = asArray(root?.polygon);

  const features = [];
  for (let i = 0; i < rawPolygons.length; i++) {
    const ring = parseRing(rawPolygons[i]);
    if (ring.length < 4) continue;
    features.push({
      type: "Feature",
      properties: {
        ...(identifier ? { identifier } : {}),
        polygonIndex: i,
      },
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
    });
  }

  return {
    type: "FeatureCollection",
    features,
  };
}
