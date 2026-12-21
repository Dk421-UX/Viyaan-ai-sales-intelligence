import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export default function SalesIntelligence() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [summary, setSummary] = useState(null);
  const [imports, setImports] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = async () => {
    try {
      const [nextSummary, history] = await Promise.all([apiRequest('/sales-intelligence/summary'), apiRequest('/sales-intelligence/imports')]);
      setSummary(nextSummary); setImports(history || []);
    } catch (error) { setMessage(error.message); }
  };
  useEffect(() => { load(); }, []);
  const upload = async (confirm = false) => {
    if (!file) return;
    setBusy(true); setMessage('');
    try {
      const body = new FormData(); body.append('file', file);
      if (confirm) { body.append('mapping', JSON.stringify(preview.mapping)); body.append('duplicateMode', 'skip'); }
      const result = await apiRequest(`/sales-intelligence/${confirm ? 'import' : 'preview'}`, { method: 'POST', body });
      if (confirm) { setPreview(null); setFile(null); setMessage(`Imported ${result.importedRows} rows; skipped ${result.skippedRows}.`); await load(); }
      else setPreview(result);
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  };
  return <section style={{ maxWidth: 1100, margin: '0 auto' }}>
    <div className="content-card" style={{ marginBottom: 16 }}><h1 style={{ margin: 0 }}>Sales Intelligence</h1><p style={{ color: 'var(--text-secondary)' }}>Import verified sales activity and inspect deterministic business metrics.</p>
      <input type="file" accept=".csv" onChange={event => { setFile(event.target.files?.[0] || null); setPreview(null); }} />
      <button className="primary-button" disabled={!file || busy} onClick={() => upload(false)} style={{ marginLeft: 12 }}>{busy ? 'Working…' : 'Preview file'}</button>
      {message && <p role="alert" style={{ color: 'var(--text-secondary)' }}>{message}</p>}
    </div>
    {summary && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 16 }}>{[['Enquiries', summary.enquiries], ['Bookings', summary.bookings], ['Booking value', summary.bookingValue], ['Collected revenue', summary.collectedRevenue]].map(([label, value]) => <div className="content-card" key={label}><small>{label}</small><h2 style={{ margin: '6px 0' }}>{value ?? 0}</h2></div>)}</div>}
    {preview && <div className="content-card" style={{ marginBottom: 16 }}><h2>Review import</h2><p>{preview.totalRows} rows · {preview.duplicateRows} duplicate rows</p><p>Suggested mappings with low confidence must be corrected in the backend request before import.</p><pre style={{ maxHeight: 220, overflow: 'auto', background: 'var(--bg-app)', padding: 12 }}>{JSON.stringify(preview.preview, null, 2)}</pre><button className="primary-button" onClick={() => upload(true)} disabled={busy}>Confirm import</button></div>}
    <div className="content-card"><h2>Import history</h2>{imports.length === 0 ? <p>No imports yet.</p> : <table style={{ width: '100%' }}><thead><tr><th>File</th><th>Status</th><th>Rows</th><th>Imported</th><th>Date</th></tr></thead><tbody>{imports.map(item => <tr key={item.id}><td>{item.filename}</td><td>{item.status}</td><td>{item.total_rows}</td><td>{item.imported_rows}</td><td>{new Date(item.created_at).toLocaleString()}</td></tr>)}</tbody></table>}</div>
  </section>;
}
