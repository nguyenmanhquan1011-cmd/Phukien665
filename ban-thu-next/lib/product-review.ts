import type { Version } from './model.ts'

const salamanImport = 'salaman-2026-12-26'
const conflicts: Record<string, string> = {
  'SLM-PD60-01': 'Tên ghi 60W, mô tả ghi tối đa 30W.',
  'SLM-CK30-01': 'Tên ghi 30W, các mức đầu ra chỉ đạt khoảng 20W.',
  'SLM-CT-35ES-W': 'Tên ghi 35W, mô tả ghi tối đa 30W.',
  'SLM-CK35-2G': 'Tên ghi cáp USB-C sang USB-C, mô tả ghi Lightning.',
  'SLM-PSCL-05': 'Mô tả ghi 65W, thông tin trên web ghi 60W hoặc 27W.',
}

export function productReviewInfo(row: Pick<Version, 'actor' | 'sku' | 'scheduledAt' | 'archived'>) {
  const salaman = row.actor === salamanImport
  const issue = salaman ? conflicts[row.sku] : undefined
  const reason = issue || (row.archived ? 'Sản phẩm ngừng bán cần duyệt riêng.' :
    row.scheduledAt ? 'Sản phẩm có lịch xuất bản cần duyệt riêng.' : '')
  return { salaman, reason }
}
