import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Plus, Save, Trash2, Youtube } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import TemaIcone from '@/components/TemaIcone';
import { ICONES_DISPONIVEIS } from '@/lib/temas';
import { formatarData, type DiscursoTema, type TemaDiscurso } from '@/lib/mandate';

const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'];

export default function DiscursosAdmin({ onSaved }: { onSaved?: () => void }) {
  const [temas, setTemas] = useState<TemaDiscurso[]>([]);
  const [discursos, setDiscursos] = useState<DiscursoTema[]>([]);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [salvando, setSalvando] = useState(false);

  const [nomeTema, setNomeTema] = useState('');
  const [iconeTema, setIconeTema] = useState('familia');
  const [descricaoTema, setDescricaoTema] = useState('');
  const [editando, setEditando] = useState<{ id: string; nome: string; descricao: string } | null>(null);

  const [temaId, setTemaId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [link, setLink] = useState('');
  const [data, setData] = useState('');
  const [resumo, setResumo] = useState('');

  const carregar = useCallback(async () => {
    const [listaTemas, listaDiscursos] = await Promise.all([
      supabase.from('temas_discurso').select('*').order('ordem', { ascending: true }),
      supabase.from('discursos_temas').select('*').order('data', { ascending: false }),
    ]);
    if (listaTemas.error || listaDiscursos.error) { setErro('Não foi possível carregar os discursos.'); return; }
    setTemas((listaTemas.data ?? []) as TemaDiscurso[]);
    setDiscursos((listaDiscursos.data ?? []) as DiscursoTema[]);
    if (!temaId && listaTemas.data?.length) setTemaId(listaTemas.data[0].id);
  }, [temaId]);

  useEffect(() => { void carregar(); }, [carregar]);

  async function criarTema(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(''); setOk('');
    if (nomeTema.trim().length < 3) { setErro('Informe o nome do tema.'); return; }
    setSalvando(true);
    const { error } = await supabase.from('temas_discurso').insert({
      nome: nomeTema.trim(),
      icone: iconeTema,
      descricao: descricaoTema.trim(),
      ordem: temas.length + 1,
    });
    setSalvando(false);
    if (error) { setErro(error.code === '23505' ? 'Já existe um tema com esse nome.' : 'Não foi possível criar o tema.'); return; }
    setNomeTema(''); setDescricaoTema('');
    setOk('Tema criado.');
    await carregar();
    onSaved?.();
  }

  async function salvarTema() {
    if (!editando) return;
    const { error } = await supabase.from('temas_discurso').update({ nome: editando.nome.trim(), descricao: editando.descricao.trim() }).eq('id', editando.id);
    if (error) { setErro('Não foi possível salvar o tema.'); return; }
    setEditando(null);
    setOk('Tema atualizado.');
    await carregar();
    onSaved?.();
  }

  async function removerTema(tema: TemaDiscurso) {
    if (!window.confirm(`Remover o tema "${tema.nome}" e os vídeos vinculados?`)) return;
    const { error } = await supabase.from('temas_discurso').delete().eq('id', tema.id);
    if (error) { setErro('Não foi possível remover o tema.'); return; }
    await carregar();
    onSaved?.();
  }

  async function criarDiscurso(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(''); setOk('');
    if (!temaId) { setErro('Crie um tema antes de cadastrar o vídeo.'); return; }
    if (titulo.trim().length < 3) { setErro('Informe o título do vídeo.'); return; }
    if (link.trim()) {
      try {
        const host = new URL(link.trim()).hostname;
        if (!HOSTS.includes(host)) { setErro('Use um link do YouTube.'); return; }
      } catch { setErro('Informe um link válido do YouTube.'); return; }
    }
    setSalvando(true);
    const { error } = await supabase.from('discursos_temas').insert({
      tema_id: temaId,
      titulo: titulo.trim(),
      youtube_url: link.trim() || null,
      data: data || null,
      resumo: resumo.trim() || null,
    });
    setSalvando(false);
    if (error) { setErro('Não foi possível cadastrar o vídeo.'); return; }
    setTitulo(''); setLink(''); setData(''); setResumo('');
    setOk('Discurso cadastrado. O tema já aparece no painel e na Cena 03 do Modo TV.');
    await carregar();
    onSaved?.();
  }

  async function removerDiscurso(id: string) {
    if (!window.confirm('Remover este discurso do tema?')) return;
    const { error } = await supabase.from('discursos_temas').delete().eq('id', id);
    if (error) { setErro('Não foi possível remover o discurso.'); return; }
    await carregar();
    onSaved?.();
  }

  return <div className="admin-tab">
    <h3>Discursos e pautas por tema</h3>
    <p className="admin-sub">Cada tema vira uma caixa institucional no painel público e na Cena 03 do Modo TV. Sem link do YouTube, o card exibe o espaço oficial com a bandeira defendida.</p>

    {erro && <div className="admin-error-box"><p>{erro}</p></div>}
    {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}

    <div className="admin-form compact">
      <h4 className="mini-title">Novo tema de defesa</h4>
      <div className="form-grid-2">
        <label>Nome do tema<input value={nomeTema} onChange={evento => setNomeTema(evento.target.value)} placeholder="Ex.: Defesa da Família"/></label>
        <label>Ícone<select value={iconeTema} onChange={evento => setIconeTema(evento.target.value)}>{ICONES_DISPONIVEIS.map(item => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</select></label>
        <label className="span-2">Bandeira defendida (resumo)<textarea rows={2} value={descricaoTema} onChange={evento => setDescricaoTema(evento.target.value)} placeholder="Resumo exibido no card quando não houver vídeo."/></label>
      </div>
      <button className="admin-submit" onClick={(evento) => void criarTema(evento)} disabled={salvando}><Plus size={15}/> Criar tema</button>
    </div>

    <div className="divider"/>
    <h4 className="mini-title">Temas cadastrados</h4>
    <div className="temas-admin">
      {temas.map(tema => <div className="tema-admin-row" key={tema.id}>
        <span className="tema-admin-icon"><TemaIcone icone={tema.icone} size={16}/></span>
        {editando?.id === tema.id
          ? <div className="tema-admin-edit">
              <input value={editando.nome} onChange={evento => setEditando({ ...editando, nome: evento.target.value })}/>
              <textarea rows={2} value={editando.descricao} onChange={evento => setEditando({ ...editando, descricao: evento.target.value })}/>
              <button className="mini-button strong" onClick={() => void salvarTema()}><Save size={12}/> Salvar</button>
            </div>
          : <div className="tema-admin-info"><strong>{tema.nome}</strong><small>{tema.descricao}</small></div>}
        <div className="admin-actions">
          {editando?.id !== tema.id && <button className="mini-button" onClick={() => setEditando({ id: tema.id, nome: tema.nome, descricao: tema.descricao })}>Editar</button>}
          <button className="icon-button danger" onClick={() => void removerTema(tema)} aria-label="Remover tema"><Trash2 size={14}/></button>
        </div>
      </div>)}
      {temas.length === 0 && <p className="admin-empty">Nenhum tema cadastrado.</p>}
    </div>

    <div className="divider"/>
    <h4 className="mini-title">Vídeo do tema</h4>
    <form className="admin-form compact" onSubmit={criarDiscurso}>
      <div className="form-grid-2">
        <label>Tema<select value={temaId} onChange={evento => setTemaId(evento.target.value)}>{temas.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
        <label>Título do vídeo<input value={titulo} onChange={evento => setTitulo(evento.target.value)} required minLength={3}/></label>
        <label>Link do YouTube<input value={link} onChange={evento => setLink(evento.target.value)} placeholder="https://www.youtube.com/watch?v=..."/></label>
        <label>Data<input type="date" value={data} onChange={evento => setData(evento.target.value)}/></label>
        <label className="span-2">Resumo<textarea rows={2} value={resumo} onChange={evento => setResumo(evento.target.value)} placeholder="Resumo do pronunciamento (opcional)."/></label>
      </div>
      <button className="admin-submit" disabled={salvando}><Youtube size={15}/> {salvando ? 'Salvando…' : 'Cadastrar discurso'}</button>
    </form>

    <div className="admin-list">
      {discursos.map(item => <div className="admin-list-item" key={item.id}>
        <div><strong>{item.titulo}</strong><small>{temas.find(tema => tema.id === item.tema_id)?.nome ?? 'Tema'} · {item.data ? formatarData(item.data) : 'sem data'} · {item.youtube_url ? 'link cadastrado' : 'aguardando link'}</small></div>
        <div className="admin-actions">
          {item.youtube_url && <a className="icon-button" href={item.youtube_url} target="_blank" rel="noreferrer" aria-label="Abrir vídeo"><ExternalLink size={14}/></a>}
          <button className="icon-button danger" onClick={() => void removerDiscurso(item.id)} aria-label="Remover discurso"><Trash2 size={14}/></button>
        </div>
      </div>)}
      {discursos.length === 0 && <p className="admin-empty">Nenhum vídeo cadastrado. Os temas aparecem no painel com o espaço oficial.</p>}
    </div>
  </div>;
}
