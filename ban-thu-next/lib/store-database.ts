import { AsyncLocalStorage } from 'node:async_hooks'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import postgres from 'postgres'
import supabaseCa from './supabase-ca.ts'

type Value = string | number | bigint | null | Uint8Array
type Row = Record<string, unknown>
type Result = { rows: Row[]; changes: number }

export abstract class StoreDatabase {
  protected abstract query(sql: string, values: Value[], write: boolean): Promise<Result>
  abstract transaction<T>(fn: () => Promise<T>): Promise<T>

  prepare(sql: string) {
    return {
      get: async (...values: Value[]) => (await this.query(sql, values, false)).rows[0],
      all: async (...values: Value[]) => (await this.query(sql, values, false)).rows,
      run: async (...values: Value[]) => ({ changes: (await this.query(sql, values, true)).changes }),
    }
  }
}

export class SqliteStoreDatabase extends StoreDatabase {
  private readonly database: DatabaseSync
  private readonly scope = new AsyncLocalStorage<boolean>()
  private tail: Promise<unknown> = Promise.resolve()

  constructor(path: string, schema: string, migrate?: (database: DatabaseSync) => void) {
    super()
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    this.database = new DatabaseSync(path)
    this.database.exec(schema)
    this.database.exec('BEGIN IMMEDIATE')
    try {
      migrate?.(this.database)
      this.database.exec('COMMIT')
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  private serialize<T>(fn: () => T | Promise<T>) {
    const result = this.tail.then(fn)
    this.tail = result.catch(() => undefined)
    return result
  }

  protected async query(sql: string, values: Value[], write: boolean): Promise<Result> {
    const readOrWrite = () => {
      const statement = this.database.prepare(sql)
      return write ? { rows: [], changes: Number(statement.run(...values).changes) } : { rows: statement.all(...values), changes: 0 }
    }
    return this.scope.getStore() ? readOrWrite() : this.serialize(readOrWrite)
  }

  transaction<T>(fn: () => Promise<T>) {
    return this.serialize(async () => {
      this.database.exec('BEGIN IMMEDIATE')
      try {
        const result = await this.scope.run(true, fn)
        this.database.exec('COMMIT')
        return result
      } catch (error) {
        this.database.exec('ROLLBACK')
        throw error
      }
    })
  }
}

const storageTable = /\b(FROM|JOIN|UPDATE|INTO) (items|versions|audit|inventory|catalog_keys|users|sessions|revoked|orders|contacts|requests|settings|media|outbox)\b/gi

export class PostgresStoreDatabase extends StoreDatabase {
  private readonly database: postgres.Sql
  private readonly scope = new AsyncLocalStorage<postgres.TransactionSql>()

  constructor(url: string) {
    super()
    const hostname = new URL(url).hostname
    const supabase = /\.(?:supabase\.co|pooler\.supabase\.com)$/.test(hostname)
    const ssl = supabase ? { ca: supabaseCa, rejectUnauthorized: true } : 'verify-full'
    this.database = postgres(url, { prepare: false, max: 4, connect_timeout: 5, idle_timeout: 15, ssl })
  }

  protected async query(sql: string, values: Value[], write: boolean): Promise<Result> {
    let index = 0
    const statement = sql
      .replace(storageTable, '$1 pk665_runtime.$2')
      .replace(/json_extract\(([\w.]+),'\$\.(\w+)'\)/g, "($1::jsonb ->> '$2')")
      .replace('instr(upper(id),upper(?))', 'strpos(upper(id),upper(?))')
      .replace(/\?/g, () => '$' + ++index)
    const driver = this.scope.getStore() ?? this.database
    const result = await driver.unsafe<Row[]>(statement, values.map(value => value instanceof Uint8Array ? Buffer.from(value) : typeof value === 'bigint' ? value.toString() : value))
    return { rows: result, changes: write ? result.count : 0 }
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    const result = await this.database.begin(async transaction => {
      // Preserve the SQLite store's existing single-writer guarantees across Vercel instances.
      await transaction`SELECT pg_advisory_xact_lock(665, 1)`
      return { value: await this.scope.run(transaction, fn) }
    })
    return result.value
  }
}
