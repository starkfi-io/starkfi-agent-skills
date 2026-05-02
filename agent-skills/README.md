# StarkFi agent skills

These folders are **Cursor Agent Skills** (each contains `SKILL.md`). They teach the assistant how to use the **StarkFi MCP server** (`starkfi-mcp` on npm) and, when needed, the **HTTP API** directly.

## Index

| Skill | Use when |
|-------|----------|
| [starkfi-mcp-overview](starkfi-mcp-overview/SKILL.md) | Configuring MCP, env vars, tool prefixes, API host |
| [starkfi-mcp-yield](starkfi-mcp-yield/SKILL.md) | Yield, deposit, withdraw, rebalance, broadcast |
| [starkfi-mcp-payments](starkfi-mcp-payments/SKILL.md) | Orders, StarkPay, PIX/card flows |
| [starkfi-mcp-kyc-compliance](starkfi-mcp-kyc-compliance/SKILL.md) | KYC, OTP, Didit session, status |
| [starkfi-api-rest](starkfi-api-rest/SKILL.md) | REST-only integration without MCP |

## Install

```bash
npx starkfi-agent-skills setup
```

Copies skills into `~/.cursor/skills/` and merges the **starkfi** MCP entry for Cursor and Claude Desktop. See the package [README.md](../README.md) for flags and Claude Code.
