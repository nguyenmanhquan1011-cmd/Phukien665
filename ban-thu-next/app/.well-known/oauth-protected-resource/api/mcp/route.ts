import { mcpMetadata } from '../../../../../lib/auth'

export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(mcpMetadata(), { headers: { 'Access-Control-Allow-Origin': '*' } })
}
