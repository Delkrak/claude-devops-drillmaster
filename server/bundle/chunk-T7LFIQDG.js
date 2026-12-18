import { createRequire as __drillmasterRequire } from 'node:module'; const require = __drillmasterRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/projectLocator.ts
import { readFile } from "node:fs/promises";
import os from "node:os";
import path3 from "node:path";

// src/adapters/projects.ts
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
var MAX_READABLE_NAME_LENGTH = 40;
var DRILLMASTER_FILE = ".drillmaster";
var OLD_DRILLMASTER_FOLDER = "This folder has a .drillmaster folder, left by an older Drillmaster (claude-coach 0.4 kept its files there). Move it out of the way or delete it, then run setup again: this Drillmaster links a folder to its project with one .drillmaster file.";
var readable = (name) => name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, MAX_READABLE_NAME_LENGTH) || "project";
var shortHash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);
var projectKey = (place) => `${readable(place.folder)}-${shortHash(`${place.url}
${place.folder}`)}`;
var defaultFolderOf = (projectDir) => readable(path.basename(path.resolve(projectDir)));
function readPlace(file) {
  try {
    const content = JSON.parse(readFileSync(file, "utf8"));
    return typeof content.drillmaster_repository === "string" && typeof content.folder === "string" && content.folder.trim() ? { url: content.drillmaster_repository, folder: content.folder } : void 0;
  } catch {
    return void 0;
  }
}
function readObject(file) {
  try {
    const content = JSON.parse(readFileSync(file, "utf8"));
    return content && typeof content === "object" && !Array.isArray(content) ? content : {};
  } catch {
    return {};
  }
}
function readArtifactsAllowed(projectDir) {
  try {
    const committed = execFileSync("git", ["show", `HEAD:./${DRILLMASTER_FILE}`], { cwd: projectDir, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8", timeout: 1e4, windowsHide: true });
    const content = JSON.parse(committed);
    return content?.read_artifacts === true;
  } catch {
    return false;
  }
}
var DotDrillmasterResolver = class {
  resolve(projectDir) {
    const file = path.join(projectDir, DRILLMASTER_FILE);
    try {
      if (statSync(file).isDirectory()) return void 0;
    } catch {
      return void 0;
    }
    const place = readPlace(file);
    return place ? { key: projectKey(place), repository: place } : void 0;
  }
  linkProblem(projectDir) {
    try {
      return statSync(path.join(projectDir, DRILLMASTER_FILE)).isDirectory() ? OLD_DRILLMASTER_FOLDER : void 0;
    } catch {
      return void 0;
    }
  }
  async link(projectDir, repository) {
    const problem = this.linkProblem(projectDir);
    if (problem) throw new Error(problem);
    const file = path.join(projectDir, DRILLMASTER_FILE);
    const kept = readObject(file);
    await writeFile(file, JSON.stringify({ ...kept, drillmaster_repository: repository.url, folder: repository.folder }, null, 2) + "\n");
    return { key: projectKey(repository), repository };
  }
};

// src/client.ts
var HEALTH_TIMEOUT_MS = 1500;
async function drillmasterServerAt(url) {
  try {
    const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    const health = await response.json();
    return response.ok && health.name === "drillmaster" ? health : void 0;
  } catch {
    return void 0;
  }
}
async function requestJson(url, method, route, body) {
  const response = await fetch(`${url}${route}`, {
    method,
    headers: body === void 0 ? void 0 : { "content-type": "application/json" },
    body: body === void 0 ? void 0 : JSON.stringify(body)
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error ?? `${method} ${route} failed with ${response.status}`);
  return json;
}

// src/version.ts
var VERSION = "0.28.2";

// src/oldPlugin.ts
import { execFileSync as execFileSync2 } from "node:child_process";
import { readFileSync as readFileSync2, realpathSync } from "node:fs";
import path2 from "node:path";
var OLD_PLUGIN_NAME = "devops-drillmaster";
var DEFAULT_IO = {
  readFile: (file) => readFileSync2(file, "utf8"),
  runGit: (args) => execFileSync2("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5e3, windowsHide: true })
};
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function enabledPluginsIn(file, io) {
  try {
    const settings = JSON.parse(io.readFile(file));
    return isObject(settings) && isObject(settings.enabledPlugins) ? settings.enabledPlugins : void 0;
  } catch {
    return void 0;
  }
}
function realFolder(folder) {
  const resolved = path2.resolve(folder);
  try {
    return realpathSync.native(resolved);
  } catch {
    return resolved;
  }
}
function sameFolder(a, b) {
  const normal = (folder) => process.platform === "win32" ? realFolder(folder).toLowerCase() : realFolder(folder);
  return normal(a) === normal(b);
}
function oldPluginRuns(projectDir, env = process.env, io = DEFAULT_IO) {
  try {
    return warningFor(projectDir, env, io);
  } catch {
    return void 0;
  }
}
function warningFor(projectDir, env, io) {
  const home = env.USERPROFILE ?? env.HOME;
  const config = env.CLAUDE_CONFIG_DIR ?? (home ? path2.join(home, ".claude") : void 0);
  const settingsFiles = [
    { scope: "local", file: path2.join(projectDir, ".claude", "settings.local.json") },
    { scope: "project", file: path2.join(projectDir, ".claude", "settings.json") },
    ...config ? [{ scope: "user", file: path2.join(config, "settings.json") }] : []
  ];
  const enabledPlugins = settingsFiles.map(({ scope, file }) => ({ scope, file, plugins: enabledPluginsIn(file, io) }));
  const oldKeys = [...new Set(enabledPlugins.flatMap(({ plugins }) => Object.keys(plugins ?? {}).filter((key) => key.startsWith(`${OLD_PLUGIN_NAME}@`))))];
  const enabled = oldKeys.flatMap((key) => {
    const deciding = enabledPlugins.find(({ plugins }) => plugins !== void 0 && key in plugins);
    return deciding && deciding.plugins[key] === true ? [{ key, file: deciding.file }] : [];
  });
  if (!enabled.length) return void 0;
  const records = installRecords(env, config, io);
  if (!records) return warning(enabled[0], false);
  let mainCheckout = null;
  const mainCheckoutOf = () => mainCheckout === null ? mainCheckout = mainCheckoutOfRepository(projectDir, io) : mainCheckout;
  const installedHere = (record) => {
    if (record.scope === "user") return true;
    if (typeof record.projectPath !== "string") return false;
    if ((record.scope === "project" || record.scope === "local") && sameFolder(record.projectPath, projectDir)) return true;
    const main = record.scope === "project" ? mainCheckoutOf() : void 0;
    return main !== void 0 && sameFolder(record.projectPath, main);
  };
  const running = enabled.find(({ key }) => (records[key] ?? []).some(installedHere));
  return running ? warning(running, true) : void 0;
}
function installRecords(env, config, io) {
  const plugins = env.CLAUDE_CODE_PLUGIN_CACHE_DIR ?? (config ? path2.join(config, "plugins") : void 0);
  if (!plugins) return void 0;
  try {
    const file = JSON.parse(io.readFile(path2.join(plugins, "installed_plugins.json")));
    if (!isObject(file) || file.version !== 2 || !isObject(file.plugins)) return void 0;
    return Object.fromEntries(Object.entries(file.plugins).map(([id, records]) => [id, Array.isArray(records) ? records.filter(isObject) : []]));
  } catch {
    return void 0;
  }
}
function mainCheckoutOfRepository(projectDir, io) {
  try {
    const commonDir = io.runGit(["-C", projectDir, "rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
    return commonDir ? path2.dirname(commonDir) : void 0;
  } catch {
    return void 0;
  }
}
function warning({ key, file }, installed) {
  return [
    `The Drillmaster plugin of before 0.16.0, ${OLD_PLUGIN_NAME}, still runs in this folder${installed ? "" : ", if it is installed here"}: ${key} is enabled in ${file}.`,
    "With both it and drillmaster, the session has two sets of Drillmaster skills and tools, every work trace is recorded twice, and the two plugins' servers replace each other.",
    `Move to drillmaster as the Drillmaster README says ("Moving from ${OLD_PLUGIN_NAME}"), with every session of this project closed.`
  ].join(" ");
}

// src/projectLocator.ts
var drillmasterHome = (env = process.env) => path3.resolve(env.DRILLMASTER_HOME ?? path3.join(os.homedir(), ".drillmaster"));
var projectServerInfoFile = (projectKeyOfServer, env = process.env) => path3.join(drillmasterHome(env), "projects", projectKeyOfServer, "daemon.json");
async function readProjectServerInfo(projectKeyOfServer, env = process.env) {
  try {
    return JSON.parse(await readFile(projectServerInfoFile(projectKeyOfServer, env), "utf8"));
  } catch {
    return void 0;
  }
}
async function runningProjectServerOf(projectKeyOfServer, env = process.env) {
  const info = await readProjectServerInfo(projectKeyOfServer, env);
  const health = info && await drillmasterServerAt(info.url);
  return health?.project === projectKeyOfServer && health.pid === info.pid ? { url: info.url, version: health.version, pid: info.pid } : void 0;
}
var runningProjectServer = async (projectKeyOfServer, env = process.env) => (await runningProjectServerOf(projectKeyOfServer, env))?.url;
function projectToServe(projectDir, setupPlace) {
  const linked = new DotDrillmasterResolver().resolve(projectDir);
  if (linked?.repository) return { key: linked.key, place: linked.repository };
  if (setupPlace) return { key: projectKey(setupPlace), place: setupPlace };
  return void 0;
}

export {
  __commonJS,
  __export,
  __toESM,
  projectKey,
  defaultFolderOf,
  readArtifactsAllowed,
  DotDrillmasterResolver,
  drillmasterServerAt,
  requestJson,
  VERSION,
  oldPluginRuns,
  drillmasterHome,
  projectServerInfoFile,
  readProjectServerInfo,
  runningProjectServerOf,
  runningProjectServer,
  projectToServe
};
