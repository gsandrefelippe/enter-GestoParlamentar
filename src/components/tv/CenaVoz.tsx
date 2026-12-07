import { useCallback, useEffect, useRef, useState } from 'react';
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

type YTPlayer = {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
};

type YTEvent = { target: YTPlayer; data: number };

type YTNamespace = {
  Player: new (element: HTMLElement | string, options: {
    videoId: string;
    playerVars: Record<string, string | number>;
    events: {
      onReady?: (event: YTEvent) => void;
      onStateChange?: (event: YTEvent) => void;
    };
  }) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let promessaYT: Promise<YTNamespace> | null = null;

function carregarYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (promessaYT) return promessaYT;
  promessaYT = new Promise((resolve, reject) => {
    const anterior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      anterior?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('YouTube IFrame API indisponível'));
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return promessaYT;
}

const LIMITE = 18;

export default function CenaVoz({ discursos, temas, historico, pausado, aoEncerrar, aoProgresso }: Props) {
  const [slot, setSlot] = useState<1 | 2>(1);
  const [item, setItem] = useState<Item | null>(null);
  const [decorrido, setDecorrido] = useState(0);
  const transicao = useRef(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);

  const escolher = useCallback((excluirVideo?: string | null, excluirTema?: string | null): Item | null => {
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
  }, [discursos, temas, historico]);

  useEffect(() => {
    setItem(escolher(null, null));
    setDecorrido(0);
    transicao.current = false;
  }, [escolher]);

  useEffect(() => {
    if (!item || pausado) return;
    const id = window.setInterval(() => setDecorrido(valor => Math.min(LIMITE, valor + 0.25)), 250);
    return () => window.clearInterval(id);
  }, [item, pausado]);

  useEffect(() => {
    aoProgresso(Math.min(100, ((slot - 1) + Math.min(1, decorrido / LIMITE)) / 2 * 100));
  }, [decorrido, slot, aoProgresso]);

  const avancar = useCallback(() => {
    if (transicao.current) return;
    if (slot === 1) {
      transicao.current = true;
      window.setTimeout(() => {
        setSlot(2);
        setItem(escolher(item?.video?.id ?? null, item?.tema?.id ?? null));
        setDecorrido(0);
        transicao.current = false;
      }, 600);
    } else {
      transicao.current = true;
      aoEncerrar();
    }
  }, [slot, item, escolher, aoEncerrar]);

  useEffect(() => {
    if (item && decorrido >= LIMITE) avancar();
  }, [decorrido, item, avancar]);

  const videoId = item?.tipo === 'video' ? idYoutube(item.video?.youtube_url) : null;
  const tema = item?.tema ?? null;
  const legenda = item?.video?.titulo ?? 'Pronunciamento em destaque';
  const temasComVideo = temas.filter(temaFundo => discursos.some(video => video.tema_id === temaFundo.id));
  const temasFundo = temasComVideo.length ? temasComVideo : temas;
  const marcas = (() => {
    if (!item?.video?.youtube_url) return { inicio: 0, fim: 18 };
    try {
      const alvo = new URL(item.video.youtube_url);
      return {
        inicio: Number(alvo.searchParams.get('start') ?? alvo.searchParams.get('t')?.replace(/s$/, '') ?? 0) || 0,
        fim: Number(alvo.searchParams.get('end') ?? 18) || 18,
      };
    } catch {
      return { inicio: 0, fim: 18 };
    }
  })();

  useEffect(() => {
    if (!videoId || !hostRef.current) return;
    const host = hostRef.current;
    const alvo = document.createElement('div');
    alvo.style.width = '100%';
    alvo.style.height = '100%';
    host.innerHTML = '';
    host.appendChild(alvo);
    let player: YTPlayer | null = null;
    let cancelado = false;

    void carregarYouTubeApi().then(YT => {
      if (cancelado) return;
      player = new YT.Player(alvo, {
        videoId,
        playerVars: {
          autoplay: 1,
          mute: 0,
          controls: 0,
          playsinline: 1,
          rel: 0,
          enablejsapi: 1,
          modestbranding: 1,
          start: marcas.inicio,
          end: marcas.fim,
          origin: window.location.origin,
        },
        events: {
          onReady: evento => {
            if (cancelado) return;
            playerRef.current = evento.target;
            evento.target.unMute();
            evento.target.setVolume(100);
            evento.target.playVideo();
          },
          onStateChange: evento => {
            if (evento.data === 0) avancar();
          },
        },
      });
      playerRef.current = player;
    }).catch(() => undefined);

    return () => {
      cancelado = true;
      playerRef.current = null;
      try { player?.destroy(); } catch { /* iframe já removido */ }
      host.innerHTML = '';
    };
  }, [videoId, marcas.inicio, marcas.fim, avancar]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (pausado) player.pauseVideo();
    else player.playVideo();
  }, [pausado, videoId]);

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

    <article className="tv-voz-palco" key={`${slot}-${videoId ?? tema?.id ?? 'placeholder'}`}>
      <div className="tv-voz-midia">
        {videoId
          ? <div className="tv-voz-youtube" ref={hostRef}/>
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
