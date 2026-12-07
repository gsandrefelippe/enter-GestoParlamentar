import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { chamarEquipe } from '@/lib/mandate-api';
import type { Acesso, Perfil } from '@/lib/mandate';

const ROTULOS: Record<Perfil, string> = { master: 'Administrador Mestre', editor: 'Editor', visualizador: 'Visualizador' };

export default function TeamAdmin() {
  const [equipe, setEquipe] = useState<Acesso[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [perfil, setPerfil] = useState<'editor' | 'visualizador'>('editor');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [redefinindo, setRedefinindo] = useState<string | null>(null);
  const [novaSenha, setNovaSenha] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const dados = await chamarEquipe<{ equipe: Acesso[] }>({ action: 'listar' });
      setEquipe(dados.equipe ?? []);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar a equipe.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  async function criar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(''); setOk('');
    setSalvando(true);
    try {
      await chamarEquipe({ action: 'criar', nome, email, senha, perfil });
      setOk(`Acesso criado para ${email.trim()}. Entregue a senha inicial com segurança.`);
      setNome(''); setEmail(''); setSenha('');
      await carregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível criar o acesso.');
    } finally {
      setSalvando(false);
    }
  }

  async function alternar(item: Acesso) {
    setErro(''); setOk('');
    try {
      await chamarEquipe({ action: 'atualizar', user_id: item.user_id, ativo: !item.ativo });
      setOk(item.ativo ? 'Acesso desativado.' : 'Acesso reativado.');
      await carregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível atualizar o acesso.');
    }
  }

  async function redefinir(item: Acesso) {
    setErro(''); setOk('');
    try {
      await chamarEquipe({ action: 'redefinir', user_id: item.user_id, senha: novaSenha });
      setOk('Senha redefinida.');
      setRedefinindo(null); setNovaSenha('');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível redefinir a senha.');
    }
  }

  async function excluir(item: Acesso) {
    if (!window.confirm(`Excluir o acesso de ${item.nome ?? item.email}? A conta de login será removida.`)) return;
    setErro(''); setOk('');
    try {
      await chamarEquipe({ action: 'excluir', user_id: item.user_id });
      setOk('Usuário excluído.');
      await carregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível excluir o usuário.');
    }
  }

  return <div className="admin-tab">
    <h3>Gestão de acessos e equipe</h3>
    <p className="admin-sub">Somente o Administrador Mestre cria, desativa, redefine senhas e exclui contas.</p>
    <button type="button" className="admin-new-member" onClick={() => { setPerfil('visualizador'); document.getElementById('novo-membro-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}><UserPlus size={15}/> + Novo Membro (Apenas Visualização)</button>
    <form id="novo-membro-form" className="admin-form compact" onSubmit={criar}>
      <div className="form-grid-2">
        <label>Nome completo<input value={nome} onChange={e => setNome(e.target.value)} required minLength={3}/></label>
        <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} required/></label>
        <label>Senha inicial<input type={mostrarSenha ? 'text' : 'password'} value={senha} onChange={e => setSenha(e.target.value)} required minLength={8} autoComplete="new-password"/></label>
        <label>Nível de permissão<select value={perfil} onChange={e => setPerfil(e.target.value as 'editor' | 'visualizador')}><option value="editor">Editor</option><option value="visualizador">Visualizador</option></select></label>
      </div>
      <label className="check-line"><input type="checkbox" checked={mostrarSenha} onChange={e => setMostrarSenha(e.target.checked)}/> Mostrar senha enquanto digito</label>
      {erro && <div className="admin-error" role="alert">{erro}</div>}
      {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}
      <button className="admin-submit" disabled={salvando}><UserPlus size={15}/> {salvando ? 'Criando…' : 'Criar acesso'}</button>
    </form>
    <div className="team-table">
      <div className="team-head"><span>Equipe</span><span>Perfil</span><span>Status</span><span>Ações</span></div>
      {carregando && <p className="admin-empty">Carregando equipe…</p>}
      {!carregando && equipe.length === 0 && <p className="admin-empty">Nenhuma conta cadastrada.</p>}
      {equipe.map(item => <div className="team-row" key={item.user_id}>
        <div className="team-person"><strong>{item.nome ?? 'Sem nome'}</strong><small>{item.email}</small></div>
        <div className="team-perfil"><ShieldCheck size={13}/> {ROTULOS[item.perfil]}</div>
        <div><span className={`status-pill ${item.ativo ? 'on' : 'off'}`}>{item.ativo ? 'Ativo' : 'Inativo'}</span></div>
        <div className="team-actions">
          {item.perfil !== 'master' && <button className="mini-button" onClick={() => void alternar(item)}>{item.ativo ? 'Desativar' : 'Ativar'}</button>}
          <button className="mini-button" onClick={() => { setRedefinindo(redefinindo === item.user_id ? null : item.user_id); setNovaSenha(''); }}><KeyRound size={13}/> Senha</button>
          {item.perfil !== 'master' && <button className="icon-button danger" onClick={() => void excluir(item)} aria-label="Excluir usuário"><Trash2 size={14}/></button>}
        </div>
        {redefinindo === item.user_id && <div className="reset-row"><input type="password" value={novaSenha} onChange={e => setNovaSenha(e.target.value)} placeholder="Nova senha (mín. 8)" minLength={8}/><button className="mini-button strong" onClick={() => void redefinir(item)}>Salvar</button></div>}
      </div>)}
    </div>
  </div>;
}
