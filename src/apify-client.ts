export interface ApifyRunOptions {
  actorId: string;
  input: Record<string, unknown>;
  memoryMbytes?: number;
  timeoutSecs?: number;
}

export class ApifyClientError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'ApifyClientError';
  }
}

/**
 * Execute a published Apify Actor synchronously and return its dataset items.
 * Reads APIFY_TOKEN from the environment (never logs or echoes the token).
 */
export async function runApifyActorSync<T = Record<string, unknown>>(
  opts: ApifyRunOptions,
): Promise<T[]> {
  const token = (process.env.APIFY_TOKEN ?? '').trim();
  if (!token) {
    throw new ApifyClientError(
      'Missing APIFY_TOKEN environment variable. Get a free API token at https://console.apify.com/settings/integrations and pass it via APIFY_TOKEN.',
    );
  }

  const memory = opts.memoryMbytes ?? 256;
  const timeout = opts.timeoutSecs ?? 90;
  const encodedActor = encodeURIComponent(opts.actorId);
  const url = `https://api.apify.com/v2/acts/${encodedActor}/run-sync-get-dataset-items?memory=${memory}&timeout=${timeout}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(opts.input),
      signal: AbortSignal.timeout((timeout + 15) * 1000),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ApifyClientError(`Network error calling Apify Actor ${opts.actorId}: ${msg}`);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const text = await res.text();
      detail = text.slice(0, 300);
    } catch {
      // ignore body read error
    }
    if (res.status === 401 || res.status === 403) {
      throw new ApifyClientError(
        `Apify authentication failed (HTTP ${res.status}). Check that your APIFY_TOKEN is valid.`,
        res.status,
      );
    }
    if (res.status === 402) {
      throw new ApifyClientError(
        `Apify account usage limit reached (HTTP 402). Check your Apify balance/plan.`,
        res.status,
      );
    }
    throw new ApifyClientError(
      `Apify Actor ${opts.actorId} returned HTTP ${res.status}${detail ? `: ${detail}` : ''}`,
      res.status,
    );
  }

  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new ApifyClientError(`Unexpected non-array dataset payload from ${opts.actorId}.`);
  }
  return data as T[];
}
