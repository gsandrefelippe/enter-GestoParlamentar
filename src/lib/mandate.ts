export type Perfil = 'master' | 'editor' | 'visualizador';

export type Acesso = {
  user_id: string;
  nome: string | null;
  email: string | null;
  perfil: Perfil;
  ativo: boolean;
};

export type Indicadores = {
  projetos_apresentados: number;
  em_tramitacao: number;
  participacoes_plenario: number;
  emendas_destinadas: number;
};

export type ProducaoPonto = { mes: string; valor: number };
export type PlenarioPonto = { mes: string; votacoes: number; pronunciamentos: number; debates: number };
export type DestinacaoItem = { area: 'Saúde' | 'Educação' | 'Infraestrutura' | 'Assistência Social'; valor: number };

export type Atualizacao = {
  id: string;
  semana: string;
  regiao: string;
  indicadores: Indicadores;
  producao: ProducaoPonto[];
  plenario: PlenarioPonto[];
  destinacao: DestinacaoItem[];
  demonstrativo: boolean;
  atualizado_em: string;
};

export type Recorte = {
  id: string;
  titulo: string;
  resumo: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  criado_em: string;
};

export type Obra = {
  id: string;
  titulo: string;
  area: string;
  localidade: string | null;
  regiao: string | null;
  valor: number | null;
  responsavel?: string | null;
  status?: string | null;
  etapas: { etapa: number; imagem_url: string | null }[];
};

export const STATUS_EMENDA = [
  { valor: 'planejada', rotulo: 'Planejada' },
  { valor: 'em_execucao', rotulo: 'Em execução' },
  { valor: 'concluida', rotulo: 'Concluída' },
] as const;

export const ETAPAS_ENTREGA = ['Indicado', 'Empenhado', 'Em Execução', 'Entregue'];

export function progressoObra(obra: Obra): boolean[] {
  const imagem = (numero: number) => obra.etapas.some(item => item.etapa === numero && item.imagem_url);
  const entregue = obra.status === 'concluida' || imagem(4);
  const execucao = entregue || obra.status === 'em_execucao' || imagem(3);
  const empenhado = execucao || imagem(2);
  return [true, empenhado, execucao, entregue];
}

export const IMAGENS_TEMATICAS: Record<string, string> = {
  'Saúde': 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
  'Educação': 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1200&q=80',
  'Infraestrutura': 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1200&q=80',
  'Assistência Social': 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80',
};

export function imagemTematica(area: string | null | undefined) {
  return IMAGENS_TEMATICAS[area ?? ''] ?? IMAGENS_TEMATICAS.Infraestrutura;
}

export function fotoDaObra(obra: Obra) {
  return obra.etapas.find(item => item.etapa === 4)?.imagem_url
    ?? obra.etapas.find(item => item.etapa === 3)?.imagem_url
    ?? obra.etapas.find(item => item.etapa === 2)?.imagem_url
    ?? obra.etapas.find(item => item.etapa === 1)?.imagem_url
    ?? null;
}

export function rotuloStatus(valor: string | null | undefined) {
  return STATUS_EMENDA.find(item => item.valor === valor)?.rotulo ?? 'Não informado';
}

export type EmendaOpcao = Omit<Obra, 'etapas'>;

export type TemaDiscurso = {
  id: string;
  nome: string;
  icone: string;
  descricao: string;
  ordem: number;
};

export type DiscursoTema = {
  id: string;
  tema_id: string;
  titulo: string;
  youtube_url: string | null;
  data: string | null;
  resumo: string | null;
};

export const AREAS = ['Saúde', 'Educação', 'Infraestrutura', 'Assistência Social'] as const;
export const AREA_CORES: Record<string, string> = {
  Saúde: '#38BDF8',
  Educação: '#10B981',
  Infraestrutura: '#F59E0B',
  'Assistência Social': '#A78BFA',
};
export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const REGIOES_DF = ['Água Quente', 'Águas Claras', 'Arapoanga', 'Arniqueira', 'Brazlândia', 'Candangolândia', 'Ceilândia', 'Cruzeiro', 'Fercal', 'Gama', 'Guará', 'Itapoã', 'Jardim Botânico', 'Lago Norte', 'Lago Sul', 'Núcleo Bandeirante', 'Paranoá', 'Park Way', 'Planaltina', 'Plano Piloto', 'Recanto das Emas', 'Riacho Fundo', 'Riacho Fundo II', 'Samambaia', 'Santa Maria', 'São Sebastião', 'SCIA/Estrutural', 'SIA', 'Sobradinho', 'Sobradinho II', 'Sol Nascente/Pôr do Sol', 'Sudoeste/Octogonal', 'Taguatinga', 'Varjão', 'Vicente Pires'];
export const FASES = [
  { label: 'Antes da emenda', footer: 'Situação do local', tone: 'red' },
  { label: 'Projeto viabilizado pela emenda', footer: 'Projeto visualizado', tone: 'blue' },
  { label: 'Emenda em execução', footer: 'Obra em andamento', tone: 'orange' },
  { label: 'Emenda executada', footer: 'Resultado entregue', tone: 'green' },
];
export function idYoutube(url: string | null | undefined) {
  if (!url) return null;
  try {
    const alvo = new URL(url);
    const host = alvo.hostname.replace('www.', '');
    if (host === 'youtu.be') return alvo.pathname.split('/').filter(Boolean)[0] ?? null;
    if (host.endsWith('youtube.com')) return alvo.searchParams.get('v') ?? alvo.pathname.split('/').filter(Boolean).pop() ?? null;
  } catch {
    return null;
  }
  return null;
}

export const TITULOS_RECORTES = ['Defesa da Família e da Fé', 'Combate à Corrupção', 'Segurança Pública'];

const producaoDemo = [4, 5, 6, 7, 9, 11];
const plenarioDemo = { votacoes: [16, 18, 20, 22, 27, 31], pronunciamentos: [8, 10, 12, 14, 16, 19], debates: [4, 6, 7, 8, 10, 12] };

export const DEMO_ATUAL: Atualizacao = {
  id: 'demo-atual',
  semana: '2026-11-22',
  regiao: 'Todas',
  indicadores: { projetos_apresentados: 42, em_tramitacao: 31, participacoes_plenario: 86, emendas_destinadas: 18400000 },
  producao: producaoDemo.map((valor, i) => ({ mes: MESES[i], valor })),
  plenario: MESES.slice(0, 6).map((mes, i) => ({ mes, votacoes: plenarioDemo.votacoes[i], pronunciamentos: plenarioDemo.pronunciamentos[i], debates: plenarioDemo.debates[i] })),
  destinacao: [
    { area: 'Saúde', valor: 7000000 },
    { area: 'Educação', valor: 5000000 },
    { area: 'Infraestrutura', valor: 3700000 },
    { area: 'Assistência Social', valor: 2700000 },
  ],
  demonstrativo: true,
  atualizado_em: '2026-11-22T12:00:00Z',
};

export const DEMO_ANTERIOR: Atualizacao = {
  ...DEMO_ATUAL,
  id: 'demo-anterior',
  semana: '2026-11-15',
  indicadores: { projetos_apresentados: 38, em_tramitacao: 28, participacoes_plenario: 80, emendas_destinadas: 17000000 },
};

export function formatarNumero(valor: number) {
  return new Intl.NumberFormat('pt-BR').format(valor);
}

export function formatarMoeda(valor: number) {
  if (!Number.isFinite(valor)) return '—';
  if (Math.abs(valor) >= 1000000) return `R$ ${(valor / 1000000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} mi`;
  if (Math.abs(valor) >= 1000) return `R$ ${(valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

export function formatarData(iso: string | null | undefined) {
  if (!iso) return '—';
  const data = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatarDataHora(iso: string | null | undefined) {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function variacao(atual: number, anterior: number | undefined) {
  if (!anterior || anterior <= 0) return null;
  return ((atual - anterior) / anterior) * 100;
}

export function totalDestinacao(destinacao: DestinacaoItem[]) {
  return destinacao.reduce((soma, item) => soma + item.valor, 0);
}

export function embedVideo(url: string | null | undefined): { tipo: 'iframe' | 'link' | 'vazio'; src?: string; href?: string } {
  if (!url) return { tipo: 'vazio' };
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace('www.', '');
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
      const id = idYoutube(url);
      if (id) {
        const parametros = new URLSearchParams();
        const inicio = parsed.searchParams.get('start') ?? parsed.searchParams.get('t');
        const fim = parsed.searchParams.get('end');
        if (inicio) parametros.set('start', inicio.replace(/s$/, ''));
        if (fim) parametros.set('end', fim.replace(/s$/, ''));
        ['autoplay', 'rel'].forEach(chave => {
          const valor = parsed.searchParams.get(chave);
          if (valor) parametros.set(chave, valor);
        });
        const query = parametros.toString();
        return { tipo: 'iframe', src: `https://www.youtube.com/embed/${id}${query ? `?${query}` : ''}`, href: url };
      }
    }
    if (host === 'instagram.com') {
      const partes = parsed.pathname.split('/').filter(Boolean);
      if (partes.length >= 2) return { tipo: 'iframe', src: `https://www.instagram.com/${partes[0]}/${partes[1]}/embed`, href: url };
    }
  } catch {
    return { tipo: 'link', href: url };
  }
  return { tipo: 'link', href: url };
}

export function validarLinkVideo(url: string) {
  const destino = embedVideo(url);
  return destino.tipo === 'iframe';
}

const normalizar = (valor: string) =>
  valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

const SERIE_INDICADOR: Record<string, keyof Indicadores> = {
  projetos_apresentados: 'projetos_apresentados',
  'projetos apresentados': 'projetos_apresentados',
  projetos: 'projetos_apresentados',
  em_tramitacao: 'em_tramitacao',
  'em tramitacao': 'em_tramitacao',
  tramitacao: 'em_tramitacao',
  participacoes_plenario: 'participacoes_plenario',
  'participacoes em plenario': 'participacoes_plenario',
  participacoes: 'participacoes_plenario',
  emendas_destinadas: 'emendas_destinadas',
  'emendas destinadas': 'emendas_destinadas',
  emendas: 'emendas_destinadas',
};

const SERIE_PLENARIO: Record<string, keyof Omit<PlenarioPonto, 'mes'>> = {
  votacoes: 'votacoes',
  votacao: 'votacoes',
  pronunciamentos: 'pronunciamentos',
  pronunciamento: 'pronunciamentos',
  debates: 'debates',
  debate: 'debates',
};

const SERIE_DESTINACAO: Record<string, DestinacaoItem['area']> = {
  saude: 'Saúde',
  educacao: 'Educação',
  infraestrutura: 'Infraestrutura',
  'assistencia social': 'Assistência Social',
};

function numero(valor: string): number {
  const limpo = valor.replace(/[^\d.,-]/g, '');
  if (!limpo) return Number.NaN;
  const ultimaVirgula = limpo.lastIndexOf(',');
  const ultimoPonto = limpo.lastIndexOf('.');
  if (ultimaVirgula > ultimoPonto) return Number(limpo.replace(/\./g, '').replace(',', '.'));
  return Number(limpo.replace(/,/g, ''));
}

function mes(valor: string): string | null {
  const chave = normalizar(valor).slice(0, 3);
  return MESES.find(item => normalizar(item) === chave) ?? null;
}

export type LinhaImportada = {
  semana: string;
  regiao: string;
  indicadores: Indicadores;
  producao: Record<string, number>;
  plenario: Record<string, { votacoes: number; pronunciamentos: number; debates: number }>;
  destinacao: Record<string, number>;
};

export type ResultadoImportacao =
  | { ok: true; linhas: LinhaImportada[]; avisos: string[] }
  | { ok: false; erros: string[] };

const CABECALHO = ['semana', 'regiao', 'secao', 'serie', 'mes', 'valor'];

export function modeloCsv() {
  return [
    CABECALHO.join(','),
    '2026-11-22,Todas,indicador,projetos_apresentados,,42',
    '2026-11-22,Todas,indicador,em_tramitacao,,31',
    '2026-11-22,Todas,indicador,participacoes_plenario,,86',
    '2026-11-22,Todas,indicador,emendas_destinadas,,18400000',
    '2026-11-22,Todas,producao,projetos,Jan,4',
    '2026-11-22,Todas,producao,projetos,Fev,5',
    '2026-11-22,Todas,producao,projetos,Mar,6',
    '2026-11-22,Todas,plenario,votacoes,Jan,16',
    '2026-11-22,Todas,plenario,pronunciamentos,Jan,8',
    '2026-11-22,Todas,plenario,debates,Jan,4',
    '2026-11-22,Todas,destinacao,saude,,7000000',
    '2026-11-22,Todas,destinacao,educacao,,5000000',
    '2026-11-22,Todas,destinacao,infraestrutura,,3700000',
    '2026-11-22,Todas,destinacao,assistencia_social,,2700000',
  ].join('\n');
}

export function parseCsv(texto: string): ResultadoImportacao {
  const bruto = texto.replace(/^\uFEFF/, '').trim();
  if (!bruto) return { ok: false, erros: ['O arquivo está vazio.'] };
  const delimitador = (bruto.split('\n')[0].match(/;/g)?.length ?? 0) > (bruto.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const linhas = bruto.split(/\r?\n/).filter(linha => linha.trim().length > 0);
  const cabecalho = linhas[0].split(delimitador).map(item => normalizar(item));
  if (!CABECALHO.every(coluna => cabecalho.includes(coluna))) {
    return { ok: false, erros: [`O cabeçalho deve conter as colunas: ${CABECALHO.join(', ')}.`] };
  }
  const indice = (coluna: string) => cabecalho.indexOf(coluna);
  const mapa = new Map<string, LinhaImportada>();
  const erros: string[] = [];
  const avisos = new Set<string>();

  linhas.slice(1).forEach((linha, i) => {
    const numeroLinha = i + 2;
    const colunas = linha.split(delimitador).map(item => item.trim());
    const semana = colunas[indice('semana')] ?? '';
    const regiao = colunas[indice('regiao')] || 'Todas';
    const secao = normalizar(colunas[indice('secao')] ?? '');
    const serie = colunas[indice('serie')] ?? '';
    const mesValor = colunas[indice('mes')] ?? '';
    const valorBruto = colunas[indice('valor')] ?? '';
    const valor = numero(valorBruto);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(semana)) { erros.push(`Linha ${numeroLinha}: semana deve estar no formato AAAA-MM-DD.`); return; }
    if (!valorBruto || Number.isNaN(valor)) { erros.push(`Linha ${numeroLinha}: valor numérico inválido.`); return; }
    if (valor < 0) { erros.push(`Linha ${numeroLinha}: o valor não pode ser negativo.`); return; }

    const chave = `${semana}|${regiao}`;
    if (!mapa.has(chave)) {
      mapa.set(chave, { semana, regiao, indicadores: { projetos_apresentados: 0, em_tramitacao: 0, participacoes_plenario: 0, emendas_destinadas: 0 }, producao: {}, plenario: {}, destinacao: {} });
    }
    const registro = mapa.get(chave)!;

    if (secao === 'indicador') {
      const campo = SERIE_INDICADOR[normalizar(serie)];
      if (!campo) { erros.push(`Linha ${numeroLinha}: indicador "${serie}" não reconhecido.`); return; }
      registro.indicadores[campo] = valor;
      return;
    }
    if (secao === 'producao') {
      const nomeMes = mes(mesValor);
      if (!nomeMes) { erros.push(`Linha ${numeroLinha}: mês inválido.`); return; }
      registro.producao[nomeMes] = valor;
      return;
    }
    if (secao === 'plenario') {
      const campo = SERIE_PLENARIO[normalizar(serie)];
      const nomeMes = mes(mesValor);
      if (!campo) { erros.push(`Linha ${numeroLinha}: série de plenário "${serie}" não reconhecida.`); return; }
      if (!nomeMes) { erros.push(`Linha ${numeroLinha}: mês inválido.`); return; }
      registro.plenario[nomeMes] = { votacoes: 0, pronunciamentos: 0, debates: 0, ...registro.plenario[nomeMes], [campo]: valor };
      return;
    }
    if (secao === 'destinacao') {
      const area = SERIE_DESTINACAO[normalizar(serie)];
      if (!area) { erros.push(`Linha ${numeroLinha}: área "${serie}" não reconhecida.`); return; }
      registro.destinacao[area] = valor;
      return;
    }
    erros.push(`Linha ${numeroLinha}: seção "${secao}" deve ser indicador, producao, plenario ou destinacao.`);
  });

  if (erros.length) return { ok: false, erros: erros.slice(0, 12) };
  if (!mapa.size) return { ok: false, erros: ['Nenhuma linha de dados encontrada.'] };

  mapa.forEach((registro, chave) => {
    const faltando = Object.entries(registro.indicadores).filter(([, valor]) => valor === 0).map(([campo]) => campo);
    if (faltando.length === 4) avisos.add(`${chave.split('|')[0]} (${registro.regiao}): nenhum indicador informado.`);
  });

  return { ok: true, linhas: [...mapa.values()], avisos: [...avisos] };
}

export function linhaParaRegistro(linha: LinhaImportada, atualizadoEm: string) {
  const producao = MESES.filter(nome => linha.producao[nome] !== undefined).map(nome => ({ mes: nome, valor: linha.producao[nome] }));
  const plenario = MESES.filter(nome => linha.plenario[nome] !== undefined).map(nome => ({ mes: nome, ...linha.plenario[nome] }));
  const destinacao = AREAS.filter(area => linha.destinacao[area] !== undefined).map(area => ({ area, valor: linha.destinacao[area] }));
  return {
    semana: linha.semana,
    regiao: linha.regiao || 'Todas',
    indicadores: linha.indicadores,
    producao,
    plenario,
    destinacao,
    demonstrativo: false,
    atualizado_em: atualizadoEm,
  };
}
