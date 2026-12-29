export function reduzirFoto(arquivo: File, maximo = 1800): Promise<string> {
  return new Promise((ok, erro) => {
    const img = new Image(), url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const k = Math.min(1, maximo / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('imagem')); };
    img.src = url;
  });
}
type Salvar = (arquivo: File) => void | Promise<void>;
let salvar: Salvar = arquivo => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
};
/** Troca a forma de salvar onde o navegador bloqueia downloads diretos, como na prévia. */
export const definirSalvar = (fn: Salvar) => { salvar = fn; };
export const baixar = async (arquivo: File) => { await salvar(arquivo); };
/** Abre o menu de compartilhar quando existe (exige HTTPS); senão, baixa o arquivo. */
export async function entregarArquivo(arquivo: File, titulo: string): Promise<'compartilhou' | 'baixou' | 'desistiu' | 'erro'> {
  try {
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: titulo }); return 'compartilhou'; }
      catch (e) { if ((e as DOMException).name === 'AbortError') return 'desistiu'; }
    }
    await baixar(arquivo); return 'baixou';
  } catch { return 'erro'; }
}
