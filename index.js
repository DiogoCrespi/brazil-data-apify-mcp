#!/usr/bin/env node
/**
 * Brazil Data Scrapers (MCP) — stdio launcher.
 *
 * Exposes five pure-HTTP Apify Actors as MCP tools so any MCP client
 * (Claude, Cursor, etc.) can call Brazilian-data tools directly:
 *   - Doid17/brazil-cnpj-enricher    CNPJ / company enrichment (Receita Federal + QSA)
 *   - Doid17/pncp-licitacoes-brazil  PNCP public tenders (licitações)
 *   - Doid17/gupy-jobs-brazil        Gupy job listings
 *   - Doid17/quintoandar-brazil      QuintoAndar rentals
 *   - Doid17/workana-99freelas-jobs  Workana + 99Freelas freelance gigs
 *
 * Requires an Apify token at runtime (never hard-coded):
 *   APIFY_TOKEN=<your token>   (get one at https://console.apify.com/account/integrations)
 */
import { spawn } from 'node:child_process';

const TOOLS = [
  'Doid17/brazil-cnpj-enricher',
  'Doid17/pncp-licitacoes-brazil',
  'Doid17/gupy-jobs-brazil',
  'Doid17/quintoandar-brazil',
  'Doid17/workana-99freelas-jobs',
].join(',');

if (!process.env.APIFY_TOKEN) {
  process.stderr.write(
    '[brazil-data-apify-mcp] APIFY_TOKEN is not set. Get one at ' +
      'https://console.apify.com/account/integrations and pass it as the APIFY_TOKEN env var.\n',
  );
}

const child = spawn(
  'npx',
  ['-y', '@apify/actors-mcp-server', '--tools', TOOLS],
  { stdio: 'inherit', env: process.env },
);

child.on('exit', (code) => process.exit(code ?? 0));
child.on('error', (err) => {
  process.stderr.write(`[brazil-data-apify-mcp] failed to launch: ${err.message}\n`);
  process.exit(1);
});
