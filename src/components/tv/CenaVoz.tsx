import { useCallback, useEffect, useState } from 'react';
import TemaIcone from '@/components/TemaIcone';
import { idYoutube, type DiscursoTema, type TemaDiscurso } from '@/lib/mandate';

type Item = { tipo: 'video' | 'placeholder'; video: DiscursoTema | null; tema: TemaDiscurso | null };

type Props = {
  discursos: DiscursoTema[];
  temas: TemaDiscurso[];
  historico: { current: string[] };
  pausado: boolean;
  aoEncerrar: () => void;
  aoProgresso: (valor: number) => void;
};

function escolherItem(discursos: DiscursoTema[], temas: TemaDiscurso[], historico: { current: string[] }, excluirVideo?: string | null, excluirTema?: string | null): Item | null {
  const disponiveis = discursos.filter(video => Boolean(idYoutube(video.youtube_url)));
  if (disponiveis.length) {
    let naoExibidos = disponiveis.filter(video => !historico.current.includes(video.id));
    if (!naoExibidos.length) { historico.current = []; naoExibidos = disponiveis; }
    const candidatos = naoExibidos.filter(video => video.id !== excluirVideo);
    const lista = candidatos.length ? candidatos : naoExibidos;
    const escolhido = lista[Math.floor(Math.random() * lista.length)];
    historico.current = [...historico.current, escolhido.id];
    return { tipo: 'video', video: escolhido, tema: temas.find(tema => tema.id === escolhido.tema_id) ?? null };
  }
  if (!temas.length) return { tipo: 'placeholder', video: null, tema: null };
  const candidatos = temas.filter(tema => tema.id !== excluirTema);
  const lista = candidatos.length ? candidatos : temas;
  return { tipo: 'placeholder', video: null, tema: lista[Math.floor(Math.random() * lista.length)] };
}

const LIMITE = 18;
let somLiberadoNaSessao = false;

export default function CenaVoz({ discursos, temas, historico, pausado, aoEncerrar, aoProgresso }: Props) {
  const [slot, setSlot] = useState<1 | 2>(1);
  const [item, setItem] = useState<Item | null>(() => escolherItem(discursos, temas, historico));
  const [somLigado, setSomLigado] = useState(somLiberadoNaSessao);

  const escolher = useCallback((excluirVideo?: string | null, excluirTema?: string | null) => (
    escolherItem(discursos, temas, historico, excluirVideo, excluirTema)
  ), [discursos, temas, historico]);

  useEffect(() => {
    if (!item && (discursos.length || temas.length)) setItem(escolher(null, null));
  }, [item, discursos.length, temas.length, escolher]);

  useEffect(() => {
    aoProgresso(slot === 1 ? 0 : 50);
  }, [slot, aoProgresso]);

  useEffect(() => {
    if (!item || pausado) return;
    const id = window.setTimeout(() => {
      if (slot === 1) {
        setSlot(2);
        setItem(escolher(item.video?.id ?? null, item.tema?.id ?? null));
      } else {
        aoProgresso(100);
        aoEncerrar();
      }
    }, LIMITE * 1000);
    return () => window.clearTimeout(id);
  }, [item, slot, pausado, escolher, aoEncerrar, aoProgresso]);

  const videoAtual = item?.video ?? null;
  const tema = item?.tema ?? null;
  const videoId = videoAtual ? idYoutube(videoAtual.youtube_url) : null;
  const legenda = videoAtual?.titulo ?? 'Pronunciamento em destaque';
  const marcas = (() => {
    if (!videoAtual?.youtube_url) return { inicio: 0, fim: 18 };
    try {
      const alvo = new URL(videoAtual.youtube_url);
      return {
        inicio: Number(alvo.searchParams.get('start') ?? alvo.searchParams.get('t')?.replace(/s$/, '') ?? 0) || 0,
        fim: Number(alvo.searchParams.get('end') ?? 18) || 18,
      };
    } catch {
      return { inicio: 0, fim: 18 };
    }
  })();
  const temasComVideo = temas.filter(temaFundo => discursos.some(video => video.tema_id === temaFundo.id));
  const temasFundo = temasComVideo.length ? temasComVideo : temas;
  const chaveIframe = videoAtual ? `${videoAtual.id}-${slot}` : undefined;
  const fonteIframe = videoId
    ? `https://www.youtube.com/embed/${videoId}?start=${marcas.inicio}&end=${marcas.fim}&autoplay=1&mute=${somLigado ? 0 : 1}&playsinline=1&rel=0&controls=0&modestbranding=1`
    : '';

  return <div className="tv-voz-scena">
    <div className="tv-voz-fundo" aria-hidden="true">
      {temasFundo.map((temaFundo, indice) => <div className="tv-voz-fundo-card" key={temaFundo.id} style={{ transform: `rotate(${(indice % 2 ? 1 : -1) * 1.6}deg)` }}>
        <TemaIcone icone={temaFundo.icone} size={24}/>
        <span>{temaFundo.nome}</span>
      </div>)}
    </div>

    <header className="tv-voz-topo">
      <span className="eyebrow">VOZ DO MANDATO • VÍDEO {slot}/2</span>
      <h2>{tema?.nome ?? 'Discurso em destaque'}</h2>
    </header>

    <article className="tv-voz-palco">
      <div className="tv-voz-midia">
        {videoId
          ? <>
              <iframe
                key={chaveIframe}
                src={fonteIframe}
                title={legenda}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
              <span className="tv-voz-video-badge">VÍDEO {slot}/2</span>
              {!somLigado && <button type="button" className="tv-voz-audio-btn" onClick={() => { somLiberadoNaSessao = true; setSomLigado(true); }}>🔊 Ativar Som</button>}
            </>
          : <div className="tv-voz-espera">
              <TemaIcone icone={tema?.icone ?? 'landmark'} size={46}/>
              <strong>Espaço Oficial</strong>
              <span>Aguardando link do YouTube</span>
              <p>{tema?.descricao ?? 'Pronunciamento em destaque do mandato.'}</p>
            </div>}
      </div>
      <footer className="tv-voz-legenda">
        <div>
          <span>{tema?.nome ?? 'Tema de defesa'}</span>
          <strong>{legenda}</strong>
        </div>
        <span className="tv-voz-slot">{slot}/2</span>
      </footer>
    </article>
  </div>;
}
