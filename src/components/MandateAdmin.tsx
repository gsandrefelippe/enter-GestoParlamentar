import { useEffect, useState } from 'react';
import { CalendarClock, Film, HardHat, KeyRound, LockKeyhole, LogOut, ShieldCheck, Users, X } from 'lucide-react';
import { formatarData, type Obra, type Recorte } from '@/lib/mandate';
import { chamarEquipe } from '@/lib/mandate-api';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/integrations/supabase/client';
import { useMandateSession } from '@/hooks/useMandateSession';
import WeeklyImport from '@/components/admin/WeeklyImport';
import ClipsAdmin from '@/components/admin/ClipsAdmin';
import WorksAdmin from '@/components/admin/WorksAdmin';
import TeamAdmin from '@/components/admin/TeamAdmin';

type Props = { recortes: Recorte[]; obras: Obra[]; ultimaAtualizacao: string | null; onSaved: () => void };
type Aba = 'dados' | 'recortes' | 'obras' | 'equipe';

async function estadoInicial() {
  try {
    const resposta = await fetch(`${SUPABASE_URL}/functions/v1/mandato-equipe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ action: 'estado' }),
    });
    const corpo = await resposta.json();
    return { temMaster: Boolean(corpo.tem_master), bootstrap: Boolean(corpo.bootstrap_disponivel) };
  } catch {
    return { temMaster: true, bootstrap: false };
  }
}

export default function MandateAdmin({ recortes, obras, ultimaAtualizacao, onSaved }: Props) {
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<Aba>('dados');
  const [estado, setEstado] = useState<{ temMaster: boolean; bootstrap: boolean } | null>(null);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const { session, acesso, carregando, erro, entrar, sair } = useMandateSession();

  useEffect(() => {
    if (!aberto || session) return;
    let ativo = true;
    void estadoInicial().then(resultado => { if (ativo) setEstado(resultado); });
    return () => { ativo = false; };
  }, [aberto, session]);

  async function autenticar(evento: React.FormEvent) {
    evento.preventDefault();
    setOcupado(true);
    setMensagem('');
    try { await entrar(email, senha); setSenha(''); }
    catch (falha) { setMensagem(falha instanceof Error ? falha.message : 'Não foi possível entrar.'); }
    finally { setOcupado(false); }
  }

  async function ativarMestre(evento: React.FormEvent) {
    evento.preventDefault();
    setOcupado(true);
    setMensagem('');
    try {
      await chamarEquipe({ action: 'bootstrap', nome, email, senha, codigo });
      await entrar(email, senha);
      setEstado({ temMaster: true, bootstrap: true });
      setCodigo('');
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível ativar o acesso.');
    } finally { setOcupado(false); }
  }

  const mostrarSetup = !session && estado && !estado.temMaster;

  return <>
    <button className="admin-button" onClick={() => setAberto(true)}><LockKeyhole size={14}/> Atualizar Dados <span>(Admin)</span></button>
    {aberto && <div className="modal-backdrop" onClick={() => setAberto(false)}>
      <div className={`admin-shell ${session ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="admin-title" onClick={evento => evento.stopPropagation()}>
        <button className="close-modal" aria-label="Fechar" onClick={() => setAberto(false)}><X size={20}/></button>
        <div className="admin-shell-head">
          <span className="eyebrow">ÁREA RESTRITA</span>
          <h2 id="admin-title">{session ? 'Atualizar dados' : 'Acesso da equipe'}</h2>
          {session ? <p className="admin-user">{acesso?.nome ?? session.user.email} · <strong>{acesso ? (acesso.perfil === 'master' ? 'Administrador Mestre' : acesso.perfil === 'editor' ? 'Editor' : 'Visualizador') : 'sem autorização'}</strong></p> : <p className="admin-user">Entre com a conta criada pelo Administrador Mestre.</p>}
        </div>

        {!session && !estado && <p className="admin-empty">Verificando acesso…</p>}

        {!session && estado && !mostrarSetup && <form className="admin-form login-form" onSubmit={autenticar}>
          <label>E-mail<input type="email" autoComplete="username" value={email} onChange={evento => setEmail(evento.target.value)} required/></label>
          <label>Senha<input type="password" autoComplete="current-password" value={senha} onChange={evento => setSenha(evento.target.value)} required/></label>
          {(mensagem || erro) && <div className="admin-error" role="alert">{mensagem || erro}</div>}
          <button className="admin-submit" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
          <small>Não há cadastro público. Novas contas são criadas apenas pelo Administrador Mestre.</small>
        </form>}

        {mostrarSetup && <form className="admin-form" onSubmit={ativarMestre}>
          <div className="admin-warn-box"><p><strong>Primeiro acesso.</strong> Nenhum Administrador Mestre foi configurado. Defina os seus dados e use o código de ativação para assumir o painel. Esta tela deixa de existir após a ativação.</p></div>
          <label>Nome completo<input value={nome} onChange={evento => setNome(evento.target.value)} required minLength={3}/></label>
          <label>Seu e-mail<input type="email" autoComplete="username" value={email} onChange={evento => setEmail(evento.target.value)} required/></label>
          <label>Senha de acesso<input type="password" autoComplete="new-password" value={senha} onChange={evento => setSenha(evento.target.value)} required minLength={8}/></label>
          <label>Código de ativação<input value={codigo} onChange={evento => setCodigo(evento.target.value)} required autoComplete="off"/></label>
          {(mensagem || erro) && <div className="admin-error" role="alert">{mensagem || erro}</div>}
          {estado && !estado.bootstrap && <div className="admin-warn-box"><p>O código de ativação ainda não foi configurado no backend.</p></div>}
          <button className="admin-submit" disabled={ocupado}>{ocupado ? 'Ativando…' : 'Ativar Administrador Mestre'}</button>
        </form>}

        {session && carregando && <p className="admin-empty">Verificando permissões…</p>}

        {session && !carregando && !acesso && <div className="admin-tab">
          <div className="admin-error-box"><p><strong>Conta sem autorização.</strong> Este login não tem acesso ao painel administrativo.</p></div>
          <button className="admin-submit" onClick={() => void sair()}><LogOut size={15}/> Sair</button>
        </div>}

        {session && !carregando && acesso && acesso.ativo && <>
          {acesso.perfil === 'visualizador' ? <div className="admin-tab">
            <div className="admin-warn-box"><p><strong>Perfil Visualizador.</strong> Sua conta consulta os dados do painel, sem permissão para alterar planilhas, vídeos ou fotos.</p></div>
          </div> : <>
            <nav className="admin-tabs">
              <button className={aba === 'dados' ? 'active' : ''} onClick={() => setAba('dados')}><CalendarClock size={14}/> Atualização semanal</button>
              <button className={aba === 'recortes' ? 'active' : ''} onClick={() => setAba('recortes')}><Film size={14}/> Recortes</button>
              <button className={aba === 'obras' ? 'active' : ''} onClick={() => setAba('obras')}><HardHat size={14}/> Obras e fotos</button>
              {acesso.perfil === 'master' && <button className={aba === 'equipe' ? 'active' : ''} onClick={() => setAba('equipe')}><Users size={14}/> Gestão de acessos e equipe</button>}
            </nav>
            <div className="admin-body">
              {aba === 'dados' && <WeeklyImport onSaved={onSaved} ultimaAtualizacao={ultimaAtualizacao}/>}
              {aba === 'recortes' && <ClipsAdmin recortes={recortes} onSaved={onSaved}/>}
              {aba === 'obras' && <WorksAdmin obras={obras} onSaved={onSaved}/>}
              {aba === 'equipe' && acesso.perfil === 'master' && <TeamAdmin/>}
            </div>
          </>}
          <div className="admin-shell-foot">
            <span><ShieldCheck size={13}/> {acesso.perfil === 'master' ? 'Administrador Mestre' : 'Editor'} · {formatarData(new Date().toISOString())}</span>
            <button className="ghost-button" onClick={() => void sair()}><LogOut size={14}/> Sair</button>
          </div>
        </>}

        {session && !carregando && acesso && !acesso.ativo && <div className="admin-tab">
          <div className="admin-error-box"><p>Sua conta está desativada. Procure o Administrador Mestre.</p></div>
          <button className="admin-submit" onClick={() => void sair()}><KeyRound size={15}/> Sair</button>
        </div>}

        {session && erro && <div className="admin-error" role="alert">{erro}</div>}
      </div>
    </div>}
  </>;
}
