// POST /api/auth/login — exchange credentials for a session token
import { login } from '../../utils/auth.ts'
import { handle } from '../../utils/handle.ts'
import { parseLoginInput } from '../../utils/validate.ts'

export default defineEventHandler(
  handle(async event => {
    const input = parseLoginInput(await readBody(event))
    const result = login(input.email, input.password)
    // Set cookie for SSR auth (client also stores in localStorage).
    // secure: auto-detect — true on HTTPS, false for localhost HTTP dev.
    const isSecure =
      event.node?.req?.protocol === 'https' ||
      event.node?.req?.headers?.['x-forwarded-proto'] === 'https'
    setCookie(event, 'fulala_token', result.sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure,
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })
    return { user: result.user, token: result.sessionToken }
  }),
)
