// Direct PDF download for the resume preview, with no print dialog and no dependencies.
//
// `createResumePdf` lays out a copy of the preview article at its 620px design width,
// reads back where the browser placed every line of text, border and background, and
// `buildPdfDocument` writes those as vector PDF drawing commands. Text is real text
// (selectable and readable by ATS parsers), set in the PDF base font Helvetica and
// horizontally fitted to the exact width the browser gave each line, so the layout
// matches the preview.
//
// The base fonts only cover the Windows-1252 character set. Text outside it (for
// example Myanmar script or emoji) raises UnsupportedPdfTextError, so callers can fall
// back to the browser's print dialog.

import { PREVIEW_DESIGN_WIDTH_PX } from './resumeExport'
import { PAGE_SIZES, getPageSize } from './pageSizes'

export class UnsupportedPdfTextError extends Error {
  constructor(characters) {
    super(`The PDF font can't show these characters: ${characters.join(' ')}`)
    this.name = 'UnsupportedPdfTextError'
    this.characters = characters
  }
}

// ---------------------------------------------------------------------------
// Pure PDF writer (no DOM access, unit-testable in Node)
// ---------------------------------------------------------------------------

const PDF_FONTS = Object.freeze({
  regular: { id: 'F1', baseFont: 'Helvetica' },
  bold: { id: 'F2', baseFont: 'Helvetica-Bold' },
  italic: { id: 'F3', baseFont: 'Helvetica-Oblique' },
  boldItalic: { id: 'F4', baseFont: 'Helvetica-BoldOblique' },
})

// Standard Adobe AFM advance widths (1/1000 em) for characters 32–126.
const parseWidths = (list) => list.trim().split(/\s+/).map(Number)
const HELVETICA_WIDTHS = parseWidths(`
  278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556
  556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778
  667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556
  556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584`)
const HELVETICA_BOLD_WIDTHS = parseWidths(`
  278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556
  556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778
  667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611
  611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584`)

// Windows-1252 code points 0x80–0x9F that differ from Latin-1.
const WIN_ANSI_EXTRA = new Map([
  ['€', 0x80], ['‚', 0x82], ['ƒ', 0x83], ['„', 0x84], ['…', 0x85], ['†', 0x86], ['‡', 0x87], ['ˆ', 0x88],
  ['‰', 0x89], ['Š', 0x8a], ['‹', 0x8b], ['Œ', 0x8c], ['Ž', 0x8e], ['‘', 0x91], ['’', 0x92], ['“', 0x93],
  ['”', 0x94], ['•', 0x95], ['–', 0x96], ['—', 0x97], ['˜', 0x98], ['™', 0x99], ['š', 0x9a], ['›', 0x9b],
  ['œ', 0x9c], ['ž', 0x9e], ['Ÿ', 0x9f],
])
const MAX_LETTER_SPACING_EM = 0.05
const WIDE_EXTRAS =new Set(['€', '…', '‰', '—', 'Œ', 'œ', '™'])

/** Windows-1252 byte for a single character, or null when the base fonts can't show it. */
export const toWinAnsiCode = (character) => {
  if (character === ' ') return 0x20
  const code = character.codePointAt(0)
  if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff)) return code
  return WIN_ANSI_EXTRA.get(character) ?? null
}

/** Characters in `text` that the PDF base fonts can't show (deduplicated). */
export const findUnsupportedCharacters = (text) => {
  const unsupported = new Set()
  for (const character of String(text ?? '')) {
    if (/\s/.test(character)) continue
    if (toWinAnsiCode(character) === null) unsupported.add(character)
  }
  return [...unsupported]
}

const isBoldFont = (font) => font === 'bold' || font === 'boldItalic'

const characterWidth = (character, font) => {
  const widths = isBoldFont(font) ? HELVETICA_BOLD_WIDTHS : HELVETICA_WIDTHS
  const code = character.codePointAt(0)
  if (code >= 0x20 && code <= 0x7e) return widths[code - 0x20]
  if (WIDE_EXTRAS.has(character)) return 1000
  // Accented letters are as wide as their base letter. The fitted horizontal scale
  // absorbs any small difference, so a typical width is fine for the rest.
  const base = character.normalize('NFD').codePointAt(0)
  if (base >= 0x41 && base <= 0x7a) return widths[base - 0x20]
  return 556
}

/** Natural width of `text` in em units for one of the PDF fonts. */
export const measurePdfText = (text, font = 'regular') => {
  let total = 0
  for (const character of text) total += characterWidth(character === ' ' ? ' ' : character, font)
  return total / 1000
}

const formatNumber = (value) => {
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

const formatColor = ([red, green, blue]) => [red, green, blue].map((channel) => formatNumber(Math.min(1, Math.max(0, channel)))).join(' ')

const encodePdfString = (text) => {
  let output = '('
  for (const character of text) {
    const code = toWinAnsiCode(character)
    if (code === null) throw new UnsupportedPdfTextError([character])
    if (character === '(' || character === ')' || character === '\\') output += `\\${character}`
    else if (code < 0x20 || code > 0x7e) output += `\\${code.toString(8).padStart(3, '0')}`
    else output += character
  }
  return `${output})`
}

// Metadata strings are UTF-16BE so any title survives, whatever the script.
const encodePdfTextString = (text) => {
  let hex = 'FEFF'
  for (let index = 0; index < text.length; index += 1) hex += text.charCodeAt(index).toString(16).padStart(4, '0').toUpperCase()
  return `<${hex}>`
}

const formatPdfDate = (date) => {
  const pad = (value) => String(value).padStart(2, '0')
  return `(D:${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z)`
}

/**
 * Builds a one-page PDF.
 *
 * Coordinates are PDF points measured from the top-left corner of the page.
 * - rects: `{ x, y, width, height, color: [r, g, b] }` (channels 0–1)
 * - texts: `{ text, x, baseline, fontSize, font, color, letterSpacing?, width? }`.
 *   When `width` is set, the text is scaled horizontally to fill exactly that width.
 *
 * Returns the file as a Uint8Array.
 */
export const buildPdfDocument = ({ title = '', width = PAGE_SIZES.a4.widthPt, height = PAGE_SIZES.a4.heightPt, rects = [], texts = [], creationDate = new Date() } = {}) => {
  const unsupported = findUnsupportedCharacters(texts.map((item) => item.text).join(''))
  if (unsupported.length) throw new UnsupportedPdfTextError(unsupported)

  const usedFonts = new Set()
  const content = ['q', `0 0 ${formatNumber(width)} ${formatNumber(height)} re W n`]

  for (const rect of rects) {
    if (!(rect.width > 0 && rect.height > 0)) continue
    content.push(`${formatColor(rect.color)} rg ${formatNumber(rect.x)} ${formatNumber(height - rect.y - rect.height)} ${formatNumber(rect.width)} ${formatNumber(rect.height)} re f`)
  }

  const visibleTexts = texts.filter((item) => item.text && item.text.trim() && item.fontSize > 0)
  if (visibleTexts.length) {
    content.push('BT')
    for (const item of visibleTexts) {
      const font = PDF_FONTS[item.font] ? item.font : 'regular'
      usedFonts.add(font)
      const characterCount = [...item.text].length
      // Wide tracking makes text extractors (and ATS parsers) read "S K I L L S", so cap it
      // and let the horizontal scale make up the rest of the measured width.
      const letterSpacing = Math.min(item.letterSpacing || 0, item.fontSize * MAX_LETTER_SPACING_EM)
      const naturalWidth = measurePdfText(item.text, font) * item.fontSize + letterSpacing * characterCount
      const scale = item.width > 0 && naturalWidth > 0 ? Math.min(200, Math.max(50, (item.width / naturalWidth) * 100)) : 100
      content.push(
        `/${PDF_FONTS[font].id} ${formatNumber(item.fontSize)} Tf ${formatColor(item.color || [0, 0, 0])} rg ${formatNumber(letterSpacing)} Tc ${formatNumber(scale)} Tz`
        + ` 1 0 0 1 ${formatNumber(item.x)} ${formatNumber(height - item.baseline)} Tm ${encodePdfString(item.text)} Tj`,
      )
    }
    content.push('ET')
  }
  content.push('Q')
  const stream = content.join('\n')

  const fontEntries = Object.entries(PDF_FONTS).filter(([font]) => usedFonts.has(font))
  const firstFontObject = 6
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${formatNumber(width)} ${formatNumber(height)}] /Resources << /Font << ${fontEntries.map(([, font], index) => `/${font.id} ${firstFontObject + index} 0 R`).join(' ')} >> >> /Contents 4 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    `<< /Title ${encodePdfTextString(title)} /Producer (Onyx Resume Builder) /CreationDate ${formatPdfDate(creationDate)} >>`,
    ...fontEntries.map(([, font]) => `<< /Type /Font /Subtype /Type1 /BaseFont /${font.baseFont} /Encoding /WinAnsiEncoding >>`),
  ]

  // Everything above is plain ASCII, so string length equals byte length for the offsets.
  let output = '%PDF-1.4\n%âãÏÓ\n'
  const offsets = objects.map((body, index) => {
    const offset = output.length
    output += `${index + 1} 0 obj\n${body}\nendobj\n`
    return offset
  })
  const xrefOffset = output.length
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  const bytes = new Uint8Array(output.length)
  for (let index = 0; index < output.length; index += 1) bytes[index] = output.charCodeAt(index)
  return bytes
}

// ---------------------------------------------------------------------------
// Reading the rendered preview (browser only)
// ---------------------------------------------------------------------------

// Resolves any CSS color (including oklch, which Tailwind 4 uses) to RGB composited on white.
const createColorResolver = () => {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const cache = new Map()
  return (value, opacity = 1) => {
    const key = `${value}|${opacity}`
    if (cache.has(key)) return cache.get(key)
    let result = null
    if (value && value !== 'transparent' && context) {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = '#000'
      context.fillStyle = value
      context.fillRect(0, 0, 1, 1)
      const [red, green, blue, alphaByte] = context.getImageData(0, 0, 1, 1).data
      const alpha = (alphaByte / 255) * opacity
      if (alpha > 0.01) result = [red, green, blue].map((channel) => ((channel * alpha) + (255 * (1 - alpha))) / 255)
    }
    cache.set(key, result)
    return result
  }
}

const pickPdfFont = (style) => {
  const bold = Number.parseInt(style.fontWeight, 10) >= 600 || style.fontWeight === 'bold'
  const italic = style.fontStyle === 'italic' || style.fontStyle.startsWith('oblique')
  if (bold && italic) return 'boldItalic'
  if (bold) return 'bold'
  return italic ? 'italic' : 'regular'
}

const applyTextTransform = (character, transform) => {
  if (transform === 'uppercase') return character.toLocaleUpperCase()
  if (transform === 'lowercase') return character.toLocaleLowerCase()
  return character
}

const effectiveOpacity = (element, root) => {
  let opacity = 1
  for (let node = element; node && node !== root.parentElement; node = node.parentElement) opacity *= Number.parseFloat(getComputedStyle(node).opacity) || 0
  return opacity
}

// Distance from the top of a text box to its baseline, as a fraction of the font size.
const createBaselineMeasurer = (host) => {
  const cache = new Map()
  return (style) => {
    const key = `${style.fontFamily}|${style.fontWeight}|${style.fontStyle}`
    if (cache.has(key)) return cache.get(key)
    const probe = document.createElement('div')
    probe.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;line-height:normal;font-size:100px;font-family:${style.fontFamily};font-weight:${style.fontWeight};font-style:${style.fontStyle};`
    const text = document.createElement('span')
    text.textContent = 'Hxg'
    const marker = document.createElement('span')
    marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;'
    probe.append(text, marker)
    host.append(probe)
    const ratio = (marker.getBoundingClientRect().top - text.getBoundingClientRect().top) / 100
    probe.remove()
    const safeRatio = Number.isFinite(ratio) && ratio > 0 ? ratio : 0.8
    cache.set(key, safeRatio)
    return safeRatio
  }
}

const collectRects = (root, origin, scale, resolveColor) => {
  const rects = []
  for (const element of [root, ...root.querySelectorAll('*')]) {
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    const box = element.getBoundingClientRect()
    if (!box.width && !box.height) continue
    const opacity = effectiveOpacity(element, root)
    const x = (box.left - origin.left) * scale
    const y = (box.top - origin.top) * scale
    const width = box.width * scale
    const height = box.height * scale

    const background = element === root ? null : resolveColor(style.backgroundColor, opacity)
    if (background) rects.push({ x, y, width, height, color: background })

    const sides = [
      ['Top', (size) => ({ x, y, width, height: size })],
      ['Bottom', (size) => ({ x, y: y + height - size, width, height: size })],
      ['Left', (size) => ({ x, y, width: size, height })],
      ['Right', (size) => ({ x: x + width - size, y, width: size, height })],
    ]
    for (const [side, toRect] of sides) {
      const size = Number.parseFloat(style[`border${side}Width`]) * scale
      if (!(size > 0) || style[`border${side}Style`] === 'none' || style[`border${side}Style`] === 'hidden') continue
      const color = resolveColor(style[`border${side}Color`], opacity)
      if (color) rects.push({ ...toRect(size), color })
    }
  }
  return rects
}

const collectTexts = (root, origin, scale, resolveColor, measureBaseline) => {
  const texts = []
  const range = document.createRange()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue
    if (!value || !value.trim() || !node.parentElement) continue
    const style = getComputedStyle(node.parentElement)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    const color = resolveColor(style.color, effectiveOpacity(node.parentElement, root))
    if (!color) continue
    const fontSize = Number.parseFloat(style.fontSize)
    const letterSpacing = style.letterSpacing === 'normal' ? 0 : Number.parseFloat(style.letterSpacing) || 0
    const baselineRatio = measureBaseline(style)
    const font = pickPdfFont(style)

    // Split the text node into the pieces the browser placed on each line.
    const lines = []
    let current = null
    for (let index = 0; index < value.length;) {
      const length = value.codePointAt(index) > 0xffff ? 2 : 1
      range.setStart(node, index)
      range.setEnd(node, index + length)
      const box = [...range.getClientRects()].find((rect) => rect.width > 0 || rect.height > 0)
      const raw = value.slice(index, index + length)
      index += length
      if (!box) continue // whitespace the browser collapsed away
      const character = /\s/.test(raw) ? ' ' : applyTextTransform(raw, style.textTransform)
      const startsNewLine = !current || Math.abs(box.top - current.top) > fontSize * 0.5 || box.left < current.right - 1
      if (startsNewLine) {
        current = { top: box.top, right: box.right, characters: [] }
        lines.push(current)
      }
      current.right = box.right
      current.characters.push({ character, left: box.left, right: box.right })
    }

    for (const line of lines) {
      const visible = line.characters.filter((item) => item.character !== ' ')
      if (!visible.length) continue
      const first = line.characters.indexOf(visible[0])
      const last = line.characters.lastIndexOf(visible[visible.length - 1])
      const characters = line.characters.slice(first, last + 1)
      texts.push({
        text: characters.map((item) => item.character).join(''),
        x: (characters[0].left - origin.left) * scale,
        baseline: (line.top - origin.top + (baselineRatio * fontSize)) * scale,
        width: (characters[characters.length - 1].right - characters[0].left) * scale,
        fontSize: fontSize * scale,
        letterSpacing: letterSpacing * scale,
        font,
        color,
      })
    }
  }
  range.detach?.()
  return texts
}

/**
 * Renders the preview article to a PDF Blob sized exactly to one page of `pageSize` ('a4' or 'letter').
 * Throws UnsupportedPdfTextError when the resume uses characters the PDF font can't show.
 */
export const createResumePdf = async (articleElement, { title = '', pageSize } = {}) => {
  if (!articleElement) throw new Error('The resume preview is not ready yet.')
  await document.fonts?.ready

  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  Object.assign(host.style, { position: 'fixed', left: '-100000px', top: '0', width: `${PREVIEW_DESIGN_WIDTH_PX}px`, pointerEvents: 'none' })
  const clone = articleElement.cloneNode(true)
  clone.querySelectorAll('[data-export-exclude]').forEach((node) => node.remove())
  Object.assign(clone.style, { width: `${PREVIEW_DESIGN_WIDTH_PX}px`, maxWidth: 'none', margin: '0', boxShadow: 'none' })
  host.append(clone)
  document.body.append(host)

  try {
    const origin = clone.getBoundingClientRect()
    if (!origin.width) throw new Error('The resume preview is not ready yet.')
    const page = getPageSize(pageSize)
    const scale = page.widthPt / origin.width
    const resolveColor = createColorResolver()
    const texts = collectTexts(clone, origin, scale, resolveColor, createBaselineMeasurer(host))
    const unsupported = findUnsupportedCharacters(texts.map((item) => item.text).join(''))
    if (unsupported.length) throw new UnsupportedPdfTextError(unsupported)
    const rects = collectRects(clone, origin, scale, resolveColor)
    const bytes = buildPdfDocument({ title, rects, texts, width: page.widthPt, height: page.heightPt })
    return new Blob([bytes], { type: 'application/pdf' })
  } finally {
    host.remove()
  }
}
