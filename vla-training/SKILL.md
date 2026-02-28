---
name: vla-training
description: VLA (Vision-Language-Action) model training workflow for autonomous driving. Use when setting up training pipelines, configuring distributed training (DeepSpeed/FSDP), preparing multimodal datasets (nuScenes/Waymo/custom), building VLA architectures, or debugging training issues. Also use for "训练", "train", "finetune", "微调", "分布式", "distributed", "数据处理", "data pipeline" queries.
---

# VLA Training Workflow

End-to-end training pipeline for Vision-Language-Action models in autonomous driving.

## Architecture Overview

Typical VLA model:
```
Camera Images → Vision Encoder (CLIP/DINOv2/SigLIP) → Visual Tokens
                                                          ↓
Text Instructions → Tokenizer → Text Tokens → [LLM Backbone] → Action Tokens → Action Head → Waypoints/Controls
                                                  ↑
                                            Fused Multimodal Input
```

## 1. Data Preparation

### nuScenes Format
```python
# Standard nuScenes loading
from nuscenes.nuscenes import NuScenes
nusc = NuScenes(version='v1.0-trainval', dataroot='/data/nuscenes')

# Key tables: sample, sample_data, ego_pose, calibrated_sensor
# Camera keys: CAM_FRONT, CAM_FRONT_LEFT, CAM_FRONT_RIGHT, CAM_BACK, CAM_BACK_LEFT, CAM_BACK_RIGHT
```

### Custom Dataset Template
```python
import torch
from torch.utils.data import Dataset

class VLADataset(Dataset):
    """
    Each sample: {
        'images': Tensor[N_cam, C, H, W],     # multi-view camera images
        'text': str,                            # language instruction / scene description
        'actions': Tensor[T, action_dim],       # future waypoints or controls
        'ego_state': Tensor[state_dim],         # current ego vehicle state
    }
    """
    def __init__(self, data_root, split='train', transform=None):
        self.data_root = data_root
        self.split = split
        self.transform = transform
        self.samples = self._load_samples()

    def _load_samples(self):
        # Load annotation file (JSON/pickle)
        import json
        with open(f'{self.data_root}/{self.split}.json') as f:
            return json.load(f)

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        sample = self.samples[idx]
        images = self._load_images(sample['image_paths'])
        if self.transform:
            images = torch.stack([self.transform(img) for img in images])
        return {
            'images': images,
            'text': sample['instruction'],
            'actions': torch.tensor(sample['future_waypoints'], dtype=torch.float32),
            'ego_state': torch.tensor(sample['ego_state'], dtype=torch.float32),
        }
```

### Data Processing Checklist
- [ ] Camera intrinsics/extrinsics calibration
- [ ] Ego pose normalization (relative to current frame)
- [ ] Action space definition (waypoints vs. controls)
- [ ] Train/val/test split (by scene, not by frame — avoid data leakage)
- [ ] Data augmentation: color jitter, random crop, camera dropout

## 2. Distributed Training

### DeepSpeed (Recommended for large models)

```bash
# Launch
deepspeed --num_gpus=8 train.py \
  --deepspeed_config ds_config.json \
  --model_name vla_base \
  --data_root /data/nuscenes \
  --output_dir /data/checkpoints/vla_exp01
```

**ds_config.json** (ZeRO Stage 2, good balance):
```json
{
  "bf16": {"enabled": true},
  "zero_optimization": {
    "stage": 2,
    "offload_optimizer": {"device": "none"},
    "allgather_partitions": true,
    "allgather_bucket_size": 2e8,
    "reduce_scatter": true,
    "reduce_bucket_size": 2e8,
    "overlap_comm": true
  },
  "gradient_accumulation_steps": 4,
  "gradient_clipping": 1.0,
  "train_batch_size": "auto",
  "train_micro_batch_size_per_gpu": "auto",
  "wall_clock_breakdown": false
}
```

ZeRO Stage cheat sheet:
- **Stage 1**: Optimizer state partitioning (1.5x memory savings)
- **Stage 2**: + Gradient partitioning (4x savings, recommended)
- **Stage 3**: + Parameter partitioning (8x savings, slower, for very large models)

### PyTorch FSDP

```python
from torch.distributed.fsdp import FullyShardedDataParallel as FSDP
from torch.distributed.fsdp import MixedPrecision

mp_policy = MixedPrecision(
    param_dtype=torch.bfloat16,
    reduce_dtype=torch.bfloat16,
    buffer_dtype=torch.bfloat16,
)

model = FSDP(
    model,
    mixed_precision=mp_policy,
    sharding_strategy=ShardingStrategy.SHARD_GRAD_OP,  # ~ZeRO-2
    device_id=torch.cuda.current_device(),
)
```

### Launch Commands
```bash
# torchrun (FSDP)
torchrun --nproc_per_node=8 --nnodes=1 train.py

# Multi-node
torchrun --nproc_per_node=8 --nnodes=2 \
  --node_rank=$RANK --master_addr=$MASTER --master_port=29500 train.py

# SLURM
srun --gres=gpu:8 --ntasks-per-node=8 --nodes=2 \
  python -m torch.distributed.run --nproc_per_node=8 train.py
```

## 3. Training Recipe

### Typical Hyperparameters (VLA)
```yaml
# Optimizer
optimizer: AdamW
lr: 2e-5            # for finetuning pretrained LLM
weight_decay: 0.05
warmup_ratio: 0.03
lr_scheduler: cosine

# Training
epochs: 10-50       # depends on dataset size
batch_size: 32-128  # effective (micro_bs × accum × gpus)
bf16: true
gradient_clipping: 1.0

# Model
vision_encoder: clip-vit-large-patch14  # or dinov2, siglip
llm_backbone: llama-7b                   # or qwen2, mistral
freeze_vision: true                      # first stage
unfreeze_vision_after: 5000              # steps
```

### Two-Stage Training
1. **Stage 1 — Alignment**: Freeze vision + LLM, only train projection layer
   - lr: 1e-3, epochs: 1-2
2. **Stage 2 — End-to-end**: Unfreeze all, lower lr
   - lr: 2e-5, epochs: 10-50

## 4. Common Issues & Debugging

| Problem | Likely Cause | Fix |
|---------|-------------|-----|
| OOM on first forward | Model too large | Use ZeRO-3 or gradient checkpointing |
| Loss NaN | LR too high / bf16 overflow | Lower LR, use loss scaling, check data |
| Loss plateaus | Frozen layers | Unfreeze vision encoder |
| Slow training | Communication bottleneck | Check NCCL, use overlap_comm |
| Action predictions collapse | Imbalanced action space | Normalize actions, check loss weights |

### Memory Estimation
```
GPU Memory ≈ Model Params × 2 (bf16) + Optimizer States × 4 + Activations
7B model ≈ 14GB (params) + 56GB (AdamW states) = ~70GB without ZeRO
With ZeRO-2 on 8 GPUs: ~14GB + 7GB = ~21GB per GPU
```

### Useful NCCL env vars
```bash
export NCCL_DEBUG=INFO
export NCCL_IB_DISABLE=0          # enable InfiniBand if available
export NCCL_P2P_LEVEL=NVL         # NVLink
export CUDA_VISIBLE_DEVICES=0,1,2,3,4,5,6,7
```

## 5. Evaluation

Standard metrics for VLA in autonomous driving:
- **L2 error** — waypoint prediction accuracy (m)
- **Collision rate** — in closed-loop simulation
- **Route completion** — % of route completed
- **Infraction score** — traffic violations per km
- **Language grounding** — action alignment with text instruction

```python
# L2 displacement error
def compute_l2_error(pred_waypoints, gt_waypoints):
    """pred/gt: [B, T, 2] (x, y coordinates)"""
    return torch.norm(pred_waypoints - gt_waypoints, dim=-1).mean()
```
