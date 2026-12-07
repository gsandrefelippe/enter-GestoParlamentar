import type { Atualizacao, Indicadores, Obra, Recorte } from './mandate';

export type SnapshotPainel = {
  registros: Atualizacao[];
  recortes?: Recorte[];
  emendas?: Obra[];
  meta?: { observacoes?: string[]; fonte?: string; realizacoes?: Record<string, number> };
};

export type VersaoPainel = {
  id: string;
  ano: number;
  semana: number;
  rotulo: string;
  origem: string;
  resumo: Record<string, number>;
  conteudo: SnapshotPainel;
  criado_em: string;
};

export function dataDaSemana(ano: number, semana: number) {
  const base = new Date(Date.UTC(ano, 0, 1 + (semana - 1) * 7));
  const dia = base.getUTCDay();
  base.setUTCDate(base.getUTCDate() - ((dia + 6) % 7));
  return base.toISOString().slice(0, 10);
}

export function rotuloSemana(ano: number, semana: number) {
  return `Semana ${String(semana).padStart(2, '0')} · ${ano}`;
}

export function registroPrincipal(snapshot: SnapshotPainel | null | undefined) {
  const registros = snapshot?.registros ?? [];
  return registros.find(item => item.regiao === 'Todas') ?? registros[0] ?? null;
}

export function resumoSnapshot(snapshot: SnapshotPainel) {
  const registro = registroPrincipal(snapshot);
  const indicadores = registro?.indicadores;
  return {
    projetos_apresentados: indicadores?.projetos_apresentados ?? 0,
    em_tramitacao: indicadores?.em_tramitacao ?? 0,
    participacoes_plenario: indicadores?.participacoes_plenario ?? 0,
    emendas_destinadas: indicadores?.emendas_destinadas ?? 0,
    obras: snapshot.emendas?.length ?? 0,
    recortes: snapshot.recortes?.length ?? 0,
  } as Record<string, number>;
}

const ROTULOS: Record<keyof Indicadores, string> = {
  projetos_apresentados: 'Projetos apresentados',
  em_tramitacao: 'Em tramitação',
  participacoes_plenario: 'Participações em plenário',
  emendas_destinadas: 'Emendas destinadas',
};

export type LinhaComparacao = { rotulo: string; antes: number; depois: number; delta: number; moeda: boolean };

export function compararVersoes(antes: SnapshotPainel, depois: SnapshotPainel): LinhaComparacao[] {
  const a = registroPrincipal(antes)?.indicadores;
  const b = registroPrincipal(depois)?.indicadores;
  const linhas: LinhaComparacao[] = (Object.keys(ROTULOS) as (keyof Indicadores)[]).map(chave => {
    const valorAntes = a?.[chave] ?? 0;
    const valorDepois = b?.[chave] ?? 0;
    return { rotulo: ROTULOS[chave], antes: valorAntes, depois: valorDepois, delta: valorDepois - valorAntes, moeda: chave === 'emendas_destinadas' };
  });
  linhas.push({ rotulo: 'Obras registradas', antes: antes.emendas?.length ?? 0, depois: depois.emendas?.length ?? 0, delta: (depois.emendas?.length ?? 0) - (antes.emendas?.length ?? 0), moeda: false });
  return linhas;
}

export function semanasDoAno() {
  return Array.from({ length: 52 }, (_, indice) => indice + 1);
}
