import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { ArrowUpRight, Check, ChevronDown, LockKeyhole, MessageCircle, Send, ShieldCheck, Trash2, Zap } from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function App() {
  const isAdminPage = window.location.pathname.replace(/\/$/, '') === '/admin';
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [savingReply, setSavingReply] = useState(null);

  const configMissing = !supabase;
  const count = useMemo(() => message.length, [message]);

  async function loadMessages() {
    if (!supabase) return;
    const { data, error } = await supabase.from('messages').select('id,message,created_at,reply,replied_at').order('created_at', { ascending: false });
    if (error) setNotice('Nachrichten konnten gerade nicht geladen werden.');
    else setMessages(data || []);
  }

  useEffect(() => {
    if (!supabase) return;
    loadMessages();
    const channel = supabase.channel('public-messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, loadMessages)
      .subscribe();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => { supabase.removeChannel(channel); listener.subscription.unsubscribe(); };
  }, []);

  async function sendMessage(event) {
    event.preventDefault();
    const clean = message.trim();
    if (!clean || clean.length > 500 || !supabase) return;
    setSending(true); setNotice('');
    const { error } = await supabase.from('messages').insert({ message: clean });
    setSending(false);
    if (error) setNotice('Das hat leider nicht geklappt. Versuch es bitte noch einmal.');
    else { setMessage(''); setNotice('Deine Nachricht ist angekommen. Danke!'); await loadMessages(); }
  }

  async function login(event) {
    event.preventDefault(); setLoading(true); setAdminError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setAdminError('Login fehlgeschlagen. Bitte Zugangsdaten prüfen.');
    else { setPassword(''); await loadMessages(); }
  }

  async function deleteMessage(id) {
    if (!window.confirm('Diese Nachricht wirklich löschen?')) return;
    const { error } = await supabase.from('messages').delete().eq('id', id);
    if (error) setAdminError('Löschen fehlgeschlagen. Prüfe die Supabase-Berechtigungen.');
    else await loadMessages();
  }

  async function saveReply(id) { const clean=(replyDrafts[id] || '').trim(); if(!clean || clean.length>1000) return; setSavingReply(id); setAdminError(''); const {error}=await supabase.from('messages').update({reply:clean,replied_at:new Date().toISOString()}).eq('id',id); setSavingReply(null); if(error) setAdminError('Antwort konnte nicht gespeichert werden.'); else await loadMessages(); }
  async function removeReply(id) { if(!window.confirm('Deine Antwort wirklich entfernen?')) return; const {error}=await supabase.from('messages').update({reply:null,replied_at:null}).eq('id',id); if(error) setAdminError('Antwort konnte nicht entfernt werden.'); else { setReplyDrafts(v=>({...v,[id]:''})); await loadMessages(); } }
  async function logout() { await supabase.auth.signOut(); setSession(null); }

  const dateLabel = value => new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/"><span className="brand-mark"><Zap size={17} fill="currentColor" /></span><span>TAY<span className="accent">_</span>ROWDY</span></a>
        <a className="admin-link" href="/admin"><LockKeyhole size={15} /> Admin</a>
      </nav>

      {isAdminPage ? (
        <section className="admin-wrap">
          <div className="eyebrow"><ShieldCheck size={14} /> PRIVATER BEREICH</div>
          <h1>Admin<span className="accent">.</span></h1>
          {!supabase ? <div className="notice warning">Supabase ist noch nicht verbunden. Bitte zuerst die Vercel-Umgebungsvariablen eintragen.</div> :
          !session ? <form className="admin-login panel" onSubmit={login}>
            <h2>Willkommen zurück</h2><p>Melde dich mit deinem Admin-Konto an.</p>
            <label>E-Mail<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@example.com" required /></label>
            <label>Passwort<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Dein Passwort" required /></label>
            {adminError && <p className="error">{adminError}</p>}
            <button className="primary full" disabled={loading}>{loading ? 'Anmelden …' : 'Einloggen'} <ArrowUpRight size={17} /></button>
          </form> : <div className="admin-board">
            <div className="admin-head"><div><h2>Nachrichten verwalten</h2><p>{messages.length} öffentliche Nachrichten</p></div><button className="ghost" onClick={logout}>Abmelden</button></div>
            {adminError && <p className="error">{adminError}</p>}
            {messages.length === 0 ? <div className="empty panel">Noch keine Nachrichten vorhanden.</div> : messages.map(item => <article className="message-card admin-message" key={item.id}><div className="message-meta"><span>ANONYM</span><time>{dateLabel(item.created_at)}</time></div><p>{item.message}</p><div className="reply-editor"><label>DEINE ANTWORT · SICHTBAR FÜR ALLE</label><textarea value={replyDrafts[item.id] ?? item.reply ?? ''} onChange={e => setReplyDrafts(v => ({...v,[item.id]:e.target.value}))} maxLength={1000} placeholder="Schreib deine Antwort als tay_rowdy …"/><div className="reply-actions"><span>{(replyDrafts[item.id] ?? item.reply ?? '').length}/1000</span><button className="primary" disabled={savingReply===item.id || !(replyDrafts[item.id] ?? item.reply ?? '').trim()} onClick={()=>saveReply(item.id)}>{savingReply===item.id?'Speichert …':item.reply?'Antwort aktualisieren':'Antwort veröffentlichen'} <Send size={14}/></button>{item.reply && <button className="delete-btn" onClick={()=>removeReply(item.id)}>Antwort entfernen</button>}</div></div><button className="delete-btn" onClick={()=>deleteMessage(item.id)}><Trash2 size={15}/> Nachricht löschen</button></article>)}}
          </div>}
          <a className="back-link" href="/">← Zur öffentlichen Seite</a>
        </section>
      ) : (
        <>
          <section className="hero">
            <div className="eyebrow"><span className="live-dot" /> ANONYMOUS MESSAGE BOARD</div>
            <h1>Deine Worte.<br /><span className="outline">Meine Antwort.</span></h1>
            <p className="hero-copy">Du hast eine Frage oder willst etwas loswerden? Schreib mir anonym. Ganz ohne Namen, Login oder Anmeldung.</p>
            <a href="#schreiben" className="scroll-cue">NACHRICHT SCHREIBEN <ChevronDown size={15} /></a>
            <div className="hero-stamp"><MessageCircle size={23} /><span>100%<br/>ANONYM</span></div>
          </section>

          <section className="compose-section" id="schreiben">
            <div className="section-kicker">01 / DEINE NACHRICHT</div>
            <div className="section-title-row"><h2>Was liegt<br/>dir auf dem <span className="accent">Herzen?</span></h2><span className="section-number">01</span></div>
            <form className="compose-card panel" onSubmit={sendMessage}>
              <label htmlFor="message">DEINE NACHRICHT</label>
              <textarea id="message" value={message} onChange={e => setMessage(e.target.value)} maxLength={500} placeholder="Schreib einfach drauflos …" required />
              <div className="compose-footer"><span>{count}/500</span><button className="primary" disabled={sending || !message.trim() || configMissing}>{sending ? 'Wird gesendet …' : 'Anonym senden'} <Send size={16}/></button></div>
            </form>
            {notice && <p className="notice">{notice}</p>}
            {configMissing && <p className="notice warning">Die Verbindung zu Supabase wird gerade eingerichtet.</p>}
            <div className="privacy-note"><LockKeyhole size={15}/><span>Deine Nachricht erscheint direkt öffentlich. Es werden keine Namen oder E-Mail-Adressen abgefragt.</span></div>
          </section>

          <section className="feed-section">
            <div className="section-kicker">02 / COMMUNITY</div>
            <div className="section-title-row"><h2>Was andere<br /><span className="accent">geschrieben haben.</span></h2><span className="count-pill">{messages.length} NACHRICHTEN</span></div>
            {!supabase ? <div className="empty panel">Die Nachrichten werden angezeigt, sobald die Datenbank verbunden ist.</div> : messages.length === 0 ? <div className="empty panel">Noch ist es ruhig hier. Sei die erste Person, die eine Nachricht hinterlässt.</div> : <div className="feed-list">{messages.map((item,index)=><article className="message-card panel" key={item.id}><div className="message-meta"><span>MESSAGE <b>#{String(messages.length-index).padStart(3,'0')}</b></span><time>{dateLabel(item.created_at)}</time></div><p>{item.message}</p><div className="message-foot"><span><span className="live-dot"/> ANONYM GESENDET</span><MessageCircle size={17}/></div>{item.reply && <div className="public-reply"><div className="reply-author"><span className="reply-avatar"><Zap size={13} fill="currentColor"/></span><strong>tay_rowdy</strong><span>ANTWORT</span><time>{item.replied_at ? dateLabel(item.replied_at) : ''}</time></div><p>{item.reply}</p></div>}</article>)}</div>}
          </section>
          <footer><a className="brand" href="#"><span className="brand-mark"><Zap size={15} fill="currentColor"/></span><span>TAY<span className="accent">_</span>ROWDY</span></a><span>DEINE NACHRICHT. DEINE STIMME.</span><a href="/admin">ADMIN <ArrowUpRight size={13}/></a></footer>
        </>
      )}
    </main>
  );
}

export default App;