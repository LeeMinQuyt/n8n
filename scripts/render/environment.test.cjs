const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

const script = join(__dirname, 'environment.cjs');
function run(overrides) {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: { ...process.env, RENDER: 'true', DATABASE_URL: '', N8N_ENCRYPTION_KEY: '',
      N8N_WEBHOOK_URL: '', RENDER_EXTERNAL_URL: '', ...overrides },
  });
}
test('requires database and encryption key without printing secrets', () => {
  const result = run({ DATABASE_URL: 'postgres://user:secret@db.example/db' });
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /secret/);
});
test('maps a TLS database and HTTPS public URL', () => {
  const result = run({ DATABASE_URL: 'postgres://user:secret@db.example:5433/data',
    N8N_ENCRYPTION_KEY: 'test-key', RENDER_EXTERNAL_URL: 'https://example.test' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /DB_POSTGRESDB_HOST='db.example'/);
  assert.match(result.stdout, /DB_POSTGRESDB_SSL_ENABLED='true'/);
  assert.match(result.stdout, /N8N_WEBHOOK_URL='https:\/\/example.test\/'/);
});
test('rejects insecure public URLs', () => {
  assert.equal(run({ DATABASE_URL: 'postgres://user:secret@db.example/data',
    N8N_ENCRYPTION_KEY: 'test-key', RENDER_EXTERNAL_URL: 'http://example.test' }).status, 1);
});
test('shell quoting preserves special characters', { skip: process.platform === 'win32' }, () => {
  const password = "a'b $HOME";
  const result = run({ DATABASE_URL: 'postgres://user:' + encodeURIComponent(password) + '@db.example/data',
    N8N_ENCRYPTION_KEY: 'test-key', RENDER_EXTERNAL_URL: 'https://example.test' });
  assert.equal(result.status, 0);
  const shell = spawnSync('sh', ['-c', 'eval "$1"; printf %s "$DB_POSTGRESDB_PASSWORD"', 'sh', result.stdout], { encoding: 'utf8' });
  assert.equal(shell.stdout, password);
});
