import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BrainCircuit, CalendarClock, Church, Film, HardHat, History, KeyRound, LogIn, LogOut, ShieldCheck, UserRound, Users, Vote, X, Youtube } from 'lucide-react';
import { formatarData, type Atualizacao, type Obra, type Recorte } from '@/lib/mandate';
import { ativarMestre as ativarPrimeiroAcesso, chamarEquipe, estadoAcesso } from '@/lib/mandate-api';
import { supabase } from '@/integrations/supabase/client';
import { useMandateSession } from '@/hooks/useMandateSession';
import WeeklyImport from '@/components/admin/WeeklyImport';
import ClipsAdmin from '@/components/admin/ClipsAdmin';
import WorksAdmin from '@/components/admin/WorksAdmin';
import TeamAdmin from '@/components/admin/TeamAdmin';
import RelatoriosIA from '@/components/admin/RelatoriosIA';
import PainelSomenteLeitura from '@/components/admin/PainelSomenteLeitura';
import InteligenciaEleitoral from '@/components/admin/InteligenciaEleitoral';
import BasesComunitarias from '@/components/admin/BasesComunitarias';
import DiscursosAdmin from '@/components/admin/DiscursosAdmin';
import VersoesAdmin from '@/components/admin/VersoesAdmin';
import AdminWorkspace from '@/components/admin/AdminWorkspace';

type Props = {
  recortes: Recorte[];
  obras: Obra[];
  ultimaAtualizacao: string | null;
  versaoAtiva?: { id: string; ano: number; semana: number; rotulo: string; criado_em: string } | null;
  registro?: Atualizacao | null;
  demonstrativo?: boolean;
  onSaved: () => void;
  gatilhoVisivel?: boolean;
  solicitarLogin?: number;
  onIniciarTv?: () => void;
};
type Aba = 'dados' | 'recortes' | 'obras' | 'discursos' | 'relatorios' | 'versoes' | 'eleitoral' | 'bases' | 'equipe';

export default function MandateAdmin({ recortes, obras, ultimaAtualizacao, versaoAtiva, registro = null, demonstrativo = false, onSaved, gatilhoVisivel = true, solicitarLogin = 0, onIniciarTv }: Props) {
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
  const [adminObras, setAdminObras] = useState<Obra[] | null>(null);
  const [adminRecortes, setAdminRecortes] = useState<Recorte[] | null>(null);

  const carregarAdmin = useCallback(async () => {
    const [discursos, emendas] = await Promise.all([
      supabase.from('recortes_discursos').select('*').order('criado_em', { ascending: true }),
      supabase.from('emendas_destinadas').select('id, titulo, area, localidade, regiao, valor, responsavel, status, obras_etapas(etapa, imagem_url)').order('criado_em', { ascending: false }),
    ]);
    if (!discursos.error) setAdminRecortes((discursos.data as Recorte[] | null) ?? []);
    if (!emendas.error) {
      setAdminObras((emendas.data ?? []).map(item => ({
        id: item.id,
        titulo: item.titulo,
        area: item.area,
        localidade: item.localidade,
        regiao: item.regiao,
        valor: item.valor,
        responsavel: item.responsavel,
        status: item.status,
        etapas: ((item.obras_etapas ?? []) as { etapa: number; imagem_url: string | null }[]).sort((a, b) => a.etapa - b.etapa),
      })));
    }
  }, []);

  useEffect(() => {
    if (aberto && session) void carregarAdmin();
  }, [aberto, session, carregarAdmin]);

  const obrasAdmin = adminObras ?? obras;
  const recortesAdmin = adminRecortes ?? recortes;
  const atualizar = () => { void carregarAdmin(); onSaved(); };

  useEffect(() => {
    if (solicitarLogin > 0) setAberto(true);
  }, [solicitarLogin]);

  useEffect(() => {
    if (!aberto || session) return;
    let ativo = true;
    void estadoAcesso().then(resultado => { if (ativo) setEstado(resultado); });
    return () => { ativo = false; };
  }, [aberto, session]);

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const aoTeclar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') setAberto(false); };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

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
      await ativarPrimeiroAcesso({ nome, email, senha, codigo });
      await entrar(email, senha);
      setEstado({ temMaster: true, bootstrap: true });
      setCodigo('');
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível ativar o acesso.');
    } finally { setOcupado(false); }
  }

  const mostrarSetup = !session && estado && !estado.temMaster;

  const rotuloPerfil = !acesso ? 'sem autorização' : acesso.perfil === 'master' ? 'Administrador Mestre' : acesso.perfil === 'editor' ? 'Editor' : 'Membro · Visualizador';
  const workspaceAtivo = aberto && Boolean(session) && acesso?.perfil === 'master' && Boolean(acesso?.ativo);

  const janela = aberto && !workspaceAtivo ? createPortal(<div className="admin-overlay" onClick={() => setAberto(false)}>
      <div className={`admin-shell ${session ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="admin-title" onClick={evento => evento.stopPropagation()}>
        <button className="close-modal" aria-label="Fechar" onClick={() => setAberto(false)}><X size={20}/></button>
        <div className="admin-shell-head">
          <span className="eyebrow">ÁREA RESTRITA</span>
          <h2 id="admin-title">{!session ? 'Acesso da equipe' : acesso?.perfil === 'visualizador' ? 'Painel do mandato' : 'Atualizar dados'}</h2>
          {session ? <p className="admin-user">{acesso?.nome ?? session.user.email} · <strong>{rotuloPerfil}</strong></p> : <p className="admin-user">Entre com a conta criada pelo Administrador Mestre.</p>}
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
          {acesso.perfil === 'visualizador' ? <PainelSomenteLeitura registro={registro} demonstrativo={demonstrativo} versaoAtiva={versaoAtiva ? { rotulo: versaoAtiva.rotulo, criado_em: versaoAtiva.criado_em } : null} obras={obrasAdmin} recortes={recortesAdmin}/> : <>
            <nav className="admin-tabs">
              <button className={aba === 'dados' ? 'active' : ''} onClick={() => setAba('dados')}><CalendarClock size={14}/> Atualização semanal</button>
              <button className={aba === 'recortes' ? 'active' : ''} onClick={() => setAba('recortes')}><Film size={14}/> Recortes</button>
              <button className={aba === 'obras' ? 'active' : ''} onClick={() => setAba('obras')}><HardHat size={14}/> Obras e fotos</button>
              {acesso.perfil === 'master' && <button className={aba === 'relatorios' ? 'active' : ''} onClick={() => setAba('relatorios')}><BrainCircuit size={14}/> Relatórios com IA</button>}
              {acesso.perfil === 'master' && <button className={aba === 'versoes' ? 'active' : ''} onClick={() => setAba('versoes')}><History size={14}/> Atualização por IA & Linha do tempo</button>}
              {acesso.perfil === 'master' && <button className={aba === 'discursos' ? 'active' : ''} onClick={() => setAba('discursos')}><Youtube size={14}/> Discursos e pautas por tema</button>}
              {acesso.perfil === 'master' && <button className={aba === 'eleitoral' ? 'active' : ''} onClick={() => setAba('eleitoral')}><Vote size={14}/> Inteligência eleitoral</button>}
              {acesso.perfil === 'master' && <button className={aba === 'bases' ? 'active' : ''} onClick={() => setAba('bases')}><Church size={14}/> Bases comunitárias</button>}
              {acesso.perfil === 'master' && <button className={aba === 'equipe' ? 'active' : ''} onClick={() => setAba('equipe')}><Users size={14}/> Gestão de acessos e equipe</button>}
            </nav>
            <div className="admin-body">
              {aba === 'dados' && <WeeklyImport onSaved={onSaved} ultimaAtualizacao={ultimaAtualizacao} versaoPublicada={versaoAtiva?.rotulo ?? null}/>}
              {aba === 'recortes' && <ClipsAdmin recortes={recortesAdmin} onSaved={atualizar}/>}
              {aba === 'obras' && <WorksAdmin obras={obrasAdmin} onSaved={atualizar}/>}
              {aba === 'relatorios' && acesso.perfil === 'master' && <RelatoriosIA obras={obrasAdmin}/>}
              {aba === 'versoes' && acesso.perfil === 'master' && <VersoesAdmin obras={obrasAdmin} recortes={recortesAdmin} onSaved={atualizar}/>}
              {aba === 'discursos' && acesso.perfil === 'master' && <DiscursosAdmin onSaved={atualizar}/>}
              {aba === 'eleitoral' && acesso.perfil === 'master' && <InteligenciaEleitoral obras={obrasAdmin}/>}
              {aba === 'bases' && acesso.perfil === 'master' && <BasesComunitarias/>}
              {aba === 'equipe' && acesso.perfil === 'master' && <TeamAdmin/>}
            </div>
          </>}
          <div className="admin-shell-foot">
            <span><ShieldCheck size={13}/> {rotuloPerfil} · {formatarData(new Date().toISOString())}</span>
            <button className="ghost-button" onClick={() => void sair()}><LogOut size={14}/> Sair</button>
          </div>
        </>}

        {session && !carregando && acesso && !acesso.ativo && <div className="admin-tab">
          <div className="admin-error-box"><p>Sua conta está desativada. Procure o Administrador Mestre.</p></div>
          <button className="admin-submit" onClick={() => void sair()}><KeyRound size={15}/> Sair</button>
        </div>}

        {session && erro && <div className="admin-error" role="alert">{erro}</div>}
      </div>
    </div>, document.body) : null;

  return <>
    {gatilhoVisivel && <button className="admin-button" onClick={() => setAberto(true)}>
      {session ? <UserRound size={14}/> : <LogIn size={14}/>} {session ? 'Minha conta' : 'Entrar'}
    </button>}
    {janela}
    {workspaceAtivo && acesso && createPortal(<AdminWorkspace acesso={acesso} versaoAtiva={versaoAtiva} ultimaAtualizacao={ultimaAtualizacao} obras={obrasAdmin} totalObrasVersao={obras.length} recortes={recortesAdmin} onSaved={atualizar} onClose={() => setAberto(false)} onSair={() => { void sair(); setAberto(false); }} onIniciarTv={() => onIniciarTv?.()}/>, document.body)}
  </>;
}
