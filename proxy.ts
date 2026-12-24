import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Signed-out visitors can build a plan before they make an account
  const isPublic = ['/login', '/forgot-password', '/auth', '/onboarding', '/privacy', '/api/generate-plan'].some(
    path => pathname === path || pathname.startsWith(`${path}/`)
  )
  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = pathname === '/' ? '/onboarding' : '/login'
    return NextResponse.redirect(url)
  }

  // Redirect logged-in users away from /login
  if (user && pathname.startsWith('/login')) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  // Without a plan, everything else leads to onboarding. These still work: people must be able
  // to set a new password, read about privacy and delete their account.
  const worksWithoutPlan = ['/onboarding', '/auth', '/api', '/account', '/privacy', '/forgot-password', '/reset-password'].some(
    path => pathname === path || pathname.startsWith(`${path}/`)
  )
  if (user && !worksWithoutPlan) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('onboarding_completed')
      .eq('id', user.id)
      .single()

    if (!profile || !profile.onboarding_completed) {
      const url = request.nextUrl.clone()
      url.pathname = '/onboarding'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  // Phones fetch the manifest and icons without signing in.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/).*)'],
}
