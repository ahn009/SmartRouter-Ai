# SmartRoute AI

> Intelligent CLI dispatcher that routes AI coding tasks to the best tool -- Claude Code or OpenAI Codex CLI -- using your existing subscriptions. Zero API keys. Zero extra cost.

## How It Works

SmartRoute analyzes your prompt locally (no API calls), classifies the task type and complexity, then dispatches it to the best CLI tool you already have installed:

```
You: smartroute "fix the TypeError in auth.ts line 45"
                    |
           [Local Classifier]
           task=debugging, complexity=4
                    |
              [Router Table]
           debugging+mid = claude/sonnet
                    |
         [Spawns Claude Code CLI]
     claude -p "fix the..." --model claude-sonnet-4-6
                    |
         [Streams output to terminal]
```

**No API keys. No API calls. No extra cost.**

SmartRoute spawns `claude` and `codex` as child processes. Each tool handles its own authentication through your existing subscription (Claude Code Max, ChatGPT Plus/Pro).

## Installation

```bash
# Clone and build
git clone <repo-url>
cd smartroute-ai
npm install
npm run build
npm link

# Run setup
smartroute setup
```

### Prerequisites

- **Node.js 20+**
- At least one of:
  - **Claude Code** (`npm install -g @anthropic-ai/claude-code`) with Max plan
  - **Codex CLI** (`npm install -g @openai/codex`) with ChatGPT Plus/Pro

## Usage

### Basic Usage

```bash
# Just replace "claude" with "smartroute" in your workflow
smartroute "fix the bug in server.ts"

# SmartRoute picks the best tool + model automatically
smartroute "write tests for the user service"
# -> Uses haiku (simple test writing, saves quota)

smartroute "refactor the payment module to support Stripe and PayPal"
# -> Uses opus (complex refactoring, gets it right first time)

smartroute "what does map do in JavaScript?"
# -> Uses haiku (quick answer, fast + cheap)
```

### Options

```bash
# Force a specific tool
smartroute --prefer claude "your prompt"
smartroute --prefer codex "your prompt"

# Force a specific model
smartroute --model claude-opus-4-5 "your prompt"

# Routing strategy
smartroute --budget fast "your prompt"      # Always cheapest/fastest
smartroute --budget quality "your prompt"   # Always best model
smartroute --budget balanced "your prompt"  # Use routing table (default)

# See what would happen without executing
smartroute --dry-run "fix the bug in server.ts"
# Output: task=debugging, complexity=3, tool=claude, model=sonnet-4-6

# See classification details
smartroute --verbose "your prompt"

# Read prompt from stdin
echo "fix the bug" | smartroute --pipe

# Interactive REPL mode
smartroute --interactive
```

### Commands

| Command | Description |
|---|---|
| `smartroute "prompt"` | Route and execute the prompt |
| `smartroute --interactive` | Start REPL mode |
| `smartroute --pipe` | Read prompt from stdin |
| `smartroute setup` | Run setup wizard |
| `smartroute stats` | Show today's routing stats |
| `smartroute stats --week` | Show weekly stats |
| `smartroute history --last 20` | Show last 20 routing decisions |
| `smartroute config` | Open config in editor |
| `smartroute doctor` | Diagnose configuration issues |
| `smartroute doctor --providers` | Deep provider diagnostics (auth/models/compatibility) |
| `smartroute doctor --providers --fix` | Auto-fix config with healthiest provider |

## Routing Table

SmartRoute uses a routing matrix to pick the best tool + model:

| Task Type | Simple (1-3) | Medium (4-6) | Complex (7-10) |
|---|---|---|---|
| Code Generation | claude/haiku | claude/sonnet | claude/sonnet |
| Debugging | claude/sonnet | claude/sonnet | claude/opus |
| Refactoring | claude/sonnet | claude/opus | claude/opus |
| Explanation | claude/haiku | claude/sonnet | codex/o4-mini |
| Test Writing | claude/haiku | claude/sonnet | claude/sonnet |
| Documentation | claude/haiku | claude/sonnet | claude/sonnet |
| Code Review | claude/sonnet | claude/opus | claude/opus |
| Quick Answer | claude/haiku | claude/haiku | claude/sonnet |

## Classification

The classifier runs 100% locally in <5ms using three layers:

1. **Keyword/Pattern Matching** - Fast regex matching against known task patterns
2. **Context Signals** - Detects stack traces, file paths, code blocks, prompt length
3. **Complexity Scoring** - Scores 1-10 based on word count, file count, technical depth, constraints

## Configuration

Config file at `~/.smartroute/config.yaml`:

```yaml
tools:
  claude:
    enabled: true
    binary: claude
    models: [claude-haiku-4-5, claude-sonnet-4-6, claude-opus-4-5]
    default_model: claude-sonnet-4-6
  codex:
    enabled: true
    binary: codex
    models: [o4-mini, gpt-4o, gpt-4.1]
    default_model: o4-mini

routing:
  default_tool: claude
  strategy: balanced
  session_timeout_min: 5

overrides:
  - pattern: "rust"
    tool: claude
    model: claude-opus-4-5
  - pattern: "python test"
    tool: claude
    model: claude-sonnet-4-6
```

## Architecture

```
smartroute-ai/
├── src/
│   ├── cli.ts                 # CLI entry point + arg parsing
│   ├── classifier/            # Local task classification (3 layers)
│   │   ├── keywords.ts        # Pattern/regex matching
│   │   ├── context.ts         # Context signal analysis
│   │   └── complexity.ts      # Complexity scoring
│   ├── router/                # Routing decision engine
│   │   ├── index.ts           # Decision logic + overrides
│   │   └── routing-table.ts   # Default routing matrix
│   ├── session/               # Session tracking + affinity
│   ├── providers/             # Provider adapters + diagnostics
│   │   ├── claude.ts          # Claude Code adapter
│   │   ├── codex.ts           # Codex CLI adapter
│   │   ├── doctor.ts          # Provider diagnostics engine
│   │   ├── health.ts          # Provider health cache
│   │   └── model-cache.ts     # Model compatibility cache
│   ├── executor/              # Unified executor (uses provider adapters)
│   ├── fallback/              # Retry + fallback logic
│   ├── analytics/             # SQLite logging + reporting
│   ├── config/                # YAML config loader
│   └── setup/                 # Setup wizard
└── tests/                     # Vitest test suite
```

## Session Affinity

SmartRoute tracks your working session. If you send a follow-up within 5 minutes and the task type hasn't changed drastically, it keeps using the same tool + model. This avoids context loss.

## Fallback System

- **Provider health tracking**: Each provider's availability/latency is monitored and cached in `~/.smartroute/provider-health.json` with 5-minute TTL
- **Intelligent fallback**: If primary provider fails (rate limit, auth error, timeout), SmartRoute automatically retries with alternate healthy provider
- **Model compatibility cache**: Dynamically tracks which models are supported by each provider (e.g., if Codex rejects a model, SmartRoute auto-tries `gpt-4o` or `gpt-4.1` fallbacks and caches the result in `~/.smartroute/model-compat.json`)
- **Circuit breaker**: If a tool fails 3+ times in 10 minutes, it's temporarily skipped in routing
- **Rate limit mitigation**: Detected rate limits trigger 15-minute cooldown for that provider

### Provider Doctor

Run diagnostics to verify your setup:

```bash
# Basic diagnostics
smartroute doctor

# Deep provider diagnostics (checks auth, models, non-interactive mode)
smartroute doctor --providers

# Auto-fix: sets default_tool to healthiest authenticated provider
smartroute doctor --providers --fix
```

**Example output:**
```
✓ claude | enabled=true installed=true nonInteractive=true auth=true
  version: 2.1.145 (Claude Code)
✓ codex | enabled=true installed=true nonInteractive=true auth=true
  version: codex-cli 0.131.0
! gemini | enabled=true installed=false nonInteractive=false auth=false
  notes: binary not found

Auto-fix: set default_tool=claude
```

## Analytics

```bash
# Today's summary
smartroute stats
# Today: 47 requests
# Claude: 42 (89%) | Codex: 5 (11%)
# Models: haiku 18 | sonnet 22 | opus 2 | o4-mini 5

# Weekly breakdown
smartroute stats --week

# Recent history
smartroute history --last 10
```

## Development

```bash
npm install
npm run build
npm test
npm run dev  # Watch mode
```

## License

MIT
