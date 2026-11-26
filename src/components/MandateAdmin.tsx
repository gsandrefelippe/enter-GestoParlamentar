import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { LockKeyhole, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export default function MandateAdmin() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const verify = (next: Session | null) => {
      if (!active) return;
      setSession(next);
      setIsAdmin(false);
      if (next) {
        setChecking(true);
        setTimeout(() => {
          void supabase.rpc('eh_admin_mandato').then(({ data, error: checkError }) => {
            if (!active) return;
            setChecking(false);
            setIsAdmin(!checkError && data === true);
            if (checkError) setError('Não foi possível verificar a autorização. Tente novamente.');
          });
        }, 0);
      } else setChecking(false);
    };
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => verify(next));
    void supabase.auth.getSession().then(({ data }) => verify(data.session));
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecking(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setPassword('');
    if (signInError) { setChecking(false); setError('Não foi possível entrar. Confira seus dados ou procure o responsável pelo acesso.'); }
  }
  async function signOut() { await supabase.auth.signOut(); setError(''); }

  return <><button className="admin-button" onClick={() => setOpen(true)}><LockKeyhole size={14}/> Atualizar Dados <span>(Admin)</span></button>
    {open && <div className="modal-backdrop" onClick={() => setOpen(false)}><div className="video-modal admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-title" onClick={event => event.stopPropagation()}>
      <button className="close-modal" aria-label="Fechar" onClick={() => setOpen(false)}><X size={20}/></button>
      <span className="eyebrow">ACESSO RESTRITO</span><h2 id="admin-title">Atualizar dados</h2>
      {!session ? <><p>Entre com a conta autorizada do gabinete.</p><form onSubmit={signIn}><label>E-mail<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)}/></label><label>Senha<input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)}/></label>{error && <div className="admin-error" role="alert">{error}</div>}<button className="admin-submit" disabled={checking}>{checking ? 'Verificando…' : 'Entrar'}</button></form><small>O acesso depende da configuração da primeira conta autorizada.</small></> : checking ? <p>Verificando autorização…</p> : <><p>{isAdmin ? 'Conta autorizada. A importação e o cadastro de mídias ainda estão em configuração.' : 'Esta conta não tem autorização para administrar o painel.'}</p>{error && <div className="admin-error" role="alert">{error}</div>}<button className="admin-submit" onClick={signOut}>Sair da conta</button></>}
    </div></div>}</>;
}
