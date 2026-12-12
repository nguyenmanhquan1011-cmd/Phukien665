import type { Metadata } from 'next'
import './style.css'

export const metadata: Metadata = {
  title: { default: 'Phụ Kiện 665 | Phụ kiện công nghệ', template: '%s | Phụ Kiện 665' },
  description: 'Tìm phụ kiện điện thoại, cáp sạc, củ sạc và tai nghe theo mã SKU hoặc dòng máy.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body><a href="#main" className="skip">Đến nội dung chính</a>{children}</body></html>
}
