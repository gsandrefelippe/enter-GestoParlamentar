import { useState } from 'react';
import { ArrowRight, BrainCircuit, Copy, FileDown, Loader2, RotateCcw } from 'lucide-react';
import { AREAS, REGIOES_DF, STATUS_EMENDA, type Obra } from '@/lib/mandate';
import { chamarIA } from '@/lib/mandate-api';
import { semanasDoAno } from '@/lib/mandate-versions';

type Props = { obras: Obra[] };

function Negrito({ texto }: { texto: string }) {
  const partes = texto.split(/\*\*(.+?)\*\*/g);
  return <>{partes.map((parte, indice) => (indice % 2 ? <strong key={indice}>{parte}</strong> : parte))}</>;
}

function Relatorio({ texto }: { texto: string }) {
  const linhas = texto.split('\n');
  return <div className="report-body">{linhas.map((linha, indice) => {
    const limpa = linha.trim();
    if (!limpa) return <div className="report-space" key={indice}/>;
    if (limpa.startsWith('### ')) return <h5 key={indice}><Negrito texto={limpa.slice(4)}/></h5>;
    if (limpa.startsWith('## ')) return <h4 key={indice}><Negrito texto={limpa.slice(3)}/></h4>;
    if (limpa.startsWith('# ')) return <h3 key={indice}><Negrito texto={limpa.slice(2)}/></h3>;
    if (limpa.startsWith('- ') || limpa.startsWith('* ')) return <p className="report-item" key={indice}><span>•</span><Negrito texto={limpa.slice(2)}/></p>;
    const numerado = limpa.match(/^(\d+)\.\s+(.*)$/);
    if (numerado) return <p className="report-item" key={indice}><span>{numerado[1]}.</span><Negrito texto={numerado[2]}/></p>;
    return <p key={indice}><Negrito texto={limpa}/></p>;
  })}</div>;
}

export default function RelatoriosIA({ obras }: Props) {
  const anoAtual = new Date().getFullYear();
  const [ano, setAno] = useState(anoAtual);
  const [semanaInicio, setSemanaInicio] = useState(1);
  const [semanaFim, setSemanaFim] = useState(52);
  const [regiao, setRegiao] = useState('Todas');
  const [area, setArea] = useState('Todas');
  const [responsavel, setResponsavel] = useState('Todos');
  const [status, setStatus] = useState('Todos');
  const [gerando, setGerando] = useState(false);
  const [relatorio, setRelatorio] = useState('');
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);

  const responsaveis = [...new Set(obras.map(item => item.responsavel).filter((item): item is string => Boolean(item)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  async function gerar() {
    setGerando(true);
    setErro('');
    setRelatorio('');
    setCopiado(false);
    try {
      const dados = await chamarIA<{ relatorio: string }>({
        action: 'relatorio',
        filtros: { ano, semanaInicio, semanaFim, regiao, area, responsavel, status },
      });
      setRelatorio(dados.relatorio);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível gerar o relatório.');
    } finally {
      setGerando(false);
    }
  }

  function textoLimpo() {
    return relatorio.replace(/^#{1,6}\s*/gm, '').replace(/\*\*/g, '').trim();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoLimpo());
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setErro('Não foi possível copiar. Selecione o texto manualmente.');
    }
  }

  function imprimir() {
    const janela = window.open('', '_blank');
    if (!janela) { setErro('Permita janelas pop-up para exportar em PDF.'); return; }
    const doc = janela.document;
    doc.title = `Relatório Executivo · Semanas ${semanaInicio} a ${semanaFim} de ${ano}`;
    const estilo = doc.createElement('style');
    estilo.textContent = 'body{font-family:Georgia,serif;color:#111;margin:40px;line-height:1.6}h1{font-size:20px}h2{font-size:16px}p{margin:0 0 10px}pre{white-space:pre-wrap;font-family:inherit}@media print{body{margin:18mm}}';
    doc.head.appendChild(estilo);
    const titulo = doc.createElement('h1');
    titulo.textContent = 'Painel do Mandato · Relatório Executivo';
    const subtitulo = doc.createElement('p');
    subtitulo.textContent = `Gabinete Parlamentar · Deputado Daniel de Castro (PP) — Semanas ${semanaInicio} a ${semanaFim} de ${ano}`;
    const corpo = doc.createElement('pre');
    corpo.textContent = textoLimpo();
    doc.body.append(titulo, subtitulo, corpo);
    janela.focus();
    janela.print();
  }

  return <div className="admin-tab">
    <h3>Relatórios executivos com IA</h3>
    <p className="admin-sub">Cruze os dados registrados no período e gere um relatório estratégico do mandato.</p>

    <div className="ai-filters">
      <label>Ano<select value={ano} onChange={evento => setAno(Number(evento.target.value))}>{[anoAtual - 1, anoAtual, anoAtual + 1].map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>Semana inicial<select value={semanaInicio} onChange={evento => { const valor = Number(evento.target.value); setSemanaInicio(valor); if (valor > semanaFim) setSemanaFim(valor); }}>{semanasDoAno().map(item => <option key={item} value={item}>Semana {String(item).padStart(2, '0')}</option>)}</select></label>
      <label>Semana final<select value={semanaFim} onChange={evento => setSemanaFim(Number(evento.target.value))}>{semanasDoAno().filter(item => item >= semanaInicio).map(item => <option key={item} value={item}>Semana {String(item).padStart(2, '0')}</option>)}</select></label>
      <label>Região administrativa<select value={regiao} onChange={evento => setRegiao(evento.target.value)}><option value="Todas">Todas as regiões</option>{REGIOES_DF.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>Área / tipo de emenda<select value={area} onChange={evento => setArea(evento.target.value)}><option value="Todas">Todas as áreas</option>{AREAS.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>Equipe / responsável<select value={responsavel} onChange={evento => setResponsavel(evento.target.value)}><option value="Todos">Toda a equipe</option>{responsaveis.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>Status<select value={status} onChange={evento => setStatus(evento.target.value)}><option value="Todos">Todos os status</option>{STATUS_EMENDA.map(item => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}</select></label>
    </div>

    <div className="ai-actions">
      <button className="admin-submit" onClick={() => void gerar()} disabled={gerando}>
        {gerando ? <Loader2 size={15} className="spin"/> : <BrainCircuit size={15}/>} {gerando ? 'Gerando relatório…' : 'Gerar Relatório Executivo com IA'}
      </button>
      {relatorio && <button className="ghost-button" onClick={() => void copiar()}><Copy size={14}/> {copiado ? 'Copiado' : 'Copiar texto'}</button>}
      {relatorio && <button className="ghost-button" onClick={imprimir}><FileDown size={14}/> Exportar / imprimir PDF</button>}
      {relatorio && <button className="ghost-button" onClick={() => void gerar()} disabled={gerando}><RotateCcw size={14}/> Refazer</button>}
    </div>

    {erro && <div className="admin-error-box"><p>{erro}</p></div>}
    {gerando && <div className="ai-loading"><Loader2 size={18} className="spin"/><span>A IA está analisando as semanas e redigindo o relatório. Isso pode levar alguns instantes.</span></div>}
    {!relatorio && !gerando && <div className="admin-help"><ArrowRight size={14}/><div><strong>Como funciona</strong><p>O relatório usa apenas semanas registradas na linha do tempo, dentro dos filtros escolhidos. Semanas sem registro não entram no cálculo.</p></div></div>}
    {relatorio && <div className="report-card"><Relatorio texto={relatorio}/></div>}
  </div>;
}
