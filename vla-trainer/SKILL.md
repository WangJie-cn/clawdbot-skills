# VLA Trainer — DriveVLA 训练项目 Skill

## 概述

**DriveVLA 自动驾驶 Vision-Language-Action 训练全栈开发**。覆盖训练代码、数据管线、Proto 定义、数据平衡、3D Grounding 生成等全链路。

**适用场景：**
- 训练代码修改（SenseVLM / TrajectoryMLP / NavEncoder）
- 数据管线开发（WebDataset / Protobuf / 数据平衡）
- VQA / 3D Grounding 数据生成与标注
- Proto 定义修改与编译
- 配置调优（Hydra / Lightning / LoRA）
- 数据集分析与可视化
- 部署与分布式训练

**触发关键词：** VLA, DriveVLA, SenseVLM, TrajectoryMLP, NavEncoder, plan query, 训练, training, dataset, 数据集, grounding, VQA, CoT, clip.pb, dataset.pb, WebDataset, shard

---

## 一、代码仓库

### 1.1 DriveVLA 训练代码

| 属性 | 值 |
|------|---|
| GitLab | `https://gitlab.senseauto.com/awesome_planning/drivevla` |
| 训练入口 | `src/training/main.py` (Hydra) |
| 默认配置 | `configs/config.yaml` |
| 主分支 | `main` |

**核心目录结构：**
```
drivevla/
├── src/
│   ├── config/              # Pydantic 配置 Schema
│   ├── models/
│   │   ├── sense_vlm.py             # SenseVLM (继承 Qwen3VLForConditionalGeneration)
│   │   ├── qwen3_5_vlm.py           # Qwen3.5 VLM 变体
│   │   ├── factory.py               # 模型工厂 (自动检测 qwen3_vl / qwen3_5)
│   │   ├── nav_encoder.py           # NavEncoder: routing_points → VLM token embeddings
│   │   ├── trajectory_mlp_head.py   # TrajectoryMlpHead: hidden states → (accel, yawrate)
│   │   ├── action_expert.py         # FlowMatchingActionExpert (旧架构, DiT)
│   │   └── action_space/
│   │       ├── unicycle_accel_yawrate.py  # 运动学模型: action ↔ trajectory
│   │       └── rotation.py                # 旋转矩阵工具
│   ├── training/
│   │   ├── main.py                         # Hydra 入口
│   │   ├── trajectory_mlp_lightning.py    # ★ 主训练模块 (Plan Query + MLP)
│   │   ├── sense_vlm_lightning.py         # VLM VQA 训练 (Stage 1)
│   │   ├── action_expert_lightning.py     # 旧 Action Expert (Stage 2)
│   │   └── flow_matching_lightning.py     # Flow Matching 基类 (旧)
│   ├── data/
│   │   ├── base.py                    # VLM collate + packing
│   │   ├── drivevla_for_action_expert.py  # ★ 主数据集 (images + traj + routing)
│   │   ├── drivevla_wds.py            # WebDataset VLM
│   │   ├── drivevla_for_vlm.py        # Protobuf VLM
│   │   └── action_expert_wds.py       # WebDataset AE (旧)
│   ├── evaluation/
│   │   ├── main.py                    # Hydra 评估入口
│   │   └── vlm_eval/main.py           # VLM 4级评估 (L0-L3)
│   └── prompts.py                     # System prompt 定义
├── configs/
│   ├── config.yaml              # 默认: sense_vlm_2b + drivelm_wds + multi_gpu
│   ├── model/
│   │   ├── trajectory_mlp_2b.yaml   # ★ Trajectory MLP + NavEncoder 配置
│   │   ├── sense_vlm_2b.yaml        # VLM 配置
│   │   └── action_expert_2b.yaml    # 旧 Action Expert 配置
│   ├── data/
│   │   ├── action_expert.yaml       # ★ 主数据配置 (pb 在线加载)
│   │   ├── action_expert_wds.yaml   # WebDataset 配置
│   │   ├── drivevla_wds.yaml        # VLM WDS 配置
│   │   └── drivevla_for_vlm.yaml    # VLM pb 配置
│   ├── trainer/
│   │   ├── multi_gpu.yaml           # DDP (默认)
│   │   └── single_gpu.yaml          # 单卡调试
│   └── experiment/
│       ├── trajectory_mlp.yaml      # ★ Trajectory MLP 实验
│       └── full_finetune.yaml       # VLM 全量微调
└── docs/docs/                       # 文档
```

### 1.2 VLA Dataset Proto

| 属性 | 值 |
|------|---|
| GitLab | `https://gitlab.senseauto.com/awesome_planning/vla-dataset` |
| 180 路径 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/vla-dataset/` |
| Proto 文件 | `src/vla_dataset/proto/vla_dataset.proto` |
| Grounding Proto | `src/vla_dataset/proto/grounding_3d.proto` |
| 当前分支 | `master` (含 SampledClip + grounding_3d_path) |

### 1.3 DLP Raw Data Proto

| 属性 | 值 |
|------|---|
| Canonical | `https://gitlab.senseauto.com/lizhongzhu/dlp-data-factory/-/blob/dev-0323-daily/dumping/proto/dlp_raw_data.proto` |
| 本地副本 | `/iag_ad_vepfs_volc/.../visual_dump_data/metacanvas/src/common/data/source/dlp.proto` |
| 编译后 | `common.data.source.dlp_pb2.DLPRawData` |

### 1.4 数据工厂

| 属性 | 值 |
|------|---|
| 路径 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory/` |
| QC Server (88) | `ssh -p 2222 root@172.31.8.88`，`/data/dlp-data-factory` |
| StorageClient | `common.storage.StorageClient` (自动路由 TOS/AOSS) |
| 配置 | `common/storage_config.json` (TOS ak/sk/endpoint) |

### 1.5 数据集平衡工具

| 属性 | 值 |
|------|---|
| 路径 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dataset_balancer/` |
| 入口 | `balance_dataset.py` (argparse + yaml) |
| 核心 | `sampling.py` (category-based 3:3:3:1 采样) |
| 配置 | `config.yaml` |
| venv | `.venv/` (uv, Python 3.12) |
| 输出 | `output/balanced_dataset.pb` (27531 clips, ~100万帧) |
| 3D 输出 | `output/dataset_3d.pb` (含 grounding_3d_path) |

### 1.6 测试数据集工具

| 属性 | 值 |
|------|---|
| 路径 | `/iag_ad_vepfs_volc/.../dlp-data-factory/vla_test_dataset/` |
| 提取 | `extract_test_dataset.py` (从 balanced 抽 N 帧) |
| Grounding 生成 | `generate_grounding.py` (DLP → FrameGrounding3D) |
| 构建+上传 | `build_test_clips.py` (生成 clip_3d.pb + grounding) |
| 全量并行 | `build_and_upload_full.py` (64 线程, ~3h 跑完 100 万帧) |
| 上传 | `upload_grounding.py` (多线程上传到 TOS) |

---

## 二、开发机器

| 机器 | SSH | 用途 | 注意 |
|------|-----|------|------|
| **180 开发机** | `ssh -p 2222 root@172.31.15.180` | VEPFS 主开发、dataset_balancer | 需要 keepalive 防回收 |
| **130 生产服务器** | `ssh -p 2222 root@172.31.7.130` | Foxglove 服务、全量跑批 | 64 核 128G |
| **88 QC Server** | `ssh -p 2222 root@172.31.8.88` | QC 报告、dlp-data-factory | 自包含 |
| **14 训练机 A** | `ssh -p 30010 root@10.210.8.14` | drivevla 训练/调试 | MACA Docker |
| **14 训练机 B** | `ssh -p 30026 root@10.210.8.14` | drivevla 训练/调试 | MACA Docker |
| **本机 68** | — | Claude Code、脚本开发 | |

**训练机 venv：** `/mnt/afs/wangjie/drivevla/.venv/`（conda Python 3.12 + system-site-packages, torch 由 MACA 镜像提供）

**VEPFS 共享路径**（180/130 共享）：
```
/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/
├── vla-dataset/           # Proto 定义
├── dataset_balancer/      # 采样工具 + output/
├── data_factory/dlp-data-factory/  # 数据工厂
│   └── vla_test_dataset/  # 测试数据集工具
└── visual_dump_data/metacanvas/    # Foxglove 可视化
```

---

## 三、数据层级结构

### 3.1 三层数据模型

```
VLADataset (dataset.pb / dataset_3d.pb)
  ├── clip_paths[]            → clip.pb / clip_3d.pb 的 S3 路径
  ├── sampled_clips[]         → 采样后的 clip + frame_indices + category + tag
  ├── tag_distribution        → tag → clip 数
  ├── tag_to_clips            → tag → clip 索引列表
  └── sampling_config         → 采样参数 (ratio, seed, etc.)

VLAClip (clip.pb / clip_3d.pb)
  ├── samples[]               → VLASample 列表
  │   ├── current_timestamp_us
  │   ├── camera_history[]    → 7 摄像头 × N 帧
  │   ├── dlp_raw_data_path   → S3 路径 → DLPRawData pb
  │   ├── vqa_path            → S3 路径 → VQAGroundTruth pb
  │   └── grounding_3d_path   → S3 路径 → FrameGrounding3D pb
  ├── tags[]                  → 场景标签
  └── total_samples

FrameGrounding3D (grounding_frame_NNNN.pb)
  ├── timestamp_us
  ├── ego_state               → speed, heading, acceleration
  └── objects[]               → GroundedObject 列表
      ├── category + category_name (中文)
      ├── center_x, center_y  → BEV 坐标 (米)
      ├── width, length, height → 尺寸 (米)
      ├── heading, speed, motion_state
      ├── direction_desc       → "正前方" / "左前方" / "右前方"
      ├── distance_desc        → "约15米" / "较远约40米"
      └── description          → "正前方约40米处有一辆行驶中的轿车"
```

### 3.2 WebDataset Shard 格式 (训练用)

训练时使用预打包的 TAR shards，而非在线从 S3 逐帧加载：

```
tos://physicalai-autonomous-vehicles/wds/drivevla_vlm/15083/test/
  ├── shard-00000.tar
  ├── shard-00001.tar
  └── ...

每个 shard (~60MB) 包含 ~195 个样本，每个样本的文件：
  000000585.json          ← VQA 数据 (CoT + instruct_act_pairs)
  000000585.front.jpg     ← 前广角 (1280×720)
  000000585.front_tele.jpg ← 前长焦 (1280×720)
  000000585.front_left.jpg ← 前左 (640×360)
  000000585.front_right.jpg
  000000585.rear.jpg
  000000585.rear_left.jpg
  000000585.rear_right.jpg
```

**Shard 内 JSON 结构：**
```json
{
  "camera_ids": [1, 2, 3, 4, 5, 6, 7],
  "cot": {
    "system_prompt": "你是一名资深自动驾驶决策与推理专家...",
    "content": "【最终执行动作】减速\n【导航信息】走中间两车道,保持直行\n【任务要求】...",
    "cot": "{ 7维JSON: 关键参与者/道路/风险/约束/动作说明/替代对比/一句话总结 }"
  },
  "instruct_act_pairs": [
    {"action": "减速", "instructions": ["减速", "降低车速", "放慢速度", ...]}
  ]
}
```

### 3.3 S3 文件结构 (不污染原数据)

```
s3://{vd-dlp-data-new}/vlaGt/.../clip_xxx/
  ├── clip.pb              ← 原始 (无 grounding_3d_path)
  ├── clip_3d.pb           ← 新增 (含 grounding_3d_path)
  ├── vqa_data/
  │   └── vqa_xxx.pb       ← VQA (CoT + instruct_act_pair)
  └── grounding_3d/        ← 新增
      ├── grounding_frame_0000.pb
      └── ...
```

### 3.4 关键数据路径

| 数据 | 路径 |
|------|------|
| 源 dataset.pb | `tos://vd-dlp-data-new/qc/15083/batch_total/prod_vla_dataset_version_0/vla_dataset.pb` |
| balanced_dataset.pb | `output/balanced_dataset.pb` (本地 VEPFS) |
| dataset_3d.pb | `output/dataset_3d.pb` (本地, clip_paths 指向 clip_3d.pb) |
| WDS shards (VLM) | `tos://physicalai-autonomous-vehicles/wds/drivevla_vlm/` |
| TOS endpoint | `http://ep-3cfnv8j0gno5c2edn1qltw9o1.tos-s3.cn-shanghai.privatelink.volces.com` |
| TOS AK | `<YOUR_VOLCENGINE_AK>` |

---

## 四、架构核心知识

### 4.1 当前架构：单阶段统一模型 (main 分支)

```
输入序列:
[System Prompt] [User: 7张图 + Navigation] [nav_0...nav_31] [plan_q_0...plan_q_49]
                                                ↑                    ↑
                                           NavEncoder            Plan Query
                                           routing → 32 tokens   50 个 readout tokens

         ↓ 全部进入 VLM backbone (Qwen3-VL self-attention)

从 plan_q 位置提取 hidden states → [B, 50, 2048]
         ↓
TrajectoryMlpHead (LayerNorm → 3×MLP → Linear) → [B, 50, 2] (accel, yawrate)
         ↓
UnicycleAccelYawRate 运动学积分 → 50步轨迹 (5s @ 10Hz)
```

**核心思想：** plan query tokens 是"学习型读出探针"，通过 VLM self-attention 访问全部视觉和文本上下文，hidden state 被解码为轨迹 waypoint。没有独立的 Action Expert，MLP head 只是一个轻量解码器，轨迹生成的全部"智能"都在 VLM hidden states 中。

### 4.2 NavEncoder — 导航路径编码器

```
routing_points [B, 1024, 2]  ← DLP route.ego_routing 重采样
    → Linear(2→16) + LayerNorm + GELU
    → Conv1d(16, 16, kernel=32, stride=32)  ← 1024/32 = 32 tokens
    → LayerNorm + GELU
    → Linear(16→2048) + LayerNorm           ← 映射到 VLM hidden dim
    → [B, 32, 2048]
```

通过 forward hook 注入 VLM embedding 层，替换 `<|nav_0|>...<|nav_31|>` 的 embedding。Output projection 使用 zero-init（训练初始不干扰 VLM）。参数量 ~33K。

### 4.3 TrajectoryMlpHead — 轨迹解码器

```
Input:  [B, 50, 2048]  ← plan query hidden states
    → LayerNorm(2048)
    → Linear(2048→512) + SiLU
    → Linear(512→512) + SiLU
    → Linear(512→512) + SiLU
    → Linear(512→2)  (zero-init)
Output: [B, 50, 2]    ← (accel, yawrate) per waypoint
```

参数量 ~1.4M。Loss: Smooth-L1。Action Space: UnicycleAccelYawRate（dt=0.1s）。

### 4.4 训练参数分组

| 组件 | 参数量 | 训练状态 | 学习率 |
|------|--------|----------|--------|
| Vision Encoder (ViT) | ~300M | 始终冻结 | — |
| VLM Language Model | ~1.7B | 可选微调 | lr × vlm_lr_ratio (0.1) |
| VLM lm_head | ~300M | 始终冻结 | — |
| Plan Query Embeddings (50行) | ~100K | 训练 | lr (1e-4) |
| Nav Token Embeddings (32行) | ~65K | 训练 | lr |
| NavEncoder | ~33K | 训练 | lr |
| TrajectoryMlpHead | ~1.4M | 训练 | lr |

调度器: Linear Warmup (200 steps) → Cosine Annealing (→ lr × 0.01)

### 4.5 评估指标

| 指标 | 含义 | 频率 |
|------|------|------|
| `train/loss` | Smooth-L1 loss | 每步 |
| `train/avg_l2` | 平均 L2 位置误差 (m) | 每 100 步 |
| `train/lateral_error` | 横向误差 (m) — 变道能力关键指标 | 每 100 步 |
| `train/longi_error` | 纵向误差 (m) | 每 100 步 |
| `train/yaw_error` | 航向角误差 (rad) | 每 100 步 |
| `test/ade` | Average Displacement Error | epoch |
| `test/fde` | Final Displacement Error | epoch |
| `test/miss_rate_2m` | FDE > 2m 的比例 | epoch |

### 4.6 旧架构 (仍在代码中，非主训练路径)

```
Stage 1: VLM 微调 (SenseVLM = Qwen3-VL + 轨迹 token)
  训练: LoRA / Full Fine-tune, Next Token Prediction
  输出: Hidden States

Stage 2: Action Expert (DiT + Flow Matching, ~13.4M 参数)
  输入: VLM Hidden States + ego_status + routing + history_traj
  训练: Flow Matching MSE Loss (冻结 VLM)
  推理: 5 步 Euler ODE → 25 点未来轨迹 (5s @ 5Hz)
```

### 4.7 场景分类 (4 大类 30 子标签)

```yaml
category_ratios:  # 采样比例 3:3:3:1
  左转: 3   # 路口左转通行/掉头/左绕行/左变道/进入左转专用道/左转待转区起步
  右转: 3   # 路口右转通行/进入右转专用道/右变道
  直行: 3   # 进路口/路口直行通行/出路口/匝道/辅路/它车切入切出加塞/待行区
  起步及刹停: 1  # 路口左转右转直行起步/刹停
```

### 4.8 FOV 过滤 (3D Grounding)

```
前广角 (120°): ±60° 角度, ≤30m 距离
前长焦 (30°):  ±15° 角度, ≤60m 距离
两个扇形区域的并集内的物体才纳入 grounding
```

### 4.9 VQA 数据结构

VQA pb (`VQAGroundTruth`) 含 3 个核心字段：

```json
{
  "system_prompt": "你是一名资深自动驾驶决策与推理专家...",
  "content": "【最终执行动作】减速\n【导航信息】走中间两车道,保持直行\n【任务要求】...",
  "cot": {
    "关键参与者分析": "前方约60米处有一辆黑色轿车...",
    "道路与优先级分析": "双向多车道，本车位于中间车道...",
    "风险评估": "前方车辆正在减速，追尾风险...",
    "约束分析": "纵向: 60m内完成减速; 横向: 右侧摩托车...",
    "动作解释性说明": "前方车辆减速且红灯，必须减速...",
    "替代动作对比": "加速→追尾; 变道→右侧摩托车碰撞; 停车→后车追尾",
    "一句话总结": "前方红灯亮起，前车减速，需减速避让。"
  }
}
```

另有 `instruct_act_pair`: action + 10 种指令改写（用于指令跟随训练）。

### 4.10 导航与车道信息来源

**导航文字：** `dlp_raw_data.route.dis_action.action`（高德导航文本，100% 覆盖）
- 示例: "走中间两车道,保持直行"、"请尽快走右侧两车道,两百米后向右前方行驶"
- 训练时格式: `"Navigation: {action} in {distance}m"`

**推荐车道信息（结构化）：** `dlp_raw_data.route.amap_lane_info`（65% 覆盖）
```
foreground_lane: List[uint8]  ← 推荐车道 (255=不推荐, 其他=AmapLaneType)
background_lane: List[uint8]  ← 全部车道类型
link_idx: int                 ← 导航路段编号
step_idx: int                 ← 路段内步骤编号

AmapLaneType: 0=直行, 1=左转, 2=直行+左转, 3=右转, 4=直行+右转,
              5=左掉头, 6=左+右, 7=直行+左+右, 8=右掉头, ..., 255=无

示例: fg=[255,255,3], bg=[1,0,4] → 3车道, 推荐最右(右转)
```

**自车车道信息：** `dlp_raw_data.ego`
```
cur_lane_id: int64           ← 自车当前车道 ID
lanes_topo.lanes: map        ← 自车附近车道拓扑 (2-3条, key=偏移)
  key=0: 自车道, key=1: 左邻, key=-1: 右邻
  每条: pos(x,y), id, lane_type
```

**注意：** `VLASample.navigation` 字段全部为空，实际导航来自 DLP raw data。

### 4.11 Batch 数据结构

```python
@dataclass
class ActionExpertBatch:
    future_traj:    Tensor   # [B, 25, 3] (x, y, yaw) ego frame
    traj_mask:      Tensor   # [B, 25] 1.0=有效
    history_traj:   Tensor   # [B, 4, 3]
    ego_status:     Tensor   # [B, 4] (vx, vy, ax, ay)
    routing_points: Tensor   # [B, 1024, 2] ego-centric 路由点

    input_ids:       Tensor  # [B, L] 或 packed [1, L_total]
    attention_mask:  Tensor  # [B, L] 或 cu_seqlens [B_real+1]
    pixel_values:    Tensor
    image_grid_thw:  Tensor
    position_ids:    Tensor  # packing mode
```

### 4.12 序列打包 (Packing Mode)

`data_packing: true` 时多样本打包为一个序列，用 Flash Attention varlen：
```
attention_mask → cu_seqlens (int32): [0, L1, L1+L2, L1+L2+L3]
nav + plan_q tokens 在每个样本末尾独立追加
```

### 4.13 质量保证 — Bad Sample 过滤

训练时自动跳过异常样本：
- 运动学 round-trip 误差 > 0.2m（GT → action → 重建轨迹偏差过大）
- |accel| > 5.0 或 |yawrate| > 5.0（物理不可能）
- 处理: action_targets 和 traj_mask 置零 → 零 loss 贡献

---

## 五、关键配置文件

### 5.1 模型配置 (`configs/model/trajectory_mlp_2b.yaml`)

```yaml
name: trajectory_mlp_2b
name_or_path: /mnt/afs/zhushengfa/llm_models/Qwen3-VL-2B-Instruct
dtype: bfloat16
attn_implementation: flash_attention_2
init_weights: pretrained

trajectory_mlp:
  vlm_hidden_dim: 2048
  hidden_dim: 512
  num_layers: 4
  dropout: 0.0
  point_dim: 2          # (accel, yawrate)
  num_steps: 50         # plan query tokens 数量

nav_encoder:
  enabled: true
  num_input_points: 1024
  num_output_tokens: 32
  hidden_dim: 16
  vlm_hidden_dim: 2048
```

### 5.2 数据配置 (`configs/data/action_expert.yaml`)

```yaml
batch_size: 40
max_length: 80000
data_packing: true
history_length: 4
future_length: 25
traj_stride: 2      # DLP 0.1s × 2 = 0.2s 间隔
val_size: 0.1
test_size: 0.1
```

### 5.3 实验配置 (`configs/experiment/trajectory_mlp.yaml`)

```yaml
freeze_vlm: false
vlm_lr_ratio: 0.1     # VLM lr = 1e-4 × 0.1 = 1e-5
optimizer:
  lr: 1e-4
  weight_decay: 0.01
scheduler:
  warmup_steps: 200
```

---

## 六、Python 环境与依赖

### import 冲突注意

metacanvas 和 dlp-data-factory 都有 `common` 包，import 顺序很重要：

```python
# 先 import metacanvas 的 DLP proto
sys.path.insert(0, "/path/to/metacanvas/src")
from common.data.source.dlp_pb2 import DLPRawData

# 再 reload common 切换到 dlp-data-factory 的 StorageClient
sys.path.insert(0, "/path/to/dlp-data-factory")
import importlib, common
importlib.reload(common)
from common.storage import StorageClient
```

### 可用 venv

| venv | Python | 用途 |
|------|--------|------|
| `dataset_balancer/.venv` | 3.12 | 采样工具 (vla_dataset + boto3) |
| `metacanvas/.venv` | 3.12 | 开发 (numpy + 完整依赖) |
| `metacanvas/.venv_deploy` | 3.12 | 130 部署 (轻量) |
| `drivevla/.venv` (训练机) | 3.12 | 训练代码 (conda + system-site-packages, torch 由 MACA 提供) |

### S3 路径格式

clip_paths 中 bucket 带花括号：`s3://{vd-dlp-data-new}/...`
StorageClient.parse_path() 自动处理，手动操作需 strip `{}`。

---

## 七、Viking 知识管理策略

本项目相关的 Viking 查询关键词：
- `DriveVLA VLA training architecture`
- `trajectory MLP plan query NavEncoder`
- `VLA dataset sampling scene distribution`
- `3D grounding autonomous driving`
- `VQA CoT chain of thought driving`
- `foreground lane amap navigation`
- `WebDataset shard tar format`
- `dataset balancing temperature sampling`

---

## 八、常用操作速查

### 数据集采样

```bash
# 180 开发机
cd /iag_ad_vepfs_volc/.../dataset_balancer
.venv/bin/python balance_dataset.py --dry-run          # 查看分布
.venv/bin/python balance_dataset.py                     # 执行采样
```

### 查看 WDS shard 内容

```bash
# 训练机
python3 << 'EOF'
import tarfile, json
tar = tarfile.open("/tmp/shard-00003.tar", "r")
members = [m for m in tar.getnames() if m.endswith(".json")]
for jf in members[:3]:
    data = json.loads(tar.extractfile(jf).read())
    cot = data["cot"]
    print(jf, "actions:", [p["action"] for p in data.get("instruct_act_pairs", [])])
EOF
```

### 提取测试数据集

```bash
# 130 服务器
PYTHONPATH=.../vla-dataset/src:.../dataset_balancer \
.../metacanvas/.venv_deploy/bin/python3 \
  .../vla_test_dataset/extract_test_dataset.py \
  --input .../balanced_dataset.pb \
  --output .../test_dataset.pb \
  --num-frames 30
```

### 生成 3D Grounding (全量)

```bash
# 130 服务器, 64 线程
PYTHONPATH=.../vla-dataset/src:.../dataset_balancer \
nohup .../metacanvas/.venv_deploy/bin/python3 \
  .../vla_test_dataset/build_and_upload_full.py \
  --input .../balanced_dataset.pb \
  --output .../dataset_3d.pb \
  --workers 64 > /tmp/build_grounding_full.log 2>&1 &
```

### Proto 编译

```bash
cd /iag_ad_vepfs_volc/.../vla-dataset
.../metacanvas/.venv_deploy/bin/python -m grpc_tools.protoc \
  -Isrc/vla_dataset/proto \
  --python_out=src/vla_dataset/proto \
  src/vla_dataset/proto/vla_dataset.proto \
  src/vla_dataset/proto/grounding_3d.proto
```

### pb → JSON 查看

```bash
PYTHONPATH=.../vla-dataset/src python3 -c '
from vla_dataset.proto.vla_dataset_pb2 import VLADataset
from google.protobuf.json_format import MessageToJson
ds = VLADataset()
ds.ParseFromString(open("xxx.pb","rb").read())
print(MessageToJson(ds, ensure_ascii=False, indent=2))
'
```

### 查看 DLP 推荐车道数据

```python
# 180 开发机, dataset_balancer venv
dlp = DLPRawData()
dlp.ParseFromString(open("frame.pb", "rb").read())

fg = list(dlp.route.amap_lane_info.foreground_lane)  # [255, 0, 0, 3]
bg = list(dlp.route.amap_lane_info.background_lane)  # [1, 0, 0, 4]
action = dlp.route.dis_action.action                  # "前方红绿灯直行"
cur_lane = dlp.ego.cur_lane_id                         # 591778318
```

---

## 九、已知问题与踩坑

1. **180 开发机会被回收** — 需要 CPU keepalive (`dd if=/dev/zero of=/dev/null`)
2. **VEPFS venv 跨机器不可执行** — 在 180 创建的 venv，130 上不能直接跑 binary
3. **Connection pool warning** — 多线程 boto3 上传时正常，不影响功能
4. **`VLASample.navigation` 全空** — 导航信息在 `dlp_raw_data.route.dis_action.action`
5. **部分 clip 的 `进路口`/`出路口` 无 instruct_act_pair** — CoT 有推理但无动作标签
6. **训练机 venv 需用 conda Python** — `/usr/bin/python3` 是 3.10 没有 torch，必须用 `/opt/conda/bin/python3` 创建 venv
7. **DDP 调试断点不触发** — 即使 devices=1，`trainer: multi_gpu` 也会 fork 子进程，需用 `trainer=single_gpu`
8. **`foreground_lane` 35% 为空** — 非路口路段无高德车道导引数据
9. **`lanes_topo` 与 `foreground_lane` 数量不匹配** — topo 只含 2-3 条邻车道，fg 含全路段 3-6 条
10. **Delta encoding 对训练无显著提升** — routing points 从绝对坐标改为 delta (dx,dy) + normalization，在同等 step 下指标与 baseline 持平。原因：NavEncoder 内部的 LayerNorm 已经起到了归一化作用，手动 normalize 是冗余的
11. **推荐车道 pre-conv concat (方案二) 导致效果变差** — 将 fg/bg/urgency 27 维 concat 到每个 routing point 再进 Conv1d，val/loss 比 baseline 高 20%+。原因：27 维中 25 维在 distance 范围内是常数（同一帧车道信息不变），信噪比低，Conv1d 难以从大量不变值中提取有用信息
12. **DDP find_unused_parameters** — 当 lane encoder 参数存在但某些 batch 无 lane 数据时，用 mask（全 padding 输入）而非 if/else 跳过，确保所有参数参与计算，避免 DDP 报错

---

## 十、推荐车道实验记录

### 10.1 实验背景

高德导航 `amap_lane_info` 提供车道级推荐信息（foreground/background lane），覆盖率 65%。目标：将推荐车道信息加入 NavEncoder，增强模型变道决策能力。

### 10.2 两种方案对比

#### 方案一：Post-Conv Lane Concat（推荐）

**分支：** `wj/lane-encoder-v2`
**代码路径：** `/mnt/iag/wangjie/vla-dev/drivevla-lane-token`

```
Geometry:  routing [B,1024,2] → Linear(2,16) → Conv1d → [B,32,16]  (不变)
Lane:      fg/bg → Embedding(slot+rec+type) → MLP → attn pool → [B, 8]
           distance → dist_proj → [B, 8]
           → lane_fuse(cat(pooled, dist_emb)) → [B, 8]  (distance=0 时跳过)
           → broadcast → [B, 32, 8]
Fusion:    cat(geo, lane) → [B, 32, 24] → Linear(24, 2048) → VLM tokens
```

**核心设计：**
- Conv1d 只处理几何 (dx, dy)，不被 lane 属性污染
- Lane 信息在 Conv1d 之后 concat，保持几何编码质量
- `LaneInfo` dataclass 封装 fg/bg/distance/valid 四字段
- Attention pooling 跨车道聚合，模型学会关注推荐车道
- Distance 通过 MLP 编码后与 lane 属性 concat+fuse，distance=0 时 torch.where mask 跳过
- 无 lane 数据样本：fg=255, bg=255, valid=False → attn pool 输出接近零
- output_proj 零初始化，训练初始 lane 信号为零
- NavEncoder 参数量：64.2K（baseline 47K + lane 编码器增量）

**关键文件：**
- `src/models/nav_encoder.py` — NavEncoder + _encode_lanes + lane_type_group_map
- `src/data/drivevla_for_action_expert.py` — LaneInfo dataclass + ActionExpertBatch/SampleData/OfflineSample
- `src/data/action_expert_wds.py` — _parse_lane_info + WDS amap_lane_info/dis_action 映射
- `src/config/model.py` — NavEncoderModelConfig 新增 lane_enabled/max_lanes/lane_dim/lane_type_groups
- `configs/model/trajectory_mlp_2b.yaml` — nav_encoder 下 lane 配置

#### 方案二：Pre-Conv Concat（效果不佳，不推荐）

**分支：** `wj/route-lane-attr`
**代码路径：** `/mnt/iag/wangjie/vla-dev/drivevla-route-lane-attr`

```
每个 routing point: [dx, dy, rec×12, type_group×12, urgency] = 27 维
→ Linear(27, 32) → Conv1d(32,32) → Linear(32, 2048)
```

**问题：** 27 维中 25 维在 distance 范围内是常数，Conv1d 信噪比低，实验结果比 baseline 差 20%+。

### 10.3 Lane Type Remap

AmapLaneType (0-255) → 9 粗粒度语义组：

| Group | 含义 | 原始类型 |
|-------|------|---------|
| 0 | 直行 | 0 |
| 1 | 左转相关 | 1, 2, 11, 13, 14, 16, 20 |
| 2 | 右转相关 | 3, 4, 12, 17, 19 |
| 3 | 掉头相关 | 5, 8, 9, 10, 18 |
| 4 | 混合方向 | 6, 7 |
| 5 | 公交 | 21 |
| 6 | 空/可变 | 22, 23 |
| 7 | 其他 | 默认 |
| 8 | padding | 255 (无效) |

### 10.4 WDS Shard 数据格式 (含 AMAP)

```json
{
  "amap_lane_info": {
    "foreground_lane": [255, 0, 0, 3],
    "background_lane": [1, 0, 0, 4],
    "link_idx": 42,
    "step_idx": 1
  },
  "dis_action": {
    "distance": 200.0,
    "action": "请走右侧车道",
    "icon_type": 3
  }
}
```

**Shard 路径 (含 AMAP)：** `tos://physicalai-autonomous-vehicles/wds/drivevla_expert/0428_200N_5M_AMAP/wds/`
**WDS 准备脚本参考：** `feat/balance-to-wds-user-manual-20260421` 分支的 `scripts/ray_prepare_expert_wds.py`
**WDS 准备代码参考仓库：** `/mnt/afs/wangjie/vla-dev/drivevla-wds-manual`

### 10.5 实验结论与教训

1. **Delta encoding 无显著提升** — LayerNorm 已经做了归一化，手动 delta+normalize 是冗余的
2. **Pre-conv concat 效果变差** — 常数维度太多，Conv1d 信噪比低
3. **Post-conv concat 是更合理的方案** — 几何和 lane 各自独立编码，最后融合
4. **单纯加推荐车道编码可能不够** — Diffusion 端到端团队也遇到了同样问题：模型对推荐车道响应不强。可能还需要：
   - 数据层面：增加变道场景样本比例
   - Loss 层面：加辅助 loss（预测轨迹是否落在推荐车道内）
   - Prompt 层面：在 VQA CoT 中加入显式择道推理
5. **Mask 方式处理数据缺失** — 不用 if/else None 判断，用全 padding 输入确保 DDP 所有参数参与计算
6. **Navigation Text 的指向作用远强于 Lane Token** — 翻转 foreground_lane 对预测轨迹几乎无影响（90% 样本 |diff| < 0.01m），而改变 navigation_text 中的方向词（左↔右）会显著改变预测轨迹方向。VLM 预训练时已建立"走左侧车道→向左变道"的语义映射，信号极强。
7. **Lane Token 需要更长训练才能收敛** — step_18000 时 lane 分支 train/loss 是 baseline 的 3 倍，output_proj lane 部分权重 norm（0.59）仅为 routing（1.41）的 42%，lane token 对输出贡献极弱。
8. **Distance 分层是关键** — distance 200-500m 是 lane token 最有效区间（改善 -0.026m），<50m 时 lane 信息反而是噪声（+0.058m）。建议加 distance gate，超出范围时 lane token 置零。
9. **num_rec=1 时效果最好** — 单条推荐车道信号清晰（-0.017m），num_rec≥2 时信号模糊反而更差（+0.057m）。
10. **短期最有效方案：Navigation Text 增强** — 直接在 navigation_text 中写入推荐车道（如"走左侧第2车道，前方红绿灯左转"），利用 VLM 已有语义理解能力，无需改架构。

**方案三（最新架构，wj/lane-token-v2 分支）：**
```
Lane: rec_emb(2,8)+LayerNorm + type_emb(26,8)+LayerNorm + dist_proj(1,8)+LayerNorm
      → cat([e_rec, e_type, e_dist]) [B,6,24] + slot_pos_emb(additive)
      → lane_norm → MLP(24→16) → lane_mlp_norm → ×valid_mask
      → [B, 6, 16]
Fusion: cat([routing_tok[B,32,16], lane_tok[B,6,16]], dim=1) → [B,38,16]
        → Linear(16, 2048) + LayerNorm → [B, 38, 2048]
```
- 直接 25 类 type embedding，去掉手工 group map
- MASK_LANE_INFO=1 环境变量可做 ablation（mask 所有 lane 信息）
- 输出 token 数从 32 增加到 38（32 routing + 6 lane）

**Outline 实验报告：**
- 完整报告: http://64.186.229.68:51822/doc/drivevla-lane-token-vs-baseline-kEjFfo1jfJ
- Navigation Text 发现: http://64.186.229.68:51822/doc/drivevla-navigation-text-lane-token-ChxZUy6ARM

### 10.6 Diffusion 端到端推荐车道方案参考

**代码：** `gitlab.senseauto.com/yanghang2/pl_diffusion_models` `MapEncoder_route` 类
**文档：** 无图 path 模型进展同步 0414
**GitLab Token (只读)：** `TTn43sJiUUxQFVRaiLRH`（user: clawbot）

**他们的教训：**
- 仅增加推荐车道编码，模型择道响应不足 — 学到的是多种走法的平均
- 模型更多响应 route 本身的转向先验（左转走左，右转走右）
- 解法：训练时保留单组推荐车道 + navitopo 扩增 + stitched GT 作为监督目标
