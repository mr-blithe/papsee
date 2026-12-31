import { describe, expect, it } from 'vitest'
import { parseSmtpEnvironment } from './mail'

const SMTP = {
  SMTP_SERVER: 'smtp.example.com',
  SMTP_USER: 'smtp-user',
  SMTP_PASSWORD: 'smtp-password',
  SMTP_PORT: '587',
  SMTP_FROM: 'PapSee <mail@papsee.example>',
}

describe('parseSmtpEnvironment', () => {
  it('configures a sender without an administrator address, which is what account mail has', () => {
    expect(parseSmtpEnvironment(SMTP)).toEqual({
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: 'smtp-user', pass: 'smtp-password' },
      from: 'PapSee <mail@papsee.example>',
    })
  })

  it('refuses a sender address carrying a header injection', () => {
    expect(
      parseSmtpEnvironment({ ...SMTP, SMTP_FROM: 'PapSee <mail@papsee.example>\r\nBcc: victim@example.com' }),
    ).toBe(null)
  })

  it('sends through Resend when its key is set, from the address the instance chose', () => {
    expect(
      parseSmtpEnvironment({ RESEND_API_KEY: ' re_test_key ', SMTP_FROM: 'PapSee <noreply@papsee.example>' }),
    ).toEqual({
      host: 'smtp.resend.com',
      port: 2465,
      secure: true,
      requireTLS: false,
      auth: { user: 'resend', pass: 're_test_key' },
      from: 'PapSee <noreply@papsee.example>',
    })
  })

  it('prefers Resend over a mailbox that is still configured, and never mixes the two logins', () => {
    expect(parseSmtpEnvironment({ ...SMTP, RESEND_API_KEY: 're_test_key' })).toMatchObject({
      host: 'smtp.resend.com',
      auth: { user: 'resend', pass: 're_test_key' },
    })
  })

  it('leaves a mailbox alone when the Resend key is blank', () => {
    expect(parseSmtpEnvironment({ ...SMTP, RESEND_API_KEY: '  ' })).toEqual(parseSmtpEnvironment(SMTP))
  })

  it('does not count a Resend key as configured mail without a safe sender address', () => {
    expect(parseSmtpEnvironment({ RESEND_API_KEY: 're_test_key' })).toBe(null)
    expect(
      parseSmtpEnvironment({ RESEND_API_KEY: 're_test_key', SMTP_FROM: 'a@papsee.example\r\nBcc: victim@example.com' }),
    ).toBe(null)
  })
})
