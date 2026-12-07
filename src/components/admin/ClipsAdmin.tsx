import { useState } from 'react';
import { CheckCircle2, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { enviarImagem } from '@/lib/mandate-api';
import type { Recorte } from '@/lib/mandate';

const HOSTS = ['youtube.com', 'm.youtube.com', 'youtu.be', 'instagram.com', 'www.instagram.com'];

export default function ClipsAdmin({ recortes, onSaved }: { recortes: Recorte[]; onSaved: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [resumo, setResumo] = useState('');
  const [link, setLink] = useState('');
  const [thumb, setThumb] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro('');
    setOk('');
    if (titulo.trim().length < 3) { setErro('Informe o título do recorte.'); return; }
    if (link.trim()) {
      try {
        const host = new URL(link.trim()).hostname;
        if (!HOSTS.includes(host)) { setErro('Use um link do YouTube ou do Instagram.'); return; }
      } catch { setErro('Informe um link válido do YouTube ou do Instagram.'); return; }
    }
    setSalvando(true);
    try {
      let thumbnail_url: string | null = null;
      if (thumb) thumbnail_url = await enviarImagem(thumb, 'recorte');
      const { error } = await supabase.from('recortes_discursos').insert({
        titulo: titulo.trim(),
        resumo: resumo.trim() || null,
        video_url: link.trim() || null,
        thumbnail_url,
      });
      if (error) throw new Error('Não foi possível salvar o recorte.');
      setTitulo(''); setResumo(''); setLink(''); setThumb(null);
      setOk('Recorte publicado no painel.');
      onSaved();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o recorte.');
    } finally {
      setSalvando(false);
    }
  }

  async function remover(id: string) {
    if (!window.confirm('Remover este recorte do painel?')) return;
    const { error } = await supabase.from('recortes_discursos').delete().eq('id', id);
    if (error) { setErro('Não foi possível remover o recorte.'); return; }
    onSaved();
  }

  return <div className="admin-tab">
    <h3>Recortes de discursos</h3>
    <p className="admin-sub">Cole o link do YouTube ou Instagram e escreva um resumo curto.</p>
    <form className="admin-form" onSubmit={salvar}>
      <label>Título<input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex.: Segurança Pública" required/></label>
      <label>Link do vídeo<input value={link} onChange={e => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." /></label>
      <label>Resumo<textarea value={resumo} onChange={e => setResumo(e.target.value)} rows={3} placeholder="Resumo exibido abaixo do player."/></label>
      <label className="file-label">Miniatura (opcional)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => setThumb(e.target.files?.[0] ?? null)}/></label>
      {erro && <div className="admin-error" role="alert">{erro}</div>}
      {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}
      <button className="admin-submit" disabled={salvando}><Plus size={15}/> {salvando ? 'Salvando…' : 'Adicionar recorte'}</button>
    </form>
    <div className="admin-list">
      {recortes.length === 0 && <p className="admin-empty">Nenhum recorte cadastrado. O painel exibe os temas institucionais sem vídeo.</p>}
      {recortes.map(item => <div className="admin-list-item" key={item.id}>
        <div><strong>{item.titulo}</strong><small>{item.video_url ? 'Vídeo publicado' : 'Sem link de vídeo'}</small></div>
        <div className="admin-actions">
          {item.video_url && <a className="icon-button" href={item.video_url} target="_blank" rel="noreferrer" aria-label="Abrir vídeo"><ExternalLink size={15}/></a>}
          <button className="icon-button danger" onClick={() => void remover(item.id)} aria-label="Remover"><Trash2 size={15}/></button>
        </div>
      </div>)}
    </div>
  </div>;
}
