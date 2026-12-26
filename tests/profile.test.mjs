import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === 'next/server') return {
      shortCircuit: true,
      url: 'data:text/javascript,export const NextResponse = Response, NextRequest = Request'
    }
    if (name === '@/lib/x-profile') return {
      shortCircuit: true,
      url: new URL('../src/lib/x-profile.ts', import.meta.url).href
    }
    return next(name, context)
  }
})
const { GET: autocomplete } = await import('../src/app/api/autocomplete/route.ts')
const { GET: profile } = await import('../src/app/api/twitter-user/route.ts')
const { GET: search } = await import('../src/app/api/search/route.ts')
hooks.deregister()

function setup(t, key = 'new') {
  const saved = process.env
  process.env = { ...saved, X_PROFILE_ORIGIN: 'https://read.example/', X_PROFILE_KEY: key, TWITTER_API_IO_KEY: 'old' }
  t.after(() => { process.env = saved })
  t.mock.method(console, 'log', () => {})
  return t.mock.method(globalThis, 'fetch', async () => Response.json({
    status: 'success', data: { userName: 'alice', name: 'Alice Example', id: '42', followers: 0, following: 0, statusesCount: 0 }
  }))
}

test('autocomplete and current profile use the same server-only pair', async t => {
  const request = setup(t)
  const suggestions = await autocomplete(new Request('https://app.example/api/autocomplete?q=alice'))
  assert.equal((await suggestions.json()).suggestions[0].name, 'Alice Example')
  const user = await profile(new Request('https://app.example/api/twitter-user?username=@alice'))
  assert.equal((await user.json()).followers_count, 0)
  assert.equal(request.mock.callCount(), 2)
  for (const { arguments: [url, init] } of request.mock.calls) {
    assert.equal(String(url), 'https://read.example/twitter/user/info?userName=alice')
    assert.equal(new Headers(init.headers).get('X-API-Key'), 'new')
    assert.equal(init.redirect, 'error')
  }
})

test('an incomplete override uses local name formatting, never the legacy key', async t => {
  const request = setup(t, '')
  const response = await autocomplete(new Request('https://app.example/api/autocomplete?q=alice'))
  assert.equal(request.mock.callCount(), 0)
  assert.equal((await response.json()).suggestions[0].name, 'Alice')
})

test('a retired lookup still permits autocomplete', async t => {
  const request = setup(t, '')
  process.env.X_PROFILE_ORIGIN = ''
  request.mock.mockImplementation(async () => new Response(null, { status: 410 }))
  const response = await autocomplete(new Request('https://app.example/api/autocomplete?q=alice'))
  assert.equal((await response.json()).suggestions[0].name, 'Alice')
  assert.equal(new URL(request.mock.calls[0].arguments[0]).origin, 'https://api.twitterapi.io')
})

test('zero counts survive composition with historical usernames', async t => {
  const request = setup(t)
  request.mock.mockImplementation(async url => String(url).includes('username-history')
    ? Response.json({ historical_names: ['previous'] })
    : Response.json({ id: '42', followers_count: 0, following_count: 0, tweet_count: 0, favouritesCount: 0, mediaCount: 0 }))
  const result = await search(new Request('https://app.example/api/search?username=alice'))
  const data = await result.json()
  assert.deepEqual(data.historicalNames, ['previous'])
  assert.equal(data.user.followers_count, 0)
  assert.equal(data.user.tweet_count, 0)
  assert.equal(data.user.favouritesCount, 0)
  assert.equal(data.user.mediaCount, 0)
})

test('malformed profile data falls back before mapping the avatar or name', async t => {
  const request = setup(t)
  const malformed = [
    { id: '42', name: 'Alice Example', profilePicture: {} },
    { id: '42', profilePicture: 'not a URL' },
    { id: '42', name: 42 },
    { id: '42', followers: 'unknown' },
    null, [], {}
  ]
  for (const data of malformed) {
    request.mock.mockImplementation(async (url, init) => {
      if (new URL(url).hostname === 'read.example') return Response.json({ status: 'success', data })
      if (init?.method === 'HEAD') return new Response()
      return new Response(null, { status: 404 })
    })
    const response = await profile(new Request('https://app.example/api/twitter-user?username=alice'))
    assert.equal(response.status, 200)
    const user = await response.json()
    assert.equal(user.profile_image_url, 'https://unavatar.io/twitter/alice')
    assert.equal(user.followers_count, null)
    assert.equal(user.name, 'Alice')
    assert.equal(user.id, '000000000')
    const suggestions = await autocomplete(new Request('https://app.example/api/autocomplete?q=alice'))
    assert.equal((await suggestions.json()).suggestions[0].name, 'Alice')
  }
})

test('the profile route keeps zero likes and media with a missing avatar', async t => {
  const request = setup(t)
  request.mock.mockImplementation(async () => Response.json({
    status: 'success', data: { id: '42', userName: 'alice', profilePicture: null, favouritesCount: 0, mediaCount: 0 }
  }))
  const response = await profile(new Request('https://app.example/api/twitter-user?username=alice'))
  const user = await response.json()
  assert.equal(user.favouritesCount, 0)
  assert.equal(user.mediaCount, 0)
})
