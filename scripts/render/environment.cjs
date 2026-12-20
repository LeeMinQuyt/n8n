const settings = {};
function set(name, value) {
  if (value !== undefined && value !== '') settings[name] = String(value);
}
try {
  if (process.env.RENDER === 'true' || process.env.DATABASE_URL || process.env.RENDER_EXTERNAL_HOSTNAME) {
    const raw = process.env.DATABASE_URL;
    if (!raw) throw new Error('DATABASE_URL is missing');
    if (!process.env.N8N_ENCRYPTION_KEY) throw new Error('N8N_ENCRYPTION_KEY is missing');
    const db = new URL(raw);
    if (!['postgres:', 'postgresql:'].includes(db.protocol) || !db.hostname || !db.username || !db.pathname.slice(1)) {
      throw new Error('Invalid PostgreSQL connection string');
    }
    set('DB_TYPE', 'postgresdb');
    set('DB_POSTGRESDB_HOST', db.hostname);
    set('DB_POSTGRESDB_PORT', db.port || '5432');
    set('DB_POSTGRESDB_DATABASE', decodeURIComponent(db.pathname.slice(1)));
    set('DB_POSTGRESDB_USER', decodeURIComponent(db.username));
    set('DB_POSTGRESDB_PASSWORD', decodeURIComponent(db.password));
    set('DB_POSTGRESDB_SSL_ENABLED', 'true');
    set('DB_POSTGRESDB_SSL_REJECT_UNAUTHORIZED', 'true');
    const publicUrl = process.env.N8N_WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL ||
      (process.env.RENDER_EXTERNAL_HOSTNAME ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}` : '');
    if (!publicUrl || new URL(publicUrl).protocol !== 'https:') throw new Error('An HTTPS public URL is missing');
    const base = publicUrl.replace(/\/+$/, '') + '/';
    set('N8N_WEBHOOK_URL', base);
    set('N8N_EDITOR_BASE_URL', process.env.N8N_EDITOR_BASE_URL || base);
    set('N8N_HOST', new URL(base).hostname);
    set('N8N_PROTOCOL', 'https');
    set('N8N_PROXY_HOPS', '1');
    set('N8N_LISTEN_ADDRESS', '0.0.0.0');
    set('N8N_PORT', process.env.PORT || '5678');
  }
  const quote = (value) => "'" + value.replace(/'/g, "'\\''") + "'";
  for (const [key, value] of Object.entries(settings)) console.log('export ' + key + '=' + quote(value));
} catch (error) {
  console.error(`Invalid deployment configuration: ${error.message}`);
  process.exitCode = 1;
}
