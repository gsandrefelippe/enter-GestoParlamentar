import { useEffect, useState } from 'react';

/** Anima de 0 até o valor em `duracao` ms, reiniciando quando o alvo muda. */
export function useCountUp(valor: number, duracao = 1000) {
  const [atual, setAtual] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(valor)) { setAtual(0); return; }
    if (valor === 0) { setAtual(0); return; }
    let quadro = 0;
    const inicio = performance.now();
    const passo = (agora: number) => {
      const progresso = Math.min(1, (agora - inicio) / duracao);
      const suave = 1 - Math.pow(1 - progresso, 3);
      setAtual(valor * suave);
      if (progresso < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, duracao]);
  return atual;
}
