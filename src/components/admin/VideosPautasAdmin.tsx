import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, HeartHandshake, Landmark, Save, ShieldCheck, Users, Youtube, type LucideIcon } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { idYoutube, type DiscursoTema, type TemaDiscurso } from '@/lib/mandate';

type Props = { onSaved?: () => void };

type Alvo = {
  chave: string;
  rotulo: string;
  busca: string;
  icone: LucideIcon;
  descricao: string;
};

type Formulario = { temaId: string; titulo: string; link: string; inicio: string; fim: string };

const ALVOS: Alvo[] = [
  { chave: 'familia', rotulo: 'Família e Valores', busca: 'defesa', icone: HeartHandshake, descricao: 'Defesa da família e dos valores cristãos.' },
  { chave: 'plenario', rotulo: 'Plenário da CLDF', busca: 'plenario', icone: Landmark, descricao: 'Posicionamentos e pronunciamentos na tribuna da CLDF.' },
  { chave: 'protecao', rotulo: 'Crianças e Juventude', busca: 'protecao', icone: HeartHandshake, descricao: 'Proteção integral da infância e da juventude.' },
  { chave: 'homenagem', rotulo: 'Pioneiros de Brasília', busca: 'homenagem', icone: Users, descricao: 'Reconhecimento aos pioneiros e servidores de Brasília.' },
  { chave: 'moralidade', rotulo: 'Moralidade e Fiscalização', busca: 'moralidade', icone: ShieldCheck, descricao: 'Legalidade, impessoalidade e moralidade pública no DF.' },
];

const semAcento = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function marcasDoVideo(url: string | null | undefined) {
  if (!url) return { inicio: '0', fim: '' };
  try {
    const alvo = new URL(url);
    return {
      inicio: alvo.searchParams.get('start') ?? alvo.searchParams.get('t')?.replace(/s$/, '') ?? '0',
      fim: alvo.searchParams.get('end') ?? '',
    };
  } catch {
    return { inicio: '0', fim: '' };
  }
}

export default function VideosPautasAdmin({ onSaved }: Props) {
  const [temas, setTemas] = useState<TemaDiscurso[]>([]);
  const [discursos, setDiscursos] = useState<DiscursoTema[]>([]);
  const [formularios, setFormularios] = useState<Record<string, Formulario>>({});
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    const [listaTemas, listaDiscursos] = await Promise.all([
      supabase.from('temas_discurso').select('*').order('ordem', { ascending: true }),
      supabase.from('discursos_temas').select('*').order('criado_em', { ascending: false }),
    ]);
    if (listaTemas.error || listaDiscursos.error) {
      setErro('Não foi possível carregar os temas e vídeos.');
      setCarregando(false);
      return;
    }
    const temasCarregados = (listaTemas.data ?? []) as TemaDiscurso[];
    const discursosCarregados = (listaDiscursos.data ?? []) as DiscursoTema[];
    const proximos: Record<string, Formulario> = {};
    ALVOS.forEach(alvo => {
      const tema = temasCarregados.find(item => semAcento(item.nome).includes(alvo.busca));
      const video = tema ? discursosCarregados.find(item => item.tema_id === tema.id) : undefined;
      const marcas = marcasDoVideo(video?.youtube_url);
      proximos[alvo.chave] = {
        temaId: tema?.id ?? '',
        titulo: video?.titulo ?? tema?.nome ?? alvo.rotulo,
        link: video ? `https://www.youtube.com/watch?v=${idYoutube(video.youtube_url) ?? ''}` : '',
        inicio: marcas.inicio,
        fim: marcas.fim,
      };
    });
    setTemas(temasCarregados);
    setDiscursos(discursosCarregados);
    setFormularios(proximos);
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  function alterar(chave: string, campo: keyof Formulario, valor: string) {
    setFormularios(anterior => ({ ...anterior, [chave]: { ...anterior[chave], [campo]: valor } }));
  }

  async function salvar(alvo: Alvo) {
    const formulario = formularios[alvo.chave];
    setErro(''); setOk('');
    if (!formulario?.temaId) { setErro(`O tema ${alvo.rotulo} não está cadastrado.`); return; }
    const id = idYoutube(formulario.link);
    if (!id) { setErro(`Informe um link válido do YouTube para ${alvo.rotulo}.`); return; }
    const inicio = Math.max(0, Math.floor(Number(formulario.inicio) || 0));
    const fimTexto = formulario.fim.trim();
    const fim = fimTexto ? Math.max(inicio + 1, Math.floor(Number(fimTexto))) : null;
    const parametros = [`v=${id}`];
    if (inicio > 0) parametros.push(`start=${inicio}`);
    if (fim !== null) parametros.push(`end=${fim}`);
    parametros.push('autoplay=1', 'rel=0');
    const link = `https://www.youtube.com/watch?${parametros.join('&')}`;
    const existente = discursos.find(item => item.tema_id === formulario.temaId);
    setSalvando(alvo.chave);
    const dados = {
      tema_id: formulario.temaId,
      titulo: formulario.titulo.trim() || temas.find(item => item.id === formulario.temaId)?.nome || alvo.rotulo,
      youtube_url: link,
    };
    const { error } = existente
      ? await supabase.from('discursos_temas').update(dados).eq('id', existente.id)
      : await supabase.from('discursos_temas').insert(dados);
    setSalvando(null);
    if (error) { setErro(`Não foi possível salvar o vídeo de ${alvo.rotulo}.`); return; }
    setOk(`Vídeo de ${alvo.rotulo} salvo. A Cena 05 já usa este trecho.`);
    await carregar();
    onSaved?.();
  }

  return <div className="video-pautas">
    {erro && <div className="admin-error-box"><p>{erro}</p></div>}
    {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}
    {carregando && <p className="admin-empty">Carregando temas e vídeos…</p>}
    <div className="video-pauta-grid">
      {ALVOS.map(alvo => {
        const Icone = alvo.icone;
        const formulario = formularios[alvo.chave];
        const tema = temas.find(item => item.id === formulario?.temaId);
        const video = discursos.find(item => item.tema_id === formulario?.temaId);
        const ativo = Boolean(formulario?.temaId);
        return <article className={`video-pauta-card${video?.youtube_url ? ' has-video' : ''}`} key={alvo.chave}>
          <header className="video-pauta-head">
            <span className="video-pauta-icon"><Icone size={20}/></span>
            <div><span>{alvo.rotulo}</span><h3>{tema?.nome ?? alvo.rotulo}</h3></div>
            <span className={`video-pauta-badge ${video?.youtube_url ? 'on' : ''}`}>{video?.youtube_url ? 'VÍDEO ATIVO' : 'SEM VÍDEO'}</span>
          </header>
          <p className="video-pauta-desc">{tema?.descricao || alvo.descricao}</p>
          <label>Link do YouTube<input value={formulario?.link ?? ''} onChange={evento => alterar(alvo.chave, 'link', evento.target.value)} placeholder="https://www.youtube.com/watch?v=..." disabled={!ativo}/></label>
          <div className="video-pauta-tempos">
            <label>Início (s)<input type="number" min={0} value={formulario?.inicio ?? ''} onChange={evento => alterar(alvo.chave, 'inicio', evento.target.value)} disabled={!ativo}/></label>
            <label>Fim (s)<input type="number" min={1} value={formulario?.fim ?? ''} onChange={evento => alterar(alvo.chave, 'fim', evento.target.value)} disabled={!ativo}/></label>
            <span>Deixe o Fim vazio para o vídeo completo</span>
          </div>
          <label>Título exibido na TV<input value={formulario?.titulo ?? ''} onChange={evento => alterar(alvo.chave, 'titulo', evento.target.value)} disabled={!ativo}/></label>
          <div className="video-pauta-actions">
            <button className="admin-submit" onClick={() => void salvar(alvo)} disabled={!ativo || salvando === alvo.chave}>
              {salvando === alvo.chave ? <Youtube size={15}/> : <Save size={15}/>} {salvando === alvo.chave ? 'Salvando…' : 'Salvar'}
            </button>
            {video?.youtube_url && <a className="mini-button" href={video.youtube_url} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Abrir vídeo</a>}
          </div>
          {!ativo && <small className="video-pauta-alerta">Tema não encontrado. Cadastre-o no módulo de temas para liberar este card.</small>}
        </article>;
      })}
    </div>
  </div>;
}
