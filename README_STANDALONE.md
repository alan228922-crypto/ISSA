# ISSA Standalone

ISSA 是一个基于 Django 的结构分析工作区。Standalone 版本不需要登录、不使用数据库，模型仅保存在当前浏览器页面内；保存模型会下载完整 JSON 文件，重新加载后可使用导入模型恢复。

## 操作

1. 在结构分析工作区进行 CAD 建模、编辑和附加支座／荷载。
2. 在“材料与截面”中添加自定义材料、矩形截面或组合截面面积。
3. 为构件指派材料与截面。
4. 使用模型检查、开始分析和 AV-01 结果视图。
5. 使用保存模型下载完整 JSON；使用导入模型载入之前导出的文件。

## 本地启动

```sh
cd ~/Documents/developement/ISSA-free
python3 -m venv .venv-free
. .venv-free/bin/activate
pip install -r requirements-free.txt
DJANGO_SETTINGS_MODULE=config.free_settings gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 1 --threads 2 --timeout 30
```

预览：http://127.0.0.1:8000/

健康检查：http://127.0.0.1:8000/healthz

## Render

`render.yaml` 的公开 Web Service 名称为 `issa`，使用 Gunicorn、`0.0.0.0:$PORT`、健康检查 `/healthz` 和 Free plan。构建及启动命令使用 `requirements-free.txt` 与 `config.free_settings`。

## 功能范围与限制

保留正式版 Workspace/CAD 前端、TRUSS_2D 求解、模型检查、分析结果与 AV-01 展示模块。Standalone 不提供登录、账号、赛赛事、项目管理、Django Admin、预测、反思或历史记录。模型只存在于浏览器内存及用户下载的 JSON 文件中，不写入数据库或服务器持久存储。

请求体约 2 MB；模型送算限制为最多 500 个节点、1000 根构件。分析请求有进程内频率限制（每 IP 每分钟 30 次）。Render Free 的 CPU、内存和并发受平台资源限制，复杂或高频模型可能超时或失败。求解仍受既有 TRUSS_2D 力学边界和模型约束限制。
