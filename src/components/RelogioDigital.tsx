import { useEffect, useState } from 'react';

export default function RelogioDigital({ variante = 'header' }: { variante?: 'header' | 'tv' }) {
  const [agora, setAgora] = useState(new Date());

  useEffect(() => {
    const id = window.setInterval(() => setAgora(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hora = agora.toLocaleTimeString('pt-BR', { hour12: false });
  const data = agora.toLocaleDateString('pt-BR', variante === 'tv'
    ? { day: '2-digit', month: 'long', year: 'numeric' }
    : { day: '2-digit', month: 'short', year: 'numeric' });

  return <div className={variante === 'tv' ? 'tv-clock' : 'header-clock'} aria-label="Relógio do painel">
    <strong>{hora}</strong>
    <span>{data}</span>
  </div>;
}
