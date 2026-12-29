import { Pool, PoolClient, QueryResult } from 'pg'
import { mkdir, readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { writeFile, unlink } from 'node:fs/promises'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
const dir = resolve(process.env.DATA_DIR || './data')
await mkdir(dir + '/uploads', { recursive: true, mode: 0o700 })
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PGPOOL_MAX || 10),
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  ...(process.env.PGSSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
})
pool.on('error', e => console.error('PostgreSQL idle client error:', e.message))

function pgSql(source: string) { let i = 0; return source.replace(/\?/g, () => `$${++i}`) }
function prepare(source: string, params: unknown[] = []) {
  const text = pgSql(source)
  return {
    __query: { text, params },
    bind: (...values: unknown[]) => prepare(source, values),
    run: async () => pool.query(text, params),
    first: async (key?: string) => { const row = (await pool.query(text, params)).rows[0]; return (key ? row?.[key] : row) ?? null },
    all: async () => ({ results: (await pool.query(text, params)).rows })
  }
}
async function batch(list: ReturnType<typeof prepare>[]) {
  const client: PoolClient = await pool.connect()
  try {
    await client.query('BEGIN')
    const out: QueryResult[] = []
    for (const item of list) { const q = item.__query; out.push(await client.query(q.text, q.params)) }
    await client.query('COMMIT')
    return out
  } catch (e) { await client.query('ROLLBACK'); throw e }
  finally { client.release() }
}
// Apply ordered PostgreSQL migrations exactly once, in a transaction per migration.
await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
for (const name of (await readdir('db')).filter(x => x.endsWith('.sql')).sort()) {
  const exists = await pool.query('SELECT 1 FROM schema_migrations WHERE name=$1', [name])
  if (!exists.rowCount) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(await readFile(resolve('db', name), 'utf8'))
      await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [name])
      await client.query('COMMIT')
    } catch (e) { await client.query('ROLLBACK'); throw e }
    finally { client.release() }
  }
}
await pool.query(`INSERT INTO invites(id,code) VALUES(1, upper(substr(md5(random()::text),1,12))) ON CONFLICT(id) DO NOTHING`)
function file(k: string) { if (!/^[a-f0-9-]{36}$/.test(k)) throw new Error('Invalid file key'); return dir + '/uploads/' + k }
export const env = {
  DB: { prepare, batch },
  DASHSCOPE_API_KEY: process.env.DASHSCOPE_API_KEY,
  BUCKET: {
    put: (k: string, data: Uint8Array) => writeFile(file(k), data, { flag: 'wx', mode: 0o600 }),
    get: async (k: string) => { try { return { body: await readFile(file(k)) } } catch { return null } },
    delete: (keys: string | string[]) => Promise.all([keys].flat().map(k => unlink(file(k)).catch(() => {})))
  }
}
