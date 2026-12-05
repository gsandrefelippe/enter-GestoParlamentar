import { supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/integrations/supabase/client';

const TIPOS = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const LIMITE = 10 * 1024 * 1024;

export async function enviarImagem(arquivo: File, prefixo: string) {
  if (!TIPOS.includes(arquivo.type)) throw new Error('Envie uma imagem JPG, PNG, GIF ou WEBP.');
  if (arquivo.size > LIMITE) throw new Error('A imagem deve ter no máximo 10 MB.');
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Sua sessão expirou. Entre novamente.');
  const extensao = arquivo.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const caminho = `${id}/${prefixo}-${crypto.randomUUID()}.${extensao}`;
  const { error } = await supabase.storage.from('mandato-imagens').upload(caminho, arquivo, {
    contentType: arquivo.type,
    upsert: false,
  });
  if (error) throw new Error('Não foi possível enviar a imagem.');
  return supabase.storage.from('mandato-imagens').getPublicUrl(caminho).data.publicUrl;
}

export async function estadoAcesso() {
  try {
    const resposta = await fetch(`${SUPABASE_URL}/functions/v1/mandato-equipe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ action: 'estado' }),
    });
    const corpo = await resposta.json();
    return { temMaster: Boolean(corpo.tem_master), bootstrap: Boolean(corpo.bootstrap_disponivel) };
  } catch {
    return { temMaster: true, bootstrap: false };
  }
}

export async function ativarMestre(corpo: { nome: string; email: string; senha: string; codigo: string }) {
  const resposta = await fetch(`${SUPABASE_URL}/functions/v1/mandato-equipe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ action: 'bootstrap', ...corpo }),
  });
  const resultado = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(typeof resultado.error === 'string' ? resultado.error : 'Não foi possível ativar o acesso.');
  return resultado as { ok: boolean };
}

export async function chamarEquipe<T = Record<string, unknown>>(corpo: Record<string, unknown>): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  const resposta = await fetch(`${SUPABASE_URL}/functions/v1/mandato-equipe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_PUBLISHABLE_KEY,
    },
    body: JSON.stringify(corpo),
  });
  const resultado = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(typeof resultado.error === 'string' ? resultado.error : 'Não foi possível concluir a operação.');
  return resultado as T;
}

export async function chamarIA<T = Record<string, unknown>>(corpo: Record<string, unknown>): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  const resposta = await fetch(`${SUPABASE_URL}/functions/v1/mandato-ia`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_PUBLISHABLE_KEY,
    },
    body: JSON.stringify(corpo),
  });
  const resultado = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(typeof resultado.error === 'string' ? resultado.error : 'Não foi possível concluir a operação.');
  return resultado as T;
}
