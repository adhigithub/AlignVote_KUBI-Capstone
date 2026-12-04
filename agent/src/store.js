// The agent's memory: registered users, processed proposals, and its decisions.
// Saved to agent/data.<network>.json (git-ignored: it holds users' secret rules).
import fs from "node:fs";
import { networkFile } from "./chain.js";

const EMPTY = { users: {}, proposals: [], decisions: [] };

function file() {
  return networkFile("data");
}

export function load() {
  const f = file();
  return fs.existsSync(f) ? { ...EMPTY, ...JSON.parse(fs.readFileSync(f, "utf8")) } : structuredClone(EMPTY);
}

export function save(data) {
  fs.writeFileSync(file(), JSON.stringify(data, null, 2) + "\n");
}

/** Runs fn on the data and saves it. */
export function update(fn) {
  const data = load();
  const result = fn(data);
  save(data);
  return result;
}
