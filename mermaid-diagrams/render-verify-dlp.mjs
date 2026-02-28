import { renderMermaid, THEMES } from 'beautiful-mermaid'
import { writeFileSync } from 'fs'

const flowChart = `graph LR
    A[代码提交] --> B[Jenkins编包] --> C[开发机装包] --> D[数据生产] --> E[PB验证] --> F{结果}
    F -->|PASS| G[完成]
    F -->|FAIL| H[报告异常]
    
    style A fill:#4ecdc4,stroke:#4ecdc4,color:#fff
    style G fill:#95d5b2,stroke:#95d5b2,color:#000
    style H fill:#ff6b6b,stroke:#ff6b6b,color:#fff`

const theme = THEMES['zinc-light']

async function render() {
    const svg = await renderMermaid(flowChart, theme)
    
    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
body {
    background: #ffffff;
    padding: 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-family: 'Noto Sans SC', -apple-system, sans-serif;
    color: #333;
    width: 1000px;
}
h2 {
    color: #333;
    margin-bottom: 10px;
    font-size: 22px;
    font-weight: 600;
}
.subtitle {
    color: #888;
    font-size: 13px;
    margin-bottom: 30px;
}
.chart-box {
    background: #fff;
    padding: 20px;
    width: 100%;
}
svg { max-width: 100%; height: auto; }
</style>
</head>
<body>
    <h2>🤖 verify-dlp Skill 流程图</h2>
    <p class="subtitle">DLP 端到端验证流程自动化</p>
    <div class="chart-box">
        ${svg}
    </div>
</body></html>`
    
    writeFileSync('/tmp/verify-dlp-flow.html', html)
    console.log('Done')
}

render().catch(console.error)
