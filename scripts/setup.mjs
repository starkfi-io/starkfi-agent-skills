#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, "..");
const SKILLS_SRC = path.join(PKG_ROOT, "agent-skills");

const STARKFI_MCP_SERVER = {
  command: "npx",
  args: ["-y", "starkfi-mcp"],
  env: {
    STARKFI_API_KEY: "",
  },
};

async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) {
      await copyDir(s, d);
    } else if (e.isFile()) {
      await fs.copyFile(s, d);
    }
  }
}

async function copySkillsTo(targetDir) {
  await fs.mkdir(targetDir, { recursive: true });
  const dirs = await fs.readdir(SKILLS_SRC, { withFileTypes: true });
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const skillPath = path.join(SKILLS_SRC, d.name);
    const hasSkill = await pathExists(path.join(skillPath, "SKILL.md"));
    if (!hasSkill) continue;
    await copyDir(skillPath, path.join(targetDir, d.name));
  }
}

async function readJsonSafe(file) {
  if (!(await pathExists(file))) return {};
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function writeJson(file, obj) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(obj, null, 2) + "\n", "utf8");
}

function buildMcpEntry(apiKey) {
  return {
    command: STARKFI_MCP_SERVER.command,
    args: [...STARKFI_MCP_SERVER.args],
    env: {
      STARKFI_API_KEY: apiKey,
    },
  };
}

async function mergeCursorMcp(home, apiKey, { dryRun }) {
  const mcpPath = path.join(home, ".cursor", "mcp.json");
  const data = await readJsonSafe(mcpPath);
  if (!data.mcpServers || typeof data.mcpServers !== "object") {
    data.mcpServers = {};
  }
  data.mcpServers.starkfi = buildMcpEntry(apiKey);
  if (dryRun) {
    return { mcpPath, preview: data };
  }
  await writeJson(mcpPath, data);
  return { mcpPath };
}

async function mergeClaudeDesktopMcp(home, apiKey, { dryRun }) {
  if (process.platform !== "darwin") {
    return { skipped: true, reason: "Claude Desktop path is documented for macOS only" };
  }
  const cfgPath = path.join(
    home,
    "Library",
    "Application Support",
    "Claude",
    "claude_desktop_config.json"
  );
  const existed = await pathExists(cfgPath);
  const data = existed ? await readJsonSafe(cfgPath) : {};
  if (!data.mcpServers || typeof data.mcpServers !== "object") {
    data.mcpServers = {};
  }
  data.mcpServers.starkfi = buildMcpEntry(apiKey);
  if (dryRun) {
    return { cfgPath, preview: data, created: !existed };
  }
  await fs.mkdir(path.dirname(cfgPath), { recursive: true });
  await writeJson(cfgPath, data);
  return { cfgPath, created: !existed };
}

async function writeClaudeCodeProjectMcp(cwd, { dryRun }) {
  const mcpPath = path.join(cwd, ".mcp.json");
  const body = {
    mcpServers: {
      starkfi: {
        command: "npx",
        args: ["-y", "starkfi-mcp"],
        env: {
          STARKFI_API_KEY: "${STARKFI_API_KEY}",
        },
      },
    },
  };
  if (dryRun) {
    return { mcpPath, preview: body };
  }
  const exists = await pathExists(mcpPath);
  if (exists) {
    const cur = await readJsonSafe(mcpPath);
    if (!cur.mcpServers) cur.mcpServers = {};
    cur.mcpServers.starkfi = body.mcpServers.starkfi;
    await writeJson(mcpPath, cur);
  } else {
    await writeJson(mcpPath, body);
  }
  return { mcpPath, merged: exists };
}

async function promptKey(rl) {
  const fromEnv = process.env.STARKFI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const line = await rl.question(
    "StarkFi API key (x-api-key) — press Enter to skip and set later in the IDE: "
  );
  return line.trim();
}

/**
 * @param {{ auto?: boolean, dryRun?: boolean, cursor?: boolean, claudeDesktop?: boolean, claudeCodeProject?: boolean, skillsTarget?: 'cursor-user' | 'cursor-project' }} opts
 */
export async function runSetup(opts = {}) {
  const home = os.homedir();
  const cwd = process.cwd();
  const dryRun = Boolean(opts.dryRun);
  const auto = Boolean(opts.auto);

  const rl = auto
    ? null
    : readline.createInterface({ input: process.stdin, output: process.stdout });

  let apiKey = "";
  try {
    apiKey = auto ? process.env.STARKFI_API_KEY?.trim() ?? "" : await promptKey(rl);
  } finally {
    if (rl) rl.close();
  }

  const skillsTarget = opts.skillsTarget ?? "cursor-user";
  const cursorSkills =
    skillsTarget === "cursor-project"
      ? path.join(cwd, ".cursor", "skills")
      : path.join(home, ".cursor", "skills");

  const doCursor = opts.cursor !== false;
  const doClaudeDesktop = opts.claudeDesktop !== false;
  const doClaudeCodeProject = opts.claudeCodeProject === true;

  const results = { skills: null, cursorMcp: null, claudeDesktop: null, claudeCodeMcp: null };

  if (!(await pathExists(SKILLS_SRC))) {
    throw new Error(`Skills folder missing: ${SKILLS_SRC}`);
  }

  if (dryRun) {
    results.skills = { wouldCopyTo: cursorSkills };
  } else {
    await copySkillsTo(cursorSkills);
    results.skills = { copiedTo: cursorSkills };
  }

  if (doCursor) {
    results.cursorMcp = await mergeCursorMcp(home, apiKey, { dryRun });
  }

  if (doClaudeDesktop) {
    results.claudeDesktop = await mergeClaudeDesktopMcp(home, apiKey, { dryRun });
  }

  if (doClaudeCodeProject) {
    results.claudeCodeMcp = await writeClaudeCodeProjectMcp(cwd, { dryRun });
  }

  return { apiKeySet: Boolean(apiKey), results };
}

function printSummary(res) {
  console.log("\n--- starkfi-agent-skills setup ---\n");
  console.log("Skills:", res.results.skills);
  if (res.results.cursorMcp) {
    const c = res.results.cursorMcp;
    console.log("Cursor MCP:", c.mcpPath ?? c);
  }
  if (res.results.claudeDesktop) {
    const d = res.results.claudeDesktop;
    if (d.skipped) console.log("Claude Desktop:", d);
    else
      console.log("Claude Desktop:", {
        cfgPath: d.cfgPath,
        created: d.created,
        dryRun: Boolean(d.preview),
      });
  }
  if (res.results.claudeCodeMcp) {
    const m = res.results.claudeCodeMcp;
    console.log("Claude Code (.mcp.json):", {
      mcpPath: m.mcpPath,
      merged: m.merged,
      dryRun: Boolean(m.preview),
    });
  }
  if (!res.apiKeySet) {
    console.log(
      "\nNo API key was written. Add STARKFI_API_KEY in each host’s MCP server env, or export it and run setup again.\n"
    );
  } else {
    console.log("\nSTARKFI_API_KEY was saved in merged MCP configs (treat files like secrets).\n");
  }
  console.log("Restart Cursor fully after changing ~/.cursor/mcp.json.");
  console.log("Restart Claude Desktop after changing its config.");
  console.log(
    "Claude Code (user scope): claude mcp add --transport stdio --scope user --env STARKFI_API_KEY=$STARKFI_API_KEY starkfi -- npx -y starkfi-mcp"
  );
  console.log(
    "Or run: npx starkfi-agent-skills setup --claude-code-project (writes .mcp.json with ${STARKFI_API_KEY})\n"
  );
}

function parseArgs(argv) {
  const out = {
    dryRun: false,
    auto: false,
    cursor: true,
    claudeDesktop: true,
    claudeCodeProject: false,
    skillsTarget: /** @type {'cursor-user' | 'cursor-project'} */ ("cursor-user"),
  };
  for (const a of argv) {
    if (a === "--dry-run") out.dryRun = true;
    if (a === "--yes" || a === "-y") out.auto = true;
    if (a === "--no-cursor") out.cursor = false;
    if (a === "--no-claude-desktop") out.claudeDesktop = false;
    if (a === "--claude-code-project") out.claudeCodeProject = true;
    if (a === "--skills-project") out.skillsTarget = "cursor-project";
  }
  return out;
}

/** @param {string[]} argv process.argv.slice(2) */
function normalizeArgv(argv) {
  if (argv.length === 0) return { sub: "setup", flags: [] };
  if (argv[0] === "setup") return { sub: "setup", flags: argv.slice(1) };
  if (argv[0].startsWith("-")) return { sub: "setup", flags: argv };
  return { sub: argv[0], flags: argv.slice(1) };
}

export async function mainCli(argv) {
  const { sub, flags } = normalizeArgv(argv);
  if (sub === "setup") {
    const res = await runSetup(parseArgs(flags));
    printSummary(res);
    return;
  }
  console.log(`Unknown command: ${sub}`);
  console.log(
    "Usage: npx starkfi-agent-skills [setup] [--yes] [--dry-run] [--skills-project] [--claude-code-project] [--no-cursor] [--no-claude-desktop]"
  );
  process.exitCode = 1;
}
