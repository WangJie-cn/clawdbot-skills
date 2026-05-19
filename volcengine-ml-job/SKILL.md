# Volcengine ML Platform 自定义任务管理

## 概述
通过火山引擎机器学习平台 API 提交、监控、停止自定义训练/推理任务。

## 环境
- SDK: `volcengine-python-sdk` (pip install volcengine-python-sdk)
- 模块: `volcenginesdkmlplatform20240701`
- Region: `cn-shanghai`
- 认证: AK/SK

## 凭证
```
AK: <YOUR_VOLCENGINE_AK>
SK: <YOUR_VOLCENGINE_SK>
```

## 平台配置
- Resource Queue: `q-20251217211841-589jj`
- Image: `iag-ad-01-cn-shanghai.cr.volces.com/ad/drivevla-nvidia:latest`
- VePFS: id=`vepfs-cnsh0128f002ada2`, sub_path=`iag_ad_vepfs_volc`, mount=`/iag_ad_vepfs_volc/iag_ad_vepfs_volc`
- Framework: PyTorch
- 默认 GPU: NVIDIA-L4, family=ml.gni3, cpu=10, mem=56GiB
- Project: default

## API 初始化

```python
import volcenginesdkcore
import volcenginesdkmlplatform20240701 as mlp

configuration = volcenginesdkcore.Configuration()
configuration.ak = "<YOUR_VOLCENGINE_AK>"
configuration.sk = "<YOUR_VOLCENGINE_SK>"
configuration.region = "cn-shanghai"

api = mlp.MLPLATFORM20240701Api(volcenginesdkcore.ApiClient(configuration))
```

## 提交任务 (CreateJob)

```python
req = mlp.CreateJobRequest(
    name="my_job_name",
    project_name="default",
    resource_config=mlp.ResourceConfigForCreateJobInput(
        resource_queue_id="q-20251217211841-589jj",
        priority=6,
        preemptible=False,
        max_runtime_seconds=864000,  # 10 days
        roles=[
            mlp.RoleForCreateJobInput(
                name="worker",
                replicas=10,  # worker 数量
                resource=mlp.ResourceForCreateJobInput(
                    type="Flexible",
                    flexible_resource_claim=mlp.FlexibleResourceClaimForCreateJobInput(
                        cpu=10.0,
                        memory_gi_b=56.0,
                        gpu_count=1.0,
                        gpu_type="NVIDIA-L4",
                        family="ml.gni3",
                        rdma_eni_count=0,
                    ),
                ),
                node_affinity_spec=mlp.NodeAffinitySpecForCreateJobInput(
                    gpucpu_node_preference="GPURequired",
                    strategy_type="User",
                ),
            ),
        ],
    ),
    runtime_config=mlp.RuntimeConfigForCreateJobInput(
        command="bash /path/to/script.sh",
        framework="PyTorch",
        image=mlp.ImageForCreateJobInput(
            type="VolcEngine",
            url="iag-ad-01-cn-shanghai.cr.volces.com/ad/drivevla-nvidia:latest",
        ),
    ),
    storage_config=mlp.StorageConfigForCreateJobInput(
        storages=[
            mlp.StorageForCreateJobInput(
                type="Vepfs",
                mount_path="/iag_ad_vepfs_volc/iag_ad_vepfs_volc",
                read_only=False,
                config=mlp.ConfigForCreateJobInput(
                    vepfs=mlp.VepfsForCreateJobInput(
                        id="vepfs-cnsh0128f002ada2",
                        sub_path="iag_ad_vepfs_volc",
                        file_system_name="iag_ad_vepfs_volc",
                    ),
                ),
            ),
        ],
    ),
)

resp = api.create_job(req)
print(f"Job ID: {resp.id}")
```

## 查看状态 (GetJob)

```python
detail = api.get_job(mlp.GetJobRequest(id="t-xxxxxxxx-xxxxx"))
state = detail.status.get("state")  # Queueing / Running / Success / Failed / Stopped
message = detail.status.get("message")
start_time = detail.status.get("start_time")
end_time = detail.status.get("end_time")
```

## 停止任务 (StopJob)

```python
api.stop_job(mlp.StopJobRequest(id="t-xxxxxxxx-xxxxx"))
```

## 列出任务 (ListJobs)

```python
resp = api.list_jobs(mlp.ListJobsRequest(
    page_number=1,
    page_size=10,  # 最小 10
    sort_by="CreateTime",
    sort_order="Descend",
    create_time_after="2026-05-10T00:00:00Z",  # 可选过滤
    # state="Running",  # 可选: Queueing/Running/Success/Failed/Stopped
    # name_contains="eval",  # 可选
))
for item in resp.items:
    print(f"{item.id} | {item.name} | {item.status.get('state')}")
```

## 列出实例 (ListJobInstances)

```python
resp = api.list_job_instances(mlp.ListJobInstancesRequest(job_id="t-xxx"))
for inst in resp.items:
    print(f"  worker-{inst.index} | IP: {inst.ips} | status: {inst.status}")
```

## 分布式任务注意事项

平台会为每个 worker 注入环境变量:
- `MLP_WORKER_NUM`: 总 worker 数
- `MLP_ROLE_INDEX`: 当前 worker 的 rank (0-based)
- `MLP_WORKER_GPU`: 每个 worker 的 GPU 数
- `MLP_WORKER_0_HOST`: rank 0 的 hostname/IP

脚本中通过这些变量配置 torchrun:
```bash
export NNODES="${MLP_WORKER_NUM:-1}"
export NODE_RANK="${MLP_ROLE_INDEX:-0}"
export NPROC_PER_NODE="${MLP_WORKER_GPU:-1}"
export MASTER_ADDR="${MLP_WORKER_0_HOST:-127.0.0.1}"
```

## 日志
SDK 没有日志 API，日志只能在火���云控制台查看。可通过共享存储 (VePFS) 上的输出文件监控进度。

## 现有脚本
- 提交/状态/日志工具: `/home/SENSETIME/wangjie8/submit_eval_job.py`
- 用法: `python3 submit_eval_job.py submit --repo runtime_logs --workers 10`
- 用法: `python3 submit_eval_job.py status <job_id>`
