export type OrigemDocumento = { nome: string; tipo: string };

const LIMITE_TEXTO = 60000;

export async function extrairTextoDoArquivo(arquivo: File): Promise<string> {
  const nome = arquivo.name.toLowerCase();
  if (arquivo.size > 15 * 1024 * 1024) throw new Error('O arquivo deve ter no máximo 15 MB.');

  if (nome.endsWith('.txt') || nome.endsWith('.csv') || nome.endsWith('.md')) {
    return (await arquivo.text()).slice(0, LIMITE_TEXTO);
  }

  if (nome.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const dados = new Uint8Array(await arquivo.arrayBuffer());
    const documento = await pdfjs.getDocument({ data: dados, isEvalSupported: false }).promise;
    const paginas = Math.min(documento.numPages, 60);
    let texto = '';
    for (let numero = 1; numero <= paginas; numero += 1) {
      const pagina = await documento.getPage(numero);
      const conteudo = await pagina.getTextContent();
      const partes = conteudo.items.map(item => ('str' in item ? item.str : ''));
      texto += `${partes.join(' ')}\n`;
      if (texto.length > LIMITE_TEXTO) break;
    }
    await documento.destroy();
    if (!texto.trim()) throw new Error('O PDF não contém texto selecionável. Envie um arquivo com texto ou cole o conteúdo.');
    return texto.slice(0, LIMITE_TEXTO);
  }

  if (nome.endsWith('.docx')) {
    const mammoth = await import('mammoth');
    const resultado = await mammoth.extractRawText({ arrayBuffer: await arquivo.arrayBuffer() });
    if (!resultado.value.trim()) throw new Error('O documento não contém texto legível.');
    return resultado.value.slice(0, LIMITE_TEXTO);
  }

  if (nome.endsWith('.xlsx') || nome.endsWith('.xls')) {
    const XLSX = await import('xlsx');
    const pasta = XLSX.read(new Uint8Array(await arquivo.arrayBuffer()), { type: 'array' });
    const texto = pasta.SheetNames.map(nomeAba => {
      const planilha = pasta.Sheets[nomeAba];
      return `### ${nomeAba}\n${XLSX.utils.sheet_to_csv(planilha, { blankrows: false })}`;
    }).join('\n\n');
    if (!texto.trim()) throw new Error('A planilha não contém dados legíveis.');
    return texto.slice(0, LIMITE_TEXTO);
  }

  if (nome.endsWith('.doc')) throw new Error('O formato .doc antigo não é suportado. Salve como .docx ou PDF.');
  throw new Error('Formato não suportado. Envie PDF, DOCX, XLSX, CSV ou TXT.');
}
