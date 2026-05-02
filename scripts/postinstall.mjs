#!/usr/bin/env node
/**
 * Post-install: print next step. Avoid mutating user home during CI or non-interactive installs.
 */
const isCi =
  process.env.CI === "true" ||
  process.env.CONTINUOUS_INTEGRATION === "true" ||
  process.env.SKIP_STARKFI_SKILLS_POSTINSTALL === "1";

if (isCi) {
  process.exit(0);
}

const msg = `
starkfi-agent-skills — installed.

Next step (configures Cursor skills + MCP, and Claude Desktop MCP on macOS):

  npx starkfi-agent-skills setup

Optional: set STARKFI_API_KEY before setup to skip the key prompt.
Auto-run setup on install: STARKFI_SKILLS_AUTO_SETUP=1 npm install starkfi-agent-skills
`;

console.log(msg);

if (process.env.STARKFI_SKILLS_AUTO_SETUP === "1") {
  const { runSetup } = await import("./setup.mjs");
  await runSetup({ auto: true });
}
