import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Church, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { REGIOES_DF, formatarData } from '@/lib/mandate';

type Base = {
  id: string;
  nome: string;
  tipo: string;
  lideranca: string | null;
  contato: string | null;
  regiao: string;
  zona: number | null;
  demanda: string | null;
  status: string;
  criado_em: string;
};

const STATUS = [
  { valor: 'pendente', rotulo: 'Pendente' },
  { valor: 'em_andamento', rotulo: 'Em andamento' },
  { valor: 'atendida', rotulo: 'Atendida' },
];

const rotuloStatus = (valor: string) => STATUS.find(item => item.valor === valor)?.rotulo ?? 'Pendente';

export default function BasesComunitarias() {
  const [bases, setBases] = useState<Base[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [filtroRegiao, setFiltroRegiao] = useState('Todas');
  const [filtroStatus, setFiltroStatus] = useState('Todos');
  const [busca, setBusca] = useState('');

  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('igreja');
  const [lideranca, setLideranca] = useState('');
  const [contato, setContato] = useState('');
  const [regiao, setRegiao] = useState(REGIOES_DF[0]);
  const [zona, setZona] = useState('');
  const [demanda, setDemanda] = useState('');
  const [status, setStatus] = useState('pendente');

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('bases_comunitarias').select('*').order('criado_em', { ascending: false });
    if (error) setErro('Não foi possível carregar as bases comunitárias.');
    else setBases((data ?? []) as Base[]);
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const filtradas = useMemo(() => bases.filter(base => {
    if (filtroRegiao !== 'Todas' && base.regiao !== filtroRegiao) return false;
    if (filtroStatus !== 'Todos' && base.status !== filtroStatus) return false;
    if (busca.trim()) {
      const alvo = `${base.nome} ${base.lideranca ?? ''} ${base.demanda ?? ''}`.toLowerCase();
      if (!alvo.includes(busca.trim().toLowerCase())) return false;
    }
    return true;
  }), [bases, filtroRegiao, filtroStatus, busca]);

  async function criar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(''); setOk('');
    if (nome.trim().length < 3) { setErro('Informe o nome da igreja ou associação.'); return; }
    setSalvando(true);
    const { data: sessao } = await supabase.auth.getUser();
    const { error } = await supabase.from('bases_comunitarias').insert({
      nome: nome.trim(),
      tipo,
      lideranca: lideranca.trim() || null,
      contato: contato.trim() || null,
      regiao,
      zona: zona ? Number(zona) : null,
      demanda: demanda.trim() || null,
      status,
      criado_por: sessao.user?.id ?? null,
    });
    setSalvando(false);
    if (error) { setErro('Não foi possível cadastrar a base.'); return; }
    setNome(''); setLideranca(''); setContato(''); setDemanda(''); setZona(''); setStatus('pendente');
    setOk('Base comunitária cadastrada.');
    await carregar();
  }

  async function mudarStatus(base: Base, novo: string) {
    const { error } = await supabase.from('bases_comunitarias').update({ status: novo }).eq('id', base.id);
    if (error) { setErro('Não foi possível atualizar o status.'); return; }
    setBases(prev => prev.map(item => item.id === base.id ? { ...item, status: novo } : item));
  }

  async function remover(base: Base) {
    if (!window.confirm(`Remover ${base.nome} do radar de bases?`)) return;
    const { error } = await supabase.from('bases_comunitarias').delete().eq('id', base.id);
    if (error) { setErro('Não foi possível remover o registro.'); return; }
    setBases(prev => prev.filter(item => item.id !== base.id));
  }

  return <div className="admin-tab">
    <h3>Radar de bases comunitárias e igrejas parceiras</h3>
    <p className="admin-sub">Dados restritos ao Administrador Mestre. As bases cadastradas aqui entram automaticamente nos relatórios de IA por região.</p>

    <form className="admin-form compact" onSubmit={criar}>
      <div className="form-grid-2">
        <label>Nome da igreja / associação<input value={nome} onChange={evento => setNome(evento.target.value)} required minLength={3}/></label>
        <label>Tipo<select value={tipo} onChange={evento => setTipo(evento.target.value)}><option value="igreja">Igreja</option><option value="associacao">Associação comunitária</option></select></label>
        <label>Pastor / liderança<input value={lideranca} onChange={evento => setLideranca(evento.target.value)} placeholder="Nome da liderança"/></label>
        <label>Telefone / contato<input value={contato} onChange={evento => setContato(evento.target.value)} placeholder="(61) 90000-0000"/></label>
        <label>Região administrativa<select value={regiao} onChange={evento => setRegiao(evento.target.value)}>{REGIOES_DF.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Zona eleitoral vinculada<input type="number" min={1} max={21} value={zona} onChange={evento => setZona(evento.target.value)} placeholder="Ex.: 13"/></label>
        <label>Demanda principal<input value={demanda} onChange={evento => setDemanda(evento.target.value)} placeholder="Ex.: reforma da quadra"/></label>
        <label>Status de atendimento<select value={status} onChange={evento => setStatus(evento.target.value)}>{STATUS.map(item => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</select></label>
      </div>
      {erro && <div className="admin-error" role="alert">{erro}</div>}
      {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}
      <button className="admin-submit" disabled={salvando}><Plus size={15}/> {salvando ? 'Salvando…' : 'Cadastrar base'}</button>
    </form>

    <div className="divider"/>
    <div className="bases-filters">
      <label>Região<select value={filtroRegiao} onChange={evento => setFiltroRegiao(evento.target.value)}><option value="Todas">Todas as regiões</option>{REGIOES_DF.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Status<select value={filtroStatus} onChange={evento => setFiltroStatus(evento.target.value)}><option value="Todos">Todos</option>{STATUS.map(item => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</select></label>
      <label>Buscar<input value={busca} onChange={evento => setBusca(evento.target.value)} placeholder="Nome, liderança ou demanda"/></label>
      <span className="bases-count"><Church size={13}/> {filtradas.length} de {bases.length}</span>
    </div>

    {carregando && <p className="admin-empty">Carregando bases…</p>}
    {!carregando && filtradas.length === 0 && <p className="admin-empty">Nenhuma base encontrada com esses filtros.</p>}

    <div className="bases-list">
      {filtradas.map(base => <div className="base-card" key={base.id}>
        <div className="base-head">
          <div>
            <strong>{base.nome}</strong>
            <small>{base.tipo === 'igreja' ? 'Igreja' : 'Associação comunitária'} · {base.regiao}{base.zona ? ` · ${base.zona}ª ZE` : ''}</small>
          </div>
          <span className={`status-pill ${base.status === 'atendida' ? 'on' : base.status === 'em_andamento' ? 'warn' : 'off'}`}>{rotuloStatus(base.status)}</span>
        </div>
        <div className="base-info">
          <span><b>Liderança:</b> {base.lideranca || 'não informada'}</span>
          <span><b>Contato:</b> {base.contato || 'não informado'}</span>
          <span><b>Demanda:</b> {base.demanda || 'não informada'}</span>
          <span><b>Cadastro:</b> {formatarData(base.criado_em)}</span>
        </div>
        <div className="base-actions">
          <select value={base.status} onChange={evento => void mudarStatus(base, evento.target.value)} aria-label="Status de atendimento">
            {STATUS.map(item => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}
          </select>
          <button className="icon-button danger" onClick={() => void remover(base)} aria-label="Remover base"><Trash2 size={14}/></button>
        </div>
      </div>)}
    </div>
  </div>;
}
