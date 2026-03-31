// proxy.ts
import { updateSession } from '@/lib/middleware'
import { NextResponse, type NextRequest } from 'next/server'

// Routes that don't require authentication
const PUBLIC_PATHS = [
  '/',
  "/blog",
  "/blog/[slug]",
  "/about",
  "/changelog",
  "/privacy",
  "/terms",
  "/pricing",
  "/auth/login",
  "/auth/sign-up",
  "/auth/sign-up-success",
  "/auth/callback",
  "/auth/forgot-password",
  "/auth/update-password",
]

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Let public routes through immediately — no session check needed
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next({ request })
  }

  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
