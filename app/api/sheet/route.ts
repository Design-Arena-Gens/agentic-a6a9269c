import { NextRequest } from 'next/server';
import { loadSheet } from '@/lib/sheets';
import { z } from 'zod';

const BodySchema = z.object({
  url: z.string().url().optional(),
  sheetId: z.string().optional(),
  gid: z.string().optional(),
  sheetName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const body = BodySchema.parse(json);
    const result = await loadSheet(body);
    return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err: any) {
    const msg = err?.message || 'Unknown error';
    return new Response(JSON.stringify({ error: msg }), { status: 400, headers: { 'content-type': 'application/json' } });
  }
}
