---
name: experiment-manager
description: Manage ML/AI experiments — track configs, compare results, monitor GPU usage, and organize experiment logs. Use when setting up experiment tracking, comparing model runs, checking training progress, managing checkpoints, or organizing research results. Also use for "实验", "experiment", "W&B", "wandb", "tensorboard", "训练监控", "GPU", "checkpoint", "对比实验", "消融" queries.
---

# Experiment Manager

Track, compare, and manage ML experiments systematically.

## 1. Experiment Naming Convention

```
{project}_{model}_{dataset}_{key_change}_{date}

Examples:
  vla_llama7b_nuscenes_baseline_20260203
  vla_llama7b_nuscenes_unfreeze_vision_20260204
  vla_qwen2_nuscenes_stage2_lr2e5_20260205
```

## 2. Config Management

### Standard Config Template (YAML)
```yaml
# configs/exp001_baseline.yaml
experiment:
  name: vla_baseline
  project: vla-driving
  seed: 42
  tags: [baseline, stage1]

model:
  vision_encoder: openai/clip-vit-large-patch14
  llm_backbone: meta-llama/Llama-2-7b-hf
  freeze_vision: true
  freeze_llm: false
  action_head: mlp
  action_dim: 4  # x, y, yaw, speed

data:
  dataset: nuscenes
  root: /data/nuscenes
  train_split: train
  val_split: val
  num_workers: 8
  image_size: [224, 224]
  max_text_len: 256
  future_steps: 6  # prediction horizon

training:
  epochs: 20
  batch_size_per_gpu: 4
  gradient_accumulation: 8
  optimizer: adamw
  lr: 2e-5
  weight_decay: 0.05
  warmup_ratio: 0.03
  scheduler: cosine
  bf16: true
  gradient_checkpointing: true
  max_grad_norm: 1.0

distributed:
  backend: nccl
  strategy: deepspeed_stage2

logging:
  tool: wandb  # or tensorboard
  log_every: 50
  eval_every: 1000
  save_every: 2000
  save_total_limit: 3

output:
  dir: /data/checkpoints/${experiment.name}
```

### Config Diff (compare two experiments)
```bash
diff <(cat configs/exp001.yaml | sort) <(cat configs/exp002.yaml | sort)
# Or use Python
python3 -c "
import yaml, sys
a = yaml.safe_load(open('configs/exp001.yaml'))
b = yaml.safe_load(open('configs/exp002.yaml'))

def diff_dict(d1, d2, path=''):
    for k in set(list(d1.keys()) + list(d2.keys())):
        p = f'{path}.{k}' if path else k
        v1, v2 = d1.get(k), d2.get(k)
        if isinstance(v1, dict) and isinstance(v2, dict):
            diff_dict(v1, v2, p)
        elif v1 != v2:
            print(f'  {p}: {v1} → {v2}')

diff_dict(a, b)
"
```

## 3. Experiment Tracking

### Weights & Biases (W&B)
```python
import wandb

wandb.init(
    project="vla-driving",
    name="exp001_baseline",
    config=config_dict,
    tags=["baseline", "stage1"],
)

# Log metrics
wandb.log({"loss": loss, "lr": lr, "l2_error": l2_err}, step=global_step)

# Log table (predictions vs GT)
table = wandb.Table(columns=["step", "pred_x", "pred_y", "gt_x", "gt_y"])
wandb.log({"predictions": table})

# Save artifact
artifact = wandb.Artifact("model-checkpoint", type="model")
artifact.add_dir(checkpoint_dir)
wandb.log_artifact(artifact)
```

### TensorBoard (lightweight)
```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter(f"runs/{exp_name}")
writer.add_scalar("train/loss", loss, step)
writer.add_scalar("val/l2_error", l2_err, step)
writer.add_images("val/predictions", viz_images, step)

# Launch: tensorboard --logdir runs/ --port 6006
```

### Simple CSV Logging (no deps)
```python
import csv, os
def log_metrics(path, metrics, step):
    exists = os.path.exists(path)
    with open(path, 'a', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['step'] + list(metrics.keys()))
        if not exists: w.writeheader()
        w.writerow({'step': step, **metrics})
```

## 4. GPU Monitoring

### Quick Status
```bash
# GPU utilization + memory
nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader,nounits

# Watch mode
watch -n 2 nvidia-smi

# Process-level GPU usage
nvidia-smi pmon -s um -d 5
```

### Automated GPU Check Script
```bash
#!/bin/bash
# scripts/gpu-status.sh — Pretty GPU summary
nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu \
  --format=csv,noheader,nounits | while IFS=, read idx name util mem_used mem_total temp; do
  pct=$((mem_used * 100 / mem_total))
  bar=$(printf '█%.0s' $(seq 1 $((pct/5))))$(printf '░%.0s' $(seq 1 $((20-pct/5))))
  echo "GPU$idx [$bar] ${mem_used}/${mem_total}MB (${util}% util, ${temp}°C)"
done
```

## 5. Checkpoint Management

```bash
# List checkpoints sorted by step
ls -lt /data/checkpoints/exp001/checkpoint-* | head -10

# Disk usage
du -sh /data/checkpoints/*/

# Clean old checkpoints (keep last 3)
ls -dt /data/checkpoints/exp001/checkpoint-* | tail -n +4 | xargs rm -rf

# Quick checkpoint info
python3 -c "
import torch, sys
ckpt = torch.load(sys.argv[1], map_location='cpu', weights_only=False)
if 'global_step' in ckpt: print(f'Step: {ckpt[\"global_step\"]}')
if 'epoch' in ckpt: print(f'Epoch: {ckpt[\"epoch\"]}')
if 'model_state_dict' in ckpt:
    params = sum(p.numel() for p in ckpt['model_state_dict'].values())
    print(f'Params: {params/1e6:.1f}M')
" /data/checkpoints/exp001/checkpoint-10000/pytorch_model.bin
```

## 6. Results Comparison Table

When comparing experiments, generate a markdown table:

```markdown
| Experiment | Vision | LLM | LR | Epochs | L2↓ | Col.Rate↓ | Route% ↑ |
|-----------|--------|-----|-----|--------|------|-----------|----------|
| baseline | CLIP | Llama-7B | 2e-5 | 20 | 1.82 | 0.15 | 78.3 |
| +unfreeze_vis | CLIP | Llama-7B | 2e-5 | 20 | 1.54 | 0.12 | 82.1 |
| +dinov2 | DINOv2 | Llama-7B | 2e-5 | 20 | 1.41 | 0.10 | 84.7 |
```

Use mermaid-diagrams skill to visualize training curves or architecture comparisons when helpful.

## 7. Experiment Checklist

Before starting a new experiment:
- [ ] Config YAML created and committed to git
- [ ] Baseline results reproduced
- [ ] Only ONE variable changed from baseline
- [ ] Sufficient GPU memory (dry run 1 step first)
- [ ] Logging configured (W&B / TB)
- [ ] Checkpoint saving configured
- [ ] Expected training time estimated

After experiment:
- [ ] Results logged in comparison table
- [ ] Best checkpoint saved / uploaded
- [ ] Findings documented (what worked, what didn't)
- [ ] Config diff noted vs baseline
