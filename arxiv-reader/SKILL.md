---
name: arxiv-reader
description: Fast arxiv paper reading, summarization, and analysis for ML/AI research. Use when asked to read a paper, summarize research, compare methods, explain a paper, find recent papers, or track research trends. Also use for "论文", "paper", "arxiv", "读论文", "论文速读", "paper summary", "research" queries.
---

# Arxiv Paper Reader

Fast-track research paper reading and analysis.

## Fetch Paper

### From arxiv URL or ID
```bash
# Get PDF
curl -sL "https://arxiv.org/pdf/2401.12345" -o paper.pdf

# Get abstract + metadata (API)
curl -s "http://export.arxiv.org/api/query?id_list=2401.12345" | python3 -c "
import sys, xml.etree.ElementTree as ET
root = ET.parse(sys.stdin).getroot()
ns = {'a': 'http://www.w3.org/2005/Atom'}
entry = root.find('a:entry', ns)
print('Title:', entry.find('a:title', ns).text.strip())
print('Authors:', ', '.join(a.find('a:name', ns).text for a in entry.findall('a:author', ns)))
print('Abstract:', entry.find('a:summary', ns).text.strip())
print('Published:', entry.find('a:published', ns).text[:10])
for link in entry.findall('a:link', ns):
    if link.get('title') == 'pdf':
        print('PDF:', link.get('href'))
"
```

### From HTML (better than PDF for extraction)
```bash
# arxiv HTML version (when available)
curl -sL "https://arxiv.org/html/2401.12345v1" -o paper.html
```

Use `web_fetch` tool for best results:
```
web_fetch url=https://arxiv.org/abs/2401.12345   # abstract page
web_fetch url=https://arxiv.org/html/2401.12345  # full HTML (if available)
```

## Analysis Template

When reading a paper, extract and organize into this structure:

### 速读模板 (2-minute summary)
```markdown
## [Paper Title] (arxiv ID)
**一句话总结：** [用一句话说清楚这篇论文做了什么]

### 核心贡献
1. [贡献1]
2. [贡献2]
3. [贡献3]

### 方法要点
- **输入：** [模型接收什么输入]
- **架构：** [核心模块和创新点]
- **输出：** [模型输出什么]
- **训练策略：** [关键训练细节]

### 关键结果
| Benchmark | Metric | Score | vs SOTA |
|-----------|--------|-------|---------|
| ... | ... | ... | ... |

### 局限性 & 未来方向
- [局限1]
- [局限2]

### 和我的工作的关联
- [相关性分析：这篇论文对 VLA/自动驾驶的启发]
```

### 深度分析模板 (10-minute deep dive)
Add these sections to the above:
```markdown
### 技术细节
- **Loss Function：** [损失函数设计]
- **数据集：** [用了什么数据，规模]
- **计算资源：** [训练成本]
- **消融实验：** [关键消融结论]

### 代码 & 复现
- **代码：** [GitHub链接]
- **复现难度：** [容易/中等/困难]
- **关键依赖：** [需要什么特殊环境]

### 个人评价
- **创新性：** ⭐⭐⭐⭐☆
- **实用性：** ⭐⭐⭐☆☆
- **写作质量：** ⭐⭐⭐⭐☆
- **推荐阅读：** [值得精读 / 看摘要即可 / 必读]
```

## Search Recent Papers

### arxiv API search
```bash
# Search by keyword
curl -s "http://export.arxiv.org/api/query?search_query=all:VLA+autonomous+driving&sortBy=submittedDate&sortOrder=descending&max_results=10"

# Search specific categories
# cs.CV (Computer Vision), cs.RO (Robotics), cs.AI, cs.LG (Machine Learning)
curl -s "http://export.arxiv.org/api/query?search_query=cat:cs.CV+AND+all:vision+language+action&sortBy=submittedDate&sortOrder=descending&max_results=10"
```

### Semantic Scholar API (better search)
```bash
# Search papers
curl -s "https://api.semanticscholar.org/graph/v1/paper/search?query=vision+language+action+driving&limit=10&fields=title,year,citationCount,authors,abstract,externalIds"

# Get paper details + citations
curl -s "https://api.semanticscholar.org/graph/v1/paper/arxiv:2401.12345?fields=title,abstract,citations.title,references.title"
```

### Papers With Code (trending)
```bash
curl -s "https://paperswithcode.com/api/v1/papers/?ordering=-proceeding&page=1" | python3 -m json.tool | head -50
```

## Key VLA / Autonomous Driving Papers (Reference)

Essential reading list:
- **RT-2** (2023) — Robotic Transformer with vision-language-action
- **DriveVLM** (2024) — Vision-Language Models for autonomous driving
- **UniAD** (2023) — Unified autonomous driving framework
- **VAD** (2023) — Vectorized scene representation for planning
- **GenAD** (2024) — Generative planning for end-to-end driving
- **Senna** (2024) — Large language model for driving scenarios
- **DriveLM** (2023) — Driving with graph VQA

## Output Formats

When summarizing, consider the audience:
- **Quick ping** → 1-2 sentence + key insight
- **Discord message** → 速读模板 (bullet points, no tables)
- **Detailed report** → 深度分析模板 + Mermaid architecture diagram
- **Comparison** → Side-by-side table of methods/results
