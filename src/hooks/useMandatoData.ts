import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Atualizacao, DestinacaoItem, DiscursoTema, Indicadores, Obra, PlenarioPonto, ProducaoPonto, Recorte, TemaDiscurso } from '@/lib/mandate';
import { dataDaSemana, type SnapshotPainel } from '@/lib/mandate-versions';

export type VersaoAtiva = { id: string; ano: number; semana: number; rotulo: string; criado_em: string } | null;

export type Acumulado = {
  registro: Atualizacao;
  recortes: Recorte[];
  obras: Obra[];
  totalSemanas: number;
};

type VersaoPublicada = { id: string; ano: number; semana: number; rotulo: string; conteudo: SnapshotPainel; criado_em: string };

type AcumuladoBruto = {
  ano: number;
  semana: number;
  atualizado_em: string;
  total_semanas: number;
  registro: { indicadores?: Indicadores; producao?: ProducaoPonto[]; plenario?: PlenarioPonto[]; destinacao?: DestinacaoItem[] };
  recortes?: Recorte[];
  emendas?: Obra[];
};

export function useMandatoData() {
  const [rows, setRows] = useState<Atualizacao[]>([]);
  const [recortes, setRecortes] = useState<Recorte[]>([]);
  const [obras, setObras] = useState<Obra[]>([]);
  const [acumulado, setAcumulado] = useState<Acumulado | null>(null);
  const [temas, setTemas] = useState<TemaDiscurso[]>([]);
  const [discursos, setDiscursos] = useState<DiscursoTema[]>([]);
  const [realizacoes, setRealizacoes] = useState<Record<string, number>>({});
  const [versaoAtiva, setVersaoAtiva] = useState<VersaoAtiva>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');

    const [publicacao, acumuladoRpc, temasRpc, discursosRpc] = await Promise.all([
      supabase.rpc('versao_publica'),
      supabase.rpc('painel_acumulado'),
      supabase.from('temas_discurso').select('*').order('ordem', { ascending: true }),
      supabase.from('discursos_temas').select('*').order('data', { ascending: false }),
    ]);

    if (!temasRpc.error) setTemas((temasRpc.data as TemaDiscurso[] | null) ?? []);
    if (!discursosRpc.error) setDiscursos((discursosRpc.data as DiscursoTema[] | null) ?? []);

    const bruto = acumuladoRpc.data as unknown as AcumuladoBruto | null;
    if (bruto?.registro?.indicadores) {
      setAcumulado({
        registro: {
          id: 'acumulado',
          semana: dataDaSemana(bruto.ano, bruto.semana),
          regiao: 'Todas',
          indicadores: bruto.registro.indicadores,
          producao: bruto.registro.producao ?? [],
          plenario: bruto.registro.plenario ?? [],
          destinacao: bruto.registro.destinacao ?? [],
          demonstrativo: false,
          atualizado_em: bruto.atualizado_em,
        },
        recortes: bruto.recortes ?? [],
        obras: (bruto.emendas ?? []).map(item => ({ ...item, etapas: item.etapas ?? [] })),
        totalSemanas: bruto.total_semanas ?? 0,
      });
    } else {
      setAcumulado(null);
    }

    const publicada = publicacao.data as unknown as VersaoPublicada | null;

    if (publicada?.id) {
      const snapshot = publicada.conteudo ?? { registros: [] };
      setRows(snapshot.registros ?? []);
      setRecortes(snapshot.recortes ?? []);
      setObras(snapshot.emendas ?? []);
      setRealizacoes(snapshot.meta?.realizacoes ?? {});
      setVersaoAtiva({ id: publicada.id, ano: publicada.ano, semana: publicada.semana, rotulo: publicada.rotulo, criado_em: publicada.criado_em });
      setCarregando(false);
      return;
    }

    setVersaoAtiva(null);
    setRealizacoes({});
    const [atualizacoes, clips, emendas] = await Promise.all([
      supabase.from('atualizacoes_mandato').select('*').order('semana', { ascending: false }),
      supabase.from('recortes_discursos').select('*').order('criado_em', { ascending: true }),
      supabase.from('emendas_destinadas').select('id, titulo, area, localidade, regiao, valor, responsavel, status, obras_etapas(etapa, imagem_url)').order('criado_em', { ascending: false }),
    ]);

    if (atualizacoes.error) setErro('Não foi possível carregar os indicadores do painel.');
    else {
      setRows((atualizacoes.data ?? []).map(item => ({
        id: item.id,
        semana: item.semana,
        regiao: item.regiao,
        indicadores: item.indicadores as unknown as Indicadores,
        producao: (item.producao as unknown as ProducaoPonto[]) ?? [],
        plenario: (item.plenario as unknown as PlenarioPonto[]) ?? [],
        destinacao: (item.destinacao as unknown as DestinacaoItem[]) ?? [],
        demonstrativo: item.demonstrativo,
        atualizado_em: item.atualizado_em,
      })));
    }
    if (!clips.error) setRecortes((clips.data as Recorte[] | null) ?? []);
    if (!emendas.error) {
      setObras((emendas.data ?? []).map(item => ({
        id: item.id,
        titulo: item.titulo,
        area: item.area,
        localidade: item.localidade,
        regiao: item.regiao,
        valor: item.valor,
        responsavel: item.responsavel,
        status: item.status,
        etapas: ((item.obras_etapas ?? []) as { etapa: number; imagem_url: string | null }[]).sort((a, b) => a.etapa - b.etapa),
      })));
    }
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  return { rows, recortes, obras, acumulado, temas, discursos, realizacoes, versaoAtiva, carregando, erro, recarregar: carregar };
}
