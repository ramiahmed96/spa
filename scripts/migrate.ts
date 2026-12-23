import { migrate } from '../lib/db'
migrate()
console.info('SQLite schema is up to date.')
