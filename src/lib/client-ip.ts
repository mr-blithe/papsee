const DEFAULT_CLIENT_IP_HEADER = 'x-forwarded-for'

export function clientIpHeader(environment: Record<string, string | undefined>): string {
  return environment.CLIENT_IP_HEADER?.trim() || DEFAULT_CLIENT_IP_HEADER
}
