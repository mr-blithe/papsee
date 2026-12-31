// @vitest-environment node

import { getIp } from 'better-auth/api'
import { describe, expect, it } from 'vitest'
import { clientIpHeader } from './client-ip'

const VISITOR_IP = '203.0.113.7'
const PROXY_IP = '198.51.100.20'

function resolvedIp(environment: Record<string, string | undefined>, headers: Record<string, string>): string | null {
  return getIp(new Headers(headers), {
    advanced: { ipAddress: { ipAddressHeaders: [clientIpHeader(environment)] } },
  })
}

describe('clientIpHeader', () => {
  it('resolves the visitor rather than the proxy when the instance names its own header', () => {
    const ip = resolvedIp(
      { CLIENT_IP_HEADER: 'cf-connecting-ip' },
      { 'cf-connecting-ip': VISITOR_IP, 'x-forwarded-for': PROXY_IP },
    )

    expect(ip).toBe(VISITOR_IP)
  })

  it('ignores a header nobody configured, because a visitor could have written it', () => {
    const ip = resolvedIp({}, { 'cf-connecting-ip': VISITOR_IP, 'x-forwarded-for': PROXY_IP })

    expect(ip).toBe(PROXY_IP)
  })

  it('treats a blank value as unset', () => {
    expect(clientIpHeader({ CLIENT_IP_HEADER: '  ' })).toBe('x-forwarded-for')
  })
})
