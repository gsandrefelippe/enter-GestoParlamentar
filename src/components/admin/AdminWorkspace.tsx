import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Compass,
  Eraser,
  LayoutDashboard,
  LogOut,
  MonitorPlay,
  ShieldCheck,
  UploadCloud,
  Users,
  Youtube,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { formatarData, formatarNumero, type Acesso, type Obra, type Recorte } from '@/lib/mandate';
import VersoesAdmin from '@/components/admin/VersoesAdmin';
import RelatoriosIA from '@/components/admin/RelatoriosIA';
import InteligenciaEleitoral from '@/components/admin/InteligenciaEleitoral';
import BasesComunitarias from '@/components/admin/BasesComunitarias';
import TeamAdmin from '@/components/admin/TeamAdmin';
import VideosPautasAdmin from '@/components/admin/VideosPautasAdmin';
import WorksAdmin from '@/components/admin/WorksAdmin';
import ClipsAdmin from '@/components/admin/ClipsAdmin';
import DiscursosAdmin from '@/components/admin/DiscursosAdmin';

type Versao = { id: string; ano: number; semana: number; rotulo: string; criado_em?: string } | null;
type Modulo = 'visao' | 'dados' | 'videos' | 'relatorios' | 'equipe';

type Props = {
  acesso: Acesso;
  versaoAtiva: Versao;
  ultimaAtualizacao: string | null;
  obras: Obra[];
  totalObrasVersao: number;
  recortes: Recorte[];
  onSaved: () => void;
  onClose: () => void;
  onSair: () => void;
  onIniciarTv: () => void;
};

const MODULOS: { id: Modulo; numero: string; rotulo: string; icone: typeof LayoutDashboard }[] = [
  { id: 'visao', numero: '01', rotulo: 'Visão Geral & Controle da TV', icone: LayoutDashboard },
  { id: 'dados', numero: '02', rotulo: 'Atualizar Dados (IA & Planilhas)', icone: UploadCloud },
  { id: 'videos', numero: '03', rotulo: 'Gerenciar Vídeos & Pautas', icone: Youtube },
  { id: 'relatorios', numero: '04', rotulo: 'Relatórios Executivos & Inteligência Eleitoral (Restrito Mestre)', icone: BarChart3 },
  { id: 'equipe', numero: '05', rotulo: 'Equipe & Permissões', icone: Users },
];

function GuiaRapido({ passos }: { passos: string[] }) {
  return <section className="admin-ws-guide">
    <span className="admin-ws-guide-icon"><Compass size={22}/></span>
    <div>
      <span className="eyebrow">GUIA RÁPIDO</span>
      <h3>Guia Rápido — Passo a Passo do Que Fazer</h3>
      <ol>{passos.map(passo => <li key={passo}>{passo}</li>)}</ol>
    </div>
  </section>;
}

export default function AdminWorkspace({ acesso, versaoAtiva, ultimaAtualizacao, obras, totalObrasVersao, recortes, onSaved, onClose, onSair, onIniciarTv }: Props) {
  const [modulo, setModulo] = useState<Modulo>('visao');
  const [publicacoes, setPublicacoes] = useState<{ id: string; ano: number; semana: number; rotulo: string }[]>([]);
  const [ativaId, setAtivaId] = useState(versaoAtiva?.id ?? '');
  const [publicando, setPublicando] = useState(false);
  const [confirmarZerar, setConfirmarZerar] = useState(false);
  const [zerando, setZerando] = useState(false);
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  const [abaRelatorios, setAbaRelatorios] = useState<'relatorios' | 'eleitoral' | 'bases'>('relatorios');
  const [ferramentaDados, setFerramentaDados] = useState<'obras' | 'recortes'>('obras');

  useEffect(() => {
    let ativo = true;
    void Promise.all([
      supabase.from('versoes_painel').select('id, ano, semana, rotulo').order('ano', { ascending: false }).order('semana', { ascending: false }),
      supabase.from('painel_publicacao').select('versao_ativa_id').eq('id', true).maybeSingle(),
    ]).then(([lista, publicacao]) => {
      if (!ativo) return;
      if (!lista.error) setPublicacoes((lista.data ?? []) as never);
      const id = publicacao.data?.versao_ativa_id ?? versaoAtiva?.id ?? '';
      if (id) setAtivaId(id);
    });
    return () => { ativo = false; };
  }, [versaoAtiva?.id]);

  const moduloAtual = useMemo(() => MODULOS.find(item => item.id === modulo) ?? MODULOS[0], [modulo]);
  const rotuloPerfil = acesso.perfil === 'master' ? 'Administrador Mestre' : acesso.perfil === 'editor' ? 'Editor' : 'Visualizador';

  async function publicar(id: string) {
    if (!id) return;
    setPublicando(true); setErro(''); setOk('');
    const { error } = await supabase.from('painel_publicacao').update({ versao_ativa_id: id, atualizado_em: new Date().toISOString() }).eq('id', true);
    setPublicando(false);
    if (error) { setErro('Não foi possível alterar a semana publicada.'); return; }
    setAtivaId(id);
    setOk('Semana publicada na TV atualizada. As demais permanecem salvas.');
    onSaved();
  }

  async function zerarSemanaTeste() {
    setZerando(true); setErro(''); setOk('');
    const { error } = await supabase.rpc('zerar_semana_teste');
    if (error) setErro(error.message);
    else {
      setOk('Semana Teste zerada. Os lançamentos oficiais podem começar.');
      setConfirmarZerar(false);
      onSaved();
    }
    setZerando(false);
  }

  function iniciarTv() {
    onIniciarTv();
    onClose();
  }

  return <div className="admin-workspace" role="dialog" aria-modal="true" aria-labelledby="admin-ws-title">
    <aside className="admin-ws-side">
      <div className="admin-ws-brand">
        <span className="admin-ws-mark"><ShieldCheck size={22}/></span>
        <div>
          <span>PAINEL DO MANDATO</span>
          <strong>Administrador Mestre</strong>
          <small>Dep. Daniel de Castro · PP · CLDF</small>
        </div>
      </div>
      <nav className="admin-ws-nav" aria-label="Módulos administrativos">
        {MODULOS.map(item => {
          const Icone = item.icone;
          return <button key={item.id} className={modulo === item.id ? 'active' : ''} onClick={() => setModulo(item.id)}>
            <span className="admin-ws-nav-number">{item.numero}</span>
            <Icone size={17}/>
            <span>{item.rotulo}</span>
          </button>;
        })}
      </nav>
      <div className="admin-ws-side-foot">
        <span><ShieldCheck size={13}/> Ambiente restrito · {rotuloPerfil}</span>
        <button onClick={onSair}><LogOut size={14}/> Sair da conta</button>
      </div>
    </aside>

    <div className="admin-ws-main">
      <header className="admin-ws-top">
        <div>
          <span className="eyebrow">WORKSPACE ADMINISTRATIVO · MÓDULO {moduloAtual.numero}</span>
          <h1 id="admin-ws-title">{moduloAtual.rotulo}</h1>
          <p>{acesso.nome ?? acesso.email} · <strong>{rotuloPerfil}</strong></p>
        </div>
        <button className="admin-ws-back" onClick={onClose}><LayoutDashboard size={16}/> Voltar ao Painel / Modo TV</button>
      </header>

      <div className="admin-ws-content">
        <div className="admin-ws-inner">
          {modulo === 'visao' && <>
            <GuiaRapido passos={[
              'Confira abaixo qual semana está publicada na TV.',
              'Clique no botão verde "Iniciar Modo TV Agora" para abrir a apresentação.',
              'Use "Zerar Semana Teste" somente quando for iniciar os lançamentos oficiais.',
              'Volte a este workspace pelo botão Entrar no painel.',
            ]}/>
            <section className="admin-ws-hero">
              <div>
                <span className="eyebrow">STATUS DO PAINEL</span>
                <h2>{versaoAtiva?.rotulo ?? 'Nenhuma semana publicada'}</h2>
                <p>O painel público e o Modo TV exibem a versão ativa. Tudo o que for salvo nos módulos abaixo aparece no painel após a publicação.</p>
              </div>
              <button className="admin-ws-tv" onClick={iniciarTv}><MonitorPlay size={22}/> Iniciar Modo TV Agora</button>
            </section>
            <div className="admin-ws-status-grid">
              <div><span>SEMANA PUBLICADA</span><strong>{versaoAtiva?.rotulo ?? '—'}</strong><small>{versaoAtiva ? `${versaoAtiva.ano} · Semana ${String(versaoAtiva.semana).padStart(2, '0')}` : 'Publique uma versão'}</small></div>
              <div><span>OBRAS NA VERSÃO</span><strong>{formatarNumero(totalObrasVersao)}</strong><small>obras na versão publicada</small></div>
              <div><span>ÚLTIMA ATUALIZAÇÃO</span><strong>{ultimaAtualizacao ? formatarData(ultimaAtualizacao) : '—'}</strong><small>registro mais recente</small></div>
              <div><span>PERFIL</span><strong>{rotuloPerfil}</strong><small>acesso total ao workspace</small></div>
            </div>
            <div className="admin-ws-two">
              <section className="admin-ws-card">
                <span className="eyebrow">CONTROLE DA TV</span>
                <h3>Semana publicada na TV</h3>
                <p>Escolha qual versão fica no ar. As outras semanas continuam salvas e podem ser restauradas a qualquer momento.</p>
                <div className="admin-ws-select">
                  <CalendarClock size={16}/>
                  <select value={ativaId} onChange={evento => void publicar(evento.target.value)} disabled={publicando || publicacoes.length === 0}>
                    {publicacoes.length === 0 && <option value={ativaId}>{versaoAtiva?.rotulo ?? 'Nenhuma versão publicada'}</option>}
                    {publicacoes.map(item => <option key={item.id} value={item.id}>{item.rotulo} · Semana {String(item.semana).padStart(2, '0')} / {item.ano}</option>)}
                  </select>
                  <ChevronDown size={15}/>
                </div>
                {publicando && <small className="admin-ws-hint">Publicando…</small>}
                {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}
                {erro && <div className="admin-error-box"><p>{erro}</p></div>}
              </section>
              <section className="admin-ws-card admin-ws-card-danger">
                <span className="eyebrow">AÇÃO CONTROLADA</span>
                <h3>Zerar Semana Teste</h3>
                <p>Limpa indicadores, gráficos e obras da Semana Teste (Homologação). As demais semanas permanecem intactas.</p>
                <button className="admin-danger" onClick={() => setConfirmarZerar(true)}><Eraser size={15}/> Zerar Semana Teste</button>
              </section>
            </div>
          </>}

          {modulo === 'dados' && <>
            <GuiaRapido passos={[
              'Passo 1: Escolha o Ano e a Semana de 01 a 52.',
              'Passo 2: Envie PDF, DOCX, XLSX, CSV ou cole o resumo do gabinete.',
              'Passo 3: Revise a prévia extraída pela IA e ajuste o que precisar.',
              'Passo 4: Clique em Publicar na TV e confira o painel.',
            ]}/>
            <VersoesAdmin obras={obras} recortes={recortes} onSaved={onSaved}/>
            <details className="admin-ws-tools">
              <summary>Ferramentas complementares: obras, fotos e recortes</summary>
              <div className="admin-ws-subtabs">
                <button className={ferramentaDados === 'obras' ? 'active' : ''} onClick={() => setFerramentaDados('obras')}>Obras e fotos</button>
                <button className={ferramentaDados === 'recortes' ? 'active' : ''} onClick={() => setFerramentaDados('recortes')}>Recortes de discursos</button>
              </div>
              {ferramentaDados === 'obras' && <WorksAdmin obras={obras} onSaved={onSaved}/>}
              {ferramentaDados === 'recortes' && <ClipsAdmin recortes={recortes} onSaved={onSaved}/>}
            </details>
          </>}

          {modulo === 'videos' && <>
            <GuiaRapido passos={[
              'Escolha a caixa do tema que deseja atualizar.',
              'Cole o link do YouTube no campo indicado.',
              'Informe o segundo inicial e final do trecho (o Modo TV exibe até 18s).',
              'Clique em Salvar. A Cena 05 já usa o vídeo automaticamente.',
            ]}/>
            <VideosPautasAdmin onSaved={onSaved}/>
            <details className="admin-ws-tools">
              <summary>Ferramentas avançadas de temas e discursos</summary>
              <DiscursosAdmin onSaved={onSaved}/>
            </details>
          </>}

          {modulo === 'relatorios' && <>
            <GuiaRapido passos={[
              'Escolha a aba Relatórios com IA para gerar o relatório executivo.',
              'Use a aba Inteligência Eleitoral para o cruzamento dos 21.326 votos (19 ZEs) × emendas.',
              'Consulte e cadastre igrejas e bases comunitárias na aba própria.',
              'Tudo nesta área é restrito ao Administrador Mestre.',
            ]}/>
            <div className="admin-ws-subtabs" role="tablist" aria-label="Relatórios e inteligência">
              <button className={abaRelatorios === 'relatorios' ? 'active' : ''} onClick={() => setAbaRelatorios('relatorios')}>Relatórios com IA</button>
              <button className={abaRelatorios === 'eleitoral' ? 'active' : ''} onClick={() => setAbaRelatorios('eleitoral')}>Inteligência Eleitoral</button>
              <button className={abaRelatorios === 'bases' ? 'active' : ''} onClick={() => setAbaRelatorios('bases')}>Igrejas & Bases</button>
            </div>
            {abaRelatorios === 'relatorios' && <RelatoriosIA obras={obras}/>}
            {abaRelatorios === 'eleitoral' && <InteligenciaEleitoral obras={obras}/>}
            {abaRelatorios === 'bases' && <BasesComunitarias/>}
          </>}

          {modulo === 'equipe' && <>
            <GuiaRapido passos={[
              'Clique em "+ Novo Membro (Apenas Visualização)" para liberar o formulário.',
              'Informe nome, e-mail e uma senha inicial segura.',
              'O novo membro entra apenas para visualizar, sem permissão de edição.',
              'Use os botões Desativar, Senha ou Excluir para gerenciar acessos.',
            ]}/>
            <TeamAdmin/>
          </>}
        </div>
      </div>
    </div>

    {confirmarZerar && <div className="confirm-overlay" onClick={() => { if (!zerando) setConfirmarZerar(false); }}>
      <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="zerar-ws-titulo" onClick={evento => evento.stopPropagation()}>
        <span className="eyebrow">AÇÃO IRREVERSÍVEL</span>
        <h3 id="zerar-ws-titulo">Zerar a Semana Teste?</h3>
        <p>Os indicadores, a produção, o plenário, a destinação e as obras da <strong>Semana Teste (Homologação)</strong> serão zerados. As demais semanas não serão alteradas.</p>
        <div className="confirm-actions">
          <button className="ghost-button" onClick={() => setConfirmarZerar(false)} disabled={zerando}>Cancelar</button>
          <button className="admin-danger" onClick={() => void zerarSemanaTeste()} disabled={zerando}>{zerando ? 'Zerando…' : 'Confirmar e zerar'}</button>
        </div>
      </div>
    </div>}
  </div>;
}
