export const BRAZIL_UFS = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]);

/** Strip all non-digit characters from a CNPJ string. */
export function normalizeCnpj(raw: string): string {
  return raw.replace(/\D/g, '');
}

/** Validate a 14-digit Brazilian CNPJ using the official Mod-11 check digits. */
export function isValidCnpj(raw: string): boolean {
  const digits = normalizeCnpj(raw);
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (base: string, weights: number[]): number => {
    let sum = 0;
    for (let i = 0; i < weights.length; i += 1) {
      sum += Number(base[i]) * weights[i];
    }
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const d1 = calcDigit(digits.slice(0, 12), w1);
  const d2 = calcDigit(digits.slice(0, 12) + String(d1), w2);
  return digits.endsWith(`${d1}${d2}`);
}

/** Format a 14-digit CNPJ as XX.XXX.XXX/XXXX-XX. */
export function formatCnpj(raw: string): string {
  const d = normalizeCnpj(raw);
  if (d.length !== 14) return raw;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** Normalize optional 2-letter Brazilian state code (UF). */
export function normalizeUf(raw?: string): string | undefined {
  if (!raw) return undefined;
  const uf = raw.trim().toUpperCase();
  if (!uf) return undefined;
  if (!BRAZIL_UFS.has(uf)) {
    throw new Error(`Invalid Brazilian UF "${raw}". Expected a 2-letter code such as SP, RJ, PR, MG, or DF.`);
  }
  return uf;
}

/** Validate YYYYMMDD date format used by the PNCP API. */
export function validateYyyymmdd(raw?: string, fieldName = 'date'): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/-/g, '');
  if (!/^\d{8}$/.test(cleaned)) {
    throw new Error(`Invalid ${fieldName} "${raw}". Expected YYYYMMDD (e.g. 20261201) or YYYY-MM-DD.`);
  }
  return cleaned;
}
