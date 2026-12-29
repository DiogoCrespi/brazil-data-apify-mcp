import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { formatCnpj, isValidCnpj, normalizeUf, validateYyyymmdd } from '../dist/validators.js';

test('CNPJ Mod-11 validator accepts valid Brazilian CNPJs and rejects invalid ones', () => {
  assert.equal(isValidCnpj('00.000.000/0001-91'), true); // Banco do Brasil
  assert.equal(isValidCnpj('18236120000158'), true); // Nubank
  assert.equal(isValidCnpj('33.000.167/0001-01'), true); // Petrobras
  assert.equal(isValidCnpj('18.236.120/0001-59'), false); // bad check digit
  assert.equal(isValidCnpj('11111111111111'), false); // repeated digits
  assert.equal(formatCnpj('18236120000158'), '18.236.120/0001-58');
});

test('UF and YYYYMMDD validators normalize valid inputs and reject bad inputs', () => {
  assert.equal(normalizeUf('sp'), 'SP');
  assert.equal(normalizeUf(' PR '), 'PR');
  assert.throws(() => normalizeUf('XX'), /Invalid Brazilian UF/);
  assert.equal(validateYyyymmdd('2026-12-29'), '20261229');
  assert.throws(() => validateYyyymmdd('2026/12/29'), /Invalid date/);
});

test('MCP stdio server responds to initialize and lists all 5 tools without APIFY_TOKEN', async () => {
  const proc = spawn(process.execPath, ['dist/index.js'], {
    cwd: process.cwd(),
    env: { PATH: process.env.PATH ?? '' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const responses = [];
  let buffer = '';
  proc.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let nl;
    while ((nl = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) responses.push(JSON.parse(line));
    }
  });

  const send = (msg) => proc.stdin.write(JSON.stringify(msg) + '\n');

  send({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test-client', version: '1.0.0' },
    },
  });

  await new Promise((r) => setTimeout(r, 350));
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });

  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && !responses.some((m) => m.id === 2)) {
    await new Promise((r) => setTimeout(r, 50));
  }

  proc.kill('SIGTERM');

  const initResp = responses.find((m) => m.id === 1);
  const toolsResp = responses.find((m) => m.id === 2);
  assert.ok(initResp?.result?.serverInfo?.name === 'brazil-data-apify-mcp');
  const toolNames = (toolsResp?.result?.tools ?? []).map((t) => t.name).sort();
  assert.deepEqual(toolNames, [
    'enrich_brazil_cnpj',
    'search_brazil_gupy_jobs',
    'search_brazil_pncp_tenders',
    'search_brazil_quintoandar_listings',
    'search_latam_freelance_jobs',
  ]);
});
