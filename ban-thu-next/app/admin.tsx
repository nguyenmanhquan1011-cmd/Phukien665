import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { sessionName } from '../lib/auth'
import { contactBarSlug, kindLabel, kindRights, money, normalize, orderLabel, roleLabel, statusLabel, transitions } from '../lib/model'
import type { Actor, Kind, Version } from '../lib/model'
import { demo, resource, store } from '../lib/runtime'
import { zaloConfigured } from '../lib/zalo'
import { birthdayWindow, StoreError } from '../lib/store'
import { AdminForm, CsvImport, DraftEditor, Login, ZaloSettings } from './admin-client'
import { ProductReview } from './product-review'
import { Brand, Home, ShopFrame, param } from './shop'
import type { Query } from './shop'

const groups: { path: string; label: string; icon: string; kinds: Kind[] }[] = [
  { path: 'noi-dung', label: 'Nội dung', icon: '▤', kinds: ['article', 'page', 'banner', 'menu', 'response'] },
  { path: 'san-pham', label: 'Sản phẩm', icon: '◇', kinds: ['product'] },
  { path: 'seo', label: 'SEO', icon: '⌕', kinds: ['seo'] },
  { path: 'mang-xa-hoi', label: 'Mạng xã hội', icon: '↗', kinds: ['social'] },
]
const revisionFields = [
  ['title', 'Tiêu đề'], ['slug', 'Đường dẫn'], ['body', 'Nội dung'],
  ['summary', 'Tóm tắt'], ['image', 'Ảnh'], ['imageAlt', 'ALT ảnh bìa'], ['mobileImage', 'Ảnh điện thoại'], ['category', 'Danh mục'],
  ['sku', 'SKU'], ['compatibility', 'Tương thích'], ['family', 'Nhóm biến thể'],
  ['variant', 'Biến thể'], ['archived', 'Ngừng bán'], ['price', 'Giá lẻ'], ['wholesale', 'Giá sỉ'],
  ['seoTitle', 'Tiêu đề SEO'], ['seoDescription', 'Mô tả SEO'], ['canonical', 'Canonical'],
  ['target', 'Kênh đích'], ['scheduledAt', 'Lịch xuất bản'],
] as const
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value))
const paymentLabels: Record<string, string> = { unpaid: 'Chưa thu', collected: 'Đã thu', reconciled: 'Đã đối soát', refunded: 'Đã hoàn tiền' }
const paymentNext: Record<string, string[]> = { unpaid: ['collected'], collected: ['reconciled', 'refunded'], reconciled: ['refunded'], refunded: [] }
const shipmentLabels: Record<string, string> = { unassigned: 'Chưa có vận đơn', prepared: 'Đã nhập vận đơn', in_transit: 'Đang giao', delivered: 'Đã giao', cancelled: 'Đã hủy', returned: 'Đã hoàn' }
const contactLabels: Record<string, string> = { open: 'Mới', working: 'Đang xử lý', closed: 'Đã đóng' }
const inRole = (actor: Actor, ...roles: Actor['role'][]) => roles.includes(actor.role)
const homePreviewSlugs = ['trang-chu', 'uu-dai-trang-chu', contactBarSlug]

export async function Admin({ path, query }: { path: string[]; query: Query }) {
  const [section = '', id] = path
  if (path.length > 2) notFound()
  const data = await store()
  const actor = await data.actor((await cookies()).get(sessionName)?.value ?? '')
  if (!actor) return <div className="admin-login"><div><Brand /><main id="main"><Login demo={demo()} /></main><Link href="/">← Về cửa hàng</Link></div></div>

  if (section === 'xem-truoc' && id) {
    const draft = (await draftHistory(data, actor, id)).find(row => row.version === Number(param(query, 'v')))
    if (!draft || draft.kind !== 'banner' || !homePreviewSlugs.includes(draft.slug)) notFound()
    const contact = draft.slug === contactBarSlug ? draft : undefined
    const hero = contact ? (await data.drafts(actor)).find(row => row.kind === 'banner' && row.slug === 'trang-chu' && row.status === 'approved') : draft
    return <><div className="preview-bar"><div className="wrap"><strong>{contact ? 'Xem trước thanh thông tin' : 'Xem trước trang chủ'} · v{draft.version} · {statusLabel[draft.status]}</strong>
      <Link className="button secondary" href={'/admin/nhap/' + id + '?v=' + draft.version}>← Về phiên bản</Link></div></div>
      <ShopFrame contactPreview={contact}><Home preview={hero} /></ShopFrame></>
  }

  const maySeeOrders = inRole(actor, 'owner', 'sales', 'shipping', 'support')
  const maySeeShipping = inRole(actor, 'owner', 'sales', 'shipping')
  const maySeeContacts = inRole(actor, 'owner', 'sales', 'support')
  const owner = actor.role === 'owner'
  const allowedKinds = kindRights[actor.role]
  const visibleGroups = groups.filter(group => group.kinds.some(kind => allowedKinds.includes(kind)) ||
    (group.path === 'san-pham' && actor.role === 'shipping'))
  const nav = [
    { path: '', label: 'Tổng quan', icon: '⌂', show: true },
    ...visibleGroups.filter(group => ['noi-dung', 'san-pham'].includes(group.path)).map(group => ({ ...group, show: true })),
    { path: 'don-hang', label: 'Đơn hàng', icon: '▧', show: maySeeOrders },
    { path: 'van-chuyen', label: 'Vận chuyển', icon: '⇢', show: maySeeShipping },
    { path: 'khach-hang', label: 'Khách hàng', icon: '◎', show: maySeeContacts },
    { path: 'sinh-nhat', label: 'Sắp sinh nhật', icon: '✧', show: maySeeContacts },
    ...visibleGroups.filter(group => ['seo', 'mang-xa-hoi'].includes(group.path)).map(group => ({ ...group, show: true })),
    { path: 'zalo', label: 'Thông báo Zalo', icon: '↗', show: owner },
    { path: 'ket-noi', label: 'Kết nối MCP', icon: '⤢', show: owner },
    { path: 'nhat-ky', label: 'Nhật ký', icon: '≡', show: owner },
  ].filter(item => item.show)
  const group = visibleGroups.find(item => item.path === section)
  const drafts = await data.drafts(actor)
  const products = section === 'san-pham' || !section ? await data.products(section === 'san-pham') : []
  let title = nav.find(item => item.path === section)?.label ?? 'Quản trị'
  let body: React.ReactNode
  let currentNav = section

  if (!section) {
    const pending = drafts.filter(item => item.status === 'pending')
    const orders = maySeeOrders ? await data.orders(actor) : []
    const contacts = maySeeContacts ? await data.contacts(actor) : []
    const birthdays = maySeeContacts ? await data.upcomingBirthdays(actor) : []
    const stats = [
      { label: 'Chờ duyệt', value: pending.length, path: '#cho-duyet', show: allowedKinds.length > 0 },
      { label: 'Sản phẩm chờ duyệt', value: pending.filter(item => item.kind === 'product').length, path: '/admin/san-pham?trang-thai=pending', show: owner },
      { label: 'Đơn chờ xác nhận', value: orders.filter(row => row.status === 'pending').length, path: '/admin/don-hang?trang-thai=pending', show: maySeeOrders },
      { label: 'Liên hệ mới', value: contacts.filter(row => row.status === 'open').length, path: '/admin/khach-hang?trang-thai=open', show: maySeeContacts },
      { label: `Sinh nhật trong ${birthdayWindow} ngày tới`, value: birthdays.length, path: '/admin/sinh-nhat', show: maySeeContacts },
      { label: 'Sản phẩm sắp hết', value: products.filter(row => row.stock <= 3 && row.price !== null).length, path: '/admin/san-pham#ton-kho', show: inRole(actor, 'owner', 'sales', 'shipping') },
    ]
    body = <><div className="admin-stats">{stats.filter(item => item.show).map(item => <Link key={item.label} href={item.path} className="panel"><span>{item.label}</span><strong>{item.value}</strong><span aria-hidden="true">↗</span></Link>)}</div>
      {allowedKinds.length > 0 && <section id="cho-duyet"><h2>Nội dung chờ duyệt</h2><DraftList rows={pending} /></section>}
      {maySeeShipping && orders.some(row => row.status === 'handed_off' && !row.waybill) && <Link className="notice" href="/admin/van-chuyen">Kiểm tra {orders.filter(row => row.status === 'handed_off' && !row.waybill).length} đơn bàn giao còn thiếu mã vận đơn</Link>}
      {maySeeOrders && <section><h2>Đơn hàng gần đây</h2><OrderList rows={orders.slice(0, 5)} /></section>}</>
  } else if (group && !id) {
    const kinds = group.kinds.filter(kind => allowedKinds.includes(kind))
    const q = param(query, 'q') ?? ''
    const status = param(query, 'trang-thai') ?? ''
    const rows = drafts.filter(item => kinds.includes(item.kind) && (!status || status === item.status) &&
      normalize(item.title + ' ' + item.sku).includes(normalize(q)))
    const seoItems = section === 'seo' ? [...await data.products(), ...await data.publicItems('article'), ...await data.publicItems('page')] : []
    const seoOverrides = section === 'seo' ? await data.publicItems('seo') : []
    const seoMissing = seoItems.filter(item => !item.seoDescription && !seoOverrides.some(override => override.slug === item.slug && override.seoDescription))
    body = <>
      {!!kinds.length && <><div className="section-head admin-tools"><form className="inline-form"><label className="sr-only" htmlFor="draft-query">Tìm nội dung</label><input id="draft-query" name="q" placeholder="Tìm tiêu đề hoặc SKU" defaultValue={q} />
        <select name="trang-thai" aria-label="Trạng thái duyệt" defaultValue={status}><option value="">Mọi trạng thái</option>{Object.entries(statusLabel).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><button className="button secondary">Lọc</button></form>
        <div className="actions">{section === 'san-pham' && owner && <Link className="button secondary" href="/admin/san-pham?trang-thai=pending" aria-current={status === 'pending' ? 'page' : undefined}>Chờ duyệt ({drafts.filter(item => item.kind === 'product' && item.status === 'pending').length})</Link>}{section === 'noi-dung' && <>
          {!drafts.some(row => row.kind === 'banner' && row.slug === 'trang-chu') && <Link className="button secondary" href="/admin/nhap/moi?loai=banner&slug=trang-chu">Soạn banner trang chủ</Link>}
          {!drafts.some(row => row.kind === 'banner' && row.slug === contactBarSlug) && <Link className="button secondary" href={'/admin/nhap/moi?loai=banner&slug=' + contactBarSlug}>Soạn thanh thông tin</Link>}
        </>}{kinds.map(kind => <Link key={kind} className="button primary" href={'/admin/nhap/moi?loai=' + kind}>+ {kindLabel[kind]}</Link>)}</div></div>
        {section === 'san-pham' && owner && status === 'pending' && rows.length
          ? <ProductReview key={JSON.stringify(rows.map(row => [row.id, row.version]))}
              rows={rows.map(({ id, version, title, sku, image, price, actor, archived, scheduledAt }) =>
                ({ id, version, title, sku, image, price, actor, archived, scheduledAt }))} />
          : <DraftList rows={rows} />}
        {section === 'san-pham' && <details className="panel"><summary>Nhập và xuất CSV</summary><CsvImport /></details>}</>}
      {section === 'san-pham' && <section id="ton-kho"><h2>Tồn kho đang bán</h2>{products.length ? <div className="panel table-shell"><table><thead><tr><th>Sản phẩm</th><th>SKU</th><th>Tồn</th>{inRole(actor, 'owner', 'shipping') && <th>Điều chỉnh</th>}</tr></thead><tbody>{products.map(item => <tr key={item.id}><td>{item.title}</td><td>{item.sku}</td><td>{item.stock}</td>{inRole(actor, 'owner', 'shipping') && <td><AdminForm key={item.stock} endpoint="admin/stock" fixed={{ id: item.id, before: item.stock }} label="Cập nhật" confirm={'Xác nhận thay đổi tồn của ' + item.sku + '?'}><input name="after" type="number" min="0" max="1000000" aria-label={'Tồn mới ' + item.sku} defaultValue={item.stock} required /></AdminForm></td>}</tr>)}</tbody></table></div> : <Empty>Chưa có sản phẩm được xuất bản.</Empty>}</section>}
      {section === 'seo' && <section><h2>Trang thiếu mô tả SEO</h2>{seoMissing.length ? <ul className="panel audit-list">{seoMissing.map(item => <li key={item.id}>{item.title} · <Link href={'/admin/nhap/moi?loai=seo&slug=' + encodeURIComponent(item.slug)}>Soạn SEO</Link></li>)}</ul> : <Empty>Không có trang công khai thiếu mô tả SEO.</Empty>}</section>}
      {section === 'mang-xa-hoi' && <section><h2>Liên kết kênh</h2><p>Địa chỉ kênh dùng trong quản trị để đăng nội dung đã được duyệt.</p>{Object.entries(await data.channels()).map(([key, url]) => <p key={key}><a href={url} target="_blank" rel="noreferrer">{key} ↗</a></p>)}
        {owner && <Setting name="channels" value={await data.channels()} label="Lưu liên kết kênh" />}</section>}
    </>
  } else if (section === 'nhap' && id) {
    const kind = param(query, 'loai') as Kind
    let history: Version[] = []
    if (id !== 'moi') history = await draftHistory(data, actor, id)
    else if (!allowedKinds.includes(kind)) notFound()
    const current = history[0]
    const resolvedKind = current?.kind ?? kind
    const chosen = param(query, 'v')
    const selected = chosen ? history.find(item => item.version === Number(chosen)) : undefined
    if (chosen && !selected) notFound()
    const past = selected?.version === current?.version ? undefined : selected
    currentNav = resolvedKind === 'shipping' ? 'van-chuyen' : groups.find(item => item.kinds.includes(resolvedKind))?.path ?? 'noi-dung'
    title = current?.title ?? 'Tạo ' + kindLabel[resolvedKind].toLowerCase()
    const images = [...await data.mediaFor(actor, resolvedKind), ...readdirSync(resolve('public/media'))
      .filter(file => /\.(?:jpe?g|png|webp|avif)$/i.test(file)).map(file => '/media/' + file)]
    const publicVersion = history.find(item => item.status === 'published')
    const candidate = past ?? current
    const difference = publicVersion && candidate && publicVersion.version !== (past ?? current)?.version
      ? revisionFields.filter(([key]) => publicVersion[key] !== candidate[key]) : []
    body = <><Link className="text-link" href={'/admin/' + currentNav}>← {nav.find(item => item.path === currentNav)?.label}</Link>
      {candidate?.kind === 'banner' && homePreviewSlugs.includes(candidate.slug) && <div><Link className="button secondary" prefetch={false} href={'/admin/xem-truoc/' + id + '?v=' + candidate.version}>Xem trên trang chủ ↗</Link></div>}
      {difference.length > 0 && <details className="panel" open><summary>Thay đổi từ phiên bản đã xuất bản v{publicVersion?.version}</summary><div className="table-shell">
        <table><thead><tr><th>Trường</th><th>Đang công khai</th><th>Phiên bản xem trước</th></tr></thead><tbody>{difference.map(([key, label]) =>
          <tr key={key}><th>{label}</th><td>{String(publicVersion?.[key] ?? '—')}</td><td>{String(candidate?.[key] ?? '—')}</td></tr>
        )}</tbody></table></div></details>}
      <DraftEditor key={id + ':' + (past?.version ?? 'current')} kind={resolvedKind} current={current} source={past} owner={owner} images={images} initialSlug={param(query, 'slug')}
        initialFees={resolvedKind === 'shipping' ? JSON.stringify(await data.areas(), null, 2) : undefined} />
      {history.length > 0 && <section><h2>Lịch sử phiên bản</h2><div className="panel table-shell"><table><thead><tr><th>Phiên bản</th><th>Trạng thái</th><th>Người duyệt</th><th>Cập nhật</th></tr></thead><tbody>{history.map(row => <tr key={row.version}><td><Link href={'/admin/nhap/' + id + '?v=' + row.version}>v{row.version} · {row.title}</Link></td><td>{statusLabel[row.status]}</td><td>{row.approved_by ?? '—'}</td><td>{date(row.updated_at)}</td></tr>)}</tbody></table></div></section>}
    </>
  } else if ((section === 'don-hang' && maySeeOrders) || (section === 'van-chuyen' && maySeeShipping)) {
    const q = param(query, 'q') ?? ''
    const status = param(query, 'trang-thai') ?? ''
    if (id && section !== 'don-hang') notFound()
    if (id) {
      const row = (await data.orders(actor, id)).find(item => item.id === id)
      if (!row) notFound()
      title = 'Đơn ' + row.id
      const mayEdit = inRole(actor, 'owner', 'sales', 'shipping')
      const next = transitions[row.status].filter(key => actor.role !== 'shipping' || ['packing', 'handed_off', 'delivered'].includes(key))
      body = <><Link className="text-link" href="/admin/don-hang">← Đơn hàng</Link><div className="admin-columns">
        <div className="panel"><h2>Thông tin nhận hàng</h2><p>{row.name} · {row.phone}</p><p>{row.address} · {row.area}</p><h2>Sản phẩm</h2>
          <ul className="audit-list">{row.lines.map(line => <li key={line.id}>{line.quantity} × {line.name} · {money(line.price)}</li>)}</ul><p>Phí giao {money(row.fee)}</p><b>Tổng {money(row.total)}</b>
        </div><div className="panel"><h2>Xử lý đơn</h2><p>{orderLabel[row.status]} · {shipmentLabels[row.shipment]} · {paymentLabels[row.payment]}</p>
          {mayEdit ? <AdminForm key={row.rev} endpoint="admin/order" fixed={{ id, version: row.rev }} label="Lưu cập nhật">
            <label>Chuyển trạng thái<select name="status" defaultValue={row.status}>{[row.status, ...next].map(key => <option key={key} value={key}>{orderLabel[key]}</option>)}</select></label>
            <label>Mã vận đơn<input name="waybill" defaultValue={row.waybill} maxLength={100} /></label>
            {actor.role !== 'shipping' && <label>Thu tiền COD<select name="payment" defaultValue={row.payment}>{[row.payment, ...(paymentNext[row.payment] ?? [])].map(key => <option value={key} key={key}>{paymentLabels[key]}</option>)}</select></label>}
            <label>Ghi chú nội bộ<textarea name="note" rows={3} maxLength={1200} /></label>
            {next.some(key => key === 'cancelled' || key === 'returned') && <label className="check"><input type="checkbox" name="confirm" /> Xác nhận hoàn tồn khi hủy hoặc hoàn đơn</label>}
          </AdminForm> : <p>Mã vận đơn {row.waybill || 'đang cập nhật'}</p>}
        </div></div><section><h2>Lịch sử đơn hàng</h2><Audit rows={await data.audit(actor, id)} /></section></>
    } else {
      const rows = (await data.orders(actor, q)).filter(row => !status || row.status === status)
      body = <><form className="inline-form admin-tools"><input name="q" defaultValue={q} placeholder="Nhập mã đơn" aria-label="Mã đơn" /><select name="trang-thai" defaultValue={status} aria-label="Trạng thái đơn"><option value="">Mọi trạng thái</option>{Object.entries(orderLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button className="button secondary">Lọc</button></form><OrderList rows={rows} />
        {section === 'van-chuyen' && <section><h2>Khu vực và phí giao</h2><div className="panel table-shell"><table><thead><tr><th>Khu vực</th><th>Phí</th></tr></thead><tbody>{Object.entries(await data.areas()).map(([area, fee]) => <tr key={area}><td>{area}</td><td>{money(fee)}</td></tr>)}</tbody></table></div>
        {owner && (() => {
          const draft = drafts.find(item => item.kind === 'shipping')
          return <p><Link className="button secondary" href={draft ? '/admin/nhap/' + draft.id : '/admin/nhap/moi?loai=shipping'}>{draft ? 'Mở phiên bản phí giao' : 'Soạn phí giao hàng'}</Link></p>
        })()}</section>}</>
    }
  } else if (section === 'sinh-nhat' && !id && maySeeContacts) {
    title = 'Khách hàng sắp sinh nhật'
    const birthdays = await data.upcomingBirthdays(actor)
    body = <section>
      <p>{birthdays.length} khách hàng có sinh nhật từ hôm nay đến {birthdayWindow} ngày tới.</p>
      {birthdays.length ? <div className="panel table-shell"><table>
        <thead><tr><th>Khách hàng</th><th>Sinh nhật</th><th>Thời gian còn lại</th></tr></thead>
        <tbody>{birthdays.map(row => <tr key={row.phone}>
          <td><strong>{row.name}</strong><small><a href={'tel:' + row.phone.replace(/[^+\d]/g, '')}>{row.phone}</a></small></td>
          <td>{row.date.split('-').reverse().join('/')}</td>
          <td><span className="tag">{row.days === 0 ? 'Hôm nay' : row.days === 1 ? 'Ngày mai' : `Còn ${row.days} ngày`}</span></td>
        </tr>)}</tbody>
      </table></div> : <Empty>Chưa có khách hàng đăng ký sinh nhật trong khoảng này.</Empty>}
    </section>
  } else if (section === 'khach-hang' && !id && maySeeContacts) {
    const q = param(query, 'q') ?? ''
    const status = param(query, 'trang-thai') ?? ''
    const rows = (await data.contacts(actor)).filter(row => (!status || row.status === status) && normalize(row.name + ' ' + row.phone + ' ' + row.tags).includes(normalize(q)))
    const customers = await data.recentCustomers(actor, q)
    const related = new Map(await Promise.all(rows.map(async row => [row.id, await data.relatedOrders(actor, row)] as const)))
    body = <><form className="inline-form admin-tools"><input name="q" placeholder="Tìm tên, số điện thoại hoặc thẻ" aria-label="Tìm liên hệ" defaultValue={q} /><select aria-label="Trạng thái liên hệ" name="trang-thai" defaultValue={status}><option value="">Mọi trạng thái</option>{Object.entries(contactLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button className="button secondary">Lọc</button></form>
      <section><h2>Khách mua gần đây</h2>{customers.length ? <div className="panel table-shell"><table><thead><tr><th>Khách hàng</th><th>Số điện thoại</th><th>Đơn hàng gần đây</th></tr></thead><tbody>
        {customers.map(customer => <tr key={customer.phone}><td>{customer.name}</td><td>{customer.phone}</td><td><div className="customer-orders">{customer.orders.map(order => <Link key={order.id} href={'/admin/don-hang/' + order.id}>{order.id} · {orderLabel[order.status]}</Link>)}</div></td></tr>)}
      </tbody></table></div> : <Empty>Chưa có khách mua khớp tìm kiếm.</Empty>}</section>
      <h2>Yêu cầu tư vấn và báo giá</h2>
      {rows.length ? <div className="admin-columns">{rows.map(row => <article className="panel" key={row.id}><span className="tag">{row.kind === 'wholesale' ? 'Báo giá sỉ' : 'Tư vấn'}</span><h2>{row.name}</h2><p>{row.phone} · {date(row.created_at)}</p>
        {row.birth_date && <p>Ngày sinh: {row.birth_date.split('-').reverse().join('/')}</p>}
        <p className="prose">{row.message}</p>
        {(related.get(row.id) ?? []).map(order => <p key={order.id}><Link className="text-link" href={'/admin/don-hang/' + order.id}>{order.id} · {orderLabel[order.status]}</Link></p>)}
        {kindRights[actor.role].includes('response') && <Link className="text-link" href={'/admin/nhap/moi?loai=response&slug=phan-hoi-' + row.id}>Soạn phản hồi</Link>}
        <AdminForm key={row.rev} endpoint="admin/contact" fixed={{ id: row.id, version: row.rev }} label="Lưu liên hệ">
          <label>Trạng thái<select name="status" defaultValue={row.status}>{Object.entries(contactLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Người phụ trách<input name="assigned" defaultValue={row.assigned} /></label><label>Thẻ<input name="tags" defaultValue={row.tags} /></label><label>Ghi chú<textarea name="notes" rows={2} defaultValue={row.notes} /></label>
        </AdminForm></article>)}</div> : <Empty>Chưa có yêu cầu khớp bộ lọc.</Empty>}</>
  } else if (section === 'zalo' && !id && owner) {
    body = <ZaloSettings configured={zaloConfigured()} connected={Boolean(await data.zaloChat())} />
  } else if (section === 'ket-noi' && !id && owner) {
    const configured = Boolean(process.env.PK665_OAUTH_ISSUER && process.env.PK665_OAUTH_INTROSPECTION_URL &&
      process.env.PK665_OAUTH_INTROSPECTION_CLIENT && process.env.PK665_OAUTH_INTROSPECTION_SECRET)
    const connections = await data.connections(actor)
    body = <><section className="panel"><h2>OAuth</h2><p><code>{resource()}</code></p><p>{configured ? 'Đã thiết lập thông tin máy chủ OAuth.' : 'Đang chờ cấu hình máy chủ OAuth.'}</p><p>Ứng dụng MCP có thể đọc dữ liệu theo quyền, soạn nháp và gửi duyệt. Chủ cửa hàng duyệt phiên bản trong trang quản trị.</p></section>
      <section><h2>Token MCP đã sử dụng</h2>{connections.length ? <div className="panel table-shell"><table><thead><tr><th>Ứng dụng</th><th>Tài khoản</th><th>Kết nối</th><th>Trạng thái token</th></tr></thead><tbody>{connections.map(row => <tr key={row.item}><td>{row.detail || 'MCP'} · {row.item.slice(0, 8)}</td><td>{row.actor}</td><td>{date(row.time)}</td><td>{row.revoked ? 'Đã thu hồi' : <AdminForm endpoint="admin/revoke" fixed={{ id: row.item }} label="Thu hồi token" confirm="Thu hồi token MCP này?" />}</td></tr>)}</tbody></table></div> : <Empty>Chưa ghi nhận token MCP.</Empty>}</section>
      <section className="panel"><h2>Vai trò tài khoản</h2><p>Dùng ID người dùng từ hệ thống đăng nhập.</p><AdminForm endpoint="admin/role" label="Cập nhật quyền"><label>ID người dùng<input name="id" required /></label><label>Vai trò<select name="role"><option value="editor">Biên tập</option>{(['sales', 'shipping', 'support'] as const).map(role => <option key={role} value={role}>{roleLabel[role]}</option>)}<option value="">Xóa quyền</option></select></label></AdminForm>
      <ul className="audit-list">{(await data.users(actor)).map(row => <li key={String(row.id)}>{String(row.id)} · {roleLabel[row.role as Actor['role']]}</li>)}</ul></section></>
  } else if (section === 'nhat-ky' && !id && owner) {
    body = <Audit rows={await data.audit(actor)} />
  } else notFound()

  return <div className="admin-shell"><aside className="admin-sidebar"><Brand /><nav aria-label="Điều hướng quản trị">{nav.map(item => <Link key={item.path} href={'/admin' + (item.path ? '/' + item.path : '')} aria-current={currentNav === item.path ? 'page' : undefined}><span aria-hidden="true">{item.icon}</span>{item.label}</Link>)}</nav><Link className="admin-store-link" href="/">↗ Xem cửa hàng</Link></aside>
    <main className="admin-main" id="main"><header className="admin-header"><div><span>{roleLabel[actor.role]}</span><h1>{title}</h1></div><AdminForm endpoint="logout" label="Đăng xuất" /></header><div className="admin-body">{body}</div></main></div>
}

async function draftHistory(data: Awaited<ReturnType<typeof store>>, actor: Actor, id: string) {
  try { return await data.history(actor, id) }
  catch (error) {
    if (error instanceof StoreError && [403, 404].includes(error.status)) notFound()
    throw error
  }
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>
}

function DraftList({ rows }: { rows: Version[] }) {
  return rows.length ? <div className="panel table-shell"><table><thead><tr><th>Tiêu đề</th><th>Loại</th><th>Trạng thái</th><th>Cập nhật</th><th><span className="sr-only">Thao tác</span></th></tr></thead><tbody>
    {rows.map(row => <tr key={row.id}><td><Link href={'/admin/nhap/' + row.id}>{row.title}</Link></td><td>{kindLabel[row.kind]}</td><td><span className={'tag ' + row.status}>{statusLabel[row.status]}</span> · v{row.version}</td><td>{date(row.updated_at)}</td><td><Link href={'/admin/nhap/' + row.id}>Mở ↗</Link></td></tr>)}
  </tbody></table></div> : <Empty>Chưa có nội dung khớp bộ lọc.</Empty>
}

function OrderList({ rows }: { rows: Awaited<ReturnType<Awaited<ReturnType<typeof store>>['orders']>> }) {
  return rows.length ? <div className="panel table-shell"><table><thead><tr><th>Mã đơn</th><th>Ngày đặt</th><th>Đơn hàng</th><th>Vận chuyển</th><th>COD</th><th>Tổng</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><Link href={'/admin/don-hang/' + row.id}>{row.id}</Link></td><td>{date(row.created_at)}</td><td>{orderLabel[row.status]}</td><td>{shipmentLabels[row.shipment]}{row.waybill && <small>{row.waybill}</small>}</td><td>{paymentLabels[row.payment]}</td><td>{money(row.total)}</td></tr>)}</tbody></table></div> : <Empty>Chưa có đơn hàng khớp bộ lọc.</Empty>
}

function Audit({ rows }: { rows: Awaited<ReturnType<Awaited<ReturnType<typeof store>>['audit']>> }) {
  return rows.length ? <ul className="panel audit-list">{rows.map(row => <li key={String(row.seq)}><time>{date(String(row.time))}</time><b>{String(row.action)}</b> · {String(row.kind)} · {String(row.actor)} ({String(row.source)}){row.detail ? <p>{String(row.detail)}</p> : null}</li>)}</ul> : <Empty>Chưa ghi nhận thao tác.</Empty>
}

function Setting({ name, value, label }: { name: string; value: object; label: string }) {
  const json = JSON.stringify(value, null, 2)
  return <div className="panel settings-form"><AdminForm key={json} endpoint="admin/settings" fixed={{ key: name }} label={label}>
    <label>{name === 'areas' ? 'Tên khu vực và phí (₫) ở dạng JSON' : 'Kênh và liên kết HTTPS ở dạng JSON'}<textarea name="value" rows={5} defaultValue={json} required /></label>
  </AdminForm></div>
}
