# ISSA Workspace / CAD UI Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 將批准Design v1.1接入W01–W08真實Workspace，保留CAD與分析前流程的全部資料/鍵盤/API契約。

**Architecture:** 沿用Django模板、Renderer及原事件繫結。提取Phase2A控制元件為共用CSS，用同一token；新增Workspace呈現樣式僅作用於build/check/prediction/analyze。移動真實DOM控制元件，不復制控制元件，不替換事件/data hook。Results/AV01主體與總結保持原實現。

**Tech Stack:** Django Templates、Vanilla JS、CSS、SVG、pytest/Playwright；不新增依賴/CDN。

**Spec:** 設計commit7933932…的design/issa-product-uiux-v1/{ISSA_UI_INVENTORY,ISSA_DESIGN_SYSTEM,ISSA_UI_REDESIGN_SPEC,ENGINEERING_GRAPHICS_SYSTEM,ISSA_ICON_INVENTORY,UI_IMPLEMENTATION_HANDOFF}.md；本輪Owner指令；來源1cc0334…。不修改批准Spec/Plan。

## Global Constraints

- 只處理W01–W08；不改Solver/Mechanics/Schema/許可權/AnalysisRun、批准Spec、CAD命令/快捷鍵/IME/焦點優先順序/世界座標/Snap/ORTHO/狀態機。
- 保留全部既有HTML id/data hook、表單關係和真實工程值。圖形由原模型/Renderer生成，不匯入設計fixture。
- 不操作原CAD五項未提交修改、Owner50442、Phase2A50584或其他worktree/DB。新分支feat/issa-ui-phase2b1。
- 使用者已明確要求直接實施批准設計；不重複設計批准流程。inline執行，最後fresh reviewer；不merge/push/deploy。

## Review Focus

- 1024/1280/1440×768/800/900：Canvas與狀態列不互蓋，兩側面板獨立滾動；短視口允許整頁滾動。
- 工具/編輯命令移動後，querySelector仍唯一；新SVG不能吞掉按鈕事件或改變label。
- 動態輸入保留64px專用區域，不覆蓋或推移Canvas互動途中座標；IME/Tab/Esc/右鍵/native dialog仍交回原處理器。
- 儲存/dirty/busy/版本衝突與必要錯誤不能被新佈局隱藏；保留全部狀態來源，一處主要儲存狀態。
- CSS不改變Results/AV01/summary主體；提取共享control樣式不能破壞SSR。

### Task 1: 共用元件與Build/CAD佈局（W01–W05）
**Files:** templates/projects/workspace.html；新增projects/static/ui/controls.css與projects/static/projects/workspace/workspace-ui.css；product.css抽出原controls；structural-symbols.js僅符號呈現。tests/endpoints/test_ui_phase2b1.py與tests/browser/test_ui_phase2b1.py。
**Interfaces:** 原id/data hook不變；#workspace-root新增ui-controls class，呈現CSS主動限四個階段；圖示使用shared/icon.html；structural-symbols簽名/輸入/命中域不變。
- [x] 執行baseline endpoint/CAD application tests；新增shell驗收先RED（缺少分組、共用樣式、帶標籤SVG）。
- [x] 左工具軌按繪圖/編輯分組，移動真實transform-toolbar，右側保留transform-panel/屬性；命令區放Canvas下緣，精確輸入保留details；檢視工具靠近Canvas；底欄保留全部座標/輔助/草稿來源。
- [x] 重用token/controls，圖形以screen-space unit繪製，原位置/方向/數值及hit area不變；不加入Fixed能力。
- [x] 新shell、原workspace/CAD endpoint/application tests透過；儲存/衝突/legacy/readonly保持。

### Task 2: Check / Prediction / Analyze呈現（W06–W08）
**Files:** 同workspace模板與workspace-ui.css；prediction.js只生成更清楚分組/heading，不改workspace資料/請求/狀態條件。
**Interfaces:** 原choice/state與handler不變；四選aria-pressed保留，maximum/path/start/complete/skip控制元件各一份；check issue按鈕仍指向原focus issue，分析從真實儲存版本。
- [x] 新shell斷言檢查/預測/分析的層級、必要警告、狀態語義先RED。
- [x] 階段任務Inspector分段；預測四選/最大位移/路徑/完成與跳過分開；分析說明事實與假定，不作安全合格結論；錯誤/忙碌保留原機制。
- [x] 相關prediction/workflow endpoint/application tests透過；不改資料契約。

### Task 3: 隔離環境、一次Browser Regression與交付
**Files:** 新增config/phase2b1_review_settings.py、scripts/run_phase2b1_review.py、scripts/verify_phase2b1_review.py；docs/development/issa-ui-phase2b1/。
**Interfaces:** 獨立50586/private DB/cookies；先用真實SSR基準截圖Before，再截實施After；不訪問50442/50584。
- [x] 建新私人DB與真實v2教學模型，透過現有服務；保留Before三尺寸。
- [x] 完成後一次執行受影響Browser：CAD keyboard/toolbar/transform/core、check recovery、真實prediction/analyze/save/error、佈局/focus/contextmenu/modal；已有Results入口smoke。
- [x] 失敗留證，有界修復/相關重驗；不改有效斷言，不跑Full Browser/Mechanics。
- [x] W01–W08對映、Before/After、3尺寸、targeted結果與已知限制，下一階段基準；獨立review，無受保護路徑diff。
- [x] 本地commit，環境可用，工作樹幹淨，STOP等待Owner。


## 收尾調整與結果

- Owner追加：快捷鍵按鈕只顯示?；XY使用原點圓點與兩支方向箭頭，固定螢幕尺寸。
- 為容納screen-space符號，Fit viewport做60 CSS畫素包絡適配，原reduceView/座標/模型保持；因此不再要求inline指令碼逐字一致，僅改import及兩個Fit呈現呼叫。
- 64px輸入reserve恢復；v1顯式Connection支座繼續原符號，v2用新版。
- SSR selector specificity恢復；正常旅程fixture日期動態有效，許可權矩陣過期403斷言保留。
- 130端點/應用透過；初次173 Browser中8失敗均有界修正重驗透過；最終7 UI、4旅程、40相關許可權端點透過。詳見docs/development/issa-ui-phase2b1/TARGETED_QA.md。
- 不執行Full QA、不merge/push/deploy；保留本分支與私人展示供Owner確認。
