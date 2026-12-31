// @vitest-environment node

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const VISITOR_IP = '203.0.113.7'
const TYPED_IP = '203.0.113.99'
const PROXY_IP = '198.51.100.20'
const ORIGIN = 'http://localhost:3000'

const isIpBanned = vi.fn<(ip: string) => Promise<boolean>>()
const banIp = vi.fn()

vi.mock('@/lib/db', () => ({ db: {} }))
vi.mock('@/lib/admin/access', () => ({ getAdminSession: async () => ({ userId: 'admin-1' }) }))
vi.mock('@/lib/admin/repository', () => ({
  isIpBanned: (ip: string) => isIpBanned(ip),
  banIp: (ip: string) => banIp(ip),
  listBannedIps: vi.fn(),
}))

// `auth` reads the header name once, when it is built, so it has to be set before the import. The
// neighbouring route test replaces `auth` with empty options and cannot see a lost setting.
vi.stubEnv('CLIENT_IP_HEADER', 'cf-connecting-ip')
vi.stubEnv('BETTER_AUTH_URL', ORIGIN)
vi.stubEnv('BETTER_AUTH_SECRET', 'test-only-secret-at-least-32-characters')
const { auth } = await import('@/lib/auth')
const { POST } = await import('./route')

function request(path: string, body: unknown): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: ORIGIN,
      'cf-connecting-ip': VISITOR_IP,
      'x-forwarded-for': PROXY_IP,
    },
    body: JSON.stringify(body),
  })
}

afterAll(() => {
  vi.unstubAllEnvs()
})

beforeEach(() => {
  isIpBanned.mockReset().mockResolvedValue(true)
  banIp.mockReset().mockResolvedValue({ id: 'ban-1', revokedSessions: 0 })
})

describe('an instance that names its own client address header', () => {
  it('measures a sign in against the visitor, not the proxy every visitor shares', async () => {
    const response = await auth.handler(
      request('/api/auth/sign-in/email', { email: 'reader@papsee.test', password: 'long-enough-password' }),
    )

    expect(isIpBanned).toHaveBeenCalledWith(VISITOR_IP)
    expect(response.status).toBe(403)
  })

  it('stores the address an admin typed, in the form a sign in is measured by', async () => {
    const response = await POST(request('/api/admin/ip-bans', { ip: TYPED_IP }))

    expect(response.status).toBe(201)
    expect(banIp).toHaveBeenCalledWith(TYPED_IP)
  })

  it('refuses to ban the address the admin is calling from', async () => {
    const response = await POST(request('/api/admin/ip-bans', { ip: VISITOR_IP }))

    expect(response.status).toBe(409)
    expect(banIp).not.toHaveBeenCalled()
  })
})
