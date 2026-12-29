# Brazil Data Scrapers (MCP)

**Five MCP tools for Brazilian data, via Apify** — CNPJ / company enrichment (Receita Federal + QSA), PNCP public tenders (*licitações*), Gupy jobs, QuintoAndar rentals, and Workana / 99Freelas freelance gigs. Each tool is a live, pure-HTTP Apify Actor, so any MCP client (Claude, Cursor, …) or AI agent can pull Brazil-specific data directly.

## Tools

| Tool (Apify Actor) | What it returns |
| :-- | :-- |
| `Doid17/brazil-cnpj-enricher` | Receita Federal data for any CNPJ: razão social, situação cadastral, CNAE, porte, capital social, Simples/MEI, address, phones, full QSA (partners). Multi-source cascade with check-digit validation. |
| `Doid17/pncp-licitacoes-brazil` | Official public tenders (*licitações*) from PNCP (pncp.gov.br), filterable by modality, UF, keyword, date and BRL value. |
| `Doid17/gupy-jobs-brazil` | Brazilian job listings from portal.gupy.io, fast pagination. |
| `Doid17/quintoandar-brazil` | QuintoAndar residential rental listings. |
| `Doid17/workana-99freelas-jobs` | Freelance gigs from Workana + 99Freelas (LATAM leads). |

## Install / run

Requires Node 22+ and an **Apify token** (`APIFY_TOKEN`) — get one at <https://console.apify.com/account/integrations>. Billing is pay-per-event on Apify; the token is yours and is never stored in this repo.

### MCP client config (local / stdio)

```json
{
  "mcpServers": {
    "brazil-data-apify": {
      "command": "npx",
      "args": [
        "-y", "@apify/actors-mcp-server",
        "--tools", "Doid17/brazil-cnpj-enricher,Doid17/pncp-licitacoes-brazil,Doid17/gupy-jobs-brazil,Doid17/quintoandar-brazil,Doid17/workana-99freelas-jobs"
      ],
      "env": { "APIFY_TOKEN": "<YOUR_APIFY_TOKEN>" }
    }
  }
}
```

### Remote / hosted (no install)

Apify hosts the MCP server — point your client at it:

```json
{
  "mcpServers": {
    "brazil-data-apify": {
      "url": "https://mcp.apify.com?tools=Doid17/brazil-cnpj-enricher,Doid17/pncp-licitacoes-brazil,Doid17/gupy-jobs-brazil,Doid17/quintoandar-brazil,Doid17/workana-99freelas-jobs",
      "headers": { "Authorization": "Bearer <YOUR_APIFY_TOKEN>" }
    }
  }
}
```

### This repo's launcher

`npx brazil-data-apify-mcp` (or `node index.js`) launches the same stdio server scoped to the five tools, reading `APIFY_TOKEN` from the environment.

## Related

Full source for the Actors, a unified REST + OpenAPI gateway, and n8n templates: <https://github.com/DiogoCrespi/apify-actors-br>.

## License

MIT
