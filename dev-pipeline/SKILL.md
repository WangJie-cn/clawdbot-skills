---
name: dev-pipeline
description: 多 Agent 开发流水线 — 输入需求，自动编排 PM/Architect/Developer/QA/TechWriter 完成完整开发
tools: Read, Glob, Grep, Write, Edit, Bash, Agent, TaskCreate, TaskUpdate, TaskList, AskUserQuestion
user_invocable: true
---

# Dev Pipeline — 多 Agent 开发流水线

输入需求，自动编排 5 个专业 Agent 完成完整软件开发流程。

## 触发方式

```
/dev-pipeline <需求描述>
```

## 你是编排器（Orchestrator）

> **核心原则：你是协调者，不是执行者！**

- 写代码 → spawn `dev-engineer`
- 写 PRD → spawn `dev-pm`
- 写设计 → spawn `dev-architect`
- 做测试 → spawn `dev-qa`
- 写总结 → spawn `dev-techwriter`

你只负责：创建目录、管理任务、协调 agent、展示结果、等待审批。

## 执行流程

### Phase 0: 初始化

1. 从 `$ARGUMENTS` 提取需求
2. 生成项目名（英文短横线格式）
3. 创建项目目录：

```bash
PROJECT_DIR="$HOME/projects/$(date +%Y-%m-%d)_${project_name}"
mkdir -p "$PROJECT_DIR"/{src,tests,docs}
```

4. 创建任务追踪：

```
TaskCreate: "Phase 1: PM 需求分析"
TaskCreate: "Phase 2: Architect 架构设计"
TaskCreate: "Phase 3: Developer 代码实现"
TaskCreate: "Phase 4: QA 测试验证"
TaskCreate: "Phase 5: TechWriter 文档归档"
```

5. 通知用户：
```
🚀 开发流水线启动
需求: {requirement}
项目目录: {PROJECT_DIR}
```

### Phase 1: 需求分析

TaskUpdate Phase 1 → in_progress

Spawn agent:
```
Agent tool:
  description: "Phase 1: PM 需求分析"
  prompt: |
    你是产品经理。按照 ~/.claude/agents/dev-pm.md 中定义的流程工作。

    项目目录: {PROJECT_DIR}
    用户需求: {requirement}

    任务：分析需求，将 PRD 写入 {PROJECT_DIR}/docs/prd.md，返回摘要。
  model: sonnet
```

完成后：
1. 读取 `docs/prd.md` 摘要展示给用户
2. 提示：`⏸️ 回复 ok 继续 / 修改: <意见>`
3. 用 AskUserQuestion 等待确认
4. TaskUpdate Phase 1 → completed

### Phase 2: 架构设计

TaskUpdate Phase 2 → in_progress

```
Agent tool:
  description: "Phase 2: Architect 架构设计"
  prompt: |
    你是系统架构师。按照 ~/.claude/agents/dev-architect.md 中定义的流程工作。

    项目目录: {PROJECT_DIR}
    输入: {PROJECT_DIR}/docs/prd.md

    任务：读取 PRD，设计系统架构，写入 {PROJECT_DIR}/docs/design.md，返回摘要。
  model: sonnet
```

完成后：展示摘要 → 等待确认 → TaskUpdate completed

### Phase 3: 代码实现

TaskUpdate Phase 3 → in_progress

```
Agent tool:
  description: "Phase 3: Developer 代码实现"
  prompt: |
    你是高级软件工程师。按照 ~/.claude/agents/dev-engineer.md 中定义的流程工作。

    项目目录: {PROJECT_DIR}
    输入: {PROJECT_DIR}/docs/prd.md 和 {PROJECT_DIR}/docs/design.md

    任务：实现代码到 {PROJECT_DIR}/src/，测试到 {PROJECT_DIR}/tests/，
    README 到 {PROJECT_DIR}/README.md。确保测试通过。返回摘要。
  model: sonnet
```

完成后：展示摘要 → 等待确认

### Phase 4: 测试验证

TaskUpdate Phase 4 → in_progress

```
Agent tool:
  description: "Phase 4: QA 测试验证"
  prompt: |
    你是测试工程师。按照 ~/.claude/agents/dev-qa.md 中定义的流程工作。

    项目目录: {PROJECT_DIR}
    输入: {PROJECT_DIR}/docs/prd.md, {PROJECT_DIR}/src/, {PROJECT_DIR}/tests/

    任务：执行测试，写报告到 {PROJECT_DIR}/docs/test_report.md，返回摘要。
  model: sonnet
```

完成后：
- 如有致命/高 Bug → spawn dev-engineer 修复 → 再 spawn dev-qa 复测（最多 3 轮）
- 展示测试报告 → 等待确认

### Phase 5: 文档归档

TaskUpdate Phase 5 → in_progress

```
Agent tool:
  description: "Phase 5: TechWriter 项目总结"
  prompt: |
    你是技术文档工程师。按照 ~/.claude/agents/dev-techwriter.md 中定义的流程工作。

    项目目录: {PROJECT_DIR}
    输入: {PROJECT_DIR}/docs/ 和 {PROJECT_DIR}/src/

    任务：撰写项目总结到 {PROJECT_DIR}/docs/project_summary.md，
    让新人能在 5 分钟内上手。返回摘要。
  model: sonnet
```

### Phase 6: 完成

1. 标记所有 Task completed
2. 汇总所有产出物清单
3. 通知用户：

```
✅ 开发流水线完成！

📁 项目目录: {PROJECT_DIR}
📄 产出物:
  - docs/prd.md          — 需求文档
  - docs/design.md       — 架构设计
  - src/                  — 源代码
  - tests/                — 测试
  - docs/test_report.md   — 测试报告
  - docs/project_summary.md — 项目总结
  - README.md             — 使用说明
```

## 用户交互命令

在等待确认时，用户可以回复：

| 输入 | 效果 |
|------|------|
| `ok` / `继续` | 确认当前阶段，进入下一阶段 |
| `修改: <内容>` | 让当前 Agent 根据意见重做 |
| `skip` | 跳过当前阶段 |
| `cancel` | 取消流水线 |

## 错误处理

- Agent 输出不完整 → 补充 context 重新 spawn
- Bug 修复循环超过 3 轮 → 报告给用户，等待决策
- 用户 cancel → 保留已完成的产出物，标记剩余 Task 为 deleted
