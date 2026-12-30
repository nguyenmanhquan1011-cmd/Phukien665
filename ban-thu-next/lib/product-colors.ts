import catalog from '../data/salaman-products.json' with { type: 'json' }
import { slugify } from './model'
import type { Product } from './store'

export type ColorOption = { key: string; name: string; swatch: string }
const palette: Record<string, string> = {
  'trang': '#f5f5f3', 'den': '#17191d', 'xanh': '#4b91d1', 'tim': '#8054a8',
  'tim-nhat': '#c6b7d9', 'do': '#9d3d50', 'cam': '#e68b35', 'xam': '#9ba2ab',
  'be': '#ddc9ae', 'bac-trang': '#d4d7da', 'vang-sa-mac': '#d4ad63',
  'den-navy': 'linear-gradient(135deg,#17191d 50%,#243854 50%)',
  'vang-den': 'linear-gradient(135deg,#d4ad63 50%,#17191d 50%)',
}
function namesFrom(value?: string) {
  const listed = value?.match(/(?:^|[\n;])\s*Màu(?: sắc)?\s*:\s*([^\n;]+)/i)?.[1]
  return listed ? listed.split(/,|\s+và\s+/i).map(name => name.replace(/\s*\(theo ảnh\)\s*/gi, '').trim()).filter(Boolean) : []
}

export function productColorOptions(product: Pick<Product, 'id' | 'sku' | 'compatibility'>): ColorOption[] {
  const current = namesFrom(product.compatibility)
  const source = current.length ? current : namesFrom(catalog.find(item => item.sku === product.sku)?.compatibility)
  // Red Lensmate uses the approved user-supplied product photo.
  const names = product.id === 'slm-pb10-02' ? [...source, 'Đỏ'] : source
  const unique = new Map<string, ColorOption>()
  for (const value of names) {
    const key = slugify(value)
    if (key && palette[key] && !unique.has(key)) unique.set(key, { key, name: value.charAt(0).toUpperCase() + value.slice(1), swatch: palette[key] })
  }
  return [...unique.values()]
}
export function colorHref(href: string, key: string) {
  return href.split('?')[0] + '?mau=' + encodeURIComponent(key)
}
// Exact color photos reviewed against the original catalogue, user assets or official SALAMAN images.
// Do not fall back to a differently colored product when a color is selected.
const verifiedColorPhotos: Record<string, Record<string, string>> = {
  "SLM-PB20-04": {
    "trang": "/media/salaman/slm-pb20-04.webp"
  },
  "PK665-ARCPOWER": {
    "trang": "/media/salaman/pk665-arcpower.webp"
  },
  "SLM-BP10-01": {
    "xanh": "/media/salaman/slm-bp10-01.webp"
  },
  "SLM-PB10-02": {
    "tim": "/media/category-cutouts/lensmate-purple.webp",
    "do": "/media/lensmate-do-cutout.webp",
    "xanh": "/media/salaman/slm-pb10-02.webp"
  },
  "SLM-PB-GP30": {
    "trang": "/media/salaman/slm-pb-gp30.webp"
  },
  "SLM-PD20-4A": {
    "xanh": "/media/salaman/slm-pd20-4a.webp"
  },
  "SLM-PD20-01": {
    "tim": "/media/salaman/slm-pd20-01.webp"
  },
  "SLM-PD20-02": {
    "trang": "/media/color-variants/slm-pd20-02-trang.webp",
    "den": "/media/color-variants/slm-pd20-02-den.webp"
  },
  "SLM-PD30-06": {
    "trang": "/media/salaman/slm-pd30-06.webp",
    "den": "/media/category-cutouts/charger-30w-black.webp"
  },
  "SLM-PD65-01": {
    "trang": "/media/salaman/slm-pd65-01.webp"
  },
  "SLM-CK20-01": {
    "tim": "/media/salaman/slm-ck20-01.webp"
  },
  "SLM-CK30-01": {
    "xanh": "/media/salaman/slm-ck30-01.webp"
  },
  "SLM-CT-35ES-W": {
    "den": "/media/salaman/slm-ct-35es-w.webp"
  },
  "SLM-PSCL-4A": {
    "xanh": "/media/salaman/slm-pscl-4a.webp"
  },
  "SLM-PSCL-03": {
    "tim-nhat": "/media/salaman/slm-pscl-03.webp"
  },
  "SLM-PSCL-05": {
    "den": "/media/color-variants/slm-pscl-05-den.webp",
    "trang": "/media/color-variants/slm-pscl-05-trang.webp"
  },
  "SLM-PSCC100-02": {
    "trang": "/media/salaman/slm-pscc100-02.webp"
  },
  "SLM-PSCCL100-01": {
    "trang": "/media/salaman/slm-psccl100-01.webp"
  },
  "SLM-PSCCL60-01": {
    "trang": "/media/salaman/slm-psccl60-01.webp"
  },
  "SLM-PSCC100-01": {
    "den": "/media/color-variants/slm-pscc100-01-den.webp",
    "trang": "/media/color-variants/slm-pscc100-01-trang.webp"
  },
  "SLM-PSCL-06": {
    "cam": "/media/salaman/slm-pscl-06.webp"
  },
  "SLM-EP-EDGAS": {
    "den-navy": "/media/salaman/slm-ep-edgas.webp"
  },
  "SLM-HF-CFP02": {
    "den": "/media/salaman/slm-hf-cfp02.webp"
  },
  "SLM-PH-01": {
    "den": "/media/color-variants/slm-ph-01-den.webp",
    "trang": "/media/color-variants/slm-ph-01-trang.webp"
  },
  "SLM-PB10L-05": {
    "xam": "/media/salaman/slm-pb10l-05.webp"
  },
  "SLM-PDAC20-01": {
    "trang": "/media/salaman/slm-pdac20-01.webp"
  },
  "SLM-PD20-2A": {
    "trang": "/media/salaman/slm-pd20-2a.webp"
  },
  "SLM-PD12-2A": {
    "trang": "/media/salaman/slm-pd12-2a.webp"
  },
  "PK665-EV-35W": {
    "trang": "/media/salaman/pk665-ev-35w.webp"
  },
  "SLM-WC-E3C-W": {
    "trang": "/media/salaman/slm-wc-e3c-w.webp"
  },
  "SLM-CK20-14PRM": {
    "trang": "/media/salaman/slm-ck20-14prm.webp"
  },
  "SLM-CT-CK3517-WE": {
    "trang": "/media/salaman/slm-ct-ck3517-we.webp"
  },
  "SLM-CT-EG20CL-W": {
    "trang": "/media/salaman/slm-ct-eg20cl-w.webp"
  },
  "SLM-CK35-2G": {
    "trang": "/media/salaman/slm-ck35-2g.webp"
  },
  "SLM-PD65G-01": {
    "vang-den": "/media/salaman/slm-pd65g-01.webp"
  },
  "SLM-PD35G-01": {
    "vang-den": "/media/salaman/slm-pd35g-01.webp"
  },
  "SLM-PSAM-01": {
    "trang": "/media/salaman/slm-psam-01.webp"
  },
  "SLM-PSCL-E26": {
    "trang": "/media/salaman/slm-pscl-e26.webp"
  },
  "SLM-PSCL-2A": {
    "trang": "/media/salaman/slm-pscl-2a.webp"
  },
  "SLM-PSAL-01": {
    "trang": "/media/salaman/slm-psal-01.webp"
  },
  "SLM-PSCL-01": {
    "trang": "/media/salaman/slm-pscl-01.webp"
  },
  "SLM-CL-CLE08": {
    "trang": "/media/salaman/slm-cl-cle08.webp"
  },
  "SLM-TWS-SN02": {
    "trang": "/media/salaman/slm-tws-sn02.webp"
  },
  "SLM-TWS-SN01": {
    "trang": "/media/salaman/slm-tws-sn01.webp"
  },
  "SLM-TWS-SN02INC": {
    "trang": "/media/salaman/slm-tws-sn02inc.webp"
  },
  "SLM-EP-SN02INCF": {
    "trang": "/media/salaman/slm-ep-sn02incf.webp"
  },
  "SLM-TWS-SN01INCF": {
    "trang": "/media/salaman/slm-tws-sn01incf.webp"
  },
  "SLM-CCCA-01": {
    "den": "/media/salaman/slm-ccca-01.webp"
  },
  "SLM-CCCA-02": {
    "xam": "/media/salaman/slm-ccca-02.webp"
  }
}

export function colorPhoto(product: Pick<Product, 'id' | 'sku' | 'compatibility' | 'image'>, key?: string) {
  if (!key) return undefined
  const verified = verifiedColorPhotos[product.sku.toUpperCase()]?.[key]
  if (verified) return verified
  // Newly added or unverified images are not treated as verified color photos.
  return undefined
}

// The shop owner asked to remove the white Lensmate catalogue artwork from public display.
// Retain its saved record and use the approved original cutout in storefront surfaces.
export function displayProductPhoto(product: Pick<Product,'id'|'image'>) {
  return product.id === 'slm-pb10-02' ? '/media/lensmate-do-cutout.webp' : product.image
}
