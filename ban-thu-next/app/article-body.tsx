import { Fragment } from 'react'
import type { ReactNode } from 'react'
import type { Token, Tokens } from 'marked'
import { articleTokens, articleUrl } from '../lib/article'

function renderImage(token: Tokens.Image) {
  const src = articleUrl(token.href, true)
  if (!src) return token.text
  return <img src={src} alt={token.text} title={token.title || undefined} loading="lazy" decoding="async" />
}
function inline(tokens: Token[]): ReactNode[] {
  return tokens.map((token, index) => <Fragment key={index}>{renderInline(token)}</Fragment>)
}
function renderInline(token: Token): ReactNode {
  switch (token.type) {
    case 'link': {
      const link = token as Tokens.Link
      const href = articleUrl(link.href)
      const content = inline(link.tokens)
      return href ? <a href={href} title={link.title || undefined}>{content}</a> : content
    }
    case 'image': return renderImage(token as Tokens.Image)
    case 'strong': return <strong>{inline((token as Tokens.Strong).tokens)}</strong>
    case 'em': return <em>{inline((token as Tokens.Em).tokens)}</em>
    case 'del': return <del>{inline((token as Tokens.Del).tokens)}</del>
    case 'codespan': return <code>{(token as Tokens.Codespan).text}</code>
    case 'br': return <br />
    case 'text': {
      const text = token as Tokens.Text
      return text.tokens ? inline(text.tokens) : text.text
    }
    case 'escape': return (token as Tokens.Escape).text
    // Raw HTML is content, never executable markup.
    case 'html': return (token as Tokens.HTML).text
    default: return token.raw
  }
}
function blocks(tokens: Token[]): ReactNode[] {
  return tokens.map((token, index) => <Fragment key={index}>{renderBlock(token)}</Fragment>)
}
function renderBlock(token: Token): ReactNode {
  switch (token.type) {
    case 'space': return null
    case 'heading': {
      const heading = token as Tokens.Heading
      const content = inline(heading.tokens)
      // The document title already provides its H1.
      if (heading.depth <= 2) return <h2>{content}</h2>
      if (heading.depth === 3) return <h3>{content}</h3>
      if (heading.depth === 4) return <h4>{content}</h4>
      if (heading.depth === 5) return <h5>{content}</h5>
      return <h6>{content}</h6>
    }
    case 'paragraph': {
      const paragraph = token as Tokens.Paragraph
      if (paragraph.tokens.length === 1 && paragraph.tokens[0].type === 'image') {
        const image = paragraph.tokens[0] as Tokens.Image
        if (articleUrl(image.href, true)) return <figure>{renderImage(image)}{image.title && <figcaption>{image.title}</figcaption>}</figure>
      }
      return <p>{inline(paragraph.tokens)}</p>
    }
    case 'table': {
      const table = token as Tokens.Table
      return <div className="article-table-scroll" role="region" aria-label="Bảng dữ liệu" tabIndex={0}>
        <table><thead><tr>{table.header.map((cell, index) =>
          <th scope="col" key={index} style={{ textAlign: cell.align ?? undefined }}>{inline(cell.tokens)}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((cell, column) =>
            <td key={column} style={{ textAlign: cell.align ?? undefined }}>{inline(cell.tokens)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    }
    case 'list': {
      const list = token as Tokens.List
      const items = list.items.map((item, index) => <li key={index}>{blocks(item.tokens)}</li>)
      return list.ordered ? <ol start={typeof list.start === 'number' ? list.start : 1}>{items}</ol> : <ul>{items}</ul>
    }
    case 'blockquote': return <blockquote>{blocks((token as Tokens.Blockquote).tokens)}</blockquote>
    case 'code': return <pre><code>{(token as Tokens.Code).text}</code></pre>
    case 'hr': return <hr />
    case 'html': return <p>{(token as Tokens.HTML).text}</p>
    case 'text': return renderInline(token)
    default: return <p>{renderInline(token)}</p>
  }
}
export function ArticleBody({ body }: { body: string }) {
  return <div className="article-body">{blocks(articleTokens(body))}</div>
}
