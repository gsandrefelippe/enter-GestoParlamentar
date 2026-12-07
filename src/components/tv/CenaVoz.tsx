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

export default function CenaVoz({ discursos, temas, historico, aoEncerrar, aoProgresso }: Props) {
  const [slot, setSlot] = useState<1 | 2>(1);
  const [item, setItem] = useState<Item | null>(() => escolherItem(discursos, temas, historico));
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const transicao = useRef(false);
  const timerErro = useRef<number | null>(null);

  const escolher = useCallback((excluirVideo?: string | null, excluirTema?: string | null) => (
    escolherItem(discursos, temas, historico, excluirVideo, excluirTema)
  ), [discursos, temas, historico]);

  useEffect(() => {
    if (!item && (discursos.length || temas.length)) setItem(escolher(null, null));
  }, [item, discursos.length, temas.length, escolher]);

  const avancarFim = useCallback(() => {
    if (transicao.current) return;
    transicao.current = true;
    if (timerErro.current) {
      window.clearTimeout(timerErro.current);
      timerErro.current = null;
    }
    if (slot === 1) {
      setSlot(2);
      setItem(escolher(item?.video?.id ?? null, item?.tema?.id ?? null));
    } else {
      aoEncerrar();
    }
  }, [slot, item, escolher, aoEncerrar]);

  useEffect(() => {
    const receber = (evento: MessageEvent) => {
      if (evento.source !== iframeRef.current?.contentWindow) return;
      let dados: { event?: string; info?: unknown } | null = null;
      try {
        dados = typeof evento.data === 'string' ? JSON.parse(evento.data) : null;
      } catch {
        return;
      }
      if (!dados) return;

      if (dados.event === 'onError') {
        if (timerErro.current) window.clearTimeout(timerErro.current);
        timerErro.current = window.setTimeout(() => {
          timerErro.current = null;
          avancarFim();
        }, 3000);
        return;
      }

      const info = dados.info;
      const estado = typeof info === 'number' ? info : (info as { playerState?: number } | null)?.playerState;

      if ((dados.event === 'onStateChange' || dados.event === 'infoDelivery') && estado === 0) {
        avancarFim();
        return;
      }

      if (dados.event === 'infoDelivery' && info && typeof info === 'object') {
        const entrega = info as { currentTime?: number; duration?: number };
        if (typeof entrega.currentTime === 'number' && typeof entrega.duration === 'number' && entrega.duration > 0) {
          aoProgresso(Math.max(0, Math.min(100, (entrega.currentTime / entrega.duration) * 100)));
        }
      }
    };

    window.addEventListener('message', receber);
    return () => {
      window.removeEventListener('message', receber);
      if (timerErro.current) {
        window.clearTimeout(timerErro.current);
        timerErro.current = null;
      }
    };
  }, [avancarFim, aoProgresso]);

  const videoAtual = item?.video ?? null;
  const tema = item?.tema ?? null;
  const videoId = videoAtual ? idYoutube(videoAtual.youtube_url) : null;
  const legenda = videoAtual?.titulo ?? 'Pronunciamento em destaque';
  const marcas = (() => {
    if (!videoAtual?.youtube_url) return { inicio: 0, fim: null as number | null };
    try {
      const alvo = new URL(videoAtual.youtube_url);
      const inicio = Number(alvo.searchParams.get('start') ?? alvo.searchParams.get('t')?.replace(/s$/, '') ?? 0) || 0;
      const endParam = alvo.searchParams.get('end');
      const fim = endParam !== null && endParam !== '' ? Number(endParam) : null;
      return { inicio, fim: typeof fim === 'number' && Number.isFinite(fim) && fim > inicio ? fim : null };
    } catch {
      return { inicio: 0, fim: null as number | null };
    }
  })();
  const temasComVideo = temas.filter(temaFundo => discursos.some(video => video.tema_id === temaFundo.id));
  const temasFundo = temasComVideo.length ? temasComVideo : temas;
  const chaveIframe = videoAtual ? `${videoAtual.id}-${slot}` : undefined;

  const parametros = ['autoplay=1', 'mute=0', 'playsinline=1', 'rel=0', 'controls=0', 'modestbranding=1', 'enablejsapi=1'];
  if (marcas.inicio > 0) parametros.unshift(`start=${marcas.inicio}`);
  if (marcas.fim !== null) parametros.push(`end=${marcas.fim}`);
  parametros.push(`origin=${encodeURIComponent(window.location.origin)}`);
  const fonteIframe = videoId ? `https://www.youtube.com/embed/${videoId}?${parametros.join('&')}` : '';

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
                ref={iframeRef}
                className="w-full h-full"
                src={fonteIframe}
                title={legenda}
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
                onLoad={() => {
                  transicao.current = false;
                  aoProgresso(0);
                  iframeRef.current?.contentWindow?.postMessage('{"event":"listening"}', '*');
                }}
              />
              <span className="tv-voz-video-badge">VÍDEO {slot}/2</span>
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
