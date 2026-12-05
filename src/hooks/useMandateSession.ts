import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Acesso } from '@/lib/mandate';

export function useMandateSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [acesso, setAcesso] = useState<Acesso | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregarPerfil = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from('mandato_admins')
      .select('user_id, nome, email, perfil, ativo')
      .eq('user_id', id)
      .maybeSingle();
    if (error) {
      setErro('Não foi possível verificar sua autorização.');
      setAcesso(null);
      return;
    }
    setAcesso((data as Acesso | null) ?? null);
    if (data && !data.ativo) setErro('Sua conta está desativada. Procure o Administrador Mestre.');
  }, []);

  useEffect(() => {
    let ativo = true;
    const aplicar = (proxima: Session | null) => {
      if (!ativo) return;
      setSession(proxima);
      if (proxima?.user) setTimeout(() => { void carregarPerfil(proxima.user.id); }, 0);
      else setAcesso(null);
      setCarregando(false);
    };
    const { data: ouvinte } = supabase.auth.onAuthStateChange((_evento, proxima) => aplicar(proxima));
    void supabase.auth.getSession().then(({ data }) => aplicar(data.session));
    return () => { ativo = false; ouvinte.subscription.unsubscribe(); };
  }, [carregarPerfil]);

  const entrar = useCallback(async (email: string, senha: string) => {
    setErro('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
    if (error) throw new Error('Não foi possível entrar. Confira o e-mail e a senha.');
  }, []);

  const sair = useCallback(async () => {
    await supabase.auth.signOut();
    setAcesso(null);
    setErro('');
  }, []);

  return { session, acesso, carregando, erro, setErro, entrar, sair };
}
