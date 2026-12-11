import { NextRequest, NextResponse } from 'next/server'
import { privateClassesFor } from '@/lib/yyc-private-classes'
import { getAuthedUser } from '@/lib/supabase-server'

const headers = { 'Cache-Control': 'private, no-store' }

export async function GET(request: NextRequest) {
  const user = await getAuthedUser(request.headers.get('authorization')).catch(() => null)
  return NextResponse.json({ classes: privateClassesFor(user?.id) }, { headers })
}
