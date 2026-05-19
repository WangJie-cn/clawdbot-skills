---
name: experiment-report
description: Use when writing ML experiment comparison reports, A/B test results, ablation studies, or model evaluation analysis. Triggered by requests to compare two model runs, analyze training metrics, or document experiment findings in markdown format compatible with Obsidian.
---

# ML Experiment Report

## Overview

Structured markdown format for ML experiment comparison reports. Produces Obsidian-compatible tables with aligned columns, MLflow links, and layered analysis (overview → metrics → per-sample → root cause → next steps).

## Document Structure

```
# 标题（方案名 vs Baseline）

## 实验概述          ← 两列对比表：Run ID、链接、架构差异
## 核心指标对比       ← 训练指标 + 推理指标，分 section
## 分层/细粒度分析    ← 按难度/场景/类别/distance/num_rec 拆分
## 消融实验          ← 翻转/mask 关键特征，验证信号是否有效
## 根因分析          ← 编号列表，每条有数据支撑
## 改进建议          ← 短期/中期表格，含预期效果
```

## Table Format Rules

1. **列对齐**：用空格填充使列宽一致，Obsidian 渲染更美观
2. **分隔行**：用 `-` 填充，宽度与列头匹配（如 `| --------------- |`）
3. **加粗标注**：差异显著的数值用 `**加粗**`
4. **单位紧跟数值**：`1.4284 m` 而非 `1.4284`
5. **差异列**：用 `+/-` 前缀 + 百分比 + 定性描述（如 `**+20.5% 更差**`）

## 实验概述表模板

```markdown
| | 实验方案 (方案名) | Baseline |
|---|---|---|
| **Run ID** | `run_id_hash` | `run_id_hash` |
| **MLflow** | [方案名](http://mlflow-url/runs/xxx) | [baseline](http://mlflow-url/runs/yyy) |
| **代码路径** | `path/to/experiment/code` | `path/to/baseline/code` |
| **Status** | FINISHED (step N) | FINISHED (step M) |
| **关键架构差异** | 描述实验组的改动 | 描述对照组 |
| **数据** | 数据集描述 | 同左 |
```

## 指标对比表模板

```markdown
| 指标                    | 实验组 (step N)        | baseline (step N)    | 差异              |
| --------------------- | -------------------- | -------------------- | --------------- |
| **val/loss**          | 0.0541               | 0.0449               | **+20.5% 更差**   |
| **val/metric_a**      | 0.1576 m             | 0.1567 m             | +0.6% 持平        |
| **val/metric_b**      | 0.9091 m             | 0.7953 m             | **+14.3% 更差**   |
```

差异列规则：
- `> 10%` 差异：加粗 + "更差/更好"
- `< 5%` 差异："持平"
- `5-10%` 差异："略好/略差"

## 分层分析表模板

按某个维度（难度、场景类型、distance、num_rec）拆分结果：

```markdown
| 维度区间        | 样本数  | 实验 ADE  | Base ADE  | Diff          | 实验更好比例 |
| ------------- | ----- | --------- | --------- | ------------- | --------- |
| [0, 0.5) 简单  | 3,388 | 0.79 m    | 0.34 m    | **+0.45 m**   | 19.5%     |
| [2.0, 3.0) 困难 | 2,810 | 2.02 m    | 2.42 m    | **-0.40 m**   | 69.4%     |
```

**常用分层维度（来自 DriveVLA 实验经验）：**
- 按 baseline ADE 难度分层：[0,0.5) [0.5,1) [1,2) [2,3) [3,5) [5+)
- 按 distance 分层：<50m / 50-200m / 200-500m / >500m
- 按 num_rec（推荐车道数量）分层：0 / 1 / 2 / 3+
- 按 sample_label 分层：直行 / 变道 / 关键帧

## 消融实验模板

验证某个特征是否真正起作用（翻转/mask 该特征，观察 ADE 变化）：

```markdown
### 消融：翻转 foreground_lane

| clip | ori ADE | flip ADE | diff |
| ---- | ------- | -------- | ---- |
| clip_xxx | 0.64 m | 0.64 m | -0.002 m |

| 统计 | 值 |
|------|---|
| mean diff | -0.002 m |
| 几乎相同 (|diff|≤0.01m) | 90% |

**结论**：翻转该特征对预测几乎无影响 → 该特征未被模型有效利用。
```

## 根因分析格式

用编号 `###` 子标题，每条包含：
- 一句话结论
- 数据支撑（引用上面的表格数据）
- 可选：代码/权重分析的 code block

```markdown
### 1. 标题（一句话结论）

具体描述 + 数据引用。

### 2. 权重分析佐证

| 模块部分 | norm | mean_abs | 占比 |
| ------- | ---- | -------- | ---- |
| routing | 1.41 | 0.0062   | 100% |
| lane    | 0.59 | 0.0035   | 42%  |
```

## 改进建议表模板

```markdown
### 短期（快速验证）

| # | 方案           | 预期效果     |
| - | ------------ | -------- |
| 1 | **方案名**：描述 | 预期效果描述 |

### 中期

| # | 方案           | 预期效果     |
| - | ------------ | -------- |
| 3 | **方案名**：描述 | 预期效果描述 |
```

## Common Mistakes

- 表格列不对齐 → Obsidian 虽能渲染但源码难读，用空格填充
- 缺少单位 → 所有物理量必须带单位（m, %, ms）
- 差异列只写数字不写定性 → 读者需要快速判断好坏
- 分析没有数据支撑 → 每个结论必须引用具体数值
- 改进建议太抽象 → 必须包含具体操作和预期效果
- 忘记消融实验 → 新特征必须验证"翻转/mask 后是否有影响"，否则无法判断特征是否被模型利用
- 只看总体 ADE → 必须分层分析，总体持平可能掩盖了"简单场景恶化 + 困难场景改善"的抵消效应
