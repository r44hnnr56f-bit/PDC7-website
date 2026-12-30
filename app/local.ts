import { Pool, PoolClient, QueryResult } from 'pg'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'


if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
const dir = resolve(process.env.DATA_DIR || './data')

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
async function batch(list: ReturnType<typeof prepare>[], requireChange=false) {
  const client: PoolClient = await pool.connect()
  try {
    await client.query('BEGIN')
    const out: QueryResult[] = []
    for (const item of list) { const q = item.__query; const result=await client.query(q.text,q.params)
      if(requireChange&&!result.rowCount)throw Error('No matching record')
      out.push(result) }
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
    get: async (k: string) => {
      const path=file(k)
      const row=(await pool.query('SELECT payload FROM pdc7_attachments WHERE file_key=$1',[k])).rows[0]
      if(row)return {body:row.payload}
      try{return {body:await readFile(path)}}catch(e:any){if(e.code==='ENOENT')return null;throw e}
    }
  }
}
