import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Atualizacao, DestinacaoItem, Indicadores, Obra, PlenarioPonto, ProducaoPonto, Recorte } from '@/lib/mandate';

export function useMandatoData() {
  const [rows, setRows] = useState<Atualizacao[]>([]);
  const [recortes, setRecortes] = useState<Recorte[]>([]);
  const [obras, setObras] = useState<Obra[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    const [atualizacoes, discursos, emendas] = await Promise.all([
      supabase.from('atualizacoes_mandato').select('*').order('semana', { ascending: false }),
      supabase.from('recortes_discursos').select('*').order('criado_em', { ascending: true }),
      supabase.from('emendas_destinadas').select('id, titulo, area, localidade, regiao, valor, obras_etapas(etapa, imagem_url)').order('criado_em', { ascending: false }),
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
        etapas: ((item.obras_etapas ?? []) as { etapa: number; imagem_url: string | null }[]).sort((a, b) => a.etapa - b.etapa),
      })));
    }
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  return { rows, recortes, obras, carregando, erro, recarregar: carregar };
}
