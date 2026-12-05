import { BookOpen, Construction, Flag, HeartHandshake, Landmark, Shield } from 'lucide-react';

const ICONES: Record<string, typeof Landmark> = {
  familia: HeartHandshake,
  patria: Flag,
  liberdade: BookOpen,
  seguranca: Shield,
  infraestrutura: Construction,
};

export default function TemaIcone({ icone, size = 18 }: { icone: string; size?: number }) {
  const Icone = ICONES[icone] ?? Landmark;
  return <Icone size={size}/>;
}
