/**
 * 客户端环境检测工具
 *
 * 通过 navigator.userAgent 识别当前运行环境，生成 X-Client-Type / X-Client-Version
 * 请求头，供 axios 拦截器和 fetch 调用统一注入。
 *
 * 检测优先级（从高到低）：
 *   wework → wechat → dingtalk → lark → web
 */

/** 从 UA 中提取 `<keyword>/x.y.z` 形式的版本号，未匹配返回空字符串 */
function extractVersion(ua: string, keyword: string): string {
  const m = ua.match(new RegExp(keyword + '/([\\d.]+)', 'i'))
  return m ? m[1] : ''
}

/** 检测当前客户端类型 */
export function detectClientType(): string {
  if (typeof navigator === 'undefined') return 'web'
  const ua = navigator.userAgent
  if (/wxwork/i.test(ua)) return 'wework'
  if (/MicroMessenger/i.test(ua)) return 'wechat'
  if (/DingTalk/i.test(ua)) return 'dingtalk'
  if (/Lark|Feishu/i.test(ua)) return 'lark'
  return 'web'
}

/** 检测当前客户端版本号（无法识别时返回空字符串） */
export function detectClientVersion(): string {
  if (typeof navigator === 'undefined') return ''
  const ua = navigator.userAgent
  if (/wxwork/i.test(ua))         return extractVersion(ua, 'wxwork')
  if (/MicroMessenger/i.test(ua)) return extractVersion(ua, 'MicroMessenger')
  if (/DingTalk/i.test(ua))       return extractVersion(ua, 'DingTalk')
  if (/Lark/i.test(ua))           return extractVersion(ua, 'Lark')
  if (/Feishu/i.test(ua))         return extractVersion(ua, 'Feishu')
  return ''
}

/** 返回需注入到请求头的客户端环境字段 */
export function getClientEnvHeaders(): Record<string, string> {
  const type    = detectClientType()
  const version = detectClientVersion()
  const headers: Record<string, string> = { 'X-Client-Type': type }
  if (version) headers['X-Client-Version'] = version
  return headers
}
