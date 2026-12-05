import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PERFIS = ['master', 'editor', 'visualizador'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const texto = (valor: unknown) => (typeof valor === 'string' ? valor.trim() : '');
const emailValido = (valor: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: 'Backend de equipe não configurado.' }, 500);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Corpo da requisição inválido.' }, 400);
  }
  const action = texto(body.action);

  if (action === 'estado') {
    const { count, error } = await admin.from('mandato_admins').select('user_id', { count: 'exact', head: true }).eq('perfil', 'master');
    if (error) return json({ error: 'Não foi possível consultar o estado do acesso.' }, 500);
    return json({ tem_master: (count ?? 0) > 0, bootstrap_disponivel: Boolean(Deno.env.get('MANDATO_BOOTSTRAP_TOKEN')) });
  }

  if (action === 'bootstrap') {
    const token = Deno.env.get('MANDATO_BOOTSTRAP_TOKEN');
    if (!token) return json({ error: 'O código de ativação do Administrador Mestre não foi configurado.' }, 503);
    if (texto(body.codigo) !== token) return json({ error: 'Código de ativação inválido.' }, 403);
    const { count } = await admin.from('mandato_admins').select('user_id', { count: 'exact', head: true }).eq('perfil', 'master');
    if ((count ?? 0) > 0) return json({ error: 'O Administrador Mestre já foi configurado.' }, 409);
    const nome = texto(body.nome);
    const email = texto(body.email).toLowerCase();
    const senha = texto(body.senha);
    if (nome.length < 3) return json({ error: 'Informe o nome completo.' }, 400);
    if (!emailValido(email)) return json({ error: 'Informe um e-mail válido.' }, 400);
    if (senha.length < 8) return json({ error: 'A senha deve ter ao menos 8 caracteres.' }, 400);
    const criado = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome_completo: nome } });
    if (criado.error || !criado.data.user) return json({ error: 'Não foi possível criar a conta. Verifique se o e-mail já está em uso.' }, 400);
    const { error } = await admin.from('mandato_admins').insert({ user_id: criado.data.user.id, nome, email, perfil: 'master', ativo: true });
    if (error) {
      await admin.auth.admin.deleteUser(criado.data.user.id);
      return json({ error: 'Não foi possível registrar o Administrador Mestre.' }, 500);
    }
    return json({ ok: true });
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Autenticação necessária.' }, 401);
  const { data: usuario, error: usuarioErro } = await admin.auth.getUser(token);
  if (usuarioErro || !usuario.user) return json({ error: 'Sessão inválida. Entre novamente.' }, 401);

  const { data: acesso, error: acessoErro } = await admin
    .from('mandato_admins')
    .select('user_id, nome, email, perfil, ativo')
    .eq('user_id', usuario.user.id)
    .maybeSingle();
  if (acessoErro) return json({ error: 'Não foi possível verificar a autorização.' }, 500);
  if (!acesso || !acesso.ativo) return json({ error: 'Sua conta não tem acesso ativo ao painel.' }, 403);

  const master = acesso.perfil === 'master';

  if (action === 'perfil') return json({ ok: true, acesso });

  if (!master) return json({ error: 'Apenas o Administrador Mestre gerencia acessos.' }, 403);

  if (action === 'listar') {
    const { data, error } = await admin.from('mandato_admins').select('user_id, nome, email, perfil, ativo').order('criado_em', { ascending: true });
    if (error) return json({ error: 'Não foi possível listar a equipe.' }, 500);
    return json({ ok: true, equipe: data ?? [] });
  }

  if (action === 'criar') {
    const nome = texto(body.nome);
    const email = texto(body.email).toLowerCase();
    const senha = texto(body.senha);
    const perfil = texto(body.perfil);
    if (nome.length < 3) return json({ error: 'Informe o nome completo.' }, 400);
    if (!emailValido(email)) return json({ error: 'Informe um e-mail válido.' }, 400);
    if (senha.length < 8) return json({ error: 'A senha inicial deve ter ao menos 8 caracteres.' }, 400);
    if (!PERFIS.includes(perfil) || perfil === 'master') return json({ error: 'Escolha o perfil Editor ou Visualizador.' }, 400);
    const criado = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome_completo: nome } });
    if (criado.error || !criado.data.user) return json({ error: 'Não foi possível criar a conta. Verifique se o e-mail já está em uso.' }, 400);
    const { error } = await admin.from('mandato_admins').insert({ user_id: criado.data.user.id, nome, email, perfil, ativo: true });
    if (error) {
      await admin.auth.admin.deleteUser(criado.data.user.id);
      return json({ error: 'Não foi possível registrar o acesso.' }, 500);
    }
    return json({ ok: true });
  }

  if (action === 'atualizar') {
    const alvo = texto(body.user_id);
    if (!alvo) return json({ error: 'Informe o usuário.' }, 400);
    const { data: registro } = await admin.from('mandato_admins').select('user_id, perfil, ativo').eq('user_id', alvo).maybeSingle();
    if (!registro) return json({ error: 'Usuário não encontrado.' }, 404);
    const alteracao: Record<string, unknown> = {};
    if (typeof body.ativo === 'boolean') alteracao.ativo = body.ativo;
    if (typeof body.perfil === 'string') {
      if (body.perfil !== 'editor' && body.perfil !== 'visualizador') return json({ error: 'Perfil inválido.' }, 400);
      alteracao.perfil = body.perfil;
    }
    if (registro.perfil === 'master' && (alteracao.ativo === false || alteracao.perfil)) {
      return json({ error: 'O Administrador Mestre não pode ser desativado nem ter o perfil alterado.' }, 400);
    }
    if (!Object.keys(alteracao).length) return json({ error: 'Nada para atualizar.' }, 400);
    const { error } = await admin.from('mandato_admins').update(alteracao).eq('user_id', alvo);
    if (error) return json({ error: 'Não foi possível atualizar o acesso.' }, 500);
    return json({ ok: true });
  }

  if (action === 'redefinir') {
    const alvo = texto(body.user_id);
    const senha = texto(body.senha);
    if (senha.length < 8) return json({ error: 'A nova senha deve ter ao menos 8 caracteres.' }, 400);
    const { error } = await admin.auth.admin.updateUserById(alvo, { password: senha });
    if (error) return json({ error: 'Não foi possível redefinir a senha.' }, 400);
    return json({ ok: true });
  }

  if (action === 'excluir') {
    const alvo = texto(body.user_id);
    if (!alvo) return json({ error: 'Informe o usuário.' }, 400);
    if (alvo === usuario.user.id) return json({ error: 'Você não pode excluir a própria conta.' }, 400);
    const { data: registro } = await admin.from('mandato_admins').select('user_id, perfil').eq('user_id', alvo).maybeSingle();
    if (!registro) return json({ error: 'Usuário não encontrado.' }, 404);
    if (registro.perfil === 'master') return json({ error: 'O Administrador Mestre não pode ser excluído.' }, 400);
    const { error: erroRegistro } = await admin.from('mandato_admins').delete().eq('user_id', alvo);
    if (erroRegistro) return json({ error: 'Não foi possível remover o acesso.' }, 500);
    const { error: erroConta } = await admin.auth.admin.deleteUser(alvo);
    if (erroConta) return json({ error: 'O acesso foi removido, mas a conta de login permaneceu. Tente novamente.' }, 500);
    return json({ ok: true });
  }

  return json({ error: 'Ação não reconhecida.' }, 400);
});
