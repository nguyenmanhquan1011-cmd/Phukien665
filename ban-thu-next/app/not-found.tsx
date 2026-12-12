import Link from 'next/link'
export default function NotFound() {
  return <main id="main" className="wrap inner"><div className="empty"><h1>Không tìm thấy trang</h1><p>Trang có thể đã đổi đường dẫn.</p><Link className="button primary" href="/san-pham">Về danh mục phụ kiện</Link></div></main>
}
