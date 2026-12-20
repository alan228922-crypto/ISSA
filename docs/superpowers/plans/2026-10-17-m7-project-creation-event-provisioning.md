# M7 Project Creation & Event Provisioning — TDD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking. Owner approval of this plan and the execution method is required before implementation; this document does not authorize dispatching agents.

**Goal:** 讓 ACTIVE Event 的既有有效參賽 USER 自助建立／進入自己的唯一正常 Project，同時關閉 FINISHED_GRACE 寫入口及 PURGED 殘留行讀取缺口。

**Architecture:** 保留 Django SSR、現有角色／Membership 與 Project ownership authority。新建應用服務負責授權、事務內重複判斷和 SQLite 安全序列化；薄 HTTP adapter 負責單欄位表單及 Workspace redirect。現有授權邊界統一實施狀態限制，不建立第二套 Draft、Provisioning 或 Solver 系統。

**Tech Stack:** Python、Django 5.2.17、SQLite、pytest / pytest-django、Playwright；不新增依賴。

**Spec:** [MASTER_SPEC](../../specs/MASTER_SPEC.md)、[Authorization architecture](../../specs/AUTHORIZATION_AND_EVENT_ARCHITECTURE.md)、[ADR register](../../specs/ARCHITECTURE_DECISION_REGISTER.md)，以及 Product Owner 本輪批准的 D-M7-001/002/003 和 8 項凍結條件。舊檔案中的 O-003 OPEN 由本次明確批准取代；執行 Task 1 時同步書面記錄，不能以舊 OPEN 文案否決已批准決策。

**Estimated Size:** L (Owner amendment: M → L).

**Execution:** APPROVED — native Task 1 → Task 8; internal architecture checkpoints after Tasks 4 and 6. Stop only on the Owner-specified scope/architecture conflicts.

**Planning baseline:** clean `main@8dc11a1c095b5a350299296f555952af3268c946`，`.worktrees/main-integration`。本輪僅新增本檔案；未執行實施、遷移或驗收環境操作。

## Global Constraints

- M7 狀態：`READY FOR TDD IMPLEMENTATION`；Owner 已批准原生逐 Task 執行。
- `D-M7-001 = Option A`：authenticated + active `USER` + exact Event active `PARTICIPANT`；只允許本人 self-create。
- 不開放 ACTIVE 新 User／Membership；Manager／Developer 不得代建。`O-006 = OPEN / FAIL CLOSED`。
- `D-M7-002 = Option A`：正常建立最多一個 `(Event, owner User)` Project；legacy 多 Project 保留、不合並、不刪除、不選 latest。
- 一個合法既有 Project：返回它，不覆蓋名稱、Draft、資源或歷史。
- `D-M7-003 = Option A`：`FINISHED_GRACE = READ-ONLY HISTORY`。允許歷史讀取；禁止 create / Save / Check / Analyze / Prediction / Reflection / Reasoning authoring 及其他學生寫入。
- `PURGED` operational GET 與寫入 fail closed，包括 Developer；不依賴物理清除已經完成。
- 新建要求 `ACTIVE` 且 `now < purge_at`；`now == purge_at` 必須拒絕。此檢查不自動改變 Event 狀態或執行 purge。
- 新建固定 `TRUSS_2D`、`physical-draft-v2`、`draft_version = 0`；空 Draft，不預建 AnalysisRun / ModelRevision / Snapshot / Prediction。
- 表單僅專案名稱；成功直接 Workspace。Material / Section 不 seed，使用 owner 既有資源或自行建立。
- 無 Team model、Project status、primary/archive、hard delete、generic provisioning engine；無 schema / migration。
- Solver / Mechanics / units `mm / N / MPa / g`、Node-as-Joint、Draft Independence、Delete Impact 圖操作語義、歷史快照均不變。
- 不觸碰 root / grid worktree、既有 demo／真實 DB、執行平臺；不 stash / reset / restore / cleanup 使用者修改。
- 後續實施在獨立 `feat/project-creation-m7` worktree；不自動 merge / push / tag / deploy，不做真實資料轉換。

## Review Focus

1. 同一 owner 的同時雙請求：不能雙建或覆蓋已有 Draft；Task 4 檔案型 SQLite 併發測試。
2. 頁面開啟後撤銷 Membership／停用 User／Event 到期：POST 必須重新授權，事務等待後也不能使用舊許可權；Tasks 2/4/5。
3. legacy 多 Project、FRAME_2D、blocked v1：不能過濾掉以後偷偷新建，不能 latest 猜測；Task 3。
4. GRACE 歷史首次 Results disclosure 與 Prediction 共用 guard：禁止 authoring 不能誤傷歷史讀取；Task 2。
5. 透過另一個 ACTIVE Project 刪除共享資源：不能間接改寫 GRACE/PURGED Project；Task 6。

## File / responsibility map

| 檔案 | 職責 |
| --- | --- |
| `competitions/authorization.py` | 既有角色／Membership authority；增加 Project operational 狀態門禁 |
| `projects/services.py` | 複用中央許可權，保留 blocked migration 門禁 |
| `projects/creation.py` (new) | create policy、create-or-open、鎖／有限重試、結果與錯誤型別 |
| `projects/forms.py`, `projects/creation_views.py`, `projects/event_urls.py` (new) | 單欄位 SSR form、HTTP adapter、Event-scoped route |
| `config/urls.py` | 註冊 Event-scoped Project route，不改變 provisioning route |
| `accounts/views.py`, `templates/accounts/event_landing.html` | 可建立 Event 的入口，保留所有合法 legacy Project 卡片 |
| `templates/projects/project_create.html` (new) | 安全學生文案、CSRF、名稱欄位 |
| `projects/workspace.py`, `templates/projects/workspace.html` | GRACE readonly bootstrap／提示，歷史入口仍可用 |
| `learning/services.py` | Prediction 寫入 guard 與歷史 disclosure guard 分離，補齊殘留行讀取檢查 |
| `modeling/services.py`, `analysis/services.py` | 如現有入口只在事務前檢查許可權，鎖定後補一次狀態複核；不改數值／驗證演演演算法 |
| `materials/services.py`, `materials/views.py` | Project-context 寫門禁及共享資源對只讀 Project 的間接變更保護 |
| `docs/specs/{MASTER_SPEC,ARCHITECTURE_DECISION_REGISTER,AUTHORIZATION_AND_EVENT_ARCHITECTURE,API_AND_APPLICATION_FLOW}.md` | 批准決策、端點、邊界同步；不清理無關舊檔案 |
| `tests/permissions/test_m7_event_policy.py` (new) | 角色、Event 狀態、GRACE/PURGED 許可權矩陣 |
| `tests/application/test_project_creation.py` (new) | 建立、冪等、legacy、精確預設與零副作用 |
| `tests/application/test_project_creation_concurrency.py`, `tests/m7_concurrency_settings.py` (new) | 獨立連線、真實檔案型 SQLite 併發與重試測試 |
| `tests/endpoints/test_project_creation.py`, `tests/endpoints/test_m7_read_only.py` (new) | 表單／公開 HTTP、全部讀寫入口矩陣 |
| `tests/browser/test_m7_project_creation.py` (new) | 真實公開控制元件建立、資源準備、建模／儲存／檢查／分析、只讀歷史 |
| 既有許可權、reasoning、materials、landing 測試 | 與已批准狀態變化有關的精確斷言更新，其他語義不放寬 |

## Contract decisions for implementation

### Create or open

- 唯一路由：`GET/POST /events/<int:event_id>/projects/create/`，URL name `event_projects:create`。
- GET 不建 Project、不寫業務資料。POST 只接收 `name` 與 CSRF；拒絕額外 owner/event/schema/type/Draft 欄位，不能把它們賦值給模型。
- `ProjectCreateForm.name`：strip whitespace、必填、1–200 字元；初始顯示「我的結構方案」。無 Material/Section 輸入。
- 授權先於 existing lookup/reuse；GRACE 即使已有 Project，create POST 也不得作為旁路成功。
- 全部 `(event_id, owner_user_id)` 行參與 cardinality，不先過濾 schema/type。
- 0 行：新建固定預設 Project。1 行：僅當 TRUSS_2D、schema 為 v1/v2 且沒有 BLOCKED migration audit 時返回原 Project；合法 v1 不轉換。
- 1 行但不可用：409 `PROJECT_EXISTING_UNAVAILABLE`；2+ 行：409 `PROJECT_MULTIPLE_EXISTING`，安全提示從賽事頁選擇現有專案。不得新增／自動選第一或 latest。
- 正常 HTTP success 使用 302 PRG 到既有 `projects:workspace`；首次和重複成功均同樣 redirect。
- 安全錯誤：不存在 Event 404；身份／角色／Membership 403 `PROJECT_CREATE_DENIED`；非 ACTIVE 403 `EVENT_NOT_ACTIVE`；PURGED 403 `EVENT_PURGED`；到期 403 `EVENT_ACCESS_EXPIRED`；鎖重試耗盡 503 `PROJECT_CREATE_BUSY`。學生 DOM 不顯示這些 machine codes / raw exceptions。
- 無 name 更新操作；一個合法 existing Project 的重複 POST 仍須透過表單校驗，invalid name 返回 200 帶欄位錯誤且不寫入。

### State policy

| 操作 | DRAFT（既有行為） | ACTIVE | FINISHED_GRACE | PURGED |
| --- | --- | --- | --- | --- |
| 新建 Project | 拒絕 | 滿足完整 create 條件時允許 | 拒絕 | 拒絕 |
| 已有 Project/歷史讀取 | 保留既有角色許可權 | 保留 | 保留既有角色許可權 | 拒絕殘留行 |
| Save / Check / Analyze / authoring | 不擴大既有授權 | 保留既有授權 | 拒絕 | 拒絕 |

- 本次不把所有 DRAFT Project 變成只讀，不擴大 Manager／Developer 作者許可權。
- `purge_at` cutoff 本輪明確用於 create；不假裝 scheduler 已實現，也不自動 purge/推進 Event。
- GRACE 合法歷史 GET 允許既有最小 `StudentResultReveal` disclosure receipt（系統訪問記錄，不是學生 authoring）；禁止建立 Prediction/Reflection/Reasoning、Run、Revision、變更 Draft。
- 共享 owner library 不改變歸屬。透過 GRACE Project 的資源寫入拒絕；從 ACTIVE 上下文修改／刪除被 GRACE/PURGED 當前 Project 引用的資源也拒絕，不能隱式改寫只讀 Draft。未被這些 Project 引用的 owner 資源仍可在合法可寫上下文管理。不自動複製資源，不改變刪除依賴圖語義。

## Task 1 — Freeze the written contract and isolated execution baseline

**Files:** 上述四份 `docs/specs/` 檔案；本計劃。無 production/test 修改。

**Interfaces:** Produces 已批准 D-M7-001/002/003 的書面狀態、create/public-access contract；後續 Tasks 2–8 消費本計劃簽名與矩陣。

- [x] 複查 main HEAD/clean、root 原有 dirty 檔案清單，不輸出可能含憑證的 README diff；如基線漂移先報告，不覆蓋。
- [x] 依據 using-git-worktrees 技能，從批准基線建立獨立 `feat/project-creation-m7`。所有測試使用隔離測試 DB；不啟動／接管舊 server。
- [x] 在任何 production/test 修改前執行 fresh baseline：`pytest -q -m 'not browser'`；`pytest tests/permissions tests/endpoints/test_event_landing.py tests/endpoints/test_reasoning_json.py -q`；`pytest tests/mechanics -q`；`python3 manage.py check`；`python3 manage.py makemigrations --check --dry-run`；`git diff --check`；選擇現有 Event landing / Workspace lifecycle browser subset。失敗先診斷，不算 M7 RED。
- [x] 更新四份 spec：關閉 O-003 為 GRACE readonly；記錄 D-M7-001/002/003、新建 v2 預設與 legacy 保留；O-006/O-004 保持 OPEN。不要順便改 Grid 檔案。
- [x] 驗證 `git diff --check`，逐項核對本文 Global Constraints；僅 docs 發生變化。此任務是合同同步，無偽造 RED。
- [x] 後續執行時提交：`docs: freeze M7 project creation and event access decisions`。

## Task 2 — RED → state authorization, residual reads and history-safe learning

**Files:** `competitions/authorization.py`, `projects/services.py`, `projects/workspace.py`, `learning/services.py`；必要的 `modeling/services.py`, `analysis/services.py`；`tests/permissions/test_m7_event_policy.py`, `tests/endpoints/test_m7_read_only.py`, `tests/endpoints/test_reasoning_json.py`。

**Interfaces:** 保留 `can_view_event(actor, event) -> bool`、`can_view_project(actor, *, event_id, owner_user_id) -> bool`、`can_modify_project(actor, *, event_id, owner_user_id) -> bool` 和 `projects.services` 的 `(actor, project) -> bool` wrappers。新增 `learning.services._authorize_prediction_author(project, actor) -> None`，沿用 `PredictionError`；`_authorize_student_owner(project, actor) -> None` 保留 owner/participant 讀取／disclosure 身份檢查，不作為新的 authoring gate。

- [x] 寫 RED `test_grace_denies_operational_writes_but_preserves_history`，引數化 Save、Check、Analyze、Prediction create/complete、Reflection create/update/complete、Reasoning POST、section preview：合法 owner 返回拒絕；Draft/version、Run、Revision、Prediction、Reflection、Reasoning 數量與內容不變。把既有 reasoning GRACE=200 斷言改成 403，DRAFT/ACTIVE 斷言保留。
- [x] 寫 RED `test_purged_residual_rows_are_not_operationally_readable`：保留 Project、Run、Revision、learning rows 後將 Event 標 PURGED；對 owner/Manager/Developer，Workspace、legacy export、analyses list/data/report/comparison/explanation、Prediction GET、Reflection GET、Reasoning GET 均非 2xx 且無資料洩露，賽事頁不列出殘留 Project；直接呼叫相關 read services 同樣拒絕。
- [x] 寫 RED `test_first_historical_disclosure_in_grace_is_readable`：ACTIVE 時透過真實分析服務產生成功 Run，轉 GRACE 後首次 GET data/report/comparison/explanation 可讀；至多產生既有 disclosure receipt，不能新建 authoring 記錄或分析。補 `test_grace_workspace_is_read_only_with_results_navigation`，bootstrap readonly=true、Save/Check/Analyze 不可用、歷史四入口保留。
- [x] 執行 `pytest tests/permissions/test_m7_event_policy.py tests/endpoints/test_m7_read_only.py tests/endpoints/test_reasoning_json.py -q`；預期 RED 是現有 GRACE 寫入成功、PURGED 殘留讀取成功或錯誤 readonly bootstrap，不能把 fixture/setup 錯誤算 RED。
- [x] 實現最小中央狀態門禁，拒絕 inactive/anonymous actor；GRACE/PURGED 寫入 fail closed，PURGED operational reads fail closed。Prediction 兩個 writer 使用新 author guard；disclosure 保留讀取 guard。補 reflection owner early-return 前 read guard。事務內重新取 Project/Event 後複核許可權，避免用事務前快取狀態寫入；不改 validation 或 mechanics。
- [x] 重新執行上述命令及 `pytest tests/permissions tests/endpoints/test_prediction_json.py tests/endpoints/test_reflection_json.py tests/endpoints/test_compare_explanation_json.py tests/endpoints/test_report_json.py -q`；要求 GREEN、既有合法歷史角色訪問不回退。
- [x] 提交：`fix: enforce M7 read-only and purged operational boundaries`。

## Task 3 — RED → strict create-or-open service and default object graph

**Files:** new `projects/creation.py`, `tests/application/test_project_creation.py`。

**Interfaces:**
- `ProjectCreationError(code: str, status_code: int)` exposes `.code`, `.status_code`。
- immutable `ProjectCreationResult(project: Project, created: bool)`。
- `project_creation_error(*, actor: User, event: CompetitionEvent, now: datetime) -> str | None`：僅資格檢查，不查／寫 Project；用於入口展示和事務內複核。
- `create_or_open_project(*, actor: User, event_id: int, name: str) -> ProjectCreationResult`：讀取當前時間；服務也驗證名稱，不能只依賴 form；實際鎖邏輯由 Task 4 完成。

- [x] 寫 RED `test_active_participant_creates_empty_v2_project`，核心斷言：
  ```python
  result = create_or_open_project(actor=owner, event_id=event.pk, name=" 我的結構方案 ")
  assert result.created is True
  assert (result.project.owner_user_id, result.project.event_id) == (owner.pk, event.pk)
  assert (result.project.analysis_type, result.project.draft_schema_version,
          result.project.draft_version) == ("TRUSS_2D", "physical-draft-v2", 0)
  assert result.project.name == "我的結構方案"
  ```
  分別斷言 Node/Member/Connection/Incidence/Support/Load/Run/Revision/Prediction=0，Material/Section/User/Membership 計數不變。
- [x] 寫 `test_create_policy_matrix`：anonymous、inactive USER、Manager、Developer（即使有 PARTICIPANT）、missing/inactive/wrong-Event/wrong-type Membership 全拒絕；僅精確 active PARTICIPANT USER 允許。DRAFT/GRACE/PURGED 拒絕；stale ACTIVE 在 purge_at 前允許、等於／之後拒絕；用可控時間而非 sleep。
- [x] 寫 `test_duplicate_returns_same_project_without_mutation`：重複名稱不同仍同 pk，created=false，原名稱/Draft/version/updated_at/歷史不變。引數化合法 v1/v2；驗證無自動 conversion。
- [x] 寫 `test_legacy_cardinality_and_unavailable_project_fail_closed`：2+ legacy 保持全部資料；一個 FRAME/未知 schema/BLOCKED v1 也不新建。補服務直接呼叫 invalid blank/201 字元名稱拒絕、exception rollback 無半成品。
- [x] 執行 `pytest tests/application/test_project_creation.py -q`；先記錄缺失服務／行為的真實 RED，再實現以上簽名及分支；不使用 demo seed helper 或 raw exception 學生文案。
- [x] 同命令 GREEN；確保普通測試不是對單獨 helper 做斷言而繞過 public service。
- [x] 提交：`feat: add authorized create-or-open project service`。

## Task 4 — RED → real SQLite concurrency and stale-authorization revalidation

**Files:** `projects/creation.py`；new `tests/application/test_project_creation_concurrency.py`, `tests/m7_concurrency_settings.py`。

**Interfaces:** 保留 Task 3 public signatures；新增內部 `_create_or_open_once(*, actor_id: int, event_id: int, name: str) -> ProjectCreationResult`，單次完整 transaction；public service 僅對 SQLite busy/locked 做最多 5 次完整事務嘗試，退避 `0.05 * (attempt + 1)` 秒，其他異常不重試。耗盡對映 `PROJECT_CREATE_BUSY` / 503，不偽報成功。

- [x] 新測試 settings 從 `config.settings` 匯入、複製 DATABASES；只將 `default.TEST.NAME` 指向必填環境變數 `M7_TEST_DB_PATH` 的臨時檔案，缺失則拒絕執行此專用配置。不更改生產 SQLite timeout/transaction_mode；測試結束不接觸 root DB。
- [x] 寫 RED `test_concurrent_creates_share_one_project`：`django_db(transaction=True)`、兩個獨立連線／worker 同步進入 service，檔案型 SQLite；兩個返回同 pk，created 標誌恰好一個 true，Project count=1，名稱為獲勝者輸入且不會被另一請求覆蓋。不要使用記憶體 SQLite證明併發。
- [x] 寫 RED `test_membership_revocation_while_waiting_denies_create`、`test_event_closes_while_waiting_denies_create`、`test_user_disabled_before_retry_denies_create`：用 Event/barrier 控制競爭與提交順序，重新授權拒絕，count=0；不靠隨機延遲。補 `test_locked_retry_restarts_whole_transaction` 和 `test_lock_exhaustion_returns_busy_without_partial_write`，mock 只用於注入明確 lock 異常，不替代真實競爭測試。
- [x] 執行（先用 `mktemp -d` 分配目錄，將下面佔位換成實際絕對路徑）：`PYTHONPATH=tests M7_TEST_DB_PATH=/private/tmp/<allocated-dir>/m7.sqlite3 pytest --ds=m7_concurrency_settings tests/application/test_project_creation_concurrency.py -q`。要求先看到 Task 3 僅檢查後建立時的競爭 RED；若自然競爭未穩定暴露，用受控同步使兩個請求完成舊 cardinality read 再推進，不改 production 流程來迎合測試。
- [x] 實現：先做只讀資格 preflight；transaction 內首先對 Event 執行值不變的 `UPDATE status = F('status')`，獲得 SQLite write serialization（不能只用被 SQLite 忽略的 `select_for_update`）；隨後重新讀取 Event、User、Membership、當前時間與所有 owner Projects，再判斷／建立。Event 不更新時間戳，不改變 status。鎖序 Event → User/Membership 讀取 → Project；每次重試均重新讀取。檢查 User/Membership 時使用適用資料庫的行鎖，SQLite 的寫鎖已排除並行更新；不新增 schema。
- [x] 重跑上述檔案型命令至少 3 次獨立 process，均 GREEN；然後重跑 Task 3 檔案。明確保證僅覆蓋正常應用 create path，不聲稱 raw ORM 被 DB unique constraint 禁止。
- [x] 內部 architecture checkpoint：SQLite serialization、無 schema、legacy 保留符合凍結設計即可繼續，無須等待 Owner。
- [x] 提交：`fix: serialize project creation and revalidate eligibility`。

## Task 5 — RED → one-field SSR form, public endpoint and Event entry

**Files:** new `projects/forms.py`, `projects/creation_views.py`, `projects/event_urls.py`, `templates/projects/project_create.html`, `tests/endpoints/test_project_creation.py`；modify `config/urls.py`, `accounts/views.py`, `templates/accounts/event_landing.html`, `tests/endpoints/test_event_landing.py`。

**Interfaces:** `ProjectCreateForm(forms.Form)` only field `name`；`project_create(request: HttpRequest, event_id: int) -> HttpResponse` consumes Task 3 service。`event_projects:create` route 如上；Event entries 新增 presentation state `project_entry_state: str` = `CREATE` / `CONTINUE` / `MULTIPLE` / `UNAVAILABLE`；資格和所有 owned Project cardinality 共同決定，不能僅依據資格。0 項且合資格顯示「建立專案」；1 項顯示「繼續建模」，無 Create CTA；2+ 項保留全部合法卡片、安全說明且無 Create CTA、不選 latest；不新增 domain/schema。模板不嵌入 owner/schema/type 等內部欄位。

- [x] 寫 RED `test_get_create_form_has_only_name_and_no_side_effects`：GET 200；業務欄位集合恰為 name，含 CSRF，無資料庫物件新增。`test_create_post_redirects_directly_to_workspace`：302+正確 Location，follow 後空 v2 Workspace 可開啟、version0；重複 POST redirect 同 pk。
- [x] 寫 `test_post_revalidates_after_form_open`：GET 後撤 Membership、換 Event status、停用 actor／跨 Event forged POST，均不新建。CSRF-enforcing Client 無 token POST=403，GET 不能建立，非法 HTTP method=405；forced password middleware 仍按既有改密流程阻擋。
- [x] 寫 `test_name_validation_and_tampered_fields_are_safe`：空白/201 字元返回安全欄位錯誤無寫入；HTML名稱被 escape；額外 owner/event/schema/type/raw Draft 引數 400 安全文案且無寫入；未知 exception=500 通用中文，無 traceback/code/payload。已知 403/409/503 只顯示 allowlisted「發生什麼／下一步」文案。
- [x] 寫 `test_event_landing_create_entry_and_legacy_cards`：符合資格的 ACTIVE USER 有「建立專案」入口；DRAFT/GRACE/PURGED、Manager/Developer 無此入口；有一個 Project 可進入原 Project；legacy 多卡片完整保留、無 latest 或覆蓋行為。入口不承擔授權，直接 forged POST 仍拒絕。
- [x] 執行 `pytest tests/endpoints/test_project_creation.py tests/endpoints/test_event_landing.py -q`，確認 route/form 缺失的 RED。
- [x] 按介面註冊 SSR endpoint；public service 負責授權／事務，view 不復制 create 邏輯；GET 獨立檢查資格。已有資源為空不阻擋建立；沿用 Workspace 明確材料／截面準備引導，不偷偷 seed。最小 structured logging 僅 actor/event/project/action/outcome，不記 raw name、密碼、CSV、Draft。
- [x] 同命令 GREEN，加 `pytest tests/permissions/test_password_change_gate.py tests/application/test_team_provisioning.py -q`。補 ACTIVE provisioning preview/confirm 仍 `PROVISIONING_STATUS_POLICY_GAP` 的迴歸（包括 Developer）；不開放新 Membership。
- [x] 提交：`feat: expose student project creation through event page`。

## Task 6 — RED → close project-context and indirect resource write bypasses

**Files:** `materials/views.py`, `materials/services.py`, `tests/endpoints/test_m7_read_only.py`, `tests/endpoints/test_material_pages.py`, `tests/application/test_materials.py`。

**Interfaces:** `materials.views._owned_project(request, project_id, *, write=False) -> Project`，先 owner + central read guard，write 時檢查 `projects.services.can_modify_project`。新增 `materials.services.assert_resource_mutable(*, actor: User, resource: Material | Section | Strip) -> None`，不可修改拋既有 `SectionServiceError("PROJECT_WRITE_DENIED")`；在資源更新／刪除／Strip rebind transaction 內檢查，使用區域性 import 避免 projects/services ↔ materials/services 迴圈。

- [x] 寫 RED 引數化 `test_grace_blocks_every_project_resource_post`：material create/edit/delete、rectangle/composite section create/edit/delete、strip rebind 全拒絕，無資源/引用/Draft version/audit 變化。PURGED 對應資源 GET 也拒絕；GRACE index 只讀可讀，編輯／新建／刪除 form 不提供可提交作者入口。
- [x] 寫 RED `test_active_context_cannot_delete_or_edit_resource_used_by_read_only_project`：同 owner ACTIVE+GRACE/PURGED 引用同資源，從 ACTIVE 上下文更新／刪除也拒絕；資源、成員引用、兩個 Project versions、ResourceDeletionAudit 不變。Material、Section、關聯 Strip 各覆蓋；Section definition 的 strip_id 關係透過實際儲存格式檢查，不假設不存在的 FK。
- [x] 搜尋全部實際 Material/Section/Strip mutation callers；`assert_resource_mutable()` 是 service-level mutation authority，不僅 endpoint guard。至少 direct service mutation regression；不存在的其他入口記錄 NOT APPLICABLE，不新建入口。
- [x] 寫 `test_active_unshared_resource_management_stays_unchanged`：未被只讀 Project 引用的合法 create/edit/delete、Strip recovery 保持成功，現有獨立刪除+引用失效語義保留，歷史 revision 不變。
- [x] 執行 `pytest tests/endpoints/test_m7_read_only.py tests/endpoints/test_material_pages.py tests/application/test_materials.py -q`；預期當前只查 owner 或跨 Project deletion 能成功的真實 RED。
- [x] 最小實現上述 context guard；transaction 內在現有穩定 Project 鎖序檢查受影響只讀 Projects，拒絕後不繼續寫。所有 material form.save() 分支也必須經過保護，不能只包 section service。安全提示為何只讀、可返回何處；不向學生輸出 code/DB id。
- [x] 同命令及 `pytest tests/application/test_draft_independence.py tests/application/test_revisions.py -q` GREEN；如必須改變 Delete Impact 圖操作或引入資源複製才可繼續，STOP 請求範圍確認，不自行擴充套件。
- [x] 內部 architecture checkpoint：service-level authority、GRACE/PURGED 間接寫入保護不依賴資源複製／Draft semantics 變化即可繼續。
- [x] 提交：`fix: protect read-only projects from resource write bypasses`。

## Task 7 — RED → real-browser product journey and historical regression

**Files:** new `tests/browser/test_m7_project_creation.py`；如需修復，僅上述所屬 task 的最小檔案，不引入新 UX 功能。

**Interfaces:** 消費 live_server、既有真實登入／Workspace browser seam；可新增此測試檔案內的 `open_event_page(page, live_server, *, user) -> None`，透過 Django 測試 session cookie 登入後 browser.goto `/events/`，不能用自動預建 Project 的 fixture 代替建立流程。生產不增加測試專用 endpoint。

- [x] 寫 `test_student_creates_project_from_event_and_completes_v2_journey`：僅預置 ACTIVE Event、USER、有效 Membership；browser 點建立、輸入名稱、submit，直接空 Workspace；無材料時看到真實準備引導。透過公開資源 UI 建立材料／截面，再透過 Canvas 建立穩定三角桁架、支座與荷載，Save → Check PASS → 正常 Prediction/Analyze → Results/Report；不得直接 seed Run/Snapshot。
- [x] 寫 `test_duplicate_create_preserves_saved_model`：從賽事頁再次 create 請求不復制 Project、不改名稱和 Draft，reload 資料不丟失。`test_grace_history_remains_readable_without_authoring`：將該測試專用 Event 轉 GRACE（測試安排狀態），再透過 browser 讀歷史，結論／預測對比／為什麼／技術資料四入口往返；Save/Check/Analyze/作者入口不可用，直接 HTTP POST 也拒絕。
- [x] 寫 `test_legacy_multiple_projects_have_no_automatic_selection`、`test_create_error_has_safe_student_copy`：保留多卡片，顯示可操作安全說明，不出現內部 machine code、raw identity/schema/payload。
- [x] 先在所屬功能實現前建立對應 browser RED（可以在 Tasks 2/5 開始時落測試），記錄真實失敗；執行 `pytest tests/browser/test_m7_project_creation.py -q`。不能等所有功能完成後編造一個已 RED 的記錄。
- [x] 在同一命令 GREEN 後，真實瀏覽器檢查 empty/no-resource、create error、GRACE historical Workspace，儲存無隱私 screenshots 與實際請求證據；等待 PO 操作不等於自動宣告人工驗收 PASS。
- [x] 提交：`test: cover M7 public project creation and read-only history`。

## Task 8 — Fresh regression, review and owner handoff

**Files:** 僅計劃執行記錄／證據；修復只回到對應 RED task，不無關清理。

**Interfaces:** 消費 Tasks 1–7 的 public contracts；輸出 feature HEAD、fresh commands/results、檔案範圍及未變更證據。沒有 merge API 或 deploy 操作。

- [x] 再跑全部 targeted policy/create/endpoint/material tests 和 Task 4 檔案型 SQLite suite，所有 PASS 且併發 tests 未 skip。
- [x] 獨立依次執行並記錄實際計數／退出碼：
  ```bash
  pytest -q -m 'not browser'
  pytest tests/browser -q
  pytest tests/mechanics -q
  python3 manage.py check
  python3 manage.py makemigrations --check --dry-run
  git diff --check
  ```
  使用專案已驗證 Python environment；禁止為了跑 check 對真實 DB migrate。任何失敗先診斷，不能減少斷言、加無依據等待或更改 mechanics 繞過。
- [x] Review diff：無 model/migration、mechanics/solver、真實 DB、seed 資源或假 AnalysisRun；正常 create count1、legacy count不變、historical snapshot內容不變；O-006 仍 fail closed。使用 requesting-code-review 技能執行批准的 review 方式，處理有效發現後重跑受影響迴歸。
- [x] 確認 root 原有四檔案變更未被觸碰、grid 未變、舊平臺未重啟；如出現未授權 out-of-band 變動先報告，不清理。
- [x] 回報 `M7 IMPLEMENTED — MANUAL PRODUCT ACCEPTANCE PENDING`，附 branch/HEAD、測試和真實 browser evidence。未獲新授權前不建立/切換 Owner 當前驗收環境，不宣告人工 PASS，不 merge/push/tag/deploy；STOP。

## Plan self-review / execution gates

- Owner decisions → Tasks：D-M7-001 與資格/期限 3–5；D-M7-002 3–4；D-M7-003、PURGED read gap 2/6/7；預設/表單/資源 3/5/6；不擴 schema/Team/provisioning 1/5/8。
- Review Focus 五項分別有命名測試；服務簽名、route name、返回屬性在 producer/consumer 中一致。
- 唯一被允許的 GRACE 技術寫入是現有歷史讀取 disclosure receipt，不包含學生 authoring；若現有 contract review 不接受該區分，先提交決定請求，不能靠放開 Prediction 寫入解決。
- 無資料庫唯一約束承諾；正常建立一致性由應用事務 boundary 保證，legacy/ORM 仍按既有事實處理。
- RED、targeted GREEN、browser GREEN、full regression、review 為後續執行門禁；本文不聲稱已執行這些步驟。
- 最終完成條件：Task 1–8 GREEN，停在 `M7 IMPLEMENTED — MANUAL PRODUCT ACCEPTANCE PENDING`；不 merge/push/tag/deploy。

