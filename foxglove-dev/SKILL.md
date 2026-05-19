# Foxglove DLP 可视化开发 Skill

## 概述

**MetaCanvas Foxglove 可视化后端**：基于 Foxglove Studio 的 DLP 自动驾驶数据可视化服务。支持 BEV 俯视图（7 channel 独立 toggle）、7 路相机、播放控制、多用户并发。

**适用场景：**
- 增加/删除/修改 BEV 上的信号显示（车道线、障碍物、轨迹等）
- 修改渲染样式（颜色、填充、线宽、透明度）
- 添加新的 channel 或 topic
- 前端扩展面板开发（TypeScript/React）
- 性能优化（MCAP、播放帧率、下载速度）
- 多会话/部署相关问题
- 调试渲染异常
- **挖掘（Mining）数据可视化**：段标签、帧标签、时间轴、7v 相机图片

**触发关键词：** foxglove, BEV, 可视化, visualization, scene, channel, topic, 播放, play, MCAP, 渲染, mining, 挖掘, 段标签, timeline

---

## 环境信息

### ★ 主开发机（日常开发、调试、部署都在这台）

| 属性 | 值 |
|------|---|
| SSH | **`ssh -p 2222 root@172.31.7.130`** |
| 角色 | **主开发机 + 生产服务器**（ml.g3a: 32vCPU / 128GiB） |
| 代码根目录 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/jviz/` |
| Git 仓库 | `https://gitlab.senseauto.com/wangjie8/jviz` (main 分支) |
| Python venv | `.venv_deploy/`（symlink → jviz/.venv_deploy，Python 3.12） |
| 启动脚本 | `bash run_deploy.sh`（Foxglove + Proxy + CPU keepalive，生产配置已内置） |
| 配置管理 | `src/foxglove/standalone_config.py`（路径通过环境变量覆盖，生产默认值在 run_deploy.sh 中） |
| Foxglove 服务 | `http://172.31.7.130:8080` |
| 前端扩展默认连接 | `http://172.31.7.130:8080` |
| Git 分支 | `main`（jviz 仓库） |
| 旧仓库 | `jiajiayao/jviz` 分支 `vla_clips_visual`（已迁移，不再使用） |
| ⚠️ 注意 | 云端机器，低 CPU 负载会被回收，run_deploy.sh 含 keepalive |

### 备用开发机（DLP 代码编译、proto 开发等）

| 属性 | 值 |
|------|---|
| SSH | `ssh -p 2222 root@172.31.15.180` |
| Python venv | `.venv/`（Python 3.12） |
| Foxglove 服务 | `http://172.31.15.180:8080`（备用） |
| 说明 | 也挂载了同一个 VEPFS，代码共享，可作为备份 |

### 共享存储（VEPFS）

两台机器都挂载了同一个 VEPFS，代码和数据共享：
- 代码：`/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/jviz/`
- 缓存：`/iag_ad_vepfs_volc/iag_ad_vepfs_volc/tmp_vla_clips_visual/foxglove/`
  - `mcap_cache/` — MCAP 预转换文件
  - `from_tos_pb/` — TOS pb 目录下载缓存
  - `from_clip_pb/` — clip.pb 解析后的帧数据

### 前端扩展（两个独立面板）

**DLP Data Source Panel（DLP 数据加载面板）**

| 属性 | 值 |
|------|---|
| 源码 | `foxglove-extension/src/DataSourcePanel.tsx` |
| 构建 | `cd foxglove-extension && npm run build && npm run package` |
| 产出 | `jviz.dlp-visual-control-{version}.foxe` |
| 注意 | 打包前必须存在 `README.md` 和 `CHANGELOG.md` |

**Mining Visualizer Panel（挖掘可视化面板）**

| 属性 | 值 |
|------|---|
| 源码 | `foxglove-mining-extension/src/MiningPanel.tsx` |
| 构建 | `cd foxglove-mining-extension && npm run build && npm run package` |
| 产出 | `jviz.dlp-mining-visualizer-{version}.foxe` |
| 当前版本 | 0.5.0 |
| Node.js | 130 和 180 都已升级到 Node v20，两台均可构建 |
| 发布目录 | `~/foxglove-release/`（本机，非服务器） |
| 版本规则 | **每次修改必须升版本号**（package.json version 字段） |

**VLA Eval Panel（VLA 评估可视化面板）**

| 属性 | 值 |
|------|---|
| 源码 | `foxglove-vla-eval-extension/src/VLAEvalPanel.tsx` |
| 构建 | `cd foxglove-vla-eval-extension && npx foxglove-extension build && npx foxglove-extension package` |
| 产出 | `jviz.vla-eval-panel-{version}.foxe` |
| 当前版本 | 1.2.0 |
| 发布目录 | `~/foxglove-release/`（本机，非服务器） |
| 功能 | eval JSON batch 加载、Auto Play（后端 `/api/play`）、7V toggle、ADE 时间轴 |
| 播放机制 | **必须走后端 `/api/play` + `/api/pause`**（WS loop 10fps），禁止前端 setInterval 轮询 |

### Eval Batch API

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/eval_batch/start` | 启动 batch MCAP 构建（磁盘缓存，重复调用 cache hit） |
| GET | `/api/eval_batch/status` | batch 状态（preparing/converting/ready） |
| POST | `/api/eval_batch/seek_sample` | 跳转到指定 sample（切换到 batch MCAP reader） |

### Eval Batch 数据流

```
eval JSON (sample_refs[]) → /api/eval_batch/start
  → 下载各 clip + eval.pb → 合并为单个 batch MCAP
  → 缓存到 eval_batch_mcap_cache/eval_batch_{hash}.mcap
  → seek_sample 切换 session 的 _mcap_reader 到 batch MCAP
  → /api/play → WS loop 10fps 连续播放
```

---

## 核心架构

```
浏览器 / Foxglove Desktop
  │
  ├── ws://ip:8080/foxglove-ws          (WS: BEV + camera + log)
  └── http://ip:8080/api/*              (HTTP: load/seek/play/pause)
        │
        ▼
  proxy_server.py (:8080)                反向代理（X-Real-IP + WS path IP 透传）
        │
        ├─► ws_server.py (:8765)         WebSocket 服务器（按 IP 路由，多 session 隔离）
        └─► http_api.py (:10002)         Flask API（多 session）
              │
              ├─► session_manager.py      会话管理（创建/回收/资源控制）
              ├─► message_builder.py      ★ 信号渲染核心（Entities → SceneUpdate）
              ├─► mcap_pipeline.py        MCAP 预转换（多进程流式）
              └─► app_state.py            会话状态
```

### 关键文件

| 文件 | 职责 | 改动频率 |
|------|------|----------|
| `src/foxglove/message_builder.py` | **最常改**：信号渲染，增删改信号都改这里 | 高 |
| `src/foxglove/dlp/parser.py` | **第二常改**：pb 解析 → Entities，新增字段改这里 | 中 |
| `src/foxglove/schemas.py` | channel 名和 JSON Schema，新增 topic 改这里 | 低 |
| `src/foxglove/http_api.py` | REST API（DLP + Mining），新增接口改这里 | 中 |
| `src/foxglove/ws_server.py` | WS 广播（按 IP 路由多用户隔离） | 低 |
| `src/foxglove/mining_loader.py` | 挖掘数据加载器（date_split/scene_frame/slot） | 中 |
| `foxglove-extension/src/DataSourcePanel.tsx` | DLP 前端面板 UI | 中 |
| `foxglove-mining-extension/src/MiningPanel.tsx` | **Mining 前端面板**（横向布局+timeline+统计） | 高 |
| `proxy_server.py` | 反向代理（X-Real-IP + WS path IP 透传） | 低 |

---

## 信号渲染：增加/删除/修改（最常见的开发任务）

### 数据流

```
dlp.proto 定义字段
    ↓
parser.py: Parser._parse_xxx() 从 pb 提取数据 → Entities.xxx 字段
    ↓
message_builder.py: entities_to_scene_updates() 转为 Foxglove SceneUpdate
    ↓
ws_server.py: _broadcast_frame() 通过 WS 发送到 Foxglove Studio
```

### 实体类型与转换函数对照表

| 实体类型 | Python 类 | 转换函数 | Foxglove 图元 | 用途 |
|----------|-----------|----------|---------------|------|
| 多边形 | `Polygons` | `_build_per_element_polygons()` | LINE_LOOP + 三角面 | 障碍物、crosswalk、gops |
| 多段线 | `MultiLine` | `_build_per_element_lines()` | LINE_STRIP × N | 车道线、轨迹 |
| 单条线 | `Line` | `_line_to_entity()` | LINE_STRIP | 自车轨迹、导航路线 |
| 散点 | `Points` | `_points_to_entity()` | PointsAnnotation | 轨迹点 |
| 文字 | `Texts` | `_texts_to_entity()` | TextPrimitive | 标注文字 |
| 栅格 | `Image` (OCC) | `_occ_to_entity()` | CubePrimitive | OCC 占用栅格 |
| 障碍物(带 hover) | `Polygons` | `_build_agent_entities()` | LINE_LOOP + 三角面 + metadata | agent（点击显示属性） |

### ★ 增加新信号的完整步骤

**示例：增加一个 "prediction_line" 信号**

```python
# ─── Step 1: parser.py — Entities 类增加字段 ───────────────────
class Entities:
    ...
    prediction_line: Line = field(default_factory=Line)  # ← 新增

# ─── Step 2: parser.py — Parser 类增加解析方法 ─────────────────
def _parse_prediction(self):
    pred = self.data.prediction  # 从 protobuf 获取
    self.entities.prediction_line.xs = [p.x for p in pred.points]
    self.entities.prediction_line.ys = [p.y for p in pred.points]
    self.entities.prediction_line.line_color = "cyan"

# ─── Step 3: parser.py — run() 方法中调用 ──────────────────────
def run(self, file_path, ...):
    ...
    self._parse_prediction()  # ← 新增

# ─── Step 4: message_builder.py — 加入渲染 ─────────────────────
# 在 entities_to_scene_updates() 中选择合适的 topic：
_collect("ego", [
    ...,
    _line_to_entity("prediction", entities.prediction_line, timestamp_ns),  # ← 新增
])
```

### 删除信号

直接注释或删除 `_collect()` 中对应的行即可。

### 修改颜色/样式

- **颜色**：在 parser.py 的 `_parse_xxx()` 中设置 `line_color` / `fill_color`
- **透明度**：在 `_collect()` 调用时设置 `alpha` 参数
- **线宽**：在 `_build_per_element_lines()` 或 `_multiline_to_entity()` 中的 `thickness`
- **填充**：`_build_per_element_polygons()` 自动生成 LINE_LOOP 轮廓 + 三角面填充

### 新增独立可 toggle 的 topic

如果新信号需要在 Foxglove 中独立开关（而不是挂在已有 topic 下）：

```python
# 1. schemas.py — 增加 topic 名
SCENE_TOPIC_NAMES = ["ego", "agent", "fusion", "road", "navi", "occ", "misc", "my_topic"]

# 2. message_builder.py — 增加 _collect 调用
_collect("my_topic", [
    _line_to_entity("my_signal", entities.my_signal, timestamp_ns),
])

# ws_server.py 会自动注册新 channel /dlp/scene/my_topic
```

### 信号渲染改动后的生效步骤

```bash
# 1. 清 MCAP 缓存（旧缓存的数据格式不兼容）
rm /iag_ad_vepfs_volc/.../foxglove/mcap_cache/*.mcap

# 2. 清 Python 缓存
find src -name "__pycache__" -exec rm -rf {} +

# 3. 重启服务
# 开发机：
kill $(pgrep -f foxglove_server); sleep 2
cd /iag_ad_vepfs_volc/.../jviz && source .venv/bin/activate
nohup python3 src/jviz/foxglove_server.py > /tmp/foxglove.log 2>&1 &

# 生产服务器：
bash run_deploy.sh

# 4. 在 Foxglove 中重新加载数据
```

---

## 7 个 Scene Topics 当前信号清单

| Topic | 信号 | 渲染方式 |
|-------|------|----------|
| **ego** | ego 多边形、ego_trajectory_tb/db（+point）、ego_ins_traj_tb/db（+point） | polygons + lines + points |
| **agent** | agent_0/1/...（带 hover metadata）、agents_position、agent_traj_0/1/... | per-element polygons + points + lines |
| **fusion** | fusion_agent_0/1/...、fusion_traj_0/1/...、fusion_trajectory_point | per-element polygons + lines + points |
| **road** | laneline_0/1/...、crosswalk_0/1/...、stopline_0/1/...、camera_stopline_0/1/...、centerline_0/1/... | per-element lines + polygons |
| **navi** | navi_route、ego_routing、navi_topo_laneline_0/1/... | lines + per-element lines |
| **occ** | CubePrimitive 实心方块（可配精度 1x/2x/4x） | cubes |
| **misc** | gops_0/1/...、distance_action_bg_0/1/...、action_expert_predictions/gt | per-element polygons + lines |

---

## API 端点

所有 API 支持 `session` 参数。

| 方法 | 路径 | 参数 | 说明 |
|------|------|------|------|
| POST | `/api/load` | `{session, pb_dir, tos_pb_dir, tos_clip_dir}` | 加载数据 |
| GET | `/api/status?session=xxx` | — | 状态/帧数/播放/MCAP 进度 |
| POST | `/api/seek` | `{session, frame}` | 跳帧 |
| POST | `/api/play` | `{session, speed: 1\|2\|5}` | 播放 |
| POST | `/api/pause` | `{session}` | 暂停 |
| POST | `/api/cancel` | `{session}` | 取消加载 |
| POST | `/api/reset` | `{session}` | 重置到初始状态 |
| POST | `/api/settings` | `{session, occ_downsample: 1\|2\|4}` | OCC 精度 |
| GET | `/api/sessions` | — | 列出所有活跃 session |

### Mining API

| 方法 | 路径 | 参数 | 说明 |
|------|------|------|------|
| POST | `/api/mining/load` | `{session, tos_path, mode}` | 加载挖掘数据（single/merge） |
| GET | `/api/mining/status?session=xxx` | — | 状态+当前帧标签+段标签 |
| GET | `/api/mining/timeline?session=xxx` | — | 全部段标签帧范围（时间轴） |
| GET | `/api/mining/labels?session=xxx` | — | 标签列表（merge 模式） |
| POST | `/api/mining/sample` | `{session, label_type, count}` | 按标签抽帧（merge 模式） |

---

## Mining 挖掘可视化

### 概述

独立的 Foxglove 扩展面板（`foxglove-mining-extension`），用于挖掘数据的 BEV + 7v 相机可视化。

### 数据穿透链路

```
用户输入: s3://.../beta_mining_version_1
  │
  ├─ date_split.json → clip_id → prod_dumping_version_3 路径
  │     → one_frame_all_data/{timestamp}.pb  (DLP pb 文件)
  │
  ├─ scene_frame.json → 帧标签 {label: [[clip_id, "ts.pb"], ...]}
  ├─ slot_scene_frames.json → 段标签 {label: [[clip_id, key, start, end], ...]}
  │
  └─ prod_dumping_version_3/data-tag.json → data_link 字段
        → {data_link}/imgs_init_version_0/camera/{cam_name}/{ts}.jpg
        (7v 相机图片，只下载段标签范围内的帧)
```

### 关键文件

| 文件 | 职责 |
|------|------|
| `src/foxglove/mining_loader.py` | 解析挖掘数据：date_split、scene_frame、slot_scene_frames |
| `src/foxglove/http_api.py` | Mining API + `_mining_load_frames` + `_mining_download_camera_images` |
| `src/foxglove/app_state.py` | `_inject_camera_images`（MCAP 帧补充相机数据） |
| `foxglove-mining-extension/src/MiningPanel.tsx` | 前端面板：横向布局 + 时间轴 + 统计图 |

### 数据类

```python
# mining_loader.py
@dataclass
class FrameInfo:
    timestamp_ns: int
    pb_s3_path: str
    local_pb_path: str = ""
    labels: List[str] = field(default_factory=list)       # 帧标签（多标签）
    slot_labels: List[SlotLabel] = field(default_factory=list)  # 段标签
    clip_id: str = ""

@dataclass
class SlotLabel:
    label: str
    start_ts: int   # 段起始时间戳
    end_ts: int     # 段结束时间戳
    key_ts: int     # 关键帧时间戳
```

### 7v 相机图片处理

**路径发现**：`date_split.json` → `prod_dumping_version_3/data-tag.json` → `data_link` → `imgs_init_version_0/camera/`

**时间戳匹配**：pb 和相机图片文件名都是时间戳但不完全一致（差 ~200ms），使用 **S3 prefix 过滤**（时间戳前 10 位 ≈ 1 秒范围）替代全目录列举 + bisect，每次查询 0.01s vs 2s。

**适用场景**：
- **段标签抽段**：只下载 slot label 范围内的帧
- **帧标签抽帧**（merge 模式）：所有抽样帧都下载 7v
- **single 模式**：段标签范围内的帧

**处理流程**：
1. **data-tag.json 查找**：只查抽样帧涉及的 clip（不遍历全部 date_split），32 线程并行，有磁盘缓存
2. **S3 prefix 匹配**：`{cam_dir}/{ts_prefix}` 前缀过滤 → 取最近时间戳（100ms 容差）→ 32 线程并行，100帧×7相机=700 次查询约 4s
3. **图片并行下载**：32 线程
4. **图片压缩**：3840×2160 → 1920×1080，NEAREST resize，JPEG quality=60（~77KB/张）
5. **写入 MCAP**：转换时压缩图片写入 MCAP，播放时直接读（~1.5MB/帧 vs 原 8.7MB）
6. **运行时注入**：MCAP 未就绪时 `_inject_camera_images` 从磁盘读取

**7v 相机分辨率**（不同数据来源不同）：

| 数据来源 | center_fov120/fov30 | 其余 5 相机 |
|---------|---------------------|------------|
| MDC 东风pro | 3840×2160 (16:9) | 3840×2160，rear 1920×1080 |
| 经信委 jxw | 3840×2160 (16:9) | 1920×1200 (8:5) |
| 东风 T3 | 3840×2160 (16:9) | 1920×1280 (3:2) |
| J6M | 1024×512 (2:1) | 1024×512 (2:1) |

### 前端面板功能（MiningPanel.tsx）

- **横向两栏布局**：左栏控制（API/路径/Load/标签信息），右栏播放+统计
- **时间轴**：彩色段标签条 + 滚轮缩放（光标锚点，最大 100x）+ 位置指示线
- **图例点击过滤**：点击标签名 toggle 显示/隐藏对应段标签，`[全部显示]` 重置
- **统计图**：段标签分布（segment count）+ 帧标签分布（frame count）横向柱状图
- **MCAP 进度条**：蓝色进度 "MCAP xx%"，排队时橙色 "MCAP 排队中..."
- **键盘快捷键**：Space/←→/Shift+←→/Home/End

### MCAP 转换资源控制

- **串行转换**：`Semaphore(1)`，同时只有一个 MCAP 在转换，集中 CPU 资源
- **动态 worker**：`_get_available_workers()` 根据 CPU 核数和 load 自动调整
- **取消清理**：转换被取消时删除不完整 MCAP 文件
- **缓存 key**：`pb_dir:mining_tos_path:occ{N}:cam`，不同数据集/精度/有无相机各自独立

### 多用户 WS 隔离

- `_get_session()` 每次 API 请求自动绑定 `client_ip → {session_id, ...}`（一对多，同 IP 可多 session）
- Proxy 把真实 IP 编码到 WS path `ws://backend/?ip=x.x.x.x`，ws_server monkey-patch 提取存到 `connection._real_ip`
- HTTP proxy 添加 `X-Real-IP` header，Flask 读取真实 IP（不是 proxy 的 127.0.0.1）
- WS 广播按 client IP 过滤：`_broadcast_frame(target_clients=...)` 只发给对应 session 的客户端
- Session 过期/驱逐/移除时自动从 `ip_session_map` 清理
- 不同 PC 完全隔离；同 PC 多 session（DLP + Mining）共存不覆盖
- **局限**：同一 IP 多个 Foxglove 窗口用不同 session 时，数据都会发给同一 IP 的所有连接

### Mining 易犯错误

#### 15. Mining 段标签不显示

**症状**：加载完成但时间轴空白
**原因**：timeline 在固定 5s setTimeout 后拉取，数据可能还没加载完
**解决**：已改为在 `fetchStatus` 中检测 `status=ready` 后自动拉取

#### 16. 不同 Mining 数据集 MCAP 互相覆盖

**症状**：换数据集后播放内容错乱
**原因**：所有 mining 的 `pb_dir` 都是 `/from_mining`，MCAP cache key 碰撞
**解决**：cache key 加入 `mining_tos_path` 区分

#### 17. MCAP 转换被取消后 cache hit 残缺文件

**症状**：部分帧播放正常，部分帧无数据
**原因**：取消后不完整 MCAP 仍被保留，metadata 声称完整帧数
**解决**：取消时删除 MCAP 文件，metadata 用实际写入帧数

#### 18. 7v 播放慢（每帧 ~8.7MB）

**症状**：段标签帧播放卡顿
**原因**：原图 3840×2160 通过 WS 发送太大
**解决**：MCAP 转换时压缩到 1920×1080 quality=60（~77KB/张）

---

## ★★★ 服务启动/重启规范（必读）★★★

### 正确做法：使用 run_deploy.sh

```bash
ssh -p 2222 root@172.31.7.130
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/jviz
bash run_deploy.sh
```

`run_deploy.sh` 会自动：
1. 杀掉旧的 foxglove_server.py、proxy_server.py、keepalive 进程
2. 启动 Smart CPU keepalive
3. 启动 Foxglove Server（WS:8765 + API:10002）
4. 启动 Proxy Server（统一入口 :8080）
5. 检查各服务是否启动成功

### 绝对禁止的做法

1. **不要手动 nohup 单独启动 foxglove_server 或 proxy_server** — 容易遗漏服务、端口被占、进程残留
2. **不要用 `pkill -f` 杀进程后立即启动新进程** — pkill 可能杀掉 SSH 连接本身（exit code 255），导致新进程没启动
3. **不要忘记重启 proxy** — proxy 是前端的唯一入口（8080 端口），foxglove_server 重启后如果 proxy 没重启，前端请求到不了后端

### 端口占用排查

如果 run_deploy.sh 报 proxy 启动失败：
```bash
# 检查谁占了 8080 端口
lsof -i :8080 | grep LISTEN
# 强制释放
fuser -k 8080/tcp
# 再重新启动
bash run_deploy.sh
```

### 验证服务正常的方法

```bash
# 1. 检查进程是否都在
ps aux | grep -E 'foxglove_server|proxy_server' | grep -v grep
# 应该看到两个 python3 进程

# 2. 通过 proxy 测试 API（最重要！前端走这条路）
curl -s http://127.0.0.1:8080/api/status | python3 -m json.tool | head -5
# 应该返回 JSON

# 3. 直接测试后端 API（绕过 proxy，仅用于排查）
curl -s http://127.0.0.1:10002/api/status | python3 -m json.tool | head -5
```

---

## 调试指南

### 常用命令

```bash
# 查看活跃 session
curl -s http://172.31.7.130:8080/api/sessions | python3 -m json.tool

# 查看帧解析性能
grep "\[PERF\]" /tmp/foxglove.log | tail -10

# MCAP 转换进度
grep "MCAP convert" /tmp/foxglove.log | tail -5

# 手动测试单帧渲染
cd /iag_ad_vepfs_volc/.../jviz && source .venv/bin/activate
python3 -c "
import sys; sys.path.insert(0, 'src')
from foxglove.dlp.parser import Parser
from foxglove.message_builder import entities_to_scene_updates
p = Parser(use_bitmap=False)
e = p.run('/path/to/frame.pb.gz')
updates = entities_to_scene_updates(e, p.data.timestamp_ns, pb_data=p.data)
for topic, data in updates.items():
    print(f'{topic}: {len(data[\"entities\"])} entities')
"

# 手动测试 MCAP 读取
python3 -c "
import sys; sys.path.insert(0, 'src')
from foxglove.mcap_pipeline import McapFrameReader
r = McapFrameReader('/path/to/xxx.mcap')
print(f'frames={r.total_frames}')
d = r.read_frame(0)
print(list(d.keys()) if d else 'None')
r.close()
"
```

### 从 S3/TOS 下载 pb 文件

项目自带 `S3Client`（内置 AK/SK），用于下载 S3/TOS 上的 pb 文件：

```python
# 在 130 开发机上执行（需要在 jviz 目录下）
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/jviz
.venv_deploy/bin/python3 -c "
import sys; sys.path.insert(0, 'src'); sys.path.insert(0, '.')
from clip_downloader import S3Client

s3 = S3Client()
bucket, key = S3Client.parse_s3_path('s3://vd-dlp-data-new/path/to/file.pb')
client = s3._get_client(bucket)
client.download_file(bucket, key, '/tmp/output.pb')
"
```

**注意**：
- `S3Client` 在 `clip_downloader.py`（项目根目录），不是 `src/` 下
- 支持 `s3://` 和 `tos://` 前缀，自动解析 bucket 和 key
- 内置 AK/SK 和 endpoint，无需额外配置
- 130 上 `aws` CLI 有 SSL 问题、`tosutil` 未配置 AK，都不可用，必须用 `S3Client`

### 解析 action_expert_eval pb

```python
# eval pb 使用独立的 proto（不是 DlpRawData）
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/jviz
.venv_deploy/bin/python3 -c "
import sys; sys.path.insert(0, 'src/common/data/source')
import action_expert_eval_pb2 as eval_pb

sample = eval_pb.SampleEvalResult()
with open('/tmp/eval.pb', 'rb') as f:
    sample.ParseFromString(f.read())

print(f'ade={sample.ade:.4f}, fde={sample.fde:.4f}')
print(f'GT: {len(sample.gt_trajectory)} pts, Pred: {len(sample.predictions)} trajs')
for i, pt in enumerate(sample.gt_trajectory[:5]):
    print(f'  GT[{i}] x={pt.x:.4f}, y={pt.y:.4f}, heading={pt.heading:.4f}')
for j, pred in enumerate(sample.predictions):
    print(f'  Pred[{j}] ade={pred.ade:.4f}, {len(pred.points)} pts')
"
```

**Proto 结构**：
- `SampleEvalResult`：单帧评测结果（gt_trajectory, predictions, ade/fde/min_ade/min_fde, routing_points）
- `ActionExpertEvalResult`：批量评测结果（包含 samples[] 和 sample_refs[]）
- Proto 定义：`src/common/data/source/action_expert_eval_pb2.py`

### 前端调试

```bash
cd foxglove-extension
npm run dev          # watch 模式，修改自动重编译
npm run build        # 构建
npm run package      # 打包 .foxe（需要 README.md + CHANGELOG.md）
```

---

## ★★★ 易犯的错误（必读）★★★

### 1. 改了代码但没清 MCAP 缓存

**症状**：修改了 message_builder.py 但 Foxglove 显示没变化
**原因**：MCAP 缓存了旧格式的数据，seek/play 时直接读缓存，不经过新代码
**解决**：
```bash
rm /iag_ad_vepfs_volc/.../foxglove/mcap_cache/*.mcap
```

### 2. 改了代码但没清 __pycache__

**症状**：重启服务后行为和预期不一致
**原因**：Python 使用了缓存的 .pyc 文件
**解决**：
```bash
find src -name "__pycache__" -exec rm -rf {} +
```

### 3. SSH 通过 heredoc 传 Python 代码时引号嵌套出错

**症状**：`bash: syntax error` 或 Python 代码被 shell 解析
**原因**：SSH + heredoc + Python 三层引号嵌套
**解决**：写成 .py 文件 → scp 到服务器 → ssh 执行。不要在 SSH 命令里内联复杂 Python。

### 4. proxy_server.py 启动时工作目录不对

**症状**：`python3: can't open file 'proxy_server.py'`
**原因**：nohup 启动时 cwd 不是项目根目录
**解决**：用绝对路径 `python3 /full/path/to/proxy_server.py`

### 5. frame_id 不为空导致 BEV 不显示

**症状**：3D 面板空白，底部报 "Missing transform from \<ego\> to frame \<xxx\>"
**原因**：SceneEntity 的 frame_id 设为 "ego" 但没有 TF 变换发布
**解决**：所有 entity 的 `frame_id` 必须是 `""`（空字符串）

### 6. SceneUpdate 没有 deletions 导致旧帧残留

**症状**：切帧后 crosswalk、stopline 等残留在 BEV 上
**原因**：`deletions: []` 且 `lifetime: 0`（永不过期）
**解决**：每个 SceneUpdate 必须包含 `deletions: [{"timestamp": ..., "type": 1}]`（type=1 即 ALL）

### 7. 用 lifetime 替代 deletions 导致闪烁

**症状**：BEV 上的实体一闪一闪
**原因**：lifetime 到期后实体消失，新帧还没到，有空白间隙
**解决**：用 `deletions type=ALL` 替代 lifetime（原子替换，无间隙）

### 8. 5x 播放速度很慢

**症状**：5x 速度下只有 8fps 而不是 50fps
**原因**：每帧广播 16 次 send_message（7 scene + 1 log + 1 raw + 7 camera），camera 太大
**解决**：`_broadcast_frame` 中 `skip_cameras=(speed > 1)` 高速播放跳过相机

### 9. 合并 entity 导致点击选中全部

**症状**：点击一条车道线，所有车道线都被选中
**原因**：所有车道线打包在一个 SceneEntity 里
**解决**：用 `_build_per_element_lines()` / `_build_per_element_polygons()` 拆成独立 entity

### 10. MCAP writer.add_metadata 参数名错误

**症状**：`Writer.add_metadata() got an unexpected keyword argument 'metadata'`
**原因**：mcap 1.3.1 的参数名是 `data` 不是 `metadata`
**解决**：`writer.add_metadata(name="...", data={...})`

### 11. MCAP iter_messages 的 end_time 是 exclusive

**症状**：`read_frame()` 返回 None
**原因**：`iter_messages(start_time=t, end_time=t)` 返回空（end_time 不包含）
**解决**：`end_time=target_time + 1`

### 12. Event loop is closed

**症状**：`RuntimeError: Event loop is closed`
**原因**：旧 session 持有已关闭的 asyncio loop 引用
**解决**：`notify_fn` 中检查 `_loop.is_running()` 并 `try/except RuntimeError`

### 13. 前端 Load 报 "请填写 pb 目录路径" 但已填了 clip 路径

**症状**：TOS clip 框有值但点 Load 弹窗报错
**原因**：前端验证只检查 `pbDir && tosPbDir`，没检查 `tosClipDir`
**解决**：`if (!pbDir && !tosPbDir && !tosClipDir)` 三个都检查

### 14. 手动 nohup 启动导致 proxy 缺失或端口被占

**症状**：前端加载请求无响应，后端日志无 load 记录
**原因**：手动 `nohup python3 foxglove_server.py &` 启动时忘了启动 proxy，或旧 proxy 没杀干净占着 8080 端口
**解决**：**永远用 `bash run_deploy.sh` 启动**。如果端口被占，先 `fuser -k 8080/tcp` 再启动。
**验证**：`curl -s http://127.0.0.1:8080/api/status` 能返回 JSON 才算正常。

### 15. 新服务器 Python 3.8 的 f-string 不支持嵌套引号

**症状**：`SyntaxError: invalid syntax` 在 f-string 的引号处
**原因**：Python 3.8 不允许 f-string 内使用与外层相同的引号
**解决**：用 `.get()` 或中间变量代替嵌套引号

### 16. 某些 topic 切帧后上一帧残留在 BEV 上

**症状**：切到新帧后，某些信号（如 eval_gt、crosswalk）残留上一帧数据
**原因**：`_broadcast_frame` 对没有数据的 topic 跳过发送，Foxglove 保留旧 entity
**解决**：已修复。`_broadcast_frame` 现在对所有 scene topic 发消息——有数据发数据，无数据发 `deletions: [type=ALL]` 清空

### 17. Eval Panel Auto Play 用前端 setInterval 导致卡顿

**症状**：Auto Play 切 sample 很慢（每 2-3 秒一帧）
**原因**：前端 setInterval 定时器逐个调 seek_sample，而不是走后端 WS loop
**解决**：**Auto Play 必须调后端 `/api/play` + `/api/pause`**，由 WS loop 以 10fps 连续推帧，与 Mining Panel 保持一致。禁止前端 setInterval 轮询

### 18. 重启后 eval batch MCAP 缓存存在但 session 不用

**症状**：重启后端后，eval panel 播放变慢（走 legacy 原图）
**原因**：重启后 session 状态重置，`_mcap_reader` 为空。前端需要重新 Load JSON 触发 batch build（cache hit 秒返回），然后 auto-seek 切到 batch MCAP
**解决**：v1.2.0 的前端在检测到 batch ready 后自动调 `seekBatchSample` 切换到 batch MCAP reader

### 19. 不同 eval 版本加载到错误数据（eval pb 缓存碰撞）

**症状**：加载 eval JSON 后，prediction 轨迹数值与预期不符（如 ade=0.29 的版本显示了 ade=2.72 的轨迹）
**原因**：`_download_explicit_eval` 只用文件名（如 `000000000.pb`）作为本地路径，不同 eval 版本目录（如 `20260428_034029/` vs `20260428_041417/`）的同名文件互相覆盖。`os.path.exists` 跳过下载导致读到旧版本
**解决**：本地文件名加入 eval_uri 的 MD5 hash → `{stem}_{uri_hash}.pb`，确保不同 S3 路径对应不同本地文件。修复后需清理旧的扁平缓存：
```bash
# 清理旧格式的 eval 缓存（无版本区分的扁平文件）
find /iag_ad_vepfs_volc/.../foxglove/from_clip_pb/ -path "*/action_expert_eval/*.pb" -not -path "*/action_expert_eval/*/*.pb" -delete
# 清理 eval batch MCAP 缓存（内含错误 eval 数据）
rm -f /iag_ad_vepfs_volc/.../foxglove/eval_batch_mcap_cache/eval_batch_*
```

### 20. eval batch 全部 prepare 失败：`name 'os' is not defined`

**症状**：eval batch status 显示 `"All samples failed to prepare"`
**原因**：`_prepare_one_eval_sample` 闭包内使用了 `os.path.splitext` 但未 import os（模块顶层也没有 `import os`）。之前靠 MCAP 缓存命中跳过了这段代码，清缓存后暴露
**解决**：在 `_prepare_one_eval_sample` 函数开头加 `import os`

---

## 性能参数参考

| 指标 | 值 |
|------|------|
| MCAP 读帧（无相机） | ~1-4ms |
| MCAP 读帧（7v 压缩） | ~3-10ms，~1.5MB/帧 |
| 非 MCAP 解帧 | ~80-100ms |
| 1x 播放 | 10fps |
| 5x 播放 | 50fps（跳过 camera） |
| MCAP 转换（纯 pb） | ~120fps（多进程流式） |
| MCAP 转换（含 7v 压缩） | ~50-60fps（PIL NEAREST resize 开销） |
| PIL NEAREST resize | ~30ms/张（vs LANCZOS ~130ms） |
| TOS 下载 | ~275MB/s（32 线程） |
| Merge 加载（首次） | ~3min（13 batch 并行 + JSON 并行下载） |
| Merge 加载（缓存） | <1s（_merge_result.json 缓存命中） |
| Merge 帧标签抽样 100帧 | ~0.5s（O(count) 随机 batch 抽样） |
| Merge 帧标签 100帧+7v | ~12s（pb 下载+data-tag 并行+prefix 匹配+图片下载） |
| 单条挖掘加载 | ~8s（缓存后 ~6s） |
| 首帧冷启动 | ~5s |
| Session 超时 | 30 分钟无活动自动回收 |
| 最大并发 session | 30 |
| MCAP 并发转换 | **1 个**（串行，集中资源） |
| Eval batch MCAP open | ~128ms（939MB 文件） |
| Eval batch MCAP read_frame | ~5-8ms，~2MB/帧（含 7v 压缩） |
| Eval batch cache hit | <1s（直接读已有 .mcap + .json） |

---

## 部署

```bash
# 生产服务器
ssh -p 2222 root@172.31.7.130
bash /iag_ad_vepfs_volc/.../jviz/run_deploy.sh

# 开发机（含 Bokeh）
ssh -p 2222 root@172.31.15.180
cd /iag_ad_vepfs_volc/.../jviz
bash run.sh --foxglove
```
