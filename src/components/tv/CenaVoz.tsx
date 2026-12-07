import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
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
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  loadVideoById: (options: { videoId: string; startSeconds?: number; endSeconds?: number }) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  isMuted: () => boolean;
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

export default function CenaVoz({ discursos, temas, historico, pausado, aoEncerrar, aoProgresso }: Props) {
  const [slot, setSlot] = useState<1 | 2>(1);
  const [item, setItem] = useState<Item | null>(() => escolherItem(discursos, temas, historico));
  const [decorrido, setDecorrido] = useState(0);
  const [somAtivo, setSomAtivo] = useState(false);
  const transicao = useRef(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const pausadoRef = useRef(pausado);
  const montado = useRef(true);
  const criacaoTentada = useRef(false);
  const videoCarregado = useRef('');
  const corteArmado = useRef(false);
  const timers = useRef<number[]>([]);
  const avancarRef = useRef<() => void>(() => undefined);

  const agendar = useCallback((callback: () => void, atraso: number) => {
    const id = window.setTimeout(callback, atraso);
    timers.current.push(id);
    return id;
  }, []);

  useEffect(() => { pausadoRef.current = pausado; }, [pausado]);
  useEffect(() => () => {
    montado.current = false;
    timers.current.forEach(id => window.clearTimeout(id));
    try { playerRef.current?.destroy(); } catch { /* iframe já removido */ }
    playerRef.current = null;
  }, []);

  const escolher = useCallback((excluirVideo?: string | null, excluirTema?: string | null) => (
    escolherItem(discursos, temas, historico, excluirVideo, excluirTema)
  ), [discursos, temas, historico]);

  useEffect(() => {
    if (!item && (discursos.length || temas.length)) {
      setItem(escolher(null, null));
      setDecorrido(0);
      transicao.current = false;
    }
  }, [item, discursos.length, temas.length, escolher]);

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

  useEffect(() => { avancarRef.current = avancar; }, [avancar]);

  useEffect(() => {
    if (!item || decorrido < LIMITE) return;
    avancar();
  }, [decorrido, item, avancar]);

  const videoId = item?.tipo === 'video' ? idYoutube(item.video?.youtube_url) : null;
  const tema = item?.tema ?? null;
  const legenda = item?.video?.titulo ?? 'Pronunciamento em destaque';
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
  const temasComVideo = temas.filter(temaFundo => discursos.some(video => video.tema_id === temaFundo.id));
  const temasFundo = temasComVideo.length ? temasComVideo : temas;

  const ligarSom = useCallback((player: YTPlayer) => {
    try {
      player.unMute();
      player.setVolume(100);
      setSomAtivo(!player.isMuted());
    } catch {
      setSomAtivo(false);
    }
  }, []);

  const verificarSom = useCallback((player: YTPlayer) => {
    agendar(() => {
      if (!montado.current) return;
      try {
        if (player.isMuted()) {
          player.unMute();
          player.setVolume(100);
        }
        setSomAtivo(!player.isMuted());
      } catch {
        setSomAtivo(false);
      }
    }, 400);
  }, [agendar]);

  const iniciarVideo = useCallback((player: YTPlayer) => {
    corteArmado.current = false;
    setSomAtivo(false);
    try {
      player.mute();
      player.playVideo();
    } catch { /* player ainda carregando */ }
    agendar(() => { corteArmado.current = true; }, 500);
    verificarSom(player);
  }, [agendar, verificarSom]);

  useEffect(() => {
    if (!videoId || !hostRef.current || playerRef.current || criacaoTentada.current) return;
    criacaoTentada.current = true;
    const host = hostRef.current;
    const alvo = document.createElement('div');
    alvo.style.width = '100%';
    alvo.style.height = '100%';
    host.innerHTML = '';
    host.appendChild(alvo);
    const chave = `${videoId}-${marcas.inicio}-${marcas.fim}`;

    void carregarYouTubeApi().then(YT => {
      if (!montado.current) return;
      const player = new YT.Player(alvo, {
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
            if (!montado.current) return;
            playerRef.current = evento.target;
            videoCarregado.current = chave;
            evento.target.seekTo(marcas.inicio, true);
            iniciarVideo(evento.target);
          },
          onStateChange: evento => {
            if (evento.data === 0) avancarRef.current();
            if (evento.data === 1) {
              ligarSom(evento.target);
              verificarSom(evento.target);
            }
          },
        },
      });
      playerRef.current = player;
    }).catch(() => {
      criacaoTentada.current = false;
    });
  }, [videoId, marcas.inicio, marcas.fim, iniciarVideo, ligarSom, verificarSom]);

  useEffect(() => {
    const player = playerRef.current;
    if (!videoId || !player) return;
    const chave = `${videoId}-${marcas.inicio}-${marcas.fim}`;
    if (videoCarregado.current === chave) return;
    videoCarregado.current = chave;
    try {
      player.loadVideoById({ videoId, startSeconds: marcas.inicio, endSeconds: marcas.fim });
      iniciarVideo(player);
    } catch { /* player ainda carregando */ }
  }, [videoId, marcas.inicio, marcas.fim, iniciarVideo]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (pausado) player.pauseVideo();
    else player.playVideo();
  }, [pausado, videoId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausadoRef.current) return;
      const player = playerRef.current;
      if (!player) return;
      try {
        const estado = player.getPlayerState();
        if (estado === 2 || estado === -1 || estado === 5) {
          setSomAtivo(false);
          player.mute();
          player.playVideo();
          verificarSom(player);
        }
        if (corteArmado.current && player.getCurrentTime() >= marcas.fim) avancarRef.current();
      } catch { /* player removido */ }
    }, 500);
    return () => window.clearInterval(id);
  }, [marcas.fim, verificarSom]);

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
              <div className="tv-voz-youtube" ref={hostRef}/>
              {somAtivo && <span className="tv-voz-som-ativo" aria-label="Som ativo"><Volume2 size={13}/> Som ativo</span>}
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
