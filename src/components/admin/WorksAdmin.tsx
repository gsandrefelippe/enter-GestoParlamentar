import { useMemo, useState } from 'react';
import { CheckCircle2, ImagePlus, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { enviarImagem } from '@/lib/mandate-api';
import { AREAS, FASES, REGIOES_DF, STATUS_EMENDA, type Obra } from '@/lib/mandate';

export default function WorksAdmin({ obras, onSaved }: { obras: Obra[]; onSaved: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [area, setArea] = useState<string>(AREAS[0]);
  const [localidade, setLocalidade] = useState('');
  const [regiao, setRegiao] = useState(REGIOES_DF[0]);
  const [valor, setValor] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [status, setStatus] = useState<string>('em_execucao');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [obraId, setObraId] = useState('');
  const [enviandoEtapa, setEnviandoEtapa] = useState<number | null>(null);

  const obra = useMemo(() => obras.find(item => item.id === obraId) ?? obras[0], [obras, obraId]);

  async function criar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(''); setOk('');
    if (titulo.trim().length < 3) { setErro('Informe o nome da obra ou emenda.'); return; }
    setSalvando(true);
    const { error } = await supabase.from('emendas_destinadas').insert({
      titulo: titulo.trim(),
      area,
      localidade: localidade.trim() || null,
      regiao,
      valor: valor ? Number(valor.replace(/\./g, '').replace(',', '.')) : null,
      responsavel: responsavel.trim() || null,
      status,
    });
    setSalvando(false);
    if (error) { setErro('Não foi possível cadastrar a obra.'); return; }
    setTitulo(''); setLocalidade(''); setValor(''); setResponsavel('');
    setOk('Obra cadastrada. Agora envie as fotos das quatro fases.');
    onSaved();
  }

  async function enviarFoto(etapa: number, arquivo: File | null) {
    if (!arquivo || !obra) return;
    setErro(''); setOk(''); setEnviandoEtapa(etapa);
    try {
      const url = await enviarImagem(arquivo, `obra-${obra.id}-etapa-${etapa}`);
      const { error } = await supabase.from('obras_etapas').upsert(
        { emenda_id: obra.id, etapa, imagem_url: url },
        { onConflict: 'emenda_id,etapa' },
      );
      if (error) throw new Error('Não foi possível registrar a foto.');
      setOk(`Foto da fase ${etapa} atualizada.`);
      onSaved();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível enviar a foto.');
    } finally {
      setEnviandoEtapa(null);
    }
  }

  return <div className="admin-tab">
    <h3>Obras e resultados das emendas</h3>
    <p className="admin-sub">Cadastre a obra e envie as fotos reais de cada uma das quatro fases.</p>
    <form className="admin-form compact" onSubmit={criar}>
      <label>Nome da obra / emenda<input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex.: Reforma da Escola Classe 12" required/></label>
      <div className="form-grid-2">
        <label>Área<select value={area} onChange={e => setArea(e.target.value)}>{AREAS.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Região administrativa<select value={regiao} onChange={e => setRegiao(e.target.value)}>{REGIOES_DF.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Localidade<input value={localidade} onChange={e => setLocalidade(e.target.value)} placeholder="Bairro ou endereço"/></label>
        <label>Valor da emenda (R$)<input value={valor} onChange={e => setValor(e.target.value)} inputMode="decimal" placeholder="500000,00"/></label>
        <label>Equipe / responsável<input value={responsavel} onChange={e => setResponsavel(e.target.value)} placeholder="Ex.: Assessoria de Saúde"/></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>{STATUS_EMENDA.map(item => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</select></label>
      </div>
      {erro && <div className="admin-error" role="alert">{erro}</div>}
      {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}
      <button className="admin-submit" disabled={salvando}><Plus size={15}/> {salvando ? 'Salvando…' : 'Cadastrar obra'}</button>
    </form>

    <div className="divider" />
    <h3>Fotos das quatro fases</h3>
    {obras.length === 0 ? <p className="admin-empty">Cadastre uma obra para enviar fotos.</p> : <>
      <label className="admin-field">Obra<select value={obra?.id ?? ''} onChange={e => setObraId(e.target.value)}>{obras.map(item => <option key={item.id} value={item.id}>{item.titulo} · {item.localidade ?? item.regiao ?? 'Sem local'}</option>)}</select></label>
      <div className="phase-uploads">
        {FASES.map((fase, i) => {
          const etapa = i + 1;
          const atual = obra?.etapas.find(item => item.etapa === etapa)?.imagem_url;
          return <div className="phase-upload" key={fase.label}>
            <span className={`phase-badge ${fase.tone}`}>{fase.label}</span>
            {atual ? <img src={atual} alt={fase.label} className="phase-thumb"/> : <div className="phase-thumb empty"><ImagePlus size={20}/><span>Sem foto</span></div>}
            <label className="upload-mini"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={enviandoEtapa !== null} onChange={e => void enviarFoto(etapa, e.target.files?.[0] ?? null)}/>{enviandoEtapa === etapa ? 'Enviando…' : atual ? 'Trocar foto' : 'Enviar foto'}</label>
          </div>;
        })}
      </div>
    </>}
  </div>;
}
