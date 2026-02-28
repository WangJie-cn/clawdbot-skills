import { renderMermaid, THEMES } from 'beautiful-mermaid'
import { writeFileSync } from 'fs'

// 开发流程图
const workflowChart = `graph LR
    A[Proto字段<br>需求提报] --> B[数据依赖<br>开发评审]
    B --> C[C++代码<br>开发]
    C --> D[本地生产<br>PB]
    D --> E[PB字段<br>校验]
    E --> F[CI编译<br>生产镜像]
    F --> G[云端预生产<br>及挖掘]
    G --> H[有效帧比例<br>校验]
    H --> I[大批量<br>生产]
    
    style A fill:#ff6b6b,stroke:#ff6b6b,color:#fff
    style I fill:#00d9ff,stroke:#00d9ff,color:#000`

const theme = THEMES['tokyo-night']

async function render() {
    const svg3 = await renderMermaid(workflowChart, theme)
    
    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
body {
    background: #1a1b26;
    padding: 40px;
    display: flex;
    flex-direction: column;
    gap: 40px;
    align-items: center;
    font-family: 'Noto Sans SC', -apple-system, sans-serif;
    color: #c0caf5;
    width: 1100px;
}
.section {
    width: 100%;
}
.section h2 {
    color: #7aa2f7;
    margin-bottom: 20px;
    font-size: 24px;
}
.charts-row {
    display: flex;
    gap: 40px;
    justify-content: center;
    align-items: stretch;
}
.chart-box {
    background: rgba(255,255,255,0.03);
    border-radius: 16px;
    padding: 24px;
    border: 1px solid rgba(255,255,255,0.1);
    flex: 1;
}
.chart-box h3 {
    color: #9ece6a;
    margin-bottom: 16px;
    font-size: 18px;
    text-align: center;
}
.efficiency-compare {
    display: flex;
    gap: 60px;
    justify-content: center;
    align-items: flex-end;
    padding: 30px;
    height: 280px;
}
.bar-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
}
.bar {
    width: 100px;
    border-radius: 8px 8px 0 0;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 10px;
    font-weight: bold;
    font-size: 20px;
}
.bar.old {
    height: 180px;
    background: linear-gradient(180deg, #ff6b6b, #ee5a5a);
    color: #fff;
}
.bar.new {
    height: 105px;
    background: linear-gradient(180deg, #9ece6a, #7eb356);
    color: #1a1b26;
}
.bar-label {
    font-size: 14px;
    color: #a9b1d6;
    text-align: center;
}
.improve {
    color: #9ece6a;
    font-size: 24px;
    font-weight: bold;
    margin-top: 10px;
}
.stats-row {
    display: flex;
    gap: 30px;
    justify-content: center;
    margin-bottom: 30px;
}
.stat {
    text-align: center;
    padding: 20px 40px;
    background: rgba(255,255,255,0.03);
    border-radius: 12px;
    border: 1px solid rgba(255,255,255,0.1);
}
.stat .num {
    font-size: 36px;
    font-weight: 900;
    background: linear-gradient(135deg, #7aa2f7, #9ece6a);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
}
.stat .label {
    font-size: 14px;
    color: #a9b1d6;
    margin-top: 8px;
}
/* 生产模式列表 */
.mode-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.mode-item {
    display: flex;
    align-items: center;
    gap: 12px;
}
.mode-bar {
    height: 24px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    padding-left: 10px;
    font-size: 13px;
    font-weight: 500;
    color: #1a1b26;
}
.mode-label {
    font-size: 13px;
    color: #a9b1d6;
    min-width: 110px;
}
svg { max-width: 100%; height: auto; }
</style>
</head>
<body>
    <div class="section">
        <h2>📊 数据生产核心指标</h2>
        <div class="stats-row">
            <div class="stat"><div class="num">20,000h+</div><div class="label">总生产数据量</div></div>
            <div class="stat"><div class="num">5种</div><div class="label">生产模式</div></div>
            <div class="stat"><div class="num">↓42%</div><div class="label">生产耗时降低</div></div>
        </div>
    </div>
    
    <div class="section">
        <div class="charts-row">
            <div class="chart-box">
                <h3>生产模式分布</h3>
                <div class="mode-list">
                    <div class="mode-item">
                        <span class="mode-label">有导航起感知</span>
                        <div class="mode-bar" style="width: 200px; background: linear-gradient(90deg, #7aa2f7, #5d8de8);">25%</div>
                    </div>
                    <div class="mode-item">
                        <span class="mode-label">无导航起感知</span>
                        <div class="mode-bar" style="width: 200px; background: linear-gradient(90deg, #9ece6a, #7eb356);">25%</div>
                    </div>
                    <div class="mode-item">
                        <span class="mode-label">纯生产模式</span>
                        <div class="mode-bar" style="width: 160px; background: linear-gradient(90deg, #bb9af7, #9d7ce8);">20%</div>
                    </div>
                    <div class="mode-item">
                        <span class="mode-label">纯7V Dump算子</span>
                        <div class="mode-bar" style="width: 120px; background: linear-gradient(90deg, #f7768e, #e8606d);">15%</div>
                    </div>
                    <div class="mode-item">
                        <span class="mode-label">Clip & VQA算子</span>
                        <div class="mode-bar" style="width: 120px; background: linear-gradient(90deg, #ff9e64, #e88a50);">15%</div>
                    </div>
                </div>
            </div>
            <div class="chart-box">
                <h3>生产效率对比 (900s数据)</h3>
                <div class="efficiency-compare">
                    <div class="bar-item">
                        <div class="bar old">1800s</div>
                        <div class="bar-label">旧JSON模式<br><small>回灌+生产</small></div>
                    </div>
                    <div class="bar-item">
                        <div class="bar new">1050s</div>
                        <div class="bar-label">新PB模式<br><small>一体化生产</small></div>
                    </div>
                </div>
                <div style="text-align:center"><span class="improve">效率提升 42%</span></div>
            </div>
        </div>
    </div>
    
    <div class="section">
        <h2>🔄 数据生产开发流程</h2>
        <div class="chart-box" style="width:100%">
            ${svg3}
        </div>
    </div>
</body></html>`
    
    writeFileSync('/tmp/data-production-charts.html', html)
    console.log('Done: /tmp/data-production-charts.html')
}

render().catch(console.error)
