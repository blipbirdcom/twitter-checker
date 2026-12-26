// Invalid provider data must take the same fallback as a failed lookup.
function isProfile(data: unknown): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  const profile = data as Record<string, unknown>
  const { id } = profile
  if (typeof id === 'string' ? !id.trim() : !Number.isSafeInteger(id)) return false

  for (const field of ['name', 'description', 'location', 'createdAt', 'verifiedType']) {
    if (profile[field] != null && typeof profile[field] !== 'string') return false
  }
  for (const field of ['profilePicture', 'coverPicture', 'url']) {
    const value = profile[field]
    if (value == null || value === '') continue
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || !URL.canParse(value)) return false
  }
  for (const field of ['followers', 'following', 'statusesCount', 'favouritesCount', 'mediaCount']) {
    const value = profile[field]
    if (value != null && (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)) return false
  }
  return ['isVerified', 'isBlueVerified', 'protected', 'canDm'].every(
    field => profile[field] == null || typeof profile[field] === 'boolean'
  )
}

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
    return result?.status === 'success' && isProfile(result.data) ? result.data : null
  } catch {
    return null
  }
}
