import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

// Lua allows at most 200 local variables in one function, the script's main chunk included. SynthV then
// refuses the whole script ("too many local variables"), and the Lua host tests can't catch it on a
// machine without a Lua binary, so count the executor's top-level locals here.
function topLevelLocals(source: string): number {
  let count = 0;
  for (const line of source.split(/\r?\n/)) {
    const fn = /^local\s+function\s+[A-Za-z_]\w*/.exec(line);
    if (fn) {
      count += 1;
      continue;
    }
    const vars = /^local\s+([A-Za-z_][\w\s,]*?)\s*(=|$)/.exec(line);
    if (vars) {
      count += (vars[1] ?? "").split(",").filter((name) => name.trim() !== "").length;
    }
  }
  return count;
}

test("the SynthV executor's main chunk stays under Lua's limit of 200 locals", () => {
  const file = path.resolve("synthv", "SynthVAgentBridge.lua");
  const count = topLevelLocals(readFileSync(file, "utf8"));
  assert.ok(count > 100, `expected to find the executor's locals, found ${count}`);
  assert.ok(count <= 200, `SynthVAgentBridge.lua declares ${count} top-level locals; Lua allows 200`);
});
