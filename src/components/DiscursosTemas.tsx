import { useMemo, useState } from 'react';
import { Play, X } from 'lucide-react';
import TemaIcone from '@/components/TemaIcone';
import { embedVideo, formatarData, idYoutube, type DiscursoTema, type TemaDiscurso } from '@/lib/mandate';

type Props = { temas: TemaDiscurso[]; discursos: DiscursoTema[] };

export default function DiscursosTemas({ temas, discursos }: Props) {
  const [aberto, setAberto] = useState<DiscursoTema | null>(null);

  const porTema = useMemo(() => {
    const mapa = new Map<string, DiscursoTema>();
    [...discursos]
      .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
      .forEach(item => { if (!mapa.has(item.tema_id)) mapa.set(item.tema_id, item); });
    return mapa;
  }, [discursos]);

  const visiveis = useMemo(() => {
    const comVideo = temas.filter(tema => porTema.has(tema.id));
    return comVideo.length ? comVideo : temas;
  }, [temas, porTema]);

  if (!visiveis.length) return null;

  return <section className="temas-section">
    <div className="section-label main-label"><div><span className="section-number">05</span> DISCURSOS E PAUTAS POR TEMA</div><span className="small-muted">BANDEIRAS DEFENDIDAS NO MANDATO</span></div>
    <div className="temas-grid">
      {visiveis.map(tema => {
        const video = porTema.get(tema.id);
        const id = idYoutube(video?.youtube_url);
        return <article className={`tema-card${id ? ' has-video' : ''}`} key={tema.id}>
          <div className="tema-head">
            <span className="tema-icon"><TemaIcone icone={tema.icone} size={20}/></span>
            <span className="tema-badge">{id ? 'VÍDEO DISPONÍVEL' : 'ESPAÇO OFICIAL'}</span>
          </div>
          <h3>{tema.nome}</h3>
          <p>{tema.descricao}</p>
          {id
            ? <button className="tema-play" onClick={() => setAberto(video)}>
                <span className="tema-thumb"><img src={`https://img.youtube.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy"/><span className="play-button"><Play size={12} fill="currentColor"/></span></span>
                <span className="tema-play-copy"><strong>{video?.titulo}</strong><small>{video?.data ? formatarData(video.data) : 'Pronunciamento'} · assistir</small></span>
              </button>
            : <div className="tema-empty">
                <strong>Pronunciamento em destaque</strong>
                <span>Aguardando link do YouTube</span>
              </div>}
        </article>;
      })}
    </div>

    {aberto && <div className="modal-backdrop" onClick={() => setAberto(null)}>
      <div className="video-modal" role="dialog" aria-modal="true" aria-labelledby="tema-video-titulo" onClick={evento => evento.stopPropagation()}>
        <button className="close-modal" aria-label="Fechar" onClick={() => setAberto(null)}><X size={20}/></button>
        <span className="eyebrow">DISCURSO POR TEMA</span>
        <h2 id="tema-video-titulo">{aberto.titulo}</h2>
        <div className="video-frame">
          <iframe src={embedVideo(aberto.youtube_url).src} title={aberto.titulo} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy"/>
        </div>
        <p className="video-summary">{aberto.resumo ?? 'Resumo do pronunciamento não informado.'}</p>
      </div>
    </div>}
  </section>;
}
