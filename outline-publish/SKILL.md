# Outline 文档发布 Skill

发布文档到 Outline 知识库，包含图表自动绘制（D2）和附件上传。

**触发关键词：** 写到 Outline, 发到 Outline, 更新到 Outline, 推送到 Outline, Outline 文档, 知识库文档, outline, 发布文档

**适用场景：**
- 将内容发布到 Outline 知识库
- 创建/更新 Outline 文档
- 生成带图表的技术文档并推送到 Outline
- 汇报材料、技术方案等需要归档到知识库

---

## 配置

```
Outline API: http://localhost:3002/api  ← jason PC (100.115.48.124) 上运行
Token: ol_api_sVN9XTGHbwwo6buMezXc4retJzgPhF2ZGOrnjy
公网访问: http://64.186.229.68:51822
SSH: ssh -i ~/.ssh/id_ed25519 jason@100.115.48.124
D2 二进制: ~/.local/bin/d2 (v0.7.1)  ← 本机执行渲染，SVG 传到 jason
临时目录: /tmp/d2-outline/
```

> **重要**：Outline 运行在 jason PC（100.115.48.124）上，API 只能从 jason 本机访问（localhost:3002）。
> 工作流：本机写 D2 → 本机渲染 SVG → scp 到 jason → jason 上执行 Python 脚本发布。

## Collections 清单

| Collection | ID | 用途 |
|------------|---|------|
| 🔥 GitHub 热门项目 | `c0cfb043-7a19-477f-9d6f-7b78ed27e225` | GitHub 趋势 |
| 🛠️ Skill Set | `d995b154-8887-4048-9c9b-849ec25f38a2` | 工具文档、技术方案 |
| 📋 任务看板 | `76191e1c-...` | 任务追踪 |
| 💰 商业变现 | `fb9646ab-...` | 商业相关 |
| 📚 学习笔记 | `72f78ce2-...` | 学习计划、读书笔记 |

**选择规则：**
- 技术文档/工具文档 → 🛠️ Skill Set
- 学习相关 → 📚 学习笔记
- 汇报/总结 → 🛠️ Skill Set
- 用户指定时按用户要求

---

## 标准工作流

### Step 1: 确定目标

- 确认 Collection（参考上表）
- 确认是创建新文档还是更新已有文档
- 如果更新：先用 `documents.search` 或 `documents.list` 找到文档 ID

### Step 2: 编写文档内容

使用 Markdown 格式编写，注意：
- Outline 支持完整 Markdown（表格、代码块、列表、引用）
- JSON 中换行用 `\n`
- 推荐使用 Python `json.dumps()` 处理内容转义

### Step 3: 如果需要图表 → 必须使用 D2

**⚠️ 这是强制要求（来自 CLAUDE.md）：Outline 文档中的图表必须用 D2 绘制，禁止 ASCII 艺术图。**

#### 3a: 编写 D2 源文件

```bash
mkdir -p /tmp/d2-outline
```

将 D2 代码写入 `/tmp/d2-outline/<name>.d2`

**D2 语法速查：**

```d2
direction: down  # down | right | left | up

# 节点
node: {
  label: "显示文字\n可换行"
  shape: rectangle  # rectangle|oval|diamond|hexagon|cylinder|step|queue|person|callout
  style: { fill: "#e8eaf6"; stroke: "#3F51B5"; font-size: 14; bold: true }
}

# 分组
group: {
  label: "分组标题"
  style: { fill: "#f3e5f5"; stroke: "#9C27B0"; border-radius: 12 }
  child_a: "子节点"
  child_b: "子节点"
  child_a -> child_b
}

# 连线
a -> b: "标签" {
  style: { stroke: "#FF9800"; stroke-dash: 5 }
}

# Markdown 内容（注意：不能包含表格，| 会冲突）
note: {
  label: |md
    **加粗**
    - 列表项
  |
  shape: callout
}

# 底部说明文字
footer: {
  label: "说明文字"
  near: bottom-center
  shape: text
  style: { font-size: 16; bold: true; font-color: "#333" }
}
```

**标准配色：**

| 用途 | fill | stroke |
|------|------|--------|
| 用户/输入 | `#e3f2fd` | `#1565c0` |
| AI/工具 | `#fff3e0` | `#e65100` |
| 处理步骤 | `#f3e5f5` | `#7b1fa2` |
| 子步骤 | `#e8eaf6` | `#3F51B5` |
| 审核/网关 | `#e0f2f1` | `#009688` |
| CI/部署 | `#fce4ec` | `#c62828` |
| 完成/成功 | `#e8f5e9` | `#2e7d32` |
| 警告/约束 | `#fff8e1` | `#f9a825` |

#### 3b: 渲染 SVG

```bash
~/.local/bin/d2 --theme 0 --layout dagre --pad 40 /tmp/d2-outline/<name>.d2 /tmp/d2-outline/<name>.svg
```

`--sketch` 可选（手绘风格），默认不加。

#### 3b-2: 固定 SVG 宽度为 750px

**⚠️ 必须在上传前执行：将 SVG 宽度固定为 750px，高度按比例缩放。**

**注意：D2 生成嵌套 SVG（外层无 width/height + 内层有 width/height）。只能修改外层，内层保持原始尺寸！**

```python
import re

def fix_d2_svg_width(svg_path, target_width=750):
    """在外层 <svg> 添加 width/height，内层保持原尺寸不动。"""
    with open(svg_path, "r") as f:
        content = f.read()
    # D2 外层 SVG: <svg ... viewBox="0 0 W H"> (无 width/height)
    # D2 内层 SVG: <svg class="d2-... d2-svg" width="W" height="H" viewBox="...">
    m = re.search(r'viewBox="0 0 (\d+) (\d+)"', content)
    if not m:
        return
    orig_w, orig_h = int(m.group(1)), int(m.group(2))
    new_h = int(orig_h * target_width / orig_w)
    # 只替换第一个 viewBox（外层 SVG），添加 width/height
    old = f'viewBox="0 0 {orig_w} {orig_h}"'
    new = f'width="{target_width}" height="{new_h}" viewBox="0 0 {orig_w} {orig_h}"'
    content = content.replace(old, new, 1)
    with open(svg_path, "w") as f:
        f.write(content)
```

#### 3c: 上传 SVG 到 Outline

```python
import os, requests

API = "http://localhost:3002/api"
TOKEN = "ol_api_sVN9XTGHbwwo6buMezXc4retJzgPhF2ZGOrnjy"
HEADERS = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}

def upload_svg(svg_path, doc_id):
    """上传 SVG 到 Outline，返回 Markdown 图片语法"""
    name = os.path.basename(svg_path)
    fsize = os.path.getsize(svg_path)

    # 创建附件
    r = requests.post(f"{API}/attachments.create", headers=HEADERS, json={
        "name": name, "size": fsize,
        "contentType": "image/svg+xml", "documentId": doc_id,
    }, timeout=10)
    data = r.json()["data"]
    attach_id = data["attachment"]["id"]
    key = data["form"]["key"]

    # 上传文件
    with open(svg_path, "rb") as f:
        requests.post(f"{API}/files.create",
            headers={"Authorization": f"Bearer {TOKEN}"},
            data={"Cache-Control": "max-age=31557600", "Content-Type": "image/svg+xml",
                  "key": key, "acl": "private"},
            files={"file": (name, f, "image/svg+xml")}, timeout=15)

    return f"![{name}](/api/attachments.redirect?id={attach_id})"
```

#### 3d: 在文档 Markdown 中嵌入

```markdown
![图表描述](/api/attachments.redirect?id=<attach_id>)
```

### Step 4: 发布/更新文档

#### 创建新文档

```python
import json, requests

API = "http://localhost:3002/api"
TOKEN = "ol_api_sVN9XTGHbwwo6buMezXc4retJzgPhF2ZGOrnjy"
HEADERS = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}

content = json.dumps("# 标题\n\n正文...")  # 处理转义

r = requests.post(f"{API}/documents.create", headers=HEADERS, json={
    "collectionId": "<collection_id>",
    "title": "文档标题",
    "text": "Markdown 内容",
    "publish": True,
}, timeout=15)

doc = r.json()["data"]
doc_id = doc["id"]
doc_url = doc["url"]
public_url = f"http://64.186.229.68:51822{doc_url}"
print(f"文档已发布: {public_url}")
```

#### 更新已有文档

```python
r = requests.post(f"{API}/documents.update", headers=HEADERS, json={
    "id": "<doc_id>",
    "title": "新标题",  # 可选
    "text": "新 Markdown 内容",
}, timeout=15)
```

#### 搜索文档

```python
r = requests.post(f"{API}/documents.search", headers=HEADERS, json={
    "query": "搜索关键词",
}, timeout=10)
docs = r.json()["data"]
```

#### 列出 Collection 下的文档

```python
r = requests.post(f"{API}/documents.list", headers=HEADERS, json={
    "collectionId": "<collection_id>",
}, timeout=10)
```

### Step 5: 返回结果

完成后必须输出：
- 文档公网链接: `http://64.186.229.68:51822/doc/xxx`
- 操作类型（创建/更新）
- 包含的图表数量

---

## 完整示例：创建带图表的文档

```python
"""完整流程：写 D2 → 渲染 → 创建文档 → 上传图表 → 更新文档嵌入图表"""
import os, json, subprocess, requests

API = "http://localhost:3002/api"
TOKEN = "ol_api_sVN9XTGHbwwo6buMezXc4retJzgPhF2ZGOrnjy"
HEADERS = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}
D2 = os.path.expanduser("~/.local/bin/d2")

# 1. 先创建文档（拿到 doc_id 才能上传附件）
r = requests.post(f"{API}/documents.create", headers=HEADERS, json={
    "collectionId": "d995b154-8887-4048-9c9b-849ec25f38a2",
    "title": "示例文档",
    "text": "# 占位\n\n图表加载中...",
    "publish": True,
}, timeout=15)
doc_id = r.json()["data"]["id"]
doc_url = r.json()["data"]["url"]

# 2. 渲染 D2 → SVG
os.makedirs("/tmp/d2-outline", exist_ok=True)
# (此处假设已将 .d2 文件写入 /tmp/d2-outline/flow.d2)
subprocess.run([D2, "--theme", "0", "--layout", "dagre", "--pad", "40",
    "/tmp/d2-outline/flow.d2", "/tmp/d2-outline/flow.svg"], check=True)

# 3. 上传 SVG
fsize = os.path.getsize("/tmp/d2-outline/flow.svg")
r = requests.post(f"{API}/attachments.create", headers=HEADERS, json={
    "name": "flow.svg", "size": fsize,
    "contentType": "image/svg+xml", "documentId": doc_id,
}, timeout=10)
attach_id = r.json()["data"]["attachment"]["id"]
key = r.json()["data"]["form"]["key"]

with open("/tmp/d2-outline/flow.svg", "rb") as f:
    requests.post(f"{API}/files.create",
        headers={"Authorization": f"Bearer {TOKEN}"},
        data={"Cache-Control": "max-age=31557600", "Content-Type": "image/svg+xml",
              "key": key, "acl": "private"},
        files={"file": ("flow.svg", f, "image/svg+xml")}, timeout=15)

img_md = f"![流程图](/api/attachments.redirect?id={attach_id})"

# 4. 更新文档嵌入图表
final_content = f"# 示例文档\n\n## 架构图\n\n{img_md}\n\n## 正文\n\n..."
requests.post(f"{API}/documents.update", headers=HEADERS, json={
    "id": doc_id, "text": final_content,
}, timeout=15)

print(f"http://64.186.229.68:51822{doc_url}")
```

---

## 注意事项

1. **图表必须用 D2**（CLAUDE.md 强制规范），禁止 ASCII 艺术图
2. **附件上传是两步操作**: `attachments.create`（拿 key）→ `files.create`（传文件）
3. **SVG 宽度必须固定为 750px**: 渲染后、上传前用 `fix_svg_width()` 处理，高度按比例缩放
4. **文档先创建再上传图**: 因为附件需要 `documentId`
5. **公网链接**: 给用户的链接用 `http://64.186.229.68:51822`，API 用 `http://localhost:3002` (jason PC 本机)
6. **Mermaid**: 仅在用户明确要求"内嵌渲染"时使用，默认用 D2
