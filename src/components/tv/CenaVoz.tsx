import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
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

const LIMITE = 18;

export default function CenaVoz({ discursos, temas, historico, pausado, aoEncerrar, aoProgresso }: Props) {
  const [slot, setSlot] = useState<1 | 2>(1);
  const [item, setItem] = useState<Item | null>(null);
  const [mudo, setMudo] = useState(true);
  const [decorrido, setDecorrido] = useState(0);
  const transicao = useRef(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const mudoRef = useRef(true);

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

  useEffect(() => { mudoRef.current = mudo; }, [mudo]);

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

  const enviar = useCallback((func: string) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), 'https://www.youtube.com');
  }, []);

  useEffect(() => {
    if (item?.tipo !== 'video') return;
    const aoReceber = (evento: MessageEvent) => {
      if (typeof evento.data !== 'string' || !evento.origin.includes('youtube.com')) return;
      try {
        const dados = JSON.parse(evento.data);
        if (dados.event === 'onStateChange' && dados.info === 0) avancar();
        if (dados.event === 'onReady') { enviar('playVideo'); enviar(mudoRef.current ? 'mute' : 'unMute'); }
      } catch {
        return;
      }
    };
    window.addEventListener('message', aoReceber);
    const aquecer = window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), 'https://www.youtube.com');
      enviar('playVideo');
      enviar(mudoRef.current ? 'mute' : 'unMute');
    }, 900);
    return () => {
      window.removeEventListener('message', aoReceber);
      window.clearTimeout(aquecer);
    };
  }, [item, avancar, enviar]);

  useEffect(() => {
    if (item?.tipo !== 'video') return;
    enviar(pausado ? 'pauseVideo' : 'playVideo');
  }, [pausado, item, enviar]);

  useEffect(() => {
    if (item?.tipo !== 'video') return;
    enviar(mudo ? 'mute' : 'unMute');
  }, [mudo, item, enviar]);

  const videoId = item?.tipo === 'video' ? idYoutube(item.video?.youtube_url) : null;
  const tema = item?.tema ?? null;
  const legenda = item?.video?.titulo ?? 'Pronunciamento em destaque';
  const marcas = (() => {
    if (!item?.video?.youtube_url) return { inicio: null, fim: null };
    try {
      const alvo = new URL(item.video.youtube_url);
      return { inicio: alvo.searchParams.get('start'), fim: alvo.searchParams.get('end') };
    } catch {
      return { inicio: null, fim: null };
    }
  })();
  const parametros = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    rel: '0',
    controls: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
    origin: window.location.origin,
  });
  if (marcas.inicio) parametros.set('start', marcas.inicio);
  if (marcas.fim) parametros.set('end', marcas.fim);

  return <div className="tv-voz-scena">
    <div className="tv-voz-fundo" aria-hidden="true">
      {temas.map((temaFundo, indice) => <div className="tv-voz-fundo-card" key={temaFundo.id} style={{ transform: `rotate(${(indice % 2 ? 1 : -1) * 1.6}deg)` }}>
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
          ? <>
              <iframe
                ref={iframeRef}
                src={`https://www.youtube.com/embed/${videoId}?${parametros.toString()}`}
                title={legenda}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
              <button type="button" className="tv-voz-audio" onClick={() => setMudo(valor => !valor)} aria-pressed={!mudo}>
                {mudo ? <VolumeX size={16}/> : <Volume2 size={16}/>}
                <span>{mudo ? 'Ativar Som' : 'Silenciar'}</span>
              </button>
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
