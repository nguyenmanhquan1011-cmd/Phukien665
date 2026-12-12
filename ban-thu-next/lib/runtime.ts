import legacy from '../data/legacy-products.json' with { type: 'json' }
import overrides from '../data/public-overrides.json' with { type: 'json' }
import { store as openStore } from './store.ts'

const merged = new Map(legacy.map(item => [item.id, item]))
for (const item of overrides) {
  const previous = merged.get(item.id)
  if (previous && !item.archived) merged.set(item.id, { ...previous, ...item })
  if (item.archived) merged.delete(item.id)
}

export const store = () => openStore([...merged.values()])
export const demo = () => process.env.PK665_DEMO === '1'
export { isReadOnlyPreview } from './store.ts'
const vercelOrigin = () => process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : ''
export const siteOrigin = () => (process.env.PK665_ORIGIN || vercelOrigin() || 'http://localhost:3000').replace(/\/$/, '')
export const resource = () => siteOrigin() + '/api/mcp'
