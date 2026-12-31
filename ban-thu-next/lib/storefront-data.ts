import { cache } from 'react'
import { store } from './runtime'
import type { Kind } from './model'
// Request-scoped memoization only: do not cache private or inventory data between requests.
export const publicProducts = cache(async () => (await store()).products())
export const publicContent = cache(async (kind: Kind) => (await store()).publicItems(kind))
