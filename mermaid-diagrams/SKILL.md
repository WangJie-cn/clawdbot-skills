---
name: mermaid-diagrams
description: Render beautiful Mermaid diagrams (flowchart, sequence, state, class, ER) as images. Use when visualizing processes, architectures, data flows, system interactions, state machines, data models, or any concept that benefits from a diagram. Also use when the user asks to "draw", "visualize", "diagram", or "chart" something.
---

# Mermaid Diagrams

Render Mermaid syntax into beautiful themed PNG images using `beautiful-mermaid`.

## Quick Render (script)

```bash
cd /home/SENSETIME/wangjie8/clawd/skills/mermaid-diagrams

# From file
node scripts/render.mjs diagram.mmd --theme tokyo-night --out output.png

# From stdin
echo 'graph TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Done]
    B -->|No| A' | node scripts/render.mjs - --theme tokyo-night --out output.png

# With title
echo '...' | node scripts/render.mjs - --theme tokyo-night --out output.png --title "My Diagram"
```

Dependencies (`beautiful-mermaid`) are installed in the skill directory. Always `cd` into the skill dir first.

## Inline Render (Node.js)

When the script isn't flexible enough, write a quick `.mjs`:

```js
import { renderMermaid, THEMES } from 'beautiful-mermaid'
import { writeFileSync } from 'fs'

const svg = await renderMermaid(`graph TD
    A --> B --> C`, THEMES['tokyo-night'])

writeFileSync('diagram.html', `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>body{background:#1a1b26;padding:32px;display:flex;justify-content:center;width:900px}</style>
</head><body>${svg}</body></html>`)
```

Then screenshot + crop + send:
```bash
google-chrome --headless --disable-gpu --no-sandbox --screenshot=diagram.png --window-size=920,2000 file://$(pwd)/diagram.html
```

Crop whitespace with PIL, then send via message tool.

## Supported Diagram Types

| Type | Header | Use Case |
|------|--------|----------|
| Flowchart | `graph TD` / `graph LR` | Processes, decisions, workflows |
| Sequence | `sequenceDiagram` | API calls, user interactions |
| State | `stateDiagram-v2` | Lifecycles, status flows |
| Class | `classDiagram` | OOP structures, inheritance |
| ER | `erDiagram` | Database models, relationships |

Directions: `TD` (top-down), `LR` (left-right), `BT` (bottom-top), `RL` (right-left).

## Themes

15 built-in themes. Recommended:

| Theme | Style | Best For |
|-------|-------|----------|
| `tokyo-night` | Dark, blue accent | Default, general use |
| `catppuccin-mocha` | Dark, purple accent | Soft dark mode |
| `github-dark` | Dark, GitHub style | Code-related diagrams |
| `dracula` | Dark, vibrant | High contrast |
| `nord` | Dark, muted blue | Clean, professional |
| `zinc-light` | Light, minimal | Light-mode users |
| `github-light` | Light, GitHub style | Documentation |

Use dark themes for Discord. Access via `THEMES['theme-name']`.

## Tips

- Chinese text works in all diagram types
- For multi-diagram pages, render each SVG and compose in one HTML
- Use `--title "标题"` flag for a centered title above the diagram
- ASCII output available via `renderMermaidAscii()` for terminal/text contexts
- If diagram is complex, increase `--window-size` height in Chrome
