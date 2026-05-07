import request from './request'

export interface PublicKeyResponse {
  public_key_pem: string
  key_nonce: string
  expires_in: number
  algorithm: string
}

export const getPublicKey = (): Promise<PublicKeyResponse> =>
  request.get('/auth/public-key')

/** RSA-OAEP-SHA256 加密，与服务端约定一致 */
export async function encryptPassword(password: string, publicKeyPem: string): Promise<string> {
  const pem = publicKeyPem.replace(/-----.*?-----/g, '').replace(/\s/g, '')
  const derBuf = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0))
  const pubKey = await crypto.subtle.importKey(
    'spki',
    derBuf.buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  )
  const buf = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    pubKey,
    new TextEncoder().encode(password),
  )
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
}

export const login = (data: {
  username: string
  encrypted_password: string
  key_nonce: string
}): Promise<{ token: string; user_id: string }> => request.post('/auth/login', data)

export const register = (data: {
  username: string
  encrypted_password: string
  key_nonce: string
}): Promise<{ message: string }> => request.post('/auth/register', data)

export const logout = (): Promise<void> => request.post('/auth/logout')

export const changePassword = (data: {
  old_encrypted_password: string
  new_encrypted_password: string
  key_nonce: string
}): Promise<{ message: string }> => request.post('/auth/change-password', data)
