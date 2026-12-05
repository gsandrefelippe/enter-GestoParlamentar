export type CelulaMapa = { nome: string; curto: string; col: number; row: number };

/**
 * Mapa esquemático (cartograma) por Região Administrativa.
 * A posição das células é aproximada e não representa os limites oficiais das RAs.
 */
export const MAPA_DF: CelulaMapa[] = [
  { nome: 'Fercal', curto: 'Fercal', col: 0, row: 0 },
  { nome: 'Sobradinho II', curto: 'Sob. II', col: 1, row: 0 },
  { nome: 'Sobradinho', curto: 'Sobradinho', col: 2, row: 0 },
  { nome: 'Planaltina', curto: 'Planaltina', col: 3, row: 0 },
  { nome: 'Arapoanga', curto: 'Arapoanga', col: 4, row: 0 },

  { nome: 'Brazlândia', curto: 'Brazlândia', col: 0, row: 1 },
  { nome: 'SCIA/Estrutural', curto: 'Estrutural', col: 1, row: 1 },
  { nome: 'Varjão', curto: 'Varjão', col: 2, row: 1 },
  { nome: 'Itapoã', curto: 'Itapoã', col: 3, row: 1 },
  { nome: 'Paranoá', curto: 'Paranoá', col: 4, row: 1 },

  { nome: 'Ceilândia', curto: 'Ceilândia', col: 0, row: 2 },
  { nome: 'Taguatinga', curto: 'Taguatinga', col: 1, row: 2 },
  { nome: 'Arniqueira', curto: 'Arniqueira', col: 2, row: 2 },
  { nome: 'Lago Norte', curto: 'Lago Norte', col: 3, row: 2 },
  { nome: 'Lago Sul', curto: 'Lago Sul', col: 4, row: 2 },

  { nome: 'Sol Nascente/Pôr do Sol', curto: 'Sol Nascente', col: 0, row: 3 },
  { nome: 'Vicente Pires', curto: 'V. Pires', col: 1, row: 3 },
  { nome: 'Águas Claras', curto: 'Águas Claras', col: 2, row: 3 },
  { nome: 'Plano Piloto', curto: 'Plano Piloto', col: 3, row: 3 },
  { nome: 'Jardim Botânico', curto: 'J. Botânico', col: 4, row: 3 },

  { nome: 'Samambaia', curto: 'Samambaia', col: 0, row: 4 },
  { nome: 'Guará', curto: 'Guará', col: 1, row: 4 },
  { nome: 'Sudoeste/Octogonal', curto: 'Sudoeste', col: 2, row: 4 },
  { nome: 'Cruzeiro', curto: 'Cruzeiro', col: 3, row: 4 },
  { nome: 'São Sebastião', curto: 'S. Sebastião', col: 4, row: 4 },

  { nome: 'Recanto das Emas', curto: 'Rec. Emas', col: 0, row: 5 },
  { nome: 'Riacho Fundo', curto: 'R. Fundo', col: 1, row: 5 },
  { nome: 'Núcleo Bandeirante', curto: 'N. Band.', col: 2, row: 5 },
  { nome: 'Candangolândia', curto: 'Candango', col: 3, row: 5 },
  { nome: 'Park Way', curto: 'Park Way', col: 4, row: 5 },

  { nome: 'Riacho Fundo II', curto: 'R. Fundo II', col: 0, row: 6 },
  { nome: 'Água Quente', curto: 'Água Quente', col: 1, row: 6 },
  { nome: 'Santa Maria', curto: 'S. Maria', col: 2, row: 6 },
  { nome: 'Gama', curto: 'Gama', col: 3, row: 6 },
  { nome: 'SIA', curto: 'SIA', col: 4, row: 6 },
];

export const MAPA_LARGURA_CELULA = 92;
export const MAPA_ALTURA_CELULA = 56;
export const MAPA_ESPACO = 6;

export function corDoMapa(valor: number, maximo: number) {
  if (valor <= 0 || maximo <= 0) return '#0B2740';
  const intensidade = Math.min(1, Math.max(0.18, valor / maximo));
  const inicio = [14, 116, 163];
  const fim = [16, 185, 129];
  const mistura = inicio.map((canal, indice) => Math.round(canal + (fim[indice] - canal) * intensidade));
  return `rgb(${mistura.join(',')})`;
}

export function abreviarValor(valor: number) {
  if (valor >= 1000000) return `R$ ${(valor / 1000000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (valor >= 1000) return `R$ ${(valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`;
  return `R$ ${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}
