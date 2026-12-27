import { useState } from 'react';
import { Link2, Image, PencilLine } from 'lucide-react';
import api from '../services/api';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';

async function recognize(file, progress) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12582912) {
    throw Error('Choose a PNG, JPG or WebP image up to 12 MB.');
  }
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath, corePath, langPath: location.origin + '/ocr',
    logger: e => progress(e.status === 'recognizing text' ? 'Reading photo ' + Math.round(100 * e.progress) + '%' : 'Loading text reader…')
  });
  try {
    const result = await worker.recognize(file);
    if (!result.data.text.trim()) throw Error('No text found. Try a sharper photo.');
    return result.data.text.slice(0, 50000);
  } finally {
    await worker.terminate();
  }
}

export default function HackathonImport({ apply, review, showRounds, busy, setBusy }) {
  const [mode, setMode] = useState('Manual');
  const [url, setUrl] = useState('');
  const [text, setText] = useState(review?.text || '');
  const [error, setError] = useState('');
  async function read(file, pasted = false) {
    setError('');
    setBusy('Reading listing…');
    try {
      const link = mode === 'Link' && !pasted;
      if (link && !/^https?:\/\//i.test(url.trim())) throw Error('Paste a public http or https link.');
      const source = file ? await recognize(file, setBusy) : text;
      if (!link) setText(source);
      const { data } = await api.post('/hackathons/import', link ? { url: url.trim() } : { text: source });
      setText(data.text);
      apply({ ...data, draft: { ...data.draft, eventUrl: link || pasted ? url.trim() : '' } });
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Import failed. Try manual entry.');
    } finally {
      setBusy('');
    }
  }
  return <section className="hack-import">
    <div className="hack-row">
      <strong>Add from</strong>
      {[[Link2, 'Link'], [Image, 'Photo'], [PencilLine, 'Manual']].map(([Icon, label]) =>
        <button key={label} type="button" disabled={!!busy} aria-pressed={mode === label}
          className={'btn ' + (mode === label ? 'btn-primary' : 'btn-secondary')}
          onClick={() => { setMode(label); setError(''); }}><Icon size={14}/>{label}</button>)}
    </div>
    {mode === 'Link' && <div className="hack-row">
      <input className="form-input" aria-label="Public event link" placeholder="https://… public event listing" value={url}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!busy) read(); } }}
        onChange={e => setUrl(e.target.value)}/>
      <button className="btn btn-primary" disabled={!!busy || !url.trim()} type="button" onClick={() => read()}>Extract details</button>
    </div>}
    {mode === 'Photo' && <>
      <p>Choose an English poster or screenshot. Your browser reads the image and sends only the text for extraction.</p>
      <input aria-label="Event poster" type="file" disabled={!!busy} accept="image/png,image/jpeg,image/webp"
        onChange={e => { if (e.target.files[0]) read(e.target.files[0]); e.target.value = ''; }}/>
    </>}
    {busy && <span role="status">{busy}</span>}
    {error && <p role="alert">{error}</p>}
    {(mode !== 'Manual' || review) && <details>
      <summary>Review or paste listing text</summary>
      <textarea className="form-input" rows="6" maxLength="50000" value={text} onChange={e => setText(e.target.value)}/>
      <button type="button" className="btn btn-secondary" disabled={!!busy || !text.trim()} onClick={() => read(null, true)}>Extract from text</button>
    </details>}
    {review && <div role="status">
      <strong>{review.draft.schedule.length} milestones found. Verify dates, time zone and submission requirements before saving.</strong>
      {review.warnings.map(w => <p key={w}>{w}</p>)}
      {review.draft.schedule.map((p, i) => <p key={i}>{p.title} · {p.endDate} {p.endTime}</p>)}
      <button type="button" className="plan-inline-link-btn" onClick={showRounds}>Review rounds →</button>
    </div>}
  </section>;
}
