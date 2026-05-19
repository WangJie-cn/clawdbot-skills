# Claude Code Skills

My custom skills for Claude Code (formerly Clawdbot).

## Skills

### Infrastructure & Workflow

| Skill | Description |
|-------|-------------|
| [jason-pc](./jason-pc/) | Jason PC (MacBook) 基础设施配置 — SSH、Outline API、Collections |
| [outline-publish](./outline-publish/) | 发布文档到 Outline 知识库，含 D2 图表自动绘制 |
| [dev-pipeline](./dev-pipeline/) | 多 Agent 开发流水线 — PM/Architect/Developer/QA/TechWriter |
| [trae-cloudsway-proxy](./trae-cloudsway-proxy/) | 通过 Trae 企业版 API 获�� CloudSway Claude API 凭据 |

### AI / ML Research

| Skill | Description |
|-------|-------------|
| [vla-trainer](./vla-trainer/) | DriveVLA 训练项目全栈 — 代码/数据/Proto/Grounding/采样 |
| [dlp-development](./dlp-development/) | DLP 开发机相关开发工作流 |
| [dlp-qc-server](./dlp-qc-server/) | DLP QC Report Server 开发 |
| [foxglove-dev](./foxglove-dev/) | Foxglove DLP 可视化开发 |
| [experiment-report](./experiment-report/) | ML 实验对比报告、A/B 测试、消融实验分析 |
| [volcengine-ml-job](./volcengine-ml-job/) | 火山引擎 ML Platform 自定义任务管理 |

### Data Science & Visualization

| Skill | Description |
|-------|-------------|
| [matplotlib](./matplotlib/) | 精细控制的静态图表，适合发表级图形 |
| [plotly](./plotly/) | 交互式可视化，适合 dashboard 和探索分析 |
| [seaborn](./seaborn/) | 统计可视化，快速探索分布和关系 |
| [scientific-visualization](./scientific-visualization/) | 发表级多面板图，支持 Nature/Science/Cell 格式 |
| [polars](./polars/) | 高速内存 DataFrame，pandas 替代 |
| [dask](./dask/) | 超内存分布式计算，pandas/NumPy 扩展 |
| [umap-learn](./umap-learn/) | UMAP 降维可视化 |
| [shap](./shap/) | 模型可解释性，SHAP 值分析 |
| [statsmodels](./statsmodels/) | 统计模型，OLS/GLM/时间序列 |

### Machine Learning

| Skill | Description |
|-------|-------------|
| [pytorch-lightning](./pytorch-lightning/) | PyTorch Lightning 训练框架，多 GPU/分布式 |
| [transformers](./transformers/) | HuggingFace Transformers，预训练模型微调 |
| [scikit-learn](./scikit-learn/) | 经典 ML，分类/回归/聚类/管道 |
| [torch_geometric](./torch_geometric/) | 图神经网络 (PyG) |

### Academic Writing & Presentation

| Skill | Description |
|-------|-------------|
| [scientific-writing](./scientific-writing/) | 科学论文写作，IMRAD 结构，引用管理 |
| [literature-review](./literature-review/) | 系统性文献综述，多数据库检索 |
| [citation-management](./citation-management/) | 引用管理，BibTeX 生成，Google Scholar/PubMed |
| [scientific-slides](./scientific-slides/) | 学术演讲幻灯片，PowerPoint/Beamer |
| [latex-posters](./latex-posters/) | LaTeX 学术海报，beamerposter/tikzposter |

## Agents

Multi-agent development pipeline roles in [`agents/`](./agents/):

| Agent | Role |
|-------|------|
| [dev-pipeline](./agents/dev-pipeline.md) | 流水线编排器，调度所有角色 |
| [dev-pm](./agents/dev-pm.md) | 产品经理，需求分析/PRD |
| [dev-architect](./agents/dev-architect.md) | 系统架构师，技术选型/接口定义 |
| [dev-engineer](./agents/dev-engineer.md) | 高级工程师，代码实现/单元测试 |
| [dev-qa](./agents/dev-qa.md) | 测试工程师，功能测试/Bug 报告 |
| [dev-techwriter](./agents/dev-techwriter.md) | 技术文档工程师，README/维护指南 |

## Installation

```bash
# Clone to Claude Code skills directory
git clone https://github.com/WangJie-cn/clawdbot-skills.git ~/.claude/skills-repo

# Symlink individual skills
ln -s ~/.claude/skills-repo/outline-publish ~/.claude/skills/outline-publish

# Or copy all at once
cp -r ~/.claude/skills-repo/*/ ~/.claude/skills/
cp ~/.claude/skills-repo/agents/*.md ~/.claude/agents/
```

## License

MIT
