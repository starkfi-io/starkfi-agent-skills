---
name: starkfi-api-rest
description: >-
  Guides direct StarkFi HTTP integration without MCP: base URL, x-api-key
  header, root-relative paths, and the ordered KYC sequence (prepare, OTP,
  verify, Didit session, status). Use when the user implements REST clients,
  curl, backend services, or webhooks against api.starkfi.io without starkfi-mcp.
disable-model-invocation: true
---

# StarkFi HTTP API — REST integration

## Defaults

- **Base URL:** `https://api.starkfi.io` (override only if your environment documents another host).
- **Auth:** header **`x-api-key: <STARKFI_API_KEY>`** on every request.
- **Paths:** **root-relative** (no `/api/` prefix), e.g. `POST /kyc/prepare`, `GET /kyc/status`.

## KYC sequence (public / hosted Didit)

Follow this order; use the **same email** everywhere (lowercase recommended). See [Getting started — KYC](https://starkfi.mintlify.app/getting-started).

| Step | Method | Path | Body / query |
|------|--------|------|----------------|
| 1 | POST | `/kyc/prepare` | `{ "email": "user@example.com" }` |
| 2a | POST | `/security/email/send-otp` | `{ "email": "user@example.com" }` |
| 2b | POST | `/security/email/verify-otp` | `{ "email": "...", "code": "123456" }` |
| 3 | POST | `/kyc/create/verify_public_kyc` | `{ "email": "..." }` — path segment must be **`verify_public_kyc`** exactly |
| 4 | GET | `/kyc/status?email=user@example.com` | Poll until user completes hosted flow |

**Typical issues:** `403 email_not_verified` → complete OTP first. `404 user_not_found` on OTP → call `/kyc/prepare` first. `404 method_not_found` → check path spelling for `verify_public_kyc`.

## Minimal curl (prepare)

```bash
curl --request POST \
  --url https://api.starkfi.io/kyc/prepare \
  --header 'Content-Type: application/json' \
  --header "x-api-key: $STARKFI_API_KEY" \
  --data '{"email":"user@example.com"}'
```

## Discovery for agents

- Full doc index: [https://starkfi.mintlify.app/llms.txt](https://starkfi.mintlify.app/llms.txt)
- Prefer **starkfi-mcp** tools when the host has MCP enabled; use this skill for custom SDKs, mobile apps, or server-side code that calls REST directly.

## MCP parity

The MCP tools `kyc_*` map to the same endpoints as the table above. Yield, orders, and StarkPay routes are also exposed as `yield_*`, `order_*`, and `starkpay_*` tools—use [starkfi-mcp-yield](starkfi-mcp-yield/SKILL.md), [starkfi-mcp-payments](starkfi-mcp-payments/SKILL.md), and official docs for field-level request bodies.
