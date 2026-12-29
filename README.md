# Brazil Data Scrapers — MCP Server

[![Glama MCP server](https://glama.ai/mcp/servers/DiogoCrespi/brazil-data-apify-mcp/badge)](https://glama.ai/mcp/servers/DiogoCrespi/brazil-data-apify-mcp)

Listed on **[Glama](https://glama.ai/mcp/servers/DiogoCrespi/brazil-data-apify-mcp)** — browse the tools, check the quality score, and test the server online with the [MCP Inspector](https://glama.ai/mcp/inspector).

A TypeScript **Model Context Protocol (MCP)** server built with `@modelcontextprotocol/sdk` and `zod` that exposes **five structured Brazilian & LATAM data tools** over stdio:

- **`enrich_brazil_cnpj`** — Validates Brazilian CNPJ Mod-11 check digits locally and enriches companies with official Receita Federal data (`razão social`, `situação cadastral`, `CNAE`, `porte`, `capital social`, `Simples/MEI`, address, phones, and full `QSA` partner list) via a 4-source fallback Actor.
- **`search_brazil_pncp_tenders`** — Queries official Brazilian government public tenders (*licitações*, *pregões eletrônicos*, *dispensas*) from the PNCP open API (`pncp.gov.br`) with date window, modality, state (`UF`), accent-insensitive keyword, and BRL value filters.
- **`search_brazil_gupy_jobs`** — Searches Brazilian job openings on Gupy (`portal.gupy.io`) with multi-page pagination, `remote`/`hybrid`/`on-site` filters, and automatic UF-to-state normalization.
- **`search_brazil_quintoandar_listings`** — Extracts residential rental and sale property listings from QuintoAndar across Brazilian cities and neighborhoods (rent, condo/IPTU, total monthly cost, area, bedrooms, photos, direct URLs).
- **`search_latam_freelance_jobs`** — Scrapes fresh IT & software freelance project leads from Workana and 99Freelas with keyword matching and low-competition filtering (`maxProposals`).

## Architecture

- **MCP Server (`src/index.ts`):** Native `@modelcontextprotocol/sdk` (`McpServer` + `StdioServerTransport`) registering all 5 tools with strict Zod input schemas, local validation (`src/validators.ts`), and JSON-formatted tool responses.
- **Data Execution (`src/apify-client.ts`):** Calls the corresponding pure-HTTP Apify Actors (`Doid17~*`) via the Apify synchronous dataset REST endpoint using the caller's `APIFY_TOKEN` environment variable. Tool discovery (`tools/list`) works without any API token.
- **Zero credentials stored:** `APIFY_TOKEN` is read at runtime from the environment and never logged or persisted.

## Quick Start

### Requirements

- Node.js `>= 20`
- An Apify API token (`APIFY_TOKEN`) from <https://console.apify.com/settings/integrations>

### Build & Run Locally

```bash
npm install
npm run build
npm test
APIFY_TOKEN="<YOUR_APIFY_TOKEN>" node dist/index.js
```

### MCP Client Configuration (Claude Desktop / Cursor / Windsurf)

```json
{
  "mcpServers": {
    "brazil-data-apify": {
      "command": "node",
      "args": ["/path/to/brazil-data-apify-mcp/dist/index.js"],
      "env": {
        "APIFY_TOKEN": "<YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

### Docker

```bash
docker build -t brazil-data-apify-mcp .
docker run -i --rm -e APIFY_TOKEN="<YOUR_APIFY_TOKEN>" brazil-data-apify-mcp
```

## Tools Reference

| Tool | Required Inputs | Key Optional Filters |
| :--- | :--- | :--- |
| `enrich_brazil_cnpj` | `cnpjs` (1–50 CNPJs) | `concurrency` (1–5) |
| `search_brazil_pncp_tenders` | *(none; defaults to last 7 days)* | `daysBack`, `startDate`, `endDate`, `modalidades`, `uf`, `keywords`, `minEstimatedValue`, `maxItems` |
| `search_brazil_gupy_jobs` | `searchTerms` | `maxJobsPerTerm`, `workplaceTypes`, `state` |
| `search_brazil_quintoandar_listings` | `locations` | `listingType`, `maxListingsPerLocation`, `minPrice`, `maxPrice`, `minBedrooms`, `furnishedOnly` |
| `search_latam_freelance_jobs` | *(none; defaults to both platforms)* | `sources`, `maxPagesPerSource`, `keywords`, `maxProposals` |

## License

MIT
