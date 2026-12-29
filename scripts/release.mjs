import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { nextVersion } from "../core/version.js";
import { major, paths, tools } from "../src/tools.js";

const read = path => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const ids = tools.map(tool => tool.id);
function releaseVersion() {
  // Manual CI reruns and branch checks reproduce the committed release.
  if (process.env.GITHUB_ACTIONS && !process.env.RELEASE_BASE)
    return JSON.parse(read("version.json")).version;
  const base = process.env.RELEASE_BASE || "origin/main";
  const previous = git("ls-tree", base, "--", "version.json")
    ? JSON.parse(git("show", base + ":version.json"))
    : null;
  return nextVersion(previous, major, ids);
}
const version = releaseVersion();
const marker = /data-release="[\d.]+"/;
const journal = "eorzea-journal/index.html";
function stamp(path) {
  const html = read(path);
  if (!marker.test(html)) throw new Error("Missing release marker in " + path);
  return html.replace(marker, `data-release="${version}"`);
}
const home = stamp("site/index.html");
const diary = stamp(journal);
writeFileSync("site/index.html", home);
writeFileSync("index.html", home);
// GitHub Pages serves directory indexes for direct visits and reloads.
for (const path of Object.values(paths)) {
  if (path === "/") continue;
  mkdirSync("." + path, { recursive: true });
  writeFileSync("." + path + "/index.html", home);
}
writeFileSync(journal, diary);
writeFileSync("version.json", JSON.stringify({ version, tools: ids }) + "\n");
console.log("Website release v" + version);
