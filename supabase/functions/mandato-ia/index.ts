import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MODELO = 'z-ai/glm-5.1';
const PROJETO = '74d23f0bdd534fcbb00285ca359beedf';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

const texto = (valor: unknown) => (typeof valor === 'string' ? valor.trim() : '');

async function chamarModelo(sistema: string, usuario: string, limite: number) {
  const token = Deno.env.get('AI_API_TOKEN_74d23f0bdd53');
  if (!token) throw new Error('A integração de IA não está configurada.');
  const resposta = await fetch('https://api.enter.pro/code/api/v1/ai/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Session-ID': crypto.randomUUID(),
      'X-Enter-Project-ID': PROJETO,
    },
    body: JSON.stringify({
      model: MODELO,
      messages: [
        { role: 'system', content: sistema },
        { role: 'user', content: usuario },
      ],
      stream: false,
      temperature: 0.25,
      max_tokens: limite,
    }),
  });
  const corpo = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const mensagem = (corpo as { error?: { message?: string } } | null)?.error?.message;
    throw new Error(mensagem ? `Serviço de IA: ${mensagem}` : 'O serviço de IA não respondeu.');
  }
  const conteudo = (corpo as { choices?: { message?: { content?: string } }[] } | null)?.choices?.[0]?.message?.content;
  if (!conteudo || !conteudo.trim()) throw new Error('A IA não retornou conteúdo.');
  return conteudo.trim();
}

function extrairJson(bruto: string) {
  const limpo = bruto.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const inicio = limpo.indexOf('{');
  const fim = limpo.lastIndexOf('}');
  if (inicio === -1 || fim === -1) throw new Error('A resposta da IA não pôde ser interpretada.');
  return JSON.parse(limpo.slice(inicio, fim + 1));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: 'Backend não configurado.' }, 500);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'Corpo inválido.' }, 400); }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Autenticação necessária.' }, 401);
  const { data: usuario, error: erroUsuario } = await admin.auth.getUser(token);
  if (erroUsuario || !usuario.user) return json({ error: 'Sessão inválida. Entre novamente.' }, 401);
  const { data: acesso } = await admin.from('mandato_admins').select('perfil, ativo').eq('user_id', usuario.user.id).maybeSingle();
  if (!acesso || !acesso.ativo || acesso.perfil !== 'master') return json({ error: 'Apenas o Administrador Mestre acessa este recurso.' }, 403);

  const action = texto(body.action);

  if (action === 'relatorio') {
    const filtros = (body.filtros ?? {}) as Record<string, unknown>;
    const ano = Number(filtros.ano) || new Date().getFullYear();
    const inicio = Math.min(Math.max(Number(filtros.semanaInicio) || 1, 1), 53);
    const fim = Math.min(Math.max(Number(filtros.semanaFim) || 52, inicio), 53);
    const regiao = texto(filtros.regiao) || 'Todas';
    const area = texto(filtros.area) || 'Todas';
    const responsavel = texto(filtros.responsavel) || 'Todos';
    const status = texto(filtros.status) || 'Todos';

    const { data: versoes, error: erroVersoes } = await admin
      .from('versoes_painel')
      .select('id, ano, semana, rotulo, conteudo, criado_em')
      .eq('ano', ano)
      .gte('semana', inicio)
      .lte('semana', fim)
      .order('semana', { ascending: true });
    if (erroVersoes) return json({ error: 'Não foi possível consultar as versões do período.' }, 500);

    const { data: publicacao } = await admin.from('painel_publicacao').select('versao_ativa_id').eq('id', true).maybeSingle();
    const ativaId = publicacao?.versao_ativa_id ?? null;

    type Registro = { regiao?: string; indicadores?: Record<string, number>; destinacao?: { area: string; valor: number }[] };
    type Emenda = { titulo?: string; area?: string; localidade?: string | null; regiao?: string | null; valor?: number | null; responsavel?: string | null; status?: string; etapas?: { etapa: number; imagem_url: string | null }[] };

    const resumoSemanas = (versoes ?? []).map(item => {
      const conteudo = item.conteudo as { registros?: Registro[]; emendas?: Emenda[]; recortes?: { titulo: string }[] };
      const registros = conteudo.registros ?? [];
      const registro = regiao === 'Todas' ? registros.find(r => r.regiao === 'Todas') ?? registros[0] : registros.find(r => r.regiao === regiao);
      return { semana: item.semana, rotulo: item.rotulo, criado_em: item.criado_em, ativa: item.id === ativaId, indicadores: registro?.indicadores ?? null, destinacao: registro?.destinacao ?? [] };
    });

    const primeiro = resumoSemanas[0];
    const ultimo = resumoSemanas[resumoSemanas.length - 1];

    const emendas: Emenda[] = [];
    (versoes ?? []).forEach(item => {
      const conteudo = item.conteudo as { emendas?: Emenda[] };
      (conteudo.emendas ?? []).forEach(emenda => emendas.push(emenda));
    });
    const emendasFiltradas = emendas
      .filter(item => area === 'Todas' || item.area === area)
      .filter(item => regiao === 'Todas' || item.regiao === regiao)
      .filter(item => responsavel === 'Todos' || (item.responsavel ?? '') === responsavel)
      .filter(item => status === 'Todos' || (item.status ?? '') === status);

    const [basesConsulta, zonasConsulta] = await Promise.all([
      admin.from('bases_comunitarias').select('nome, tipo, lideranca, contato, regiao, zona, demanda, status').order('regiao', { ascending: true }),
      admin.from('inteligencia_eleitoral_2026').select('zona, nome, votos, regioes, prioridade').order('votos', { ascending: false }),
    ]);
    type BaseComunitaria = { nome: string; tipo: string; lideranca: string | null; contato: string | null; regiao: string; zona: number | null; demanda: string | null; status: string };
    type ZonaEleitoral = { zona: number; nome: string; votos: number; regioes: string[]; prioridade: boolean };
    const bases = ((basesConsulta.data ?? []) as BaseComunitaria[]).filter(item => regiao === 'Todas' || item.regiao === regiao);
    const zonas = ((zonasConsulta.data ?? []) as ZonaEleitoral[]).filter(item => regiao === 'Todas' || (item.regioes ?? []).includes(regiao));

    const dados = {
      periodo: { ano, semanaInicio: inicio, semanaFim: fim },
      regiaoFiltro: regiao,
      areaFiltro: area,
      responsavelFiltro: responsavel,
      statusFiltro: status,
      semanasAnalisadas: resumoSemanas.length,
      semanaInicial: primeiro ?? null,
      semanaFinal: ultimo ?? null,
      quadroSemanal: resumoSemanas,
      emendas: emendasFiltradas.slice(0, 80).map(item => ({ titulo: item.titulo, area: item.area, localidade: item.localidade, regiao: item.regiao, valor: item.valor, responsavel: item.responsavel, status: item.status, etapasComFoto: (item.etapas ?? []).filter(e => e.imagem_url).length })),
      basesComunitarias: bases.slice(0, 60),
      votacaoOficial: zonas.map(item => ({ zona: item.zona, nome: item.nome, votos: item.votos, prioridade: item.prioridade })),
    };

    if (!resumoSemanas.length && !emendasFiltradas.length && !bases.length) {
      return json({ error: 'Não há dados para os filtros selecionados. Registre uma semana, cadastre bases comunitárias ou ajuste o período.' }, 422);
    }

    const sistema = 'Você é assessor parlamentar sênior e redige relatórios executivos em português do Brasil para o gabinete do Deputado Daniel de Castro (PP), no Distrito Federal. Use somente os dados fornecidos; nunca invente números, obras, datas, nomes ou regiões. Quando um dado estiver ausente, diga que não foi registrado. Seja objetivo, institucional e verificável.';
    const pedido = `Redija um relatório executivo do mandato com base exclusivamente nos dados abaixo.

Estrutura obrigatória, em Markdown com títulos:
1. Resumo executivo (3 a 5 parágrafos curtos)
2. Indicadores de impacto (lista com os números do período e a evolução entre a primeira e a última semana)
3. Entregas e destinação por região (use apenas as emendas e obras informadas)
4. Bases comunitárias e articulação territorial (igrejas, associações, lideranças e demandas registradas para o recorte; cite nominalmente apenas o que estiver nos dados)
5. Votação oficial e cobertura (use apenas a votação informada para as zonas do recorte, comparando com o volume de emendas quando houver)
6. Recomendações estratégicas (3 a 5 itens priorizados)

Regras:
- Valores monetários em reais, com separador brasileiro.
- Cite a semana e o ano de referência quando falar de evolução.
- Não crie percentuais sem base nos números fornecidos.
- Não invente nomes de igrejas, lideranças, pastores ou demandas: use somente os registros fornecidos.
- Se não houver bases comunitárias ou votação para o recorte, diga expressamente que não há registro.
- Não use emojis.
- Termine com uma linha "Fonte: dados registrados no Painel do Mandato."

DADOS:
${JSON.stringify(dados)}`;
    try {
      const conteudo = await chamarModelo(sistema, pedido, 2600);
      return json({ ok: true, relatorio: conteudo, dados });
    } catch (falha) {
      return json({ error: falha instanceof Error ? falha.message : 'Não foi possível gerar o relatório.' }, 502);
    }
  }

  if (action === 'extrair') {
    const documento = texto(body.texto);
    const nomeArquivo = texto(body.origem) || 'Documento';
    if (documento.length < 40) return json({ error: 'O documento não tem texto suficiente para análise.' }, 400);
    const recorte = documento.slice(0, 30000);
    const sistema = 'Você extrai dados estruturados de documentos do gabinete parlamentar. Responda somente com JSON válido, sem comentários, sem Markdown. Nunca invente valores: quando o documento não informar um dado, use 0 ou lista vazia.';
    const pedido = `Extraia os dados do documento e responda apenas com este JSON:
{
 "indicadores": {"projetos_apresentados": 0, "em_tramitacao": 0, "participacoes_plenario": 0, "emendas_destinadas": 0},
 "producao": [{"mes": "Jan", "valor": 0}],
 "plenario": [{"mes": "Jan", "votacoes": 0, "pronunciamentos": 0, "debates": 0}],
 "destinacao": [{"area": "Saúde", "valor": 0}],
 "emendas": [{"titulo": "", "area": "Saúde", "localidade": "", "regiao": "", "valor": 0, "responsavel": "", "status": "em_execucao"}],
 "resumo": "resumo curto em uma frase",
 "observacoes": ["dados que não foram encontrados ou dúvidas"]
}

Regras:
- "emendas_destinadas", produção e destinação em reais (número puro).
- Meses abreviados em português: Jan, Fev, Mar, Abr, Mai, Jun, Jul, Ago, Set, Out, Nov, Dez.
- Áreas permitidas: Saúde, Educação, Infraestrutura, Assistência Social.
- Status permitido: planejada, em_execucao, concluida.
- Região administrativa do Distrito Federal quando citada.
- "emendas" apenas para obras/emendas citadas no documento, no máximo 30.

DOCUMENTO (${nomeArquivo}):
${recorte}`;
    try {
      const bruto = await chamarModelo(sistema, pedido, 3000);
      const dados = extrairJson(bruto);
      return json({ ok: true, dados });
    } catch (falha) {
      return json({ error: falha instanceof Error ? falha.message : 'Não foi possível extrair os dados do documento.' }, 502);
    }
  }

  return json({ error: 'Ação não reconhecida.' }, 400);
});
