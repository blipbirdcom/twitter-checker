// Server-side profile data is optional. Callers keep their own fallback and timeout.
export async function lookupProfile(username: string, timeout: number) {
  const origin = process.env.X_PROFILE_ORIGIN?.trim()
  const key = process.env.X_PROFILE_KEY?.trim()
  const custom = Boolean(origin || key)
  const apiKey = custom ? key : process.env.TWITTER_API_IO_KEY
  if (!apiKey || (custom && !origin)) return null

  try {
    const base = new URL(origin || 'https://api.twitterapi.io')
    if (base.protocol !== 'https:' || base.pathname !== '/' ||
        base.username || base.password || base.search || base.hash) return null
    const url = new URL('/twitter/user/info', base)
    url.searchParams.set('userName', username.trim().replace(/^@/, ''))
    const response = await fetch(url, {
      headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeout),
      redirect: 'error'
    })
    if (!response.ok) return null
    const result = await response.json()
    return result?.status === 'success' ? result.data ?? null : null
  } catch {
    return null
  }
}
