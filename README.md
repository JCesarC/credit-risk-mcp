# credit-risk-mcp

[![CI](https://github.com/JCesarC/credit-risk-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/JCesarC/credit-risk-mcp/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![MCP SDK](https://img.shields.io/badge/MCP%20SDK-v2-black)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

An MCP (Model Context Protocol) server that gives AI agents credit-risk tools: loan payment calculation, rule-based applicant scoring and Mexican CLABE validation.

Connect it to Claude Desktop, Cursor, Grok Build or any MCP client, and the agent can evaluate a loan request with deterministic, testable calculations instead of doing the math itself.

## Demo

<!-- Replace this comment with the video: edit this file on github.com, drag the .mp4 here, and GitHub will insert a player link. -->

https://github.com/user-attachments/assets/REPLACE-WITH-VIDEO-ID

> Prompt used: *"A client earns 20,000 MXN/month, pays 6,000 in debt, has 3 months at their job and 1 late payment. They want 50,000 MXN over 12 months at 45% annual interest, and their CLABE is 002010077777777771. Should we approve this loan?"*
>
> The agent calls all three tools and rejects the loan: payment of 5,250.62 MXN/month, DTI of 56.3%, score 25, valid Banamex CLABE.

## Tools

| Tool | Input | Output |
| --- | --- | --- |
| `calculate_loan_payment` | `principal`, `annualRatePct`, `months`, `includeSchedule?` | Fixed monthly payment (French amortization), total interest and optional amortization schedule |
| `score_applicant` | `monthlyIncome`, `monthlyDebt`, `requestedPayment`, `monthsEmployed`, `latePayments12m` | Score 0–100, debt-to-income ratio, decision (`APPROVE`, `MANUAL_REVIEW`, `REJECT`) and the reasons behind it |
| `validate_clabe` | `clabe` | Whether the 18-digit CLABE is valid (check digit with weights 3-7-1), bank code and bank name |

All inputs are validated with Zod schemas. Invalid input returns an MCP tool error (`isError: true`) with a clear message instead of crashing the server.

### Scoring rules

| Rule | Penalty |
| --- | --- |
| DTI above 50% | −40 |
| DTI between 35% and 50% | −20 |
| Less than 6 months employed | −20 |
| Late payments in the last 12 months | −15 each, up to 3 |

Score ≥ 70 → `APPROVE` · 50–69 → `MANUAL_REVIEW` · below 50 → `REJECT`.

## Quick start

Requires Node.js 22.12 or later.

```bash
git clone https://github.com/JCesarC/credit-risk-mcp.git
cd credit-risk-mcp
npm install
npm run build
```

### Claude Desktop

Settings → Developer → Edit Config, then add:

```json
{
  "mcpServers": {
    "credit-risk": {
      "command": "node",
      "args": ["/absolute/path/to/credit-risk-mcp/dist/stdio.js"]
    }
  }
}
```

Restart Claude Desktop. If you use nvm or fnm, replace `node` with the full path from `which node`.

### Cursor / Grok Build

Create `.cursor/mcp.json` in your project (or `~/.cursor/mcp.json` for every project):

```json
{
  "mcpServers": {
    "credit-risk": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/credit-risk-mcp/dist/stdio.js"]
    }
  }
}
```

Or with the Grok Build CLI:

```bash
grok mcp add credit-risk -- node /absolute/path/to/credit-risk-mcp/dist/stdio.js
```

### MCP Inspector

```bash
# Web UI
npx @modelcontextprotocol/inspector node dist/stdio.js

# CLI
npx @modelcontextprotocol/inspector --cli node dist/stdio.js --method tools/list
npx @modelcontextprotocol/inspector --cli node dist/stdio.js \
  --method tools/call --tool-name validate_clabe --tool-arg clabe=002010077777777771
```

## Architecture

```
src/
├── finance.ts   # Pure domain logic (no MCP dependency): payments, scoring, CLABE
├── mcp-server.ts # createServer(): registers the tools and their Zod schemas
└── stdio.ts     # Entry point: connects the server to the stdio transport
test/
├── finance.test.ts  # Unit tests for the domain logic (written test-first)
└── server.test.ts   # Integration test: in-memory MCP client lists and calls the tools
```

The domain logic is kept separate from the protocol layer, so the financial calculations can be tested without MCP and reused in another transport (for example HTTP) without changes.

Built with the [MCP TypeScript SDK v2](https://www.npmjs.com/package/@modelcontextprotocol/server) (`@modelcontextprotocol/server`), Zod 4, TypeScript in strict mode and Vitest.

## Development

```bash
npm run dev:stdio # Run the stdio server from source with tsx
npm test         # Run unit and integration tests
npx vitest       # Watch mode
npm run build    # Compile to dist/
```

CI runs build and tests on Node 22 and 24 with GitHub Actions on every push and pull request.

## Roadmap

- Streamable HTTP transport for remote use
- MCP prompt `evaluate_loan_request` that chains the three tools
- MCP resource exposing the credit policy as markdown
- OAuth authorization for multi-user deployments

## Disclaimer

The scoring model is illustrative and intended for demonstration. It is not a real credit-risk model and must not be used for lending decisions.

## License

MIT
