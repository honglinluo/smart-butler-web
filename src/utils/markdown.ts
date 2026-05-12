import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import katex from 'katex'

const md = new MarkdownIt({
  html: true,       // 允许 katex 输出的 HTML 直通
  linkify: true,
  typographer: true,
  highlight(str, lang) {
    const code =
      lang && hljs.getLanguage(lang)
        ? hljs.highlight(str, { language: lang, ignoreIllegals: true }).value
        : md.utils.escapeHtml(str)
    const encoded = encodeURIComponent(str)
    return (
      `<div class="md-code-block">` +
      `<div class="md-code-header">` +
      `<span class="md-code-lang">${lang || 'text'}</span>` +
      `<button class="md-copy-btn" data-copy-code="${encoded}">复制代码</button>` +
      `</div>` +
      `<pre><code class="hljs">${code}</code></pre>` +
      `</div>`
    )
  },
})

/** 对公式区域做 katex 渲染，同时保护代码块不被处理 */
function applyKatex(src: string): string {
  const guards: string[] = []
  let s = src
    // 保护围栏代码块
    .replace(/```[\s\S]*?```/g, (m) => { guards.push(m); return `\x02${guards.length - 1}\x03` })
    // 保护行内代码
    .replace(/`[^`\n]+`/g, (m) => { guards.push(m); return `\x02${guards.length - 1}\x03` })

  // 块级公式 $$...$$
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    try { return katex.renderToString(math.trim(), { displayMode: true,  throwOnError: false }) }
    catch { return `$$${math}$$` }
  })
  // 行内公式 $...$
  s = s.replace(/\$([^\n$]+?)\$/g, (_, math) => {
    try { return katex.renderToString(math.trim(), { displayMode: false, throwOnError: false }) }
    catch { return `$${math}$` }
  })

  // 还原代码块
  return s.replace(/\x02(\d+)\x03/g, (_, i) => guards[Number(i)])
}

export function renderMarkdown(text: string): string {
  return md.render(applyKatex(text))
}
