import { readFile } from 'node:fs/promises'

const base = JSON.parse(await readFile(new URL('../data/legacy-products.json', import.meta.url), 'utf8'))
const source = process.argv[2]
const overrides = source ? JSON.parse(await readFile(source, 'utf8')).products : []
if (!Array.isArray(overrides)) throw new TypeError('Tệp ghi đè cần có mảng products.')
const merged = new Map(base.map(item => [item.id, item]))
const updates = []
for (const row of overrides) {
  if (!row || typeof row.id !== 'string' || !row.id) throw new TypeError('Bản ghi thiếu ID.')
  const previous = merged.get(row.id)
  const { ref, old, price, wholesale, ...fields } = row.payload ?? row
  delete fields.id
  if (previous) {
    const changed = Object.keys(fields).filter(key => JSON.stringify(fields[key]) !== JSON.stringify(previous[key]))
    if (changed.length) updates.push({ id: row.id, fields: changed })
  }
  merged.set(row.id, { ...previous, ...fields, id: row.id })
}
const shown = [...merged.values()].filter(row => !row.archived)
const skuCounts = new Map()
for (const row of shown) {
  const sku = row.sku?.trim().toUpperCase()
  if (sku) skuCounts.set(sku, (skuCounts.get(sku) ?? 0) + 1)
}
console.log(JSON.stringify({
  htmlRows: base.length,
  overrideRows: overrides.length,
  visibleRows: shown.length,
  fieldsChanged: updates,
  duplicateSkus: [...skuCounts].filter(([, count]) => count > 1).map(([sku]) => sku),
  missingSku: shown.filter(row => !row.sku?.trim()).map(row => row.id),
  missingImage: shown.filter(row => !row.image).map(row => row.id),
  relativeImages: shown.filter(row => row.image?.startsWith('assets/')).length,
  unverifiedPrices: shown.length,
}, null, 2))
