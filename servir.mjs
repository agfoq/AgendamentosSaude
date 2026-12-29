// Mostra a versao pronta (pasta out) no computador e em celulares da mesma rede Wi-Fi.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { networkInterfaces } from 'node:os';

const rede = process.argv.includes('--rede'); // libera o acesso pelo Wi-Fi
const raiz = join(import.meta.dirname, process.env.PASTA || 'out'), porta = Number(process.env.PORT) || 3211;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arquivo = normalize(join(raiz, url.endsWith('/') ? url + 'index.html' : url));
    if (!arquivo.startsWith(raiz + sep)) throw new Error('fora da pasta');
    const corpo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': tipos[extname(arquivo)] || 'application/octet-stream' }).end(corpo);
  } catch { res.writeHead(404).end('Nao encontrado'); }
}).listen(porta, rede ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`No computador: http://localhost:${porta}`);
  if (rede) for (const r of Object.values(networkInterfaces()).flat()) if (r.family === 'IPv4' && !r.internal) console.log(`No celular (mesmo Wi-Fi): http://${r.address}:${porta}`);
});
