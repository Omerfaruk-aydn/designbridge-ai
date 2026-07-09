# DesignBridge AI

<p align="center">
  <b>Agent-native infrastructure layer</b><br>
  Figma design files → AI-readable design tokens → Production-ready code
</p>

---

## What is DesignBridge AI?

AI coding agents (Claude Code, Cursor, Copilot, Windsurf) write great code — but they don't know your design system. A raw Figma API response is ~300KB of noise: coordinates, plugin data, invisible layers. Feed this to an agent and its context window fills with garbage.

**DesignBridge AI** sits between Figma and your AI agent. It parses Figma files into a **token-efficient format** (`design.json` + `DESIGN.md`) that agents consume natively — reducing raw output by **~90%** while preserving all semantic design intent.

```
Figma API (dirty, 300KB ghost entries)
        │
        ▼  DesignBridge Parsing Engine
  ┌─ Color extraction   (hex normalization, delta-E clustering)
  ├─ Typography scale   (frequency-based type hierarchy)
  ├─ Spacing system     (auto-layout analysis, outlier detection)
  ├─ Component catalog  (variant properties → prop mapping)
  └─ Token optimization (strip coordinates, plugins, invisibles)
        │
        ▼
  design.json (~4KB, semantic, machine-readable)
  DESIGN.md  (~6KB, agent-native context)
        │
        ▼
  🤖 AI Agent: "Kodla" → uses real tokens, not guesses
```

---

## Features

| | |
|---|---|
| 🎨 **Token Extraction** | Colors, typography, spacing, radii, shadows |
| 🧩 **Component Analysis** | VARIANT → props mapping, token-reference tracking |
| 🤖 **Agent-Native** | `DESIGN.md` — AI agents' preferred consumption format |
| 🔄 **Auto-Sync** | Figma webhook → automatic resync on file change |
| 🛠️ **CLI** | `designbridge login | init | sync | diff | get | rules | status` |
| 🖥️ **Dashboard** | Next.js 15 dark-themed project management UI |
| 🔌 **MCP Server** | 4 tools for Cline/Claude Code/Cursor via stdio transport |
| 🔐 **Auth** | JWT + OAuth2 (GitHub/Figma) + RBAC workspace roles |
| 💳 **Billing** | Stripe — plans, usage tracking, checkout sessions |
| 🧪 **Tests** | 161 tests: unit + integration + API snapshot tests |
| 🐳 **Docker** | PostgreSQL 16 + Redis 7 in `docker compose up` |


## Quick Start

```bash
git clone https://github.com/your-org/designbridge-ai.git && cd designbridge-ai
pnpm install && pnpm db:up && pnpm db:migrate && pnpm dev
```

```bash
# CLI
pnpm --filter designbridge-cli exec designbridge login
pnpm --filter designbridge-cli exec designbridge init   # Connect Figma
pnpm --filter designbridge-cli exec designbridge sync   # Pull tokens
pnpm --filter designbridge-cli exec designbridge get colors
```

## Services

| Service | Port | Tech |
|---------|------|------|
| `apps/api` | `3001` | Fastify 5, Prisma, BullMQ |
| `apps/web` | `3000` | Next.js 15, Tailwind v4, React 19 |
| `apps/cli` | — | Commander.js, Chalk, Inquirer |
| `apps/mcp` | stdio | @modelcontextprotocol/sdk |

## CLI Commands

```
designbridge [command]

Commands:
  login              Authenticate
  init [--workspace] Create .designbridge/config.json
  sync [--force]     Pull + parse Figma → design.json/DESIGN.md
  status             Project & sync status
  get <colors|typography|spacing|components>   Query tokens
  diff [--from --to] Show design changes
  rules              Generate .clinerules for AI agents

Options:  --json, -q, --version, --help
Exit codes: 0=ok 1=general 2=auth 3=figma 4=rate-limit 5=network

## MCP Tools (Cline/Claude Code/Cursor)

Add to `~/.cline/data/settings/cline_mcp_settings.json`:

```json
{
  "mcpServers": {
    "designbridge": {
      "command": "npx",
      "args": ["tsx", "apps/mcp/src/index.ts"],
      "env": {
        "DESIGNBRIDGE_API_URL": "http://localhost:3001/v1",
        "DESIGNBRIDGE_TOKEN": "<token>"
      }
    }
  }
}
```

| Tool | Args | Description |
|------|------|-------------|
| `get_design_tokens` | `projectId`, `category?` | Colors, typography, spacing |
| `get_component_spec` | `projectId`, `componentName` | Variants, used tokens, props |
| `search_components` | `projectId`, `query` | Search by keyword |
| `check_design_compliance` | `projectId`, `codeColors?`, `codeSpacing?` | Validate vs design system |

## API Reference

Base: `http://localhost:3001/v1`

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | — | Create account |
| POST | `/auth/login` | — | Access + refresh tokens |
| POST | `/auth/refresh` | — | Rotate refresh token |
| GET | `/auth/me` | ✅ | Current user profile |

### Workspaces
| Method | Endpoint | Auth | Role |
|--------|----------|------|------|
| GET | `/workspaces` | ✅ | Member |
| POST | `/workspaces` | ✅ | — |
| GET | `/workspaces/:id` | ✅ | Member |
| DELETE | `/workspaces/:id` | ✅ | OWNER |
| GET | `/workspaces/:id/members` | ✅ | Member |
| POST | `/workspaces/:id/members/invite` | ✅ | OWNER/ADMIN |
| PATCH | `/workspaces/:id/members/:uid` | ✅ | OWNER/ADMIN |
| DELETE | `/workspaces/:id/members/:uid` | ✅ | OWNER/ADMIN |

### Projects & Sync
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/workspaces/:wsId/projects` | List projects |
| POST | `/workspaces/:wsId/projects` | Create project |
| GET | `/projects/:id` | Detail + latest snapshot |
| PATCH | `/projects/:id` | Update project |
| DELETE | `/projects/:id` | Delete project |
| POST | `/projects/:id/sync` | Trigger sync |
| GET | `/sync-jobs/:jobId` | Sync status |
| GET | `/projects/:id/snapshots` | All snapshots |
| GET | `/projects/:id/snapshots/latest` | designJson + designMd |

### Billing & Webhooks
| Method | Endpoint | Description |
|--------|----------|-------------|

## Architecture

```
┌────────────┬──────────────────┬──────────────┬──────────────┐
│  apps/cli  │    apps/web      │  apps/mcp    │   apps/api   │
│  Commander │   Next.js 15     │  MCP Server  │  Fastify 5   │
│  CLI tool  │   Dashboard      │  4 Tools     │  Core API    │
├────────────┼──────────────────┼──────────────┼──────────────┤
│  Terminal  │   Port 3000      │  Stdio       │ Port 3001    │
└────────────┴──────────────────┴──────────────┴──────────────┘
packages/  shared-types | eslint-config | ui
infra/     docker-compose (PostgreSQL 16 + Redis 7)
```

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| API | Fastify 5, TypeScript strict, Prisma ORM, BullMQ |
| Dashboard | Next.js 15, React 19, Tailwind CSS v4 |
| CLI | Commander.js, Chalk, @inquirer/prompts |
| MCP | @modelcontextprotocol/sdk, stdio transport |
| Database | PostgreSQL 16 |
| Queue | Redis 7 + BullMQ |
| Auth | JWT HS256, OAuth 2.0 (GitHub, Figma) |
| Validation | Zod (runtime) + TypeScript (compile-time) |
| Monorepo | Turborepo + pnpm workspaces |
| CI/CD | GitHub Actions (lint, type-check, test, build, design-check) |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection |
| `JWT_ACCESS_SECRET` | ✅ | HS256 (min 32 chars) |
| `JWT_REFRESH_SECRET` | ✅ | Refresh token secret |
| `TOKEN_ENCRYPTION_KEY` | ✅ | AES-256-GCM (32 bytes base64) |
| `REDIS_URL` | — | Redis (default: localhost:6379) |
| `FIGMA_OAUTH_CLIENT_ID` | — | Figma OAuth |
| `FIGMA_OAUTH_CLIENT_SECRET` | — | Figma secret |
| `STRIPE_SECRET_KEY` | — | Stripe key |
| `PORT` | — | API port (default: 3001) |

## Project Structure

```
designbridge-ai/
├── apps/
│   ├── api/                      # Core API
│   │   ├── src/
│   │   │   ├── routes/           # auth, workspace, project, sync, billing, webhooks, health
│   │   │   ├── services/         # auth, figma, oauth, billing, sync, webhook-debounce
│   │   │   │   └── parsing/      # color, typography, spacing, component extractors
│   │   │   ├── plugins/          # auth, error-handler, rate-limit, request-id
│   │   │   ├── middleware/        # RBAC (OWNER, ADMIN, DEVELOPER, VIEWER)
│   │   │   ├── schemas/          # Zod schemas (auth, project, billing, workspace)
│   │   │   ├── db/               # Prisma client
│   │   │   ├── utils/            # errors, crypto utilities
│   │   │   └── config/           # env.ts (Zod-validated at startup)
│   │   ├── prisma/               # schema.prisma + 3 migrations
│   │   └── test/                 # 17 test files, 161 tests
│   ├── web/                      # Next.js 15 Dashboard
│   │   └── src/
│   │       ├── app/(auth)/       # login, register
│   │       ├── app/(dashboard)/  # projects list, project detail
│   │       └── lib/              # api-client, auth-context (React context)
│   ├── cli/                      # designbridge CLI
│   │   ├── src/commands/         # login, init, sync, status, get, diff, rules
│   │   ├── src/lib/              # config, api-client, typed errors
│   │   └── bin/                  # entry point
│   └── mcp/                      # MCP Protocol Server
│       └── src/                  # 4 tools, stdio transport
├── packages/
│   ├── shared-types/             # design-schema.ts, api-contracts.ts
│   └── eslint-config/            # Shared ESLint flat config
├── infra/docker/                 # docker-compose.yml
├── .github/workflows/            # ci.yml, design-check.yml
├── scripts/                      # debug-api.mjs, generate-rules.mjs
├── turbo.json                    # Turborepo pipeline
└── pnpm-workspace.yaml           # Workspace definition
```

## Testing

```bash
pnpm test          # All tests (161)
pnpm type-check    # Type-check all 4 packages
pnpm lint          # ESLint all packages
```

```
Test Files  17 passed
Tests       161 (130 passed, 26 skipped DB-dependent, 0 failed)
```

- **Unit (60%)**: parsing engine, auth crypto, token encryption, extractors
- **Integration (30%)**: API endpoints + mock Figma fixtures
- **E2E (10%)**: Playwright for critical dashboard flows

## Roadmap

- [x] **Sprint 0-3**: Core API — Auth, Figma parsing, sync queue
- [x] **Sprint 4**: `designbridge` CLI (8 commands)
- [x] **Sprint 5**: Dashboard MVP (Next.js 15 + Tailwind v4)
- [x] **Sprint 6-8**: MCP server, webhooks, RBAC, team management
- [x] **Sprint 9-10**: Stripe billing, design compliance CI Action
- [ ] **Phase 2**: Sketch/Penpot support, SSO, self-hosted
- [ ] **Phase 3**: Figma write-back, audit logs, enterprise RBAC

## License

MIT © DesignBridge AI

<p align="center">
  <sub>AI agents that code with design intent — not guesswork.</sub>
</p>

| GET | `/workspaces/:id/billing` | Plan + usage |
| POST | `/workspaces/:id/billing/checkout-session` | Stripe checkout |
| POST | `/webhooks/figma` | Figma file_update (HMAC-SHA256) |
| POST | `/webhooks/stripe` | Stripe events |

```
