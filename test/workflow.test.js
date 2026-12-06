import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("archive workflow ships a vercel.json that turns off deployments on the data branch", () => {
  const yml = fs.readFileSync(new URL("../.github/workflows/archive.yml", import.meta.url), "utf8");
  const written = /echo '([^']+)' > vercel\.json/.exec(yml);
  assert.ok(written, "workflow must write vercel.json into the archive branch");
  assert.equal(JSON.parse(written[1]).git.deploymentEnabled, false);
  assert.match(yml, /git add archive\/ vercel\.json/);
});
