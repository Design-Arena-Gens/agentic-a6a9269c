"use client";

import { useState } from 'react';

type SheetResult = {
  columns: string[];
  rows: Record<string, string>[];
  meta: { sheetId?: string; gid?: string; source: string; rowCount: number };
};

export default function Page() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SheetResult | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    setAnswer(null);
    try {
      const body: any = {};
      if (input.trim().startsWith('http')) body.url = input.trim();
      else body.sheetId = input.trim();
      const res = await fetch('/api/sheet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to load');
      setData(json);
    } catch (e: any) {
      setError(e?.message || 'Error');
    } finally {
      setLoading(false);
    }
  }

  async function ask() {
    if (!data) return;
    setAnswer(null);
    setError(null);
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, rows: data.rows.slice(0, 300) }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to ask');
      setAnswer(json.answer || json.rationale || '');
    } catch (e: any) {
      setError(e?.message || 'Error');
    }
  }

  return (
    <div className="container">
      <div className="header">
        <div className="title">Agentic Sheets</div>
        <span className="badge">Google Sheets ? Data ? Answers</span>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ gap: 8 }}>
          <input className="input" placeholder="Paste Google Sheet URL or Sheet ID" value={input} onChange={(e) => setInput(e.target.value)} />
          <button className="button" onClick={load} disabled={loading || !input.trim()}>{loading ? 'Loading?' : 'Load'}</button>
        </div>
        <div className="small" style={{ marginTop: 8 }}>
          Public sheets work out of the box. If your sheet is private, publish to the web (File ? Share ? Publish to web) or provide a public CSV link.
        </div>
        {error && <div className="small" style={{ color: '#ffb4b4', marginTop: 8 }}>{error}</div>}
      </div>

      {data && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="row wrap" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontWeight: 700 }}>Loaded {data.meta.rowCount} rows</div>
              <div className="small">Sheet ID: {data.meta.sheetId || 'n/a'} {data.meta.gid ? `(gid ${data.meta.gid})` : ''}</div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <input className="input" placeholder="Ask a question about this data" value={question} onChange={(e) => setQuestion(e.target.value)} />
              <button className="button secondary" onClick={ask} disabled={!question.trim()}>Ask</button>
            </div>
          </div>

          {answer && (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
              {answer}
            </div>
          )}

          <div className="tableWrap" style={{ marginTop: 16 }}>
            <table>
              <thead>
                <tr>
                  {data.columns.map((c) => (<th key={c}>{c}</th>))}
                </tr>
              </thead>
              <tbody>
                {data.rows.slice(0, 500).map((r, i) => (
                  <tr key={i}>
                    {data.columns.map((c) => (<td key={c}>{r[c]}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="small" style={{ marginTop: 8 }}>Showing up to 500 rows.</div>
        </div>
      )}
    </div>
  );
}
