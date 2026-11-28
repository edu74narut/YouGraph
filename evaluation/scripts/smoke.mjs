const target = process.argv[2];
if (!['--local', '--public'].includes(target)) throw new Error('Uso: smoke.mjs --local|--public');
const publicly = target === '--public';
const frontend = publicly ? 'https://yougraph-mu.vercel.app' : 'http://127.0.0.1:3000';
const backend = publicly ? 'https://you-graph.vercel.app' : frontend;
const checks = [
  ['web', frontend + '/', (body) => /<title>YouGraph<\/title>/i.test(body) && body.includes('/favicon.svg')],
  ['favicon', frontend + '/favicon.svg', (body) => body.includes('<svg')],
  ['web_live_rewrite', frontend + '/api/health/live', (body) => JSON.parse(body).service === 'yougraph-api'],
  ['web_ready_rewrite', frontend + '/api/health/ready', (body) => JSON.parse(body).database === 'available'],
];
if (publicly) checks.push(
  ['api_live', backend + '/api/health/live', (body) => JSON.parse(body).status === 'ok'],
  ['api_ready', backend + '/api/health/ready', (body) => JSON.parse(body).database === 'available'],
);
const results = [];
for (const [id, url, validate] of checks) {
  const start = performance.now();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    const body = await response.text();
    let pass = false;
    try { pass = response.ok && validate(body); } catch {}
    results.push({ id, status: response.status, pass, elapsedMs: performance.now() - start });
  } catch (error) {
    const code = error.cause?.code ?? error.name;
    results.push({ id, pass: false, httpResponseReceived: false,
      transportCode: /^[A-Za-z0-9_]{1,60}$/.test(code) ? code : 'unknown' });
  }
}
console.log(JSON.stringify({ dateUtc: new Date().toISOString(), target: publicly ? 'public' : 'local', results }, null, 2));
if (results.some((r) => !r.pass)) process.exitCode = 1;
