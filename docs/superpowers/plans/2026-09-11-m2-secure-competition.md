# M2 Secure Competition Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 建立 Django 賬戶、賽事授權、團隊 CSV 開戶和材料條材持久化的安全最小骨架。

**Architecture:** Django modular monolith 使用 custom User、EventMembership 和小型 server-side policy。Project 僅以 `event_id` 與 `owner_user_id` 引數作為授權上下文，不建立 Project ORM。

**Tech Stack:** Python 3.13、Django 5.2、pytest、pytest-django、SQLite。

**Spec:** `docs/specs/MASTER_SPEC.md` v1.1 與 M2 Product Owner authorization。

## Global Constraints

- 使用者可見文字、中文註釋和 docstring 使用簡體中文（zh-CN）。
- Identifier 與 mechanics machine-readable codes 使用英文。
- 不實現 Project Draft、Physical Model、ModelRevision、AnalysisRun、Idealization 或 M3 endpoint。
- 不改變 `mechanics/`。
- O-001 至 O-005 保持開放；尤其不定義 FINISHED_GRACE 的學生許可權。
- DRAFT 可 provisioning，PURGED 拒絕；ACTIVE provisioning 為 POLICY GAP，不作為允許規則實現。

---

### Task 2: Django bootstrap、Custom User 與首次改密保護

**Files:** `manage.py`、`config/{settings,urls,wsgi,asgi}.py`、`accounts/{models,forms,views,middleware,urls,apps}.py`、`templates/accounts/*.html`、`tests/permissions/test_password_change_gate.py`。

- [ ] 寫 role、`must_change_password`、密碼 hash、直達 URL 攔截和改密後解鎖的失敗測試。
- [ ] 執行 `python3 -m pytest tests/permissions/test_password_change_gate.py -v`，確認缺少 Django/accounts 而失敗。
- [ ] 建立 custom User，配置 `AUTH_USER_MODEL`，實現只放行登入、退出和改密的 middleware；改密表單成功時清除標記。
- [ ] 執行目標測試、`manage.py check`、全套 pytest；生成並提交初始 accounts migration。

### Task 3: CompetitionEvent、membership 與 policy

**Files:** `competitions/{models,authorization,apps}.py`、`tests/permissions/test_event_project_access.py`。

- [ ] 寫 Developer、assigned/unassigned Manager、participant 和最小 project context 的失敗許可權矩陣測試。
- [ ] 執行目標測試，確認 policy/model 尚不存在。
- [ ] 建立 Event、membership 與 `can_view_event`、`can_manage_event`、`can_create_role`、`can_view_project`、`can_modify_project`、`can_analyze_project`；只接收 event/owner IDs。
- [ ] 驗證 `purge_at=ends_at+7 days`、唯一 membership 與許可權套件；生成 migration 並提交。

### Task 4: Transactional team provisioning

**Files:** `competitions/{provisioning,forms,views,urls}.py`、`templates/competitions/provision_*.html`、`tests/application/test_team_provisioning.py`。

- [ ] 寫 username、解析/預覽、非法 row、許可權、collision、confirm revalidation、rollback、hash、membership 和 sanitized audit 的失敗測試。
- [ ] 執行目標測試，確認 provisioning API 不存在。
- [ ] 在記憶體中解析 CSV；confirm token 僅儲存短生命週期、簽名且不進入資料庫/audit 的行資料；confirm 重新驗證並用 `transaction.atomic` 建立 User、membership、audit summary。
- [ ] DRAFT 允許、PURGED 拒絕；ACTIVE 返回明確 `PROVISIONING_STATUS_POLICY_GAP`。
- [ ] 執行 application/permission suites、生成 migration 並提交。

### Task 5: Material 與 Strip 持久化

**Files:** `materials/{models,services,apps}.py`、`tests/application/test_materials.py`。

- [ ] 寫有效值、非正 E/尺寸、負 density、NaN/Inf、跨 owner 材料引用與 ownership policy 的失敗測試。
- [ ] 執行目標測試，確認 models/services 不存在。
- [ ] 建立 owner-scoped Material/Strip、validators、constraints 和 server-side ownership helpers；不復制 mechanics 公式。
- [ ] 執行 application suite、mechanics regression、Django check、migration check、全套 pytest；生成 migration 並提交。

### Final verification

- [ ] 執行 `python3 manage.py check`、`python3 manage.py makemigrations --check --dry-run`、permission/application/mechanics/full pytest、`git diff --check` 和 `git status`。
- [ ] 確認資料庫模型與 audit 沒有 plaintext credential 欄位，未改 `mechanics/`，並在 M2 報告中記錄 ACTIVE provisioning policy gap。
