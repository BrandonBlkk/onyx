// Export helpers for the resume editor. Pure builders (file names, JSON, Word HTML)
// have no browser access so they can be unit-tested in Node; the download and
// print helpers only touch the DOM when called. PDF files are built in resumePdf.js.

import { getPageSize } from './pageSizes'

export const EXPORT_FORMATS = Object.freeze({
  pdf: { id: 'pdf', label: 'PDF', extension: 'pdf', mime: 'application/pdf', description: 'Exact copy of the preview' },
  word: { id: 'word', label: 'Word', extension: 'doc', mime: 'application/msword', description: 'Editable in Microsoft Word' },
  json: { id: 'json', label: 'JSON', extension: 'json', mime: 'application/json', description: 'Raw resume data backup' },
})

const MAX_FILE_NAME_LENGTH = 120
// Width (CSS px) the preview article is designed at (Tailwind max-w-155).
export const PREVIEW_DESIGN_WIDTH_PX = 620
const mmToPx = (mm) => (mm * 96) / 25.4
const PREVIEW_PADDING_RATIO = 0.07

const cleanFileName = (value) => String(value ?? '')
  // eslint-disable-next-line no-control-regex
  .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/[. ]+$/, '')
  .slice(0, MAX_FILE_NAME_LENGTH)
  .trim()

const stripKnownExtension = (value) => String(value ?? '').replace(/\.(pdf|docx?|json)\s*$/i, '')

/** Returns a safe base file name (no extension). Falls back to the resume title, then "resume". */
export const sanitizeFileName = (name, fallback = '') =>
  cleanFileName(stripKnownExtension(name)) || cleanFileName(stripKnownExtension(fallback)) || 'resume'

export const withExtension = (baseName, formatId) => `${baseName}.${EXPORT_FORMATS[formatId].extension}`

export const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

export const buildResumeJson = ({ title, content }, { pageSize, exportedAt = new Date() } = {}) => JSON.stringify({
  format: 'onyx-resume',
  version: 1,
  exportedAt: exportedAt.toISOString(),
  pageSize: getPageSize(pageSize).id,
  title,
  content,
}, null, 2)

const dateRange = (item) => [item.startDate, item.endDate].filter(Boolean).join(' – ')

// Sizes mirror the A4 preview (620px design width scaled to 210mm) in points.
const word = {
  text: '#1e293b',
  muted: '#475569',
  subtle: '#64748b',
  rule: '#cbd5e1',
  heading: '#334155',
}

const wordSection = (title, body) => `
  <p style="margin:12pt 0 3pt;padding-bottom:1.5pt;border-bottom:1px solid ${word.rule};font-size:8.9pt;font-weight:bold;text-transform:uppercase;letter-spacing:1.25pt;color:${word.heading};">${escapeHtml(title)}</p>
  ${body}`

const wordRow = (left, right) => `
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;">
    <tr>
      <td style="padding:0;vertical-align:top;font-size:10.4pt;font-weight:bold;color:${word.text};">${left}</td>
      ${right ? `<td align="right" style="padding:0 0 0 8pt;vertical-align:top;white-space:nowrap;font-size:10.4pt;color:${word.subtle};">${escapeHtml(right)}</td>` : ''}
    </tr>
  </table>`

/** Word-compatible HTML document (saved as .doc) that mirrors the preview layout. */
export const buildResumeWordHtml = ({ title, content }, pageSize) => {
  const page = getPageSize(pageSize)
  const personal = content.personal || {}
  const contacts = [personal.email, personal.phone, personal.location, personal.website].filter(Boolean)
  const experience = content.experience || []
  const education = content.education || []
  const skills = content.skills || []

  const sections = []
  if (content.summary) {
    sections.push(wordSection('Profile', `<p style="margin:0;font-size:10.4pt;line-height:1.6;color:${word.text};">${escapeHtml(content.summary)}</p>`))
  }
  if (experience.length) {
    sections.push(wordSection('Experience', experience.map((item) => `
      <div style="margin-bottom:6pt;">
        ${wordRow(`${escapeHtml(item.role || 'Role')}${item.company ? ` · ${escapeHtml(item.company)}` : ''}`, dateRange(item))}
        ${item.description ? `<p style="margin:0;font-size:10.4pt;line-height:1.6;color:${word.muted};">${escapeHtml(item.description)}</p>` : ''}
      </div>`).join('')))
  }
  if (education.length) {
    sections.push(wordSection('Education', education.map((item) => `
      <div style="margin-bottom:3pt;">
        ${wordRow(`${escapeHtml(item.degree || 'Degree')}${item.school ? `<span style="font-weight:normal;"> · ${escapeHtml(item.school)}</span>` : ''}`, dateRange(item))}
      </div>`).join('')))
  }
  if (skills.length) {
    sections.push(wordSection('Skills', `<p style="margin:0;font-size:10.4pt;line-height:1.6;color:${word.text};">${skills.map(escapeHtml).join(' · ')}</p>`))
  }

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title || 'Resume')}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
  @page WordSection1 { size: ${page.widthMm}mm ${page.heightMm}mm; margin: ${+(page.widthMm * PREVIEW_PADDING_RATIO).toFixed(2)}mm; }
  div.WordSection1 { page: WordSection1; }
  body { font-family: Inter, Calibri, Arial, sans-serif; color: ${word.text}; }
</style>
</head>
<body>
<div class="WordSection1">
  <div style="text-align:center;padding-bottom:8pt;border-bottom:2px solid ${word.text};">
    <p style="margin:0;font-size:31pt;font-weight:bold;letter-spacing:-0.5pt;color:${word.text};">${escapeHtml(personal.fullName || 'Your name')}</p>
    ${content.headline ? `<p style="margin:3pt 0 0;font-size:12.3pt;font-weight:500;text-transform:uppercase;letter-spacing:2pt;color:${word.muted};">${escapeHtml(content.headline)}</p>` : ''}
    ${contacts.length ? `<p style="margin:6pt 0 0;font-size:10pt;color:${word.subtle};">${contacts.map(escapeHtml).join('&nbsp;&nbsp;&nbsp;')}</p>` : ''}
  </div>
  ${sections.join('')}
</div>
</body>
</html>`
}

/** Triggers a browser download for in-memory content. */
export const downloadFile = (data, mime, fileName) => {
  const blob = data instanceof Blob ? data : new Blob([data], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const waitForStylesheets = (doc) => Promise.all([...doc.querySelectorAll('link[rel="stylesheet"]')].map((link) => (
  link.sheet ? Promise.resolve() : new Promise((resolve) => {
    link.addEventListener('load', resolve, { once: true })
    link.addEventListener('error', resolve, { once: true })
    window.setTimeout(resolve, 4000)
  })
)))

const buildPrintPageCss = (page) => `
  @page { size: ${page.cssName} portrait; margin: 0; }
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .onyx-print-page { position: relative; width: ${page.widthMm}mm; height: ${page.heightMm}mm; overflow: hidden; visibility: visible !important; }
  .onyx-print-sheet { width: ${PREVIEW_DESIGN_WIDTH_PX}px; transform: scale(${mmToPx(page.widthMm) / PREVIEW_DESIGN_WIDTH_PX}); transform-origin: top left; visibility: visible !important; }
  .onyx-print-sheet [data-resume-preview] {
    position: static !important; inset: auto !important; margin: 0 !important;
    width: ${PREVIEW_DESIGN_WIDTH_PX}px !important; max-width: none !important; height: auto !important;
    box-shadow: none !important;
  }
  .onyx-print-sheet [data-resume-preview], .onyx-print-sheet [data-resume-preview] * { visibility: visible !important; }
`

/**
 * Prints a copy of the preview article, scaled to exactly fill one page of `pageSize`, through a
 * hidden iframe. Browsers use the document title as the default "Save as PDF" file name.
 * Only used as a fallback when the resume has characters the direct PDF download can't embed.
 */
export const printResumePdf = async (articleElement, fileName, pageSize) => {
  if (!articleElement) throw new Error('The resume preview is not ready yet.')

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', opacity: '0', pointerEvents: 'none' })
  document.body.appendChild(iframe)

  const originalTitle = document.title
  let cleanedUp = false
  let fallbackTimer = 0
  const cleanup = () => {
    if (cleanedUp) return
    cleanedUp = true
    window.clearTimeout(fallbackTimer)
    document.title = originalTitle
    iframe.remove()
  }

  try {
    const clone = articleElement.cloneNode(true)
    clone.querySelectorAll('[data-export-exclude]').forEach((node) => node.remove())
    const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map((node) => node.outerHTML).join('\n')

    const doc = iframe.contentDocument
    doc.open()
    doc.write(`<!DOCTYPE html><html lang="${escapeHtml(document.documentElement.lang || 'en')}"><head><meta charset="utf-8"><base href="${escapeHtml(document.baseURI)}"><title>${escapeHtml(fileName)}</title>${styles}<style>${buildPrintPageCss(getPageSize(pageSize))}</style></head><body><div class="onyx-print-page"><div class="onyx-print-sheet">${clone.outerHTML}</div></div></body></html>`)
    doc.close()

    await waitForStylesheets(doc)
    await doc.fonts?.ready

    const printWindow = iframe.contentWindow
    printWindow.addEventListener('afterprint', cleanup, { once: true })
    fallbackTimer = window.setTimeout(cleanup, 60000)
    document.title = fileName
    printWindow.focus()
    printWindow.print()
  } catch (error) {
    cleanup()
    throw error
  }
}
