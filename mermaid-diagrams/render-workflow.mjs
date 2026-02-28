import { renderMermaid, THEMES } from 'beautiful-mermaid'
import { writeFileSync } from 'fs'

const workflowChart = `graph LR
    ROOT[数据生产开发流程] --> excel
    ROOT --> agent
    ROOT --> ci
    ROOT --> cloud
    ROOT --> prod
    
    subgraph excel ["📊 Excel需求管理"]
        A[Proto字段需求提报]
        B[数据依赖开发评审]
    end
    
    subgraph agent ["🤖 Agent Skill"]
        C[C++代码开发]
        D[本地生产PB]
        E[PB字段校验]
    end
    
    subgraph ci ["⚙️ CI/CD"]
        F[CI编译生产镜像]
    end
    
    subgraph cloud ["☁️ 云端验证"]
        G[云端预生产及挖掘]
        H[有效帧比例校验]
    end
    
    subgraph prod ["🚀 生产"]
        I[大批量生产]
    end`

const theme = THEMES['zinc-light']

async function render() {
    const svg = await renderMermaid(workflowChart, theme)
    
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
    width: 1400px;
}
h2 {
    color: #333;
    margin-bottom: 30px;
    font-size: 24px;
    font-weight: 600;
}
.chart-box {
    background: #fff;
    padding: 30px;
    width: 100%;
}
svg { max-width: 100%; height: auto; }
</style>
</head>
<body>
    <h2>数据生产开发流程</h2>
    <div class="chart-box">
        ${svg}
    </div>
</body></html>`
    
    writeFileSync('/tmp/workflow-white.html', html)
    console.log('Done')
}

render().catch(console.error)
