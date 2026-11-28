export function databaseUrl(raw = process.env.YG_EVAL_DB_URL) {
  const url = URL.parse(raw ?? '');
  if (!url || !['postgresql:', 'postgres:'].includes(url.protocol) ||
      url.hostname !== '127.0.0.1' || url.port !== '55439' || url.pathname !== '/yougraph_f05' ||
      url.search || url.hash) throw new Error('Use a base exclusiva yougraph_f05 em 127.0.0.1:55439.');
  return url.href;
}
if (process.argv.includes('--check')) databaseUrl();
