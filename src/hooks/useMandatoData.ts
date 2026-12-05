import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Atualizacao, DestinacaoItem, Indicadores, Obra, PlenarioPonto, ProducaoPonto, Recorte } from '@/lib/mandate';
import type { SnapshotPainel } from '@/lib/mandate-versions';

export type VersaoAtiva = { id: string; ano: number; semana: number; rotulo: string; criado_em: string } | null;

type VersaoPublicada = { id: string; ano: number; semana: number; rotulo: string; conteudo: SnapshotPainel; criado_em: string };

export function useMandatoData() {
  const [rows, setRows] = useState<Atualizacao[]>([]);
  const [recortes, setRecortes] = useState<Recorte[]>([]);
  const [obras, setObras] = useState<Obra[]>([]);
  const [versaoAtiva, setVersaoAtiva] = useState<VersaoAtiva>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');

    const publicacao = await supabase.rpc('versao_publica');
    const publicada = publicacao.data as unknown as VersaoPublicada | null;

    if (publicada?.id) {
      const snapshot = publicada.conteudo ?? { registros: [] };
      setRows(snapshot.registros ?? []);
      setRecortes(snapshot.recortes ?? []);
      setObras(snapshot.emendas ?? []);
      setVersaoAtiva({ id: publicada.id, ano: publicada.ano, semana: publicada.semana, rotulo: publicada.rotulo, criado_em: publicada.criado_em });
      setCarregando(false);
      return;
    }

    setVersaoAtiva(null);
    const [atualizacoes, discursos, emendas] = await Promise.all([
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
    if (!discursos.error) setRecortes((discursos.data as Recorte[] | null) ?? []);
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

  return { rows, recortes, obras, versaoAtiva, carregando, erro, recarregar: carregar };
}
