import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: true,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: false,
});

function asArray(val) {
  if (val === undefined || val === null || val === "") return [];
  return Array.isArray(val) ? val : [val];
}

function textVal(val) {
  if (val === undefined || val === null) return "";
  return typeof val === "string" ? val : String(val);
}

/** Parses CAP 1.2 XML into a normalised alert object. */
export function parseCap(xml) {
  const parsed = parser.parse(xml);
  const root = parsed?.alert;
  if (!root || typeof root !== "object") {
    throw new Error("Invalid CAP XML: missing <alert> root");
  }

  const refRaw = textVal(root.references).trim();
  const references = refRaw ? refRaw.split(/\s+/).filter(Boolean) : [];

  const infoList = asArray(root.info).map((item) => {
    const params = asArray(item.parameter);
    const polyParam = params.find(
      (p) => textVal(p.valueName).trim().toLowerCase() === "polygon url"
    );
    const polygonUrl = polyParam ? textVal(polyParam.value).trim() : null;

    const areas = asArray(item.area).map((a) => {
      const geocodes = asArray(a.geocode)
        .map((g) => ({
          name: textVal(g.valueName).trim(),
          value: textVal(g.value).trim(),
        }))
        .filter((g) => g.value);

      return {
        areaDesc: textVal(a.areaDesc).trim(),
        polygonUrl,
        ...(geocodes.length ? { geocodes } : {}),
      };
    });

    return {
      language: textVal(item.language).trim() || "en-IN",
      category: textVal(item.category).trim(),
      event: textVal(item.event).trim(),
      urgency: textVal(item.urgency).trim(),
      severity: textVal(item.severity).trim() || "Unknown",
      certainty: textVal(item.certainty).trim(),
      effective: textVal(item.effective).trim() || null,
      onset: textVal(item.onset).trim() || null,
      expires: textVal(item.expires).trim() || null,
      headline: textVal(item.headline),
      description: textVal(item.description),
      instruction: textVal(item.instruction),
      areas,
    };
  });

  return {
    id: textVal(root.identifier).trim(),
    sender: textVal(root.sender).trim(),
    sent: textVal(root.sent).trim(),
    status: textVal(root.status).trim(),
    msgType: textVal(root.msgType).trim(),
    references,
    info: infoList,
  };
}
