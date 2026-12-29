// IndexedDB: tudo fica no aparelho. Nada é gravado antes de a pessoa escolher salvar.
let conexao: Promise<IDBDatabase> | null = null;
const abrir = () => conexao ??= new Promise<IDBDatabase>((ok, erro) => {
  const r = indexedDB.open('minhas-guias-app', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { conexao = null; erro(r.error); };
});
export async function ler<T>(chave: string): Promise<T | undefined> {
  const bd = await abrir();
  return new Promise((ok, erro) => { const r = bd.transaction('kv').objectStore('kv').get(chave); r.onsuccess = () => ok(r.result as T | undefined); r.onerror = () => erro(r.error); });
}
export async function lerFotos(): Promise<Record<string, string>> {
  const bd = await abrir();
  return new Promise((ok, erro) => {
    const saida: Record<string, string> = {}, r = bd.transaction('kv').objectStore('kv').openCursor(IDBKeyRange.bound('foto:', 'foto:\uffff'));
    r.onsuccess = () => { const c = r.result; if (!c) return ok(saida); saida[String(c.key).slice(5)] = c.value as string; c.continue(); };
    r.onerror = () => erro(r.error);
  });
}
/** Grava tudo em uma transação só. Valor null apaga a chave. */
export async function gravar(pares: [string, unknown][]) {
  const bd = await abrir();
  return new Promise<void>((ok, erro) => {
    const t = bd.transaction('kv', 'readwrite'), s = t.objectStore('kv');
    for (const [k, v] of pares) if (v === null) s.delete(k); else s.put(v, k);
    t.oncomplete = () => ok(); t.onerror = t.onabort = () => erro(t.error);
  });
}
export async function apagarTudo() {
  const bd = await abrir();
  return new Promise<void>((ok, erro) => { const t = bd.transaction('kv', 'readwrite'); t.objectStore('kv').clear(); t.oncomplete = () => ok(); t.onerror = () => erro(t.error); });
}
