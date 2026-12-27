import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ExternalLink, Paperclip, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const hints = {
  Ideas: 'Discuss the problem, audience, solution or a decision…',
  Presentations: 'Share a deck, slide feedback or a submission receipt…',
  Design: 'Share mockups, a Figma link or design feedback…',
  'Code & demo': 'Share the repository, deployment, demo or test notes…'
};

export default function TeamSection({ plan, section }) {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [more, setMore] = useState(false);
  const input = useRef();
  const endpoint = '/hackathons/' + plan._id + '/posts';
  const version = useRef(0);
  async function load(older = false) {
    const token = ++version.current;
    try {
      const before = older ? posts.at(-1)?._id : undefined;
      const { data } = await api.get(endpoint, { params: { section, before } });
      if (token !== version.current) return;
      setPosts(prev => {
        if (older) return [...prev, ...data];
        if (data.length < 50) return data;
        return [...data, ...prev.filter(p => p._id < data.at(-1)._id)];
      });
      setMore(data.length === 50);
    } catch { setError('Could not refresh this discussion.'); }
  }
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 10000);
    return () => clearInterval(timer);
  }, [endpoint, section]);

  async function publish(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy('Posting…');
    try {
      const { data } = await api.post(endpoint, { text, url, section, filename: file?.name, size: file?.size });
      const chunk = 2 * 1024 * 1024;
      for (let i = 0; i < data.parts; i++) {
        setBusy('Uploading ' + (i + 1) + '/' + data.parts);
        await api.put(endpoint + '/' + data._id + '/' + i, file.slice(i * chunk, (i + 1) * chunk),
          { headers: { 'Content-Type': 'application/octet-stream' } });
      }
      setText(''); setUrl(''); setFile(null); input.current.value = '';
      await load();
    } catch (err) { setError(err.response?.data?.message || 'Upload failed. Please retry.'); }
    finally { setBusy(''); }
  }

  async function download(post) {
    setError('');
    setBusy('Downloading…');
    try {
      const blobs = [];
      for (let i = 0; i < post.parts; i++) {
        const { data } = await api.get(endpoint + '/' + post._id + '/' + i, { responseType: 'blob' });
        blobs.push(data);
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(blobs, { type: 'application/octet-stream' }));
      a.download = post.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch { setError('Could not download this attachment.'); }
    finally { setBusy(''); }
  }

  async function remove(id) {
    if (!confirm('Delete this post and its attachment for everyone?')) return;
    try { await api.delete(endpoint + '/' + id); await load(); }
    catch { setError('Could not delete this post.'); }
  }

  return <div className="hack-panel hack-discussion">
    <h3>{section}</h3>
    <form onSubmit={publish} className="hack-stack">
      <textarea className="form-input" aria-label="Message" disabled={!!busy} rows="3" maxLength="8000"
        placeholder={hints[section] || 'Write a team update…'} value={text} onChange={e => setText(e.target.value)}/>
      <input className="form-input" type="url" disabled={!!busy} placeholder="Optional link · https://…" value={url} onChange={e => setUrl(e.target.value)}/>
      <div className="hack-row">
        <label className="btn btn-secondary"><Paperclip size={14}/>{file?.name || 'Attach a file'}
          <input ref={input} type="file" disabled={!!busy} accept=".ppt,.pptx,.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.fig,.zip,.txt,.md,.csv,.mp4,.webm"
            onChange={e => setFile(e.target.files[0])}/>
        </label>
        <small>Up to 32 MB</small>
        <button className="btn btn-primary" disabled={!!busy || !(file || url || text.trim())}><Send size={14}/>{busy || 'Post'}</button>
      </div>
      {section === 'Presentations' && <p>After submitting on the organizer’s site, mark the round submitted in Overview.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
    {!posts.length && <p>No updates here yet. Posts and files will be visible to everyone on this team.</p>}
    {posts.map(p => <article className="hack-line" key={p._id}>
      <div className="hack-row">
        <strong>{p.name}</strong><small>{new Date(p.createdAt).toLocaleString()}</small>
        {(plan.isOwner || p.author === (user._id || user.id)) && <button className="topbar-icon-btn" aria-label="Delete post" onClick={() => remove(p._id)}><Trash2 size={14}/></button>}
      </div>
      {p.text && <div className="hack-text">{p.text}</div>}
      {p.url && <a href={p.url} target="_blank" rel="noreferrer"><ExternalLink size={13}/> {p.url}</a>}
      {p.filename && <button className="btn btn-secondary" disabled={!!busy} onClick={() => download(p)}><ArrowDownToLine size={15}/>{p.filename} · {Math.ceil(p.size / 1024)} KB</button>}
    </article>)}
    {more && <button className="btn btn-secondary" onClick={() => load(true)}>Older posts</button>}
  </div>;
}
