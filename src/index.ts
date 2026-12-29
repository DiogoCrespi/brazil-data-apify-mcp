#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { runApifyActorSync } from './apify-client.js';
import { formatCnpj, isValidCnpj, normalizeCnpj, normalizeUf, validateYyyymmdd } from './validators.js';

export const ACTORS = {
  cnpj: 'Doid17~brazil-cnpj-enricher',
  pncp: 'Doid17~pncp-licitacoes-brazil',
  gupy: 'Doid17~gupy-jobs-brazil',
  quintoandar: 'Doid17~quintoandar-brazil',
  freelance: 'Doid17~workana-99freelas-jobs',
} as const;

function okResult(payload: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: message,
      },
    ],
  };
}

export function createBrazilDataServer(): McpServer {
  const server = new McpServer({
    name: 'brazil-data-apify-mcp',
    version: '1.1.0',
  });

  server.tool(
    'enrich_brazil_cnpj',
    'Validate and enrich one or more Brazilian company CNPJs with Receita Federal data (razão social, situação cadastral, CNAE, porte, capital social, Simples/MEI, address, phones, and full QSA partner list). Validates Mod-11 check digits locally before calling the multi-source enricher.',
    {
      cnpjs: z
        .array(z.string().min(14))
        .min(1)
        .max(50)
        .describe('List of Brazilian CNPJs (formatted XX.XXX.XXX/XXXX-XX or 14 raw digits).'),
      concurrency: z
        .number()
        .int()
        .min(1)
        .max(5)
        .default(2)
        .describe('Concurrent upstream lookups (1-5).'),
    },
    async ({ cnpjs, concurrency }) => {
      const valid: string[] = [];
      const invalid: string[] = [];
      const seen = new Set<string>();

      for (const raw of cnpjs) {
        const digits = normalizeCnpj(raw);
        if (!isValidCnpj(digits)) {
          invalid.push(raw);
          continue;
        }
        if (!seen.has(digits)) {
          seen.add(digits);
          valid.push(formatCnpj(digits));
        }
      }

      if (valid.length === 0) {
        return errorResult(
          `No valid Brazilian CNPJs provided. Rejected invalid check-digit values: ${invalid.join(', ')}`,
        );
      }

      try {
        const records = await runApifyActorSync({
          actorId: ACTORS.cnpj,
          input: { cnpjs: valid, concurrency, delayMs: 350 },
        });
        return okResult({
          actor: ACTORS.cnpj,
          requestedValid: valid.length,
          rejectedInvalid: invalid,
          returned: records.length,
          records,
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.tool(
    'search_brazil_pncp_tenders',
    'Search official Brazilian government public tenders (licitações, pregões eletrônicos, dispensas) from the PNCP open API (pncp.gov.br) with date window, modality, state (UF), keyword, and BRL value filters.',
    {
      daysBack: z
        .number()
        .int()
        .min(1)
        .max(90)
        .default(7)
        .describe('Days back from today (UTC-3) when startDate/endDate are omitted.'),
      startDate: z
        .string()
        .optional()
        .describe('Optional start date in YYYYMMDD or YYYY-MM-DD format.'),
      endDate: z
        .string()
        .optional()
        .describe('Optional end date in YYYYMMDD or YYYY-MM-DD format.'),
      modalidades: z
        .array(z.number().int().min(1).max(20))
        .default([6])
        .describe('PNCP modality codes (6 = Pregão Eletrônico, 8 = Dispensa de Licitação, 4 = Concorrência Eletrônica).'),
      uf: z
        .string()
        .optional()
        .describe('Optional 2-letter Brazilian state code (e.g. SP, PR, RJ, MG, DF).'),
      keywords: z
        .array(z.string())
        .optional()
        .describe('Optional accent-insensitive keywords matched against objetoCompra.'),
      minEstimatedValue: z
        .number()
        .min(0)
        .optional()
        .describe('Optional minimum estimated tender value in BRL.'),
      maxItems: z
        .number()
        .int()
        .min(1)
        .max(200)
        .default(20)
        .describe('Maximum matching tenders to return (1-200).'),
    },
    async ({ daysBack, startDate, endDate, modalidades, uf, keywords, minEstimatedValue, maxItems }) => {
      try {
        const input: Record<string, unknown> = {
          daysBack,
          modalidades,
          maxItems,
        };
        const di = validateYyyymmdd(startDate, 'startDate');
        const df = validateYyyymmdd(endDate, 'endDate');
        const normUf = normalizeUf(uf);
        if (di) input.dataInicial = di;
        if (df) input.dataFinal = df;
        if (normUf) input.uf = normUf;
        if (keywords && keywords.length > 0) input.keywords = keywords;
        if (minEstimatedValue !== undefined) input.minEstimatedValue = minEstimatedValue;

        const tenders = await runApifyActorSync({
          actorId: ACTORS.pncp,
          input,
          timeoutSecs: 120,
        });
        return okResult({
          actor: ACTORS.pncp,
          returned: tenders.length,
          tenders,
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.tool(
    'search_brazil_gupy_jobs',
    'Search Brazilian job openings on Gupy (portal.gupy.io) with multi-page pagination, workplace filters (remote, hybrid, on-site), and automatic Brazilian UF-to-state translation.',
    {
      searchTerms: z
        .array(z.string().min(1))
        .min(1)
        .max(10)
        .describe('Job search keywords (e.g. ["desenvolvedor", "dados"]).'),
      maxJobsPerTerm: z
        .number()
        .int()
        .min(1)
        .max(150)
        .default(20)
        .describe('Maximum jobs per search term (1-150).'),
      workplaceTypes: z
        .array(z.enum(['remote', 'hybrid', 'on-site']))
        .optional()
        .describe('Optional workplace filter: remote, hybrid, or on-site.'),
      state: z
        .string()
        .optional()
        .describe('Optional Brazilian state (2-letter UF like "SP" or full name like "São Paulo").'),
    },
    async ({ searchTerms, maxJobsPerTerm, workplaceTypes, state }) => {
      try {
        const input: Record<string, unknown> = {
          searchTerms,
          maxJobsPerTerm,
        };
        if (workplaceTypes && workplaceTypes.length > 0) input.workplaceTypes = workplaceTypes;
        if (state && state.trim()) input.state = state.trim();

        const jobs = await runApifyActorSync({
          actorId: ACTORS.gupy,
          input,
        });
        return okResult({
          actor: ACTORS.gupy,
          returned: jobs.length,
          jobs,
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.tool(
    'search_brazil_quintoandar_listings',
    'Search residential real estate listings (rent or sale) on QuintoAndar across Brazilian cities and neighborhoods with prices, condo/IPTU, total monthly cost, area, bedrooms, photos, and direct URLs.',
    {
      listingType: z
        .enum(['rent', 'sale'])
        .default('rent')
        .describe('Whether to search rental ("rent") or sale ("sale") listings.'),
      locations: z
        .array(z.string().min(3))
        .min(1)
        .max(5)
        .describe('City or neighborhood slugs (e.g. ["sao-paulo-sp-brasil", "pinheiros-sao-paulo-sp-brasil"]).'),
      maxListingsPerLocation: z
        .number()
        .int()
        .min(1)
        .max(150)
        .default(20)
        .describe('Maximum listings per location (1-150).'),
      minPrice: z.number().int().min(0).optional().describe('Optional minimum price in BRL.'),
      maxPrice: z.number().int().min(0).optional().describe('Optional maximum price in BRL.'),
      minBedrooms: z.number().int().min(1).max(10).optional().describe('Optional minimum bedroom count.'),
      furnishedOnly: z.boolean().default(false).describe('Return only furnished properties when true.'),
    },
    async ({ listingType, locations, maxListingsPerLocation, minPrice, maxPrice, minBedrooms, furnishedOnly }) => {
      try {
        const input: Record<string, unknown> = {
          listingType,
          locations,
          maxListingsPerLocation,
          furnishedOnly,
        };
        if (minPrice !== undefined) input.minPrice = minPrice;
        if (maxPrice !== undefined) input.maxPrice = maxPrice;
        if (minBedrooms !== undefined) input.minBedrooms = minBedrooms;

        const listings = await runApifyActorSync({
          actorId: ACTORS.quintoandar,
          input,
        });
        return okResult({
          actor: ACTORS.quintoandar,
          returned: listings.length,
          listings,
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.tool(
    'search_latam_freelance_jobs',
    'Extract fresh IT & software freelance project leads from Workana and 99Freelas (Brazil / LATAM) with optional keyword matching and low-competition filtering (maxProposals).',
    {
      sources: z
        .array(z.enum(['workana', '99freelas']))
        .min(1)
        .default(['workana', '99freelas'])
        .describe('Platforms to scrape: workana, 99freelas, or both.'),
      maxPagesPerSource: z
        .number()
        .int()
        .min(1)
        .max(5)
        .default(1)
        .describe('Pages to fetch per platform (1-5).'),
      keywords: z
        .array(z.string())
        .optional()
        .describe('Optional accent-insensitive keywords to filter project titles/descriptions.'),
      maxProposals: z
        .number()
        .int()
        .min(0)
        .max(500)
        .optional()
        .describe('Optional cap on current proposal count to find low-competition projects.'),
    },
    async ({ sources, maxPagesPerSource, keywords, maxProposals }) => {
      try {
        const input: Record<string, unknown> = {
          sources,
          maxPagesPerSource,
        };
        if (keywords && keywords.length > 0) input.keywords = keywords;
        if (maxProposals !== undefined) input.maxProposals = maxProposals;

        const projects = await runApifyActorSync({
          actorId: ACTORS.freelance,
          input,
        });
        return okResult({
          actor: ACTORS.freelance,
          returned: projects.length,
          projects,
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : String(err));
      }
    },
  );

  return server;
}

async function main(): Promise<void> {
  const server = createBrazilDataServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectRun) {
  main().catch((err) => {
    console.error('[brazil-data-apify-mcp] fatal error:', err);
    process.exit(1);
  });
}
