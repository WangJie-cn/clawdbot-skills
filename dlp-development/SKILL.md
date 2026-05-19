# DLP Development Skill

## 概述

**DLP (Deep Learning Planning) 字段开发闭环**：从 proto 字段新增 → C++ 代码开发 → 编译装包验证 → 可视化适配 → Gerrit 提交 → Jenkins 编译 → 数据工厂更新的完整流程。

**⚠️ 重要：所有代码操作都在开发机上进行，不需要同步到本地！**

**适用场景：**
- 需要在 `dlp_raw_data.proto` 中添加新字段
- 修改 perception 代码来填充新字段
- 验证数据生产是否正确输出新字段
- 提交代码到 Gerrit 并触发 Jenkins CI
- 更新数据工厂 Docker 镜像
- 适配可视化工具展示新字段

**触发关键词：** DLP, dlp, proto, 可视化, visualization, perception, 编译, 数据生产, data factory, meta.json, PB文件, dlp_raw_data, gerrit, jenkins

---

## 环境信息

### 开发机（所有操作都在这里进行）

| 属性 | 值 |
|------|---|
| SSH 连接 | `ssh -p 2222 root@172.31.15.180` |
| DLP 代码根目录 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/` |
| Perception Camera SDK | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/perception_camera_sdk/` |
| Node 代码 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/node/` |
| 数据工厂 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory/` |
| 可视化工具 | `/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/metacanvas/` |
| 可视化地址 | `http://172.31.15.180:8080/DLP` |

### CI/CD 配置

```bash
# Jenkins
JENKINS_URL=http://jenkins.hs.senseauto.com
JOB_PATH=view/thor/job/senseauto-pilotrscl-thor-vd-dlp
JENKINS_USER=wangjie8@sensetime.com
JENKINS_TOKEN=11e41946e7248a57033e98621674ecf46a

# Gerrit
GERRIT_TARGET_BRANCH=pilotrscl_thor_vd-dlp
```

---

## S3/TOS 文件操作

**⚠️ 重要：下载 S3 文件必须使用数据工厂的 `client.py`，不要用 `ads-cli`！**

### S3Client 使用方法

位置：`/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory/common/client.py`

```python
import sys
import logging
sys.path.insert(0, '/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory')
from common.client import S3Client

logger = logging.getLogger(__name__)
client = S3Client(logger)

# 下载文件
s3_path = "s3://vd-dlp-data-new/dlpReplayerGt/.../file.pb"
data = client.get_file(s3_path)
with open("/tmp/file.pb", "wb") as f:
    f.write(data)

# 检查文件是否存在
exists = client.file_exists(s3_path)

# 列出目录下的文件
files = client.list_files("s3://vd-dlp-data-new/path/to/dir/", suffix=".pb")

# 列出子目录
dirs = client.list_directories("s3://vd-dlp-data-new/path/")

# 上传文件到 TOS
client.upload_file("/tmp/local.pb", "tos://bucket/path/file.pb")
```

### Bucket 说明

| Bucket | 协议 | 说明 |
|--------|------|------|
| `vd-dlp-data-new` | `s3://` | 专有云，通过 AOSS 访问 |
| `vd-dlp-data-new` | `tos://` | 火山云 TOS |
| `hs-temp-parser` | `s3://` 或 `tos://` | 火山云 TOS |

---

## 数据生产（独立任务）

当只需要跑数据生产（不涉及代码开发）时，使用以下流程：

### 固定路径

```bash
DATA_FACTORY_DIR="/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory"
DEVBOX_SSH="ssh -p 2222 root@172.31.15.180"
```

### Step 1: 下载 meta.json

使用 S3Client 下载（推荐）：

```bash
ssh -p 2222 root@172.31.15.180
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory
conda activate dlp-data-factory

python3 << 'PYEOF'
import sys
import logging
sys.path.insert(0, '.')
from common.client import S3Client

logger = logging.getLogger(__name__)
client = S3Client(logger)

s3_path = "s3://vd-dlp-data-new/dlpReplayerGt/.../meta.json"
data = client.get_file(s3_path)
with open("/tmp/meta.json", "wb") as f:
    f.write(data)
print("Downloaded to /tmp/meta.json")
PYEOF
```

### Step 2: 执行数据生产

```bash
$DEVBOX_SSH "cd ${DATA_FACTORY_DIR} && \
    conda activate dlp-data-factory && \
    python run.py --work-path data/ --meta-file /tmp/meta.json \
    --only-dump --dump-mode thor/offline_x86_produce_fillback"
```

**⚠️ 注意：不要用 `auto_run.py`，那是错误的脚本！**

### Step 3: 检查输出

```bash
# PB 文件输出目录
PB_OUTPUT_DIR="/tmp/logs/one_frame_all_data"

# 检查 PB 数量
$DEVBOX_SSH "ls ${PB_OUTPUT_DIR}/*.pb 2>/dev/null | wc -l"

# 检查 replay 进度
$DEVBOX_SSH "tmux capture-pane -t auto_run:auto_run_window.2 -p | tail -5"
```

---

## 代码架构

### 核心目录结构

```
senseauto-perception-camera/
├── perception_camera_sdk/
│   └── src/
│       ├── common/proto/
│       │   └── dlp_raw_data.proto          # ⭐ Proto 定义文件
│       │
│       └── vd_dlp/                          # ⭐ DLP 数据生产核心代码
│           ├── dlp_preprocess_op.cpp/hpp   # 预处理算子（数据收集入口）
│           ├── dlp_dump_data_op.cpp/hpp    # 数据转储算子
│           │
│           └── dlp_data_produce/            # ⭐ 数据生产核心模块
│               ├── dlp_data_produce_manager.cpp/hpp  # 数据生产管理器
│               ├── dlp_data_structures.hpp           # 数据结构定义
│               ├── proto_fillers.cpp/hpp             # Proto 填充器（总入口）
│               ├── proto_filler_agent.cpp/hpp        # Agent 字段填充器
│               ├── dlp_agent_data.hpp                # Agent 数据结构
│               ├── dlp_trajectory_collector.cpp/hpp  # 轨迹收集器
│               ├── dlp_coordinate_transform.cpp/hpp  # 坐标变换
│               └── async_writer.cpp/hpp              # 异步写入器
│
└── node/
    └── setup_env.sh                         # 编译脚本
```

### 数据流向

```
┌─────────────────────────────────────────────────────────────────┐
│                        数据生产流程                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  传感器数据 ──→ dlp_preprocess_op.cpp ──→ RawDataCache          │
│                      │                         │                │
│                      ▼                         ▼                │
│            收集 Agent/Ego/Laneline 等    缓存原始数据            │
│                      │                         │                │
│                      ▼                         ▼                │
│         DLPDataProduceManager::ProduceFrameData()               │
│                      │                                          │
│                      ▼                                          │
│         FrameTemporalCache (时间窗口帧缓存)                      │
│                      │                                          │
│                      ▼                                          │
│         FlushReadyFrameCaches() ──→ SaveRawData()               │
│                      │                                          │
│                      ▼                                          │
│         Proto Fillers (proto_fillers.cpp)                       │
│                      │                                          │
│    ┌─────────────────┼─────────────────┐                        │
│    ▼                 ▼                 ▼                        │
│ ProtoFillerAgent  ProtoFillerEgo  ProtoFillerLaneline ...       │
│    │                 │                 │                        │
│    ▼                 ▼                 ▼                        │
│         ┌─────────────────────────────────┐                     │
│         │      DLPRawData (protobuf)      │                     │
│         └─────────────────────────────────┘                     │
│                      │                                          │
│                      ▼                                          │
│         AsyncWriter ──→ 写入 .pb 文件                            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 完整开发流程

### Phase 1: Proto 字段新增

#### Step 1.1: 编辑 Proto 定义

```bash
ssh -p 2222 root@172.31.15.180
vim /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/perception_camera_sdk/src/common/proto/dlp_raw_data.proto
```

**添加字段示例：**

```protobuf
// 1. 添加枚举（如果需要）
enum MyNewStatus {
    MY_STATUS_UNKNOWN = 0;
    MY_STATUS_FALSE = 1;
    MY_STATUS_TRUE = 2;
}

// 2. 在消息中添加字段（使用下一个可用的 field number）
message AgentData {
    // ... 现有字段 ...
    MyNewStatus my_new_status = 26;  // 新增
}
```

### Phase 2: C++ 数据结构更新

#### Step 2.1: 更新 `dlp_data_structures.hpp`

```cpp
// 在 RawDataCache::AgentMeta 中添加字段
struct AgentMeta {
    // ... 现有字段 ...
    proto::MyNewStatus my_new_status = proto::MY_STATUS_UNKNOWN;
};
```

#### Step 2.2: 更新 `proto_filler_agent.hpp` 中的 `AgentSample`

```cpp
struct AgentSample {
    // ... 现有字段 ...
    proto::MyNewStatus my_new_status = proto::MY_STATUS_UNKNOWN;
};
```

### Phase 3: 数据收集与填充

在 `dlp_preprocess_op.cpp` 和 `proto_filler_agent.cpp` 中收集和填充新字段。

### Phase 4: 编译、装包与验证

#### Step 4.1: 编译装包

`setup_env.sh` 会同时完成编译和装包：

```bash
ssh -p 2222 root@172.31.15.180
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/node
bash setup_env.sh L4 tgz

# 验证安装
senseauto-pkm list | grep perception-camera
```

#### Step 4.2: 数据生产验证

生产 PB 文件验证新字段是否正确填充：

**⚠️ 重要：每次跑数据生产前必须清理以下目录！**

```bash
DATA_FACTORY_DIR="/iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory"
PB_OUTPUT_DIR="/tmp/logs/one_frame_all_data"

# ⭐ 必须清理！否则会跳过生产
rm -rf /tmp/logs/one_frame_all_data
rm -rf /tmp/logs/dlp_raw_data
rm -rf ${DATA_FACTORY_DIR}/dumping/logs    # 不删这个会导致跳过生产！
mkdir -p /tmp/golden_run                    # work-path 目录必须存在

# 执行数据生产
cd ${DATA_FACTORY_DIR}
python run.py --work-path data --meta-file /tmp/meta.json \
    --dump-mode thor/offline_x86_produce_fillback --only-dump

# 检查 PB 输出
ls ${PB_OUTPUT_DIR}/*.pb 2>/dev/null | wc -l
```

#### Step 4.3: PB 字段验证

验证新增字段是否正确填充：

```bash
# 在开发机上验证 PB
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/metacanvas
source .venv/bin/activate

python3 << 'PYEOF'
import glob
import sys
sys.path.insert(0, 'src/common/data/source')
from dlp_pb2 import DLPRawData

pb_files = sorted(glob.glob("/tmp/logs/one_frame_all_data/*.pb"))[:10]
print(f"检查前 {len(pb_files)} 个 PB 文件...")

for f in pb_files:
    data = DLPRawData()
    with open(f, "rb") as fh:
        data.ParseFromString(fh.read())
    
    fname = f.split("/")[-1]
    
    # 检查新字段（根据实际添加的字段修改）
    for i, agent in enumerate(data.agents[:3]):
        print(f"{fname} agent[{i}]: field_value={agent.new_field}")

print("\n✅ PB 字段验证完成")
PYEOF
```

验证通过后，继续下一步提交代码。

---

## Phase 5: 可视化适配

### Step 5.1: 更新可视化 Proto

```bash
ssh -p 2222 root@172.31.15.180

cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/metacanvas
source .venv/bin/activate

python -m grpc_tools.protoc \
    --python_out=src/common/data/source \
    -I /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/perception_camera_sdk/src/common/proto \
    /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/perception_camera_sdk/src/common/proto/dlp_raw_data.proto

mv src/common/data/source/dlp_raw_data_pb2.py src/common/data/source/dlp_pb2.py
rm -rf src/common/data/source/__pycache__ src/metacanvas/dlp/__pycache__
```

### Step 5.2: 修改 Parser 添加字段映射

编辑 `src/metacanvas/dlp/parser.py`，添加新字段的映射。

### Step 5.3: 重启可视化服务并验证

```bash
bash shutdown.sh && bash run.sh
# 访问 http://172.31.15.180:8080/DLP 验证新字段显示正确
```

---

## Phase 6: Gerrit 提交 & Jenkins 编译

**⚠️ 重要：代码直接在开发机上提交到 Gerrit，不需要同步到本地！**

### Step 6.1: 提交 perception_camera_sdk

```bash
ssh -p 2222 root@172.31.15.180

cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/perception_camera_sdk

# 安装 commit-msg hook（生成 Change-Id）
scp -p -P 29418 wangjie8@gerrit.senseauto.com:hooks/commit-msg .git/hooks/

# 检查修改
git status
git diff

# 添加并提交
git add src/common/proto/dlp_raw_data.proto
git add src/vd_dlp/dlp_data_produce/*.cpp
git add src/vd_dlp/dlp_data_produce/*.hpp
git commit -m "feat(dlp): add new field xxx"

# 定义 topic 名称（perception_camera_sdk 和 node 必须使用相同的 topic！）
TOPIC_NAME="dlp_new_field_$(date +%Y%m%d)"

# 推送到 Gerrit
git push origin HEAD:refs/for/pilotrscl_thor_vd-dlp%topic=${TOPIC_NAME}
```

### Step 6.2: 提交 node（如果有修改）

```bash
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/node

# 检查是否有修改
git status

# 如果有修改，添加并提交
git add .
git commit -m "feat(dlp): add new field xxx (node)"

# 使用相同的 topic！
git push origin HEAD:refs/for/pilotrscl_thor_vd-dlp%topic=${TOPIC_NAME}
```

### Step 6.3: 触发 Jenkins 构建

⚠️ **重要**：Jenkins 有级联参数（CascadeChoiceParameter），使用 `buildWithParameters` 无法正确设置。
必须使用 `/build` 端点 + JSON 格式提交所有参数。

**参数配置说明：**
- **BASE TOPIC (REVISION)**：固定为 `dump_dev_l4_v003_gop`（基础开发分支）
- **TOPIC_EXTEND**：你提交的新 topic 名称
- **CUSTOM_IMAGE**：`registry.sensetime.com/senseauto-ci-image/adas/common_docker:1.9_20260101`

```bash
# Jenkins 配置
JENKINS_URL="http://jenkins.hs.senseauto.com"
JOB_PATH="view/thor/job/senseauto-pilotrscl-thor-vd-dlp"
JENKINS_USER="wangjie8@sensetime.com"
JENKINS_TOKEN="11e41946e7248a57033e98621674ecf46a"

# 你的 topic 名称（与 Gerrit push 时的 topic 相同）
TOPIC_NAME="dlp_your_feature_$(date +%Y%m%d)"

# 获取当前最新构建号
LAST_BUILD=$(curl -s -u "${JENKINS_USER}:${JENKINS_TOKEN}" \
    "${JENKINS_URL}/${JOB_PATH}/lastBuild/buildNumber")

# ⭐ 使用 JSON 格式触发构建（绕过级联参数问题）
curl -s -X POST "${JENKINS_URL}/${JOB_PATH}/build" \
    -u "${JENKINS_USER}:${JENKINS_TOKEN}" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    --data-urlencode 'json={
        "parameter": [
            {"name": "USE_GIT_TAG", "value": "no"},
            {"name": "TOPIC_BRANCH", "value": "pilotrscl_thor_dev"},
            {"name": "PROJECT_PARALLEL", "value": "pilotmdc-rscl-x86"},
            {"name": "BUILD_MODE", "value": "build_with_topic"},
            {"name": "PARTIAL_TOPIC_NAME", "value": "dump_dev_l4_v003_gop"},
            {"name": "REVISION", "value": "dump_dev_l4_v003_gop"},
            {"name": "PARTIAL_TOPIC_EXTEND_NAME", "value": "'"${TOPIC_NAME}"'"},
            {"name": "TOPIC_EXTEND", "value": "'"${TOPIC_NAME}"'"},
            {"name": "EXTRA_TOPICS", "value": ""},
            {"name": "CMTEST_ENABLE", "value": "no"},
            {"name": "UPDATE_CACHE", "value": "yes"},
            {"name": "DEPLOY", "value": "no"},
            {"name": "BUILD_WITH_UNITTEST", "value": "no"},
            {"name": "ACTION", "value": "build"},
            {"name": "BUILD_ALL", "value": "no"},
            {"name": "TOPIC_CHECK", "value": "yes"},
            {"name": "SIMULATION", "value": "no"},
            {"name": "RELEASE", "value": "none"},
            {"name": "MAKE_DEVELOP", "value": "yes"},
            {"name": "PROJECT_BASE", "value": "dev"},
            {"name": "STAGES", "value": "build-linux-arm,unittest"},
            {"name": "ROBOT_NOTIFY", "value": "yes"},
            {"name": "CI_BUILD_TYPE", "value": "release"},
            {"name": "CLEAN_BUILD", "value": "no"},
            {"name": "CUSTOM_IMAGE", "value": "registry.sensetime.com/senseauto-ci-image/adas/common_docker:1.9_20260101"},
            {"name": "EMAIL_ADDR_LIST", "value": "wangjie8@senseauto.com"}
        ]
    }'

echo "Jenkins 构建已触发，等待新构建号..."

# 轮询等待新构建号
for i in {1..30}; do
    sleep 5
    NEW_BUILD=$(curl -s -u "${JENKINS_USER}:${JENKINS_TOKEN}" \
        "${JENKINS_URL}/${JOB_PATH}/lastBuild/buildNumber")
    if [ "$NEW_BUILD" -gt "$LAST_BUILD" ]; then
        echo "新构建号: #${NEW_BUILD}"
        echo "构建链接: ${JENKINS_URL}/${JOB_PATH}/${NEW_BUILD}/"
        break
    fi
done
```

### Step 6.4: 等待构建完成并获取版本号

**⚠️ 关键：Jenkins `build_with_topic` 模式会产生两套包版本！**
- **base build 包**：`1.YYYYMMDD-HHMMSS-xxxxx`（基础分支编译，先出现）
- **topic merge 包**：`0.YYYYMMDD-HHMMSS-xxxxx`（合入 topic 代码后重新编译，后出现）
- Dockerfile 中必须使用 **topic merge 后的最终包列表**（即 console 中最后一次出现的完整包列表）

**🚫 禁止使用 description 字段提取包版本！description 中只有 base build 包（全部 1.xxx），不是最终版本！**

```bash
BUILD_NUM=${NEW_BUILD}

# 轮询构建状态
while true; do
    RESULT=$(curl -s -u "${JENKINS_USER}:${JENKINS_TOKEN}" \
        "${JENKINS_URL}/${JOB_PATH}/${BUILD_NUM}/api/json" | jq -r '.result')

    if [ "$RESULT" = "SUCCESS" ] || [ "$RESULT" = "UNSTABLE" ]; then
        echo "构建完成: ${RESULT}"

        # ✅ 唯一正确方法：从 consoleText 提取 topic merge 后的包列表
        # ⚠️ 必须筛选含 perception-camera=0. 的行（topic merge 标志）
        # ⚠️ 必须用 tail -1 取最后一行，因为 console 中有多套包版本！
        # ⚠️ 该行是 JSON 格式 "dump": "packages..."，需要用正则提取 dump 字段值
        PACKAGES=$(curl -s -u "${JENKINS_USER}:${JENKINS_TOKEN}" \
            "${JENKINS_URL}/${JOB_PATH}/${BUILD_NUM}/consoleText" | \
            grep 'senseauto-perception-camera=0\.' | tail -1 | \
            python3 -c "
import sys, re
line = sys.stdin.read().strip()
m = re.search(r'\"dump\":\s*\"([^\"]+)\"', line)
if m:
    print(m.group(1))
else:
    print(line)
")
        PERCEPTION_VERSION=$(echo "$PACKAGES" | grep -oP 'senseauto-perception-camera=\K\S+')
        echo "Perception 版本（from console topic merge）: ${PERCEPTION_VERSION}"

        # ✅ 强制验证：perception-camera 必须以 0. 开头（topic build）
        if echo "$PERCEPTION_VERSION" | grep -q '^1\.'; then
            echo "❌ 错误：perception-camera 版本以 1. 开头，这是 base build 的包！"
            echo "必须使用 0. 开头的 topic merge 版本。请重新检查 consoleText。"
            exit 1
        fi
        echo "✅ 版本验证通过：perception-camera 以 0. 开头（topic merge 包）"

        break

    elif [ "$RESULT" = "FAILURE" ]; then
        echo "构建失败！请检查 Jenkins 日志"
        exit 1
    fi

    echo "构建中... (当前状态: $RESULT)"
    sleep 60
done
```

---

## Phase 7: 更新数据工厂 & 提交 MR

**⚠️ 重要：数据工厂代码也在开发机上操作！**

### Step 7.1: 更新 version.config

```bash
ssh -p 2222 root@172.31.15.180

cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory

# 更新 ci_version
# 格式: senseauto-pilotrscl-thor-vd-dlp/{BUILD_NUM}
# 使用 python 或 jq 更新 version.config
python3 -c "
import json
with open('version.config', 'r') as f:
    config = json.load(f)
config['ci_version'] = 'senseauto-pilotrscl-thor-vd-dlp/${BUILD_NUM}'
with open('version.config', 'w') as f:
    json.dump(config, f, indent=2)
"

cat version.config
```

### Step 7.2: 更新 Dockerfile

**⚠️ 关键步骤！必须使用 Step 6.4 获取的最终包列表更新 Dockerfile 中的 senseauto-pkm install 行！**

**🚫 禁止硬编码行号！Dockerfile 的 install 行位置可能变化。必须动态查找 `RUN senseauto-pkm install --module` 所在的行号。**
**⚠️ 真正的 install 行在 `RUN senseauto-pkm clean` + `RUN senseauto-pkm remove all` 之后，不是第 70 行！**

```bash
# ⚠️ 动态查找实际的 senseauto-pkm install --module 行号（排除注释行）
INSTALL_LINE=$(grep -n '^RUN senseauto-pkm install --module' Dockerfile | tail -1 | cut -d: -f1)
echo "找到 install 行: 第 ${INSTALL_LINE} 行"

# 使用 python 替换找到的行
# PACKAGES 变量来自 Step 6.4 获取的最终包列表
python3 << PYEOF
import subprocess
# 动态查找行号
result = subprocess.run(['grep', '-n', '^RUN senseauto-pkm install --module', 'Dockerfile'],
                       capture_output=True, text=True)
lines_found = result.stdout.strip().split('\n')
# 取最后一个匹配（跳过注释中的）
line_num = int(lines_found[-1].split(':')[0])
print(f"替换第 {line_num} 行")

NEW_LINE = 'RUN senseauto-pkm install --module ${PACKAGES}'
with open('Dockerfile', 'r') as f:
    lines = f.readlines()
lines[line_num - 1] = NEW_LINE + '\n'
with open('Dockerfile', 'w') as f:
    f.writelines(lines)
print("Dockerfile updated")
PYEOF

# ✅ 必须验证！检查 perception-camera 版本是否以 0. 开头（topic build）
# ⚠️ 必须确认只有一个非注释的 perception-camera 版本行
echo "=== 验证 Dockerfile 中所有 perception-camera 引用 ==="
grep -n 'senseauto-perception-camera' Dockerfile
echo ""
echo "=== 非注释的 install 行中的版本 ==="
grep '^RUN.*senseauto-perception-camera' Dockerfile | grep -o 'senseauto-perception-camera=[^ ]*'
# 期望输出：senseauto-perception-camera=0.YYYYMMDD-HHMMSS-xxxxx...
# 如果是 1. 开头，说明用了 base build 的包，必须重新获取正确的包列表！
```

### Step 7.3: 更新 Proto 文件

```bash
# 复制最新的 proto 文件
cp /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/perception_camera_sdk/src/common/proto/dlp_raw_data.proto \
   /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory/dumping/proto/dlp_raw_data.proto
```

### Step 7.4: 提交到 GitLab

```bash
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory

# 确保在正确的分支
git checkout develop
git pull origin develop

# 创建新分支（⚠️ 必须以 dev- 开头才能触发 CI 编译镜像！）
BRANCH_NAME="dev-dlp-${FEATURE_NAME}-$(date +%m%d)"
git checkout -b ${BRANCH_NAME}

# ⚠️ 三件套必须全部添加！缺一不可！
git add version.config
git add Dockerfile
git add dumping/proto/dlp_raw_data.proto

# 提交（⚠️ 必须包含 [build] 触发 GitLab CI 编译 Docker 镜像）
git commit -m "[build] feat(dlp): ${FEATURE_NAME}

- Update ci_version to ${BUILD_NUM}
- Update Dockerfile with Jenkins #${BUILD_NUM} packages
- Sync proto fields"

# 推送分支
git push origin ${BRANCH_NAME}

echo "分支已推送: ${BRANCH_NAME}"
echo "创建 MR: https://gitlab.senseauto.com/lizhongzhu/dlp-data-factory/-/merge_requests/new?merge_request[source_branch]=${BRANCH_NAME}"
```

### Step 7.5: 创建 Merge Request

```bash
# GitLab 配置
GITLAB_URL="https://gitlab.senseauto.com"
PROJECT_ID="6180"  # dlp-data-factory project ID
GITLAB_TOKEN="TTn43sJiUUxQFVRaiLRH"  # Personal Access Token

# 创建 Merge Request
curl -s -X POST "${GITLAB_URL}/api/v4/projects/${PROJECT_ID}/merge_requests" \
    -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" \
    -H "Content-Type: application/json" \
    -d '{
        "source_branch": "'"${BRANCH_NAME}"'",
        "target_branch": "develop",
        "title": "[build] feat(dlp): add new field xxx",
        "description": "## 变更内容\n- 更新 ci_version\n- 添加新的 proto 字段",
        "remove_source_branch": true
    }'
```

### Step 7.6: 监控 Pipeline 状态

```bash
# 获取最新 Pipeline
PIPELINE_ID=$(curl -s "${GITLAB_URL}/api/v4/projects/${PROJECT_ID}/pipelines?ref=${BRANCH_NAME}&per_page=1" \
    -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['id'])")

echo "Pipeline ID: ${PIPELINE_ID}"
echo "Pipeline URL: ${GITLAB_URL}/lizhongzhu/dlp-data-factory/-/pipelines/${PIPELINE_ID}"

# 轮询 Pipeline 状态
while true; do
    STATUS=$(curl -s "${GITLAB_URL}/api/v4/projects/${PROJECT_ID}/pipelines/${PIPELINE_ID}" \
        -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")
    
    echo "[$(date '+%H:%M:%S')] Pipeline status: ${STATUS}"
    
    if [ "$STATUS" = "success" ]; then
        echo "✅ Pipeline 完成！镜像已编译成功。"
        break
    elif [ "$STATUS" = "failed" ]; then
        echo "❌ Pipeline 失败！请检查日志。"
        exit 1
    fi
    
    sleep 60
done
```

### Step 7.7: 自动监控 Pipeline 并发送镜像信息

使用 Clawdbot 的 cron 功能监控 GitLab Pipeline，编译完成后自动提取镜像名发送到 Discord：

```bash
# 设置监控任务（通过 Clawdbot cron tool）
# 参数：
#   - JOB_ID: GitLab job ID（docker_build_publish job）
#   - PROJECT_ID: 6180 (dlp-data-factory)
#   - DISCORD_CHANNEL: 目标 Discord 频道 ID
#   - GITLAB_TOKEN: 个人访问令牌

# Cron job 配置示例（每 2 分钟检查一次）：
{
  "name": "GitLab Pipeline #${PIPELINE_ID} 监控",
  "schedule": {"kind": "cron", "expr": "*/2 * * * *", "tz": "Asia/Shanghai"},
  "deleteAfterRun": true,  # 完成后自动删除任务
  "sessionTarget": "isolated",
  "payload": {
    "kind": "agentTurn",
    "message": "检查 GitLab job ${JOB_ID} 状态。用 curl 获取 job 信息：
      - API: https://gitlab.senseauto.com/api/v4/projects/6180/jobs/${JOB_ID}
      - Token: PRIVATE-TOKEN header

      如果 status=success：
      1. 获取 job trace 日志
      2. 提取镜像名（格式: harbor.senseauto.com/xxx/yyy:tag）
      3. 用 message tool 发送到 Discord 通知镜像已就绪

      如果 status=failed：通知失败原因
      如果 status=running/pending：静默等待（HEARTBEAT_OK）",
    "deliver": true,
    "channel": "discord",
    "to": "channel:${DISCORD_CHANNEL}",
    "model": "anthropic/claude-sonnet-4-20250514"
  }
}
```

**手动监控方式（如果不使用 cron）：**

```bash
# 获取 docker_build_publish job ID
JOB_ID=$(curl -s "${GITLAB_URL}/api/v4/projects/6180/pipelines/${PIPELINE_ID}/jobs" \
    -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" | \
    python3 -c "import sys,json; jobs=json.load(sys.stdin); print([j['id'] for j in jobs if j['name']=='docker_build_publish'][0])")

# 轮询 job 状态
while true; do
    JOB_INFO=$(curl -s "${GITLAB_URL}/api/v4/projects/6180/jobs/${JOB_ID}" \
        -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}")

    STATUS=$(echo "$JOB_INFO" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")

    echo "[$(date '+%H:%M:%S')] Job status: ${STATUS}"

    if [ "$STATUS" = "success" ]; then
        # 获取 job trace 提取镜像名
        TRACE=$(curl -s "${GITLAB_URL}/api/v4/projects/6180/jobs/${JOB_ID}/trace" \
            -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}")

        # 提取镜像名（根据实际日志格式调整正则）
        IMAGE_NAME=$(echo "$TRACE" | grep -oP 'harbor\.senseauto\.com/[^\s"]+' | tail -1)

        echo "镜像编译完成！"
        echo "镜像名: ${IMAGE_NAME}"
        break

    elif [ "$STATUS" = "failed" ]; then
        echo "Job 失败！"
        # 获取失败原因
        curl -s "${GITLAB_URL}/api/v4/projects/6180/jobs/${JOB_ID}/trace" \
            -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" | tail -50
        exit 1
    fi

    sleep 60
done
```

### Step 7.8: 合并 MR

Pipeline 成功后，合并 MR 到 develop 分支：

```bash
# 获取 MR IID
MR_IID=$(curl -s "${GITLAB_URL}/api/v4/projects/${PROJECT_ID}/merge_requests?source_branch=${BRANCH_NAME}&state=opened" \
    -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['iid'])")

# 合并 MR
curl -s -X PUT "${GITLAB_URL}/api/v4/projects/${PROJECT_ID}/merge_requests/${MR_IID}/merge" \
    -H "PRIVATE-TOKEN: ${GITLAB_TOKEN}" \
    -H "Content-Type: application/json" \
    -d '{"should_remove_source_branch": true}'

echo "✅ MR 已合并！"
```

---

## 快速参考

### Gerrit Push 命令格式

```bash
# perception_camera_sdk 和 node 必须使用相同的 topic！
git push origin HEAD:refs/for/pilotrscl_thor_vd-dlp%topic=${TOPIC_NAME}
```

### Jenkins 构建链接

```
http://jenkins.hs.senseauto.com/view/thor/job/senseauto-pilotrscl-thor-vd-dlp/{BUILD_NUM}/
```

### 数据工厂 GitLab

```
https://gitlab.senseauto.com/lizhongzhu/dlp-data-factory/-/pipelines
```

### 文件更新清单（三件套，缺一不可！）

| 文件 | 说明 |
|------|------|
| `version.config` | 更新 `ci_version` 为新的 Jenkins 构建号 |
| `Dockerfile` | 用 `grep -n` 动态定位 `RUN senseauto-pkm install --module` 行（在 pkm clean/remove all 之后，🚫 禁止硬编码行号），更新为 topic merge 包列表 |
| `dumping/proto/dlp_raw_data.proto` | 复制最新的 proto 定义 |

**⚠️ Jenkins `build_with_topic` 包版本识别规则：**
- `0.YYYYMMDD-HHMMSS-xxxxx` = topic merge 后重新编译的包（正确）
- `1.YYYYMMDD-HHMMSS-xxxxx` = base build 基础包（仅当该包未被 topic 修改时才正确）
- 🚫 **禁止从 description 字段获取包版本！description 只有 base build 包（全部 1.xxx）**
- ✅ 必须从 consoleText 中 `grep 'senseauto-perception-camera=0\.'` 筛选 topic merge 行
- 该行是 JSON 格式 `"dump": "packages..."`，需要用正则提取 dump 字段值
- 从 console 获取时必须取**最后一次出现**的完整包列表（`tail -1`）
- 获取后必须验证 `senseauto-perception-camera` 版本以 `0.` 开头

---

## 常见问题

### Q1: Gerrit push 报 "no new changes"

```bash
# amend commit 后重推
git commit --amend --no-edit
git push origin HEAD:refs/for/pilotrscl_thor_vd-dlp%topic=${TOPIC_NAME}
```

### Q2: Jenkins 构建 UNSTABLE

UNSTABLE 是正常的（编译警告），不影响后续步骤。只有 FAILURE 才需要检查。

### Q3: 数据工厂 CI 未触发

确保：
1. 分支名以 `dev-` 开头
2. commit message 中包含 `[build]` 标签

---

## 问题排查流程

当 PB 数据出现异常（字段值错误、缺失等）时，按以下流程排查。

**⚠️ 所有操作都在开发机上进行！**

### Step 1: 下载问题 PB 文件

```bash
ssh -p 2222 root@172.31.15.180
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory
conda activate dlp-data-factory

python3 << 'PYEOF'
import sys
import logging
sys.path.insert(0, '.')
from common.client import S3Client

logger = logging.getLogger(__name__)
client = S3Client(logger)

# 替换为实际的 S3 路径
s3_path = "s3://vd-dlp-data-new/dlpReplayerGt/.../xxx.pb"
data = client.get_file(s3_path)
with open("/tmp/bad_pb.pb", "wb") as f:
    f.write(data)
print("Downloaded to /tmp/bad_pb.pb")
PYEOF
```

### Step 2: 解析 PB 确认问题

```bash
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/metacanvas
source .venv/bin/activate

python3 << 'PYEOF'
import sys
sys.path.insert(0, 'src/common/data/source')
from dlp_pb2 import DLPRawData

data = DLPRawData()
with open('/tmp/bad_pb.pb', 'rb') as f:
    data.ParseFromString(f.read())

# 根据问题类型检查相应字段
# 示例：检查 laneline 的 c0-c3
for i, lane in enumerate(data.lanelines[:5]):
    print(f'laneline[{i}]: c0={lane.c0}, c1={lane.c1}, c2={lane.c2}, c3={lane.c3}')

# 示例：检查 agent 字段
for i, agent in enumerate(data.agents[:3]):
    print(f'agent[{i}]: id={agent.id}, type={agent.type}')
PYEOF
```

### Step 3: 代码溯源

根据问题字段，定位相关代码：

```bash
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera

# 搜索字段相关代码
grep -rn "字段名" perception_camera_sdk/src/vd_dlp/ --include="*.cpp" --include="*.hpp"

# 常见排查文件
# Proto 定义
cat perception_camera_sdk/src/common/proto/dlp_raw_data.proto | grep -A5 "字段名"

# 数据结构
cat perception_camera_sdk/src/vd_dlp/dlp_data_produce/dlp_data_structures.hpp | grep -A10 "字段名"

# Proto 填充器（最常出问题）
cat perception_camera_sdk/src/vd_dlp/dlp_data_produce/proto_fillers.cpp | grep -B5 -A10 "字段名"
```

### Step 4: 复现问题

用同一份数据重新生产，确认问题可复现：

```bash
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory

# 先下载对应的 meta.json
# 然后执行数据生产
python run.py --work-path data/ --meta-file /tmp/meta.json \
    --only-dump --dump-mode thor/offline_x86_produce_fillback

# 检查新生成的 PB
ls /tmp/logs/one_frame_all_data/*.pb | head -5
```

### Step 5: 修改代码 & 本地验证

```bash
# 1. 修改代码
vim perception_camera_sdk/src/vd_dlp/dlp_data_produce/xxx.cpp

# 2. 编译装包
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/dlp_code/senseauto-perception-camera/node
bash setup_env.sh L4 tgz

# 3. 重新生产数据
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/data_factory/dlp-data-factory
rm -rf /tmp/logs/one_frame_all_data
python run.py --work-path data/ --meta-file /tmp/meta.json \
    --only-dump --dump-mode thor/offline_x86_produce_fillback

# 4. 验证修复
cd /iag_ad_vepfs_volc/iag_ad_vepfs_volc/wangjie/visual_dump_data/metacanvas
source .venv/bin/activate
# 解析新 PB 检查字段是否正确
```

### Step 6: 提交代码

验证通过后，按「Phase 6: Gerrit 提交 & Jenkins 编译」流程提交代码。

---

## 参考文档

- **可视化访问**：http://172.31.15.180:8080/DLP
- **Gerrit**：https://gerrit.senseauto.com
- **GitLab dlp-data-factory**：https://gitlab.senseauto.com/lizhongzhu/dlp-data-factory
