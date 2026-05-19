# DLP QC Server Development Skill

## 概述

**DLP PB QC 自助服务系统**：在 88 服务器上运行的 aiohttp Web 服务，自动化完成 DLP 真值数据的 PB 文件质量对比（生产调度 → 状态监控 → PB 下载 → 对比分析 → HTML 报告生成 → BEV 可视化）。

**所有代码操作都在 88 服务器上进行，通过 SSH 远程操作。**

**适用场景：**
- QC Server 功能开发（新增路由、修改对比逻辑、报告样式等）
- 调度平台集成（提交生产、监控状态）
- PB 文件下载与对比逻辑修改
- MetaCanvas BEV 可视化集成
- Baseline 基准管理
- 数据集管理
- 报告模板修改

**触发关键词：** QC, qc, pb_qc, 质量对比, 报告, baseline, 基准, 数据集, MetaCanvas, BEV, 88服务器, qc server

---

## 环境信息

### QC Server (88)

| 属性 | 值 |
|------|---|
| SSH 连接 | `ssh -p 2222 root@172.31.8.88` |
| Web 地址 | `http://172.31.8.88:8080/qc/` |
| 代码根目录 | `/data/dlp-data-factory/` |
| QC 核心代码 | `/data/dlp-data-factory/dumping/tools/pb_qc/` |
| Server 代码 | `/data/dlp-data-factory/dumping/tools/pb_qc/server/` |
| Python venv | `/data/dlp-data-factory/.venv` → symlink `/data/metacanvas/.venv` |
| MetaCanvas venv | `/data/metacanvas/.venv` (BEV 渲染专用) |
| 管理后台密码 | `jason_superman` |

### 数据目录

| 目录 | 用途 |
|------|------|
| `/data/qc_tasks/` | 任务 JSON 持久化（`task_*.json`）|
| `/data/pb_qc_reports/` | QC 报告输出（HTML + JSON）|
| `/data/qc_data/` | PB 文件本地缓存（`one_frame_all_data_*`）|
| `/data/qc_datasets/` | 评测数据集（meta.json 列表 txt 文件）|

### 服务管理

```bash
# 启动（tmux session: qc）
tmux kill-session -t qc 2>/dev/null
tmux new-session -d -s qc 'cd /data/dlp-data-factory && .venv/bin/python -m dumping.tools.pb_qc.server > /tmp/qc_server.log 2>&1'

# 查看日志
tail -f /tmp/qc_server.log

# 查看状态
tmux ls
ps aux | grep pb_qc
```

**重要：修改 `/data/qc_tasks/` 下的 JSON 后必须重启服务，因为 `_tasks_cache` 是内存缓存。**

---

## 代码架构

### Server 层（`server/`）— aiohttp Web 服务

| 文件 | 职责 |
|------|------|
| `app.py` | 应用入口，注册路由，启动 TaskMonitor/BatchMonitor |
| `config.py` | 配置常量（端口、目录路径、Bokeh 代理地址）|
| `models.py` | 数据模型 `QCTask`, `QCComparison`, `save_task`, `list_tasks` |
| `scheduler_client.py` | 调度平台 API 客户端（提交 job、查状态、停止 job）|
| `meta_parser.py` | 读取 meta.json（AOSS boto3）、`normalize_s3_path` |
| `task_monitor.py` | **核心**：后台协程，轮询 scheduler + tosutil 验证 PB 存在 → 触发 QC |
| `task_routes.py` | 单任务路由（创建/列表/详情/状态 API）|
| `task_report.py` | 任务级 HTML 汇总报告 |
| `batch_routes.py` | 批量任务路由（Phase 3）|
| `batch_monitor.py` | 批量任务后台监控 |
| `batch_report.py` | 批量任务 6-tab HTML 汇总报告 |
| `qc_routes.py` | QC 基础路由（首页、手动提交、静态文件）|
| `bokeh_proxy.py` | MetaCanvas Bokeh 反向代理 |
| `job_manager.py` | Job 状态管理辅助 |
| `baseline_config.json` | 基准配置 + 数据集 + baseline_pool |

### QC 核心层（`pb_qc/`）— PB 对比引擎

| 文件 | 职责 |
|------|------|
| `__main__.py` | CLI 入口 `python -m dumping.tools.pb_qc` |
| `runner.py` | 顶层运行器，协调 scan → index → compare → report |
| `scanner.py` | PB 文件扫描，提取 DLPRawData 指标 |
| `indexer.py` | 构建时间窗口索引 |
| `compare.py` | 窗口级语义对比 |
| `rules.py` | 规则评估（pass/fail/warn 阈值）|
| `sampler.py` | 采样帧选择 |
| `report.py` | JSON 报告生成 |
| `report_html.py` | HTML 报告生成（ECharts 5 图表 + MetaCanvas 集成）|
| `render_comparison.py` | MetaCanvas BEV 对比渲染（需用 metacanvas venv）|
| `fetch_baseline.py` | Baseline 路径解析 |
| `config.py` | QC 核心配置 |

### 存储与下载

| 组件 | 用途 |
|------|------|
| `tosutil` | TOS 下载 PB 文件，二进制位于 `dumping/download_tools/volc_tools/tosutil` |
| `tosutil_download.py` | tosutil 封装脚本，按桶名自动匹配 AK/SK |
| `tos_buckets_config.json` | 各桶的 AK/SK/Endpoint 配置 |
| AOSS (boto3) | 仅用于读取 meta.json（`hs-temp-parser` 桶只在 AOSS 上）|
| `common/storage.py` | StorageClient，提供 `_aoss_cfg()` 获取 AOSS 凭证 |

---

## 关键流程

### 任务生命周期

```
preparing → producing → comparing → completed/failed
```

1. **preparing**: 读取原始 meta.json，复制到工作区，解析 data_annotation/data_source
2. **producing**: 提交 scheduler（gt_types + meta_paths），轮询状态
3. **PB 验证**: scheduler 报 status≥2 后，用 `tosutil ls` 检查 annotation 路径下 PB 是否存在
4. **comparing**: 下载 train PB + baseline PB，运行 QC 对比，生成报告
5. **completed/failed**: 汇总结果，生成 summary 报告

### Scheduler 状态码

| 状态 | 含义 | QC 行为 |
|------|------|---------|
| 0 | pending | 继续等待 |
| 1 | running | 继续等待 |
| 2 | success | 检查 PB 文件存在 → 开始 QC |
| 3 | failed | 检查 PB 文件：有则 QC，无则标记 error |

### GT 类型

| gt_type | 名称 | 说明 |
|---------|------|------|
| 46 | DLP-FACTORY | 标准工厂模式 |
| 516 | DLP-SENSE-REPLAYER-NAVIGATION | 带导航 Replayer |
| 517 | DLP-SENSE-REPLAYER-NO-NAVIGATION | 无导航 Replayer |
| 522 | DLP-FACTORY-PB-QC | 工厂 PB QC 专用 |

### PB 路径结构

```
{annotation_path}/
  ├── gt_labels/                      # 基准（prod baseline）
  │   └── prod_dumping_version_3/
  │       └── one_frame_all_data/     # ← baseline PB
  │           ├── {timestamp}.pb
  │           └── {timestamp}.pb.gz
  ├── gt_labels_task_{id}/            # 生产输出（待测）
  │   └── beta_dumping_version_3/
  │       └── one_frame_all_data/     # ← train PB
  └── prod_reruning_version_1/        # rerun 输出
```

### Scheduler API

```
测试环境: http://10.119.129.13:31082
生产环境: http://10.119.129.13:31080

POST /v1/jobs                          # 提交 job
GET  /v1/jobs/{source_type}/{id}/status # 查状态
POST /v1/jobs/{source_type}/{id}/stop  # 停止
```

**Priority**: 默认 5（最高优先级），可抢占资源。在 `scheduler_client.py` 中配置。

---

## 开发模式

### 远程编辑流程

```bash
# 1. 读取文件
ssh -p 2222 root@172.31.8.88 "cat /data/dlp-data-factory/dumping/tools/pb_qc/server/xxx.py"

# 2. 本地修改后上传
scp -P 2222 /tmp/xxx.py root@172.31.8.88:/data/dlp-data-factory/dumping/tools/pb_qc/server/xxx.py

# 3. 语法检查
ssh -p 2222 root@172.31.8.88 "/data/dlp-data-factory/.venv/bin/python -c 'import py_compile; py_compile.compile(\"/data/dlp-data-factory/dumping/tools/pb_qc/server/xxx.py\", doraise=True)'"

# 4. 重启服务
ssh -p 2222 root@172.31.8.88 "tmux kill-session -t qc; sleep 1; tmux new-session -d -s qc 'cd /data/dlp-data-factory && .venv/bin/python -m dumping.tools.pb_qc.server > /tmp/qc_server.log 2>&1'"

# 5. 查看日志验证
ssh -p 2222 root@172.31.8.88 "tail -20 /tmp/qc_server.log"
```

### 小修改可用 sed

```bash
ssh -p 2222 root@172.31.8.88 "sed -i 's/OLD/NEW/' /data/dlp-data-factory/dumping/tools/pb_qc/server/xxx.py"
```

### MetaCanvas 渲染（需 metacanvas venv）

```bash
ssh -p 2222 root@172.31.8.88 "cd /data/dlp-data-factory && /data/metacanvas/.venv/bin/python dumping/tools/pb_qc/render_comparison.py <report_json> <current_dir> <baseline_dir> <output_dir> <top_n>"
```

### 测试 API

```bash
# 通过 180 跳板访问（本机 68 无法直连 88:22，但 HTTP 8080 可通）
curl http://172.31.8.88:8080/qc/tasks/{task_id}/status

# 创建任务
curl -X POST http://172.31.8.88:8080/qc/tasks/create \
  -d "gt_type=516" -d "baseline_config=prod_v3_MDC" \
  --data-urlencode "meta_paths=s3://..."
```

---

## 注意事项

1. **SSH 端口**: 88 服务器用 `ssh -p 2222`，不是默认 22
2. **PB 下载只用 tosutil**: 不要用 AOSS 下载 PB 文件，AOSS 仅用于读 meta.json
3. **内存缓存**: 修改 task JSON 文件后必须重启服务才能生效（`_tasks_cache`）
4. **tosutil ls 陷阱**: `-limit 1` 会返回 0 字节目录标记，检查 PB 需 `-limit 5` 且匹配 `.pb.gz` 或 `.pb `（带空格）
5. **时间戳容差**: beta 与 prod dumping 版本的 PB 时间戳有 ~50ms 偏差，MetaCanvas 渲染用 200ms 容差匹配
6. **备份**: 修改代码前先备份 `cp xxx.py xxx.py.bak.$(date +%Y%m%d_%H%M%S)`
7. **report_html.py** 的 `write_html_report` 有自动扫描 `metacanvas/` 目录的逻辑，渲染后重新调用即可更新 HTML

---

## 常用配置文件

### baseline_config.json

```json
{
  "baselines": {
    "prod_v3_MDC": {
      "description": "MDC 带导航 prod_dumping_version_3",
      "pb_path": "tos://vd-dlp-data-new/prod_gt_data/prod_dumping_version_3/one_frame_all_data/"
    }
  },
  "default_baseline": "prod_v3_MDC",
  "datasets": {
    "带导航+MDC+J6": {"file": "/data/qc_datasets/带导航+MDC+J6.txt"},
    "无导航+MDC+J6": {"file": "/data/qc_datasets/无导航+MDC+J6.txt"}
  },
  "baseline_pool": {
    "{data_source}|{gt_type}": {
      "path": "s3://...one_frame_all_data/",
      "description": "..."
    }
  }
}
```

### tos_buckets_config.json

桶级 AK/SK 配置，位于 `dumping/download_tools/volc_tools/tos_buckets_config.json`。`tosutil_download.py` 自动根据桶名加载。
