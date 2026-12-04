// Gira le richieste del sito verso Firestore all'emulatore (progetto finto): il database vero non viene mai toccato.
export async function versoEmulatore(pagina, registro = []) {
  await pagina.route('https://firestore.googleapis.com/**', async rotta => {
    const r = rotta.request();
    const url = r.url().replace('https://firestore.googleapis.com', 'http://127.0.0.1:8080').replace('/projects/di-sano-borse/', '/projects/demo-di-sano-borse/');
    const corpo = r.postData() ? r.postData().replaceAll('projects/di-sano-borse/', 'projects/demo-di-sano-borse/') : undefined;
    registro.push({ quando: Date.now(), url: r.url() });
    try {
      const risposta = await fetch(url, { method: r.method(), headers: { 'Content-Type': 'application/json' }, body: corpo });
      await rotta.fulfill({ status: risposta.status, body: Buffer.from(await risposta.arrayBuffer()), headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
    } catch { await rotta.abort(); }
  });
}
