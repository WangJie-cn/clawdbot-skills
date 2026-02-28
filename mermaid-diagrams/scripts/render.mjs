#!/usr/bin/env node
/**
 * Render a Mermaid diagram to SVG wrapped in HTML, then screenshot to PNG.
 *
 * Usage:
 *   node render.mjs <mermaid-file> [--theme <theme>] [--out <output.png>] [--title <title>]
 *   echo "graph TD; A-->B" | node render.mjs - [--theme tokyo-night]
 *
 * Themes: tokyo-night (default), catppuccin-mocha, dracula, github-dark, github-light,
 *         nord, one-dark, solarized-dark, zinc-dark, zinc-light, etc.
 */
import { renderMermaid, THEMES } from 'beautiful-mermaid'
import { readFileSync, writeFileSync } from 'fs'
import { execSync } from 'child_process'
import { resolve, dirname } from 'path'

// Parse args
const args = process.argv.slice(2)
let input = null
let theme = 'tokyo-night'
let outFile = null
let title = null

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--theme' && args[i + 1]) { theme = args[++i]; continue }
  if (args[i] === '--out' && args[i + 1]) { outFile = args[++i]; continue }
  if (args[i] === '--title' && args[i + 1]) { title = args[++i]; continue }
  if (!input) input = args[i]
}

// Read mermaid source
let mermaidCode
if (!input || input === '-') {
  mermaidCode = readFileSync('/dev/stdin', 'utf8')
} else {
  mermaidCode = readFileSync(input, 'utf8')
}

if (!mermaidCode.trim()) {
  console.error('Error: empty mermaid input')
  process.exit(1)
}

// Resolve theme
const themeObj = THEMES[theme]
if (!themeObj) {
  console.error(`Unknown theme: ${theme}`)
  console.error(`Available: ${Object.keys(THEMES).join(', ')}`)
  process.exit(1)
}

// Render SVG
const svg = await renderMermaid(mermaidCode, themeObj)

// Build HTML
const bg = themeObj.bg || '#1a1b26'
const fg = themeObj.fg || '#a9b1d6'
const titleHtml = title ? `<h2 style="color:${fg};font-family:-apple-system,'Noto Sans SC',sans-serif;font-size:18px;font-weight:700;margin-bottom:16px;text-align:center;">${title}</h2>` : ''

const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:${bg}; padding:32px; display:flex; flex-direction:column; align-items:center; width:900px; }
  .diagram { display:flex; justify-content:center; }
  .diagram svg { max-width:100%; height:auto; }
</style></head>
<body>${titleHtml}<div class="diagram">${svg}</div></body></html>`

// Write HTML
const htmlPath = outFile ? outFile.replace(/\.png$/i, '.html') : '/tmp/mermaid-render.html'
const pngPath = outFile || '/tmp/mermaid-render.png'
writeFileSync(htmlPath, html)

// Screenshot with Chrome
try {
  execSync(`google-chrome --headless --disable-gpu --no-sandbox --screenshot=${pngPath} --window-size=920,2000 file://${resolve(htmlPath)}`, { stdio: 'pipe' })
} catch (e) {
  console.error('Chrome screenshot failed:', e.message)
  process.exit(1)
}

// Auto-crop with Python PIL
try {
  execSync(`python3 -c "
from PIL import Image
img = Image.open('${pngPath}')
px = img.load()
bg = px[0, img.height-1]
bottom = img.height
for y in range(img.height-1, 0, -1):
    for x in range(0, img.width, 20):
        if px[x, y] != bg:
            bottom = y + 24
            break
    else:
        continue
    break
img.crop((0, 0, img.width, min(bottom, img.height))).save('${pngPath}')
"`, { stdio: 'pipe' })
} catch (e) {
  // Crop failed, keep original
}

console.log(pngPath)
