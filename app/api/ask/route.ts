import { NextRequest } from 'next/server';
import { z } from 'zod';

const BodySchema = z.object({
  question: z.string().min(3),
  rows: z.array(z.record(z.string(), z.string())).max(500),
});

export async function POST(req: NextRequest) {
  try {
    const body = BodySchema.parse(await req.json());
    const { question, rows } = body;

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      // Fallback: Return a very simple heuristic answer
      const sample = rows.slice(0, 10);
      const columns = sample.length ? Object.keys(sample[0]) : [];
      const response = {
        answer: `Model not configured. Showing basic info. Rows: ${rows.length}, Columns: ${columns.join(', ')}`,
        rationale: 'Set OPENAI_API_KEY to enable AI answers.',
      };
      return new Response(JSON.stringify(response), { status: 200, headers: { 'content-type': 'application/json' } });
    }

    const systemPrompt = `You are a helpful data analyst. You will be given a JSON array of rows from a spreadsheet and a user's question. Reason carefully and answer succinctly. If the question cannot be answered from the provided data, say so.`;

    const content = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Question: ${question}\nRows (JSON): ${JSON.stringify(rows).slice(0, 120000)}` },
    ];

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: content,
        temperature: 0.2,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenAI error ${res.status}: ${text.slice(0, 200)}`);
    }
    const data = await res.json();
    const answer = data.choices?.[0]?.message?.content ?? 'No answer';
    return new Response(JSON.stringify({ answer }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Unknown error' }), { status: 400, headers: { 'content-type': 'application/json' } });
  }
}
