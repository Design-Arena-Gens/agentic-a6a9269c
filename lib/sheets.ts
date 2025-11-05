import Papa from 'papaparse';

export type ParsedSheet = {
  columns: string[];
  rows: Record<string, string>[];
  meta: {
    sheetId?: string;
    gid?: string;
    source: string;
    rowCount: number;
  };
};

function ensureHttps(url: string): string {
  if (url.startsWith('http://')) return url.replace('http://', 'https://');
  return url;
}

export function extractSheetInfo(input: { url?: string; sheetId?: string; gid?: string; sheetName?: string }) {
  const { url, sheetId, gid, sheetName } = input;
  if (sheetId) return { sheetId, gid, sheetName };
  if (!url) throw new Error('Provide a Google Sheet URL or sheetId');
  const u = new URL(ensureHttps(url));
  const parts = u.pathname.split('/').filter(Boolean);
  const idIndex = parts.findIndex((p) => p === 'd');
  const detectedId = idIndex !== -1 ? parts[idIndex + 1] : parts[2];
  const detectedGid = u.searchParams.get('gid') || undefined;
  const detectedName = u.searchParams.get('sheet') || undefined;
  if (!detectedId) throw new Error('Could not parse sheetId from URL');
  return { sheetId: detectedId, gid: detectedGid, sheetName: detectedName };
}

export function buildCsvUrl(info: { sheetId: string; gid?: string; sheetName?: string }): string {
  const { sheetId, gid, sheetName } = info;
  // Prefer CSV export when gid is known (stable)
  if (gid) return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${encodeURIComponent(gid)}`;
  // Fallback to gviz with sheet name when provided
  if (sheetName) return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
  // Last resort: default first sheet via gviz
  return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`;
}

export async function fetchCsv(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': 'agentic-a6a9269c/1.0' } });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Failed to fetch sheet (${res.status}): ${text.slice(0, 200)}`);
  }
  return await res.text();
}

export function parseCsv(csv: string): ParsedSheet {
  const parsed = Papa.parse<string[]>(csv, { skipEmptyLines: true });
  if (parsed.errors?.length) {
    throw new Error(`CSV parse error: ${parsed.errors[0]?.message ?? 'unknown'}`);
  }
  const data = parsed.data as string[][];
  if (!data.length) return { columns: [], rows: [], meta: { source: 'csv', rowCount: 0 } };
  const columns = data[0].map((h) => (h ?? '').toString().trim());
  const rows = data.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    columns.forEach((c, i) => {
      obj[c || `col_${i + 1}`] = (r[i] ?? '').toString();
    });
    return obj;
  });
  return { columns, rows, meta: { source: 'csv', rowCount: rows.length } };
}

export async function loadSheet(input: { url?: string; sheetId?: string; gid?: string; sheetName?: string }): Promise<ParsedSheet & { meta: ParsedSheet['meta'] & { sheetId?: string; gid?: string } }> {
  const info = extractSheetInfo(input);
  const csvUrl = buildCsvUrl(info);
  const csv = await fetchCsv(csvUrl);
  const parsed = parseCsv(csv);
  return { ...parsed, meta: { ...parsed.meta, sheetId: info.sheetId, gid: info.gid } };
}
