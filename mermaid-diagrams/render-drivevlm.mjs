import { renderMermaid, THEMES } from 'beautiful-mermaid'
import { writeFileSync } from 'fs'

const flowChart = `graph TB
    subgraph input ["输入"]
        I[图像序列]
    end
    
    subgraph vlm ["DriveVLM (VLM 慢系统)"]
        A[Scene Description] --> B[Scene Analysis] --> C[Hierarchical Planning]
    end
    
    subgraph trad ["Traditional Pipeline (快系统)"]
        D[3D Perception] --> E[Motion Prediction] --> F[Trajectory Planning]
    end
    
    I --> A
    I --> D
    C --> |Wslow| G[轨迹融合]
    F --> |3D匹配| B
    F --> G
    G --> H[最终轨迹 Wfast]
    
    style A fill:#4ecdc4,stroke:#4ecdc4,color:#fff
    style B fill:#4ecdc4,stroke:#4ecdc4,color:#fff
    style C fill:#4ecdc4,stroke:#4ecdc4,color:#fff
    style D fill:#ffd166,stroke:#ffd166,color:#000
    style E fill:#ffd166,stroke:#ffd166,color:#000
    style F fill:#ffd166,stroke:#ffd166,color:#000
    style H fill:#95d5b2,stroke:#95d5b2,color:#000`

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
    width: 900px;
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
.legend {
    display: flex;
    gap: 30px;
    margin-top: 20px;
    font-size: 13px;
}
.legend-item {
    display: flex;
    align-items: center;
    gap: 8px;
}
.legend-color {
    width: 16px;
    height: 16px;
    border-radius: 4px;
}
</style>
</head>
<body>
    <h2>DriveVLM-Dual 架构图</h2>
    <p class="subtitle">VLM 慢系统 + 传统管线快系统的融合</p>
    <div class="chart-box">
        ${svg}
    </div>
    <div class="legend">
        <div class="legend-item">
            <div class="legend-color" style="background:#4ecdc4"></div>
            <span>VLM 慢系统（场景理解）</span>
        </div>
        <div class="legend-item">
            <div class="legend-color" style="background:#ffd166"></div>
            <span>传统管线快系统（实时规划）</span>
        </div>
    </div>
</body></html>`
    
    writeFileSync('/tmp/drivevlm-arch.html', html)
    console.log('Done')
}

render().catch(console.error)
