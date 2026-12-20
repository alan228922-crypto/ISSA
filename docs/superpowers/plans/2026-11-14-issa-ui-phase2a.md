# ISSA UI Phase 2A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 將已獲授權的v1.1設計接入所有一般SSR頁，保留真實後端及既有許可權/數值契約。

**Architecture:** 共用SSR base、欄位/通知/圖示partial與獨立作用域的產品CSS；Workspace只消費新的共享Header及tokens，不接入新SSR的全域性排版。截面輸入/預覽API及競賽確認服務保持原行為，僅調整圖形和錯誤頁面呈現。

**Tech Stack:** Django Templates、CSS、原生JavaScript、SVG、pytest-django、Playwright；無新依賴或CDN。

**Spec:** design/issa-product-uiux-v1 @7933932deb4a23fe4d377552854342cd48db3f5d 的六份設計/交付檔案；正式產品基準231a1379764d53f5679b4051d4f5a09ef5cc7832；本計劃為新實施記錄，不修改批准Spec/Plan。

## Global Constraints

- 簡體中文；不改變Solver/Mechanics、Schema/Permissions、AnalysisRun/Revision、CAD命令/狀態機或M9/AV-01契約。
- 不操作Owner Runtime50442及原DB、其他工作樹、未提交CAD修改；不merge/push/deploy。
- 只複製經過批准的tokens/圖示/品牌資產，不匯入設計fixture、mock業務邏輯或合成工程資料。
- 使用私人DB、獨立埠與cookie的review環境；測試DB獨立；保留所有失敗日誌，不放寬原有效斷言。

## Review Focus

- 共享Header不能把新CSS reset洩露到舊Workspace/Results。
- 很長的真實名稱/科學記號與表格只能區域性滾動，不能遮住提交/取消。
- 密碼/預覽憑證不在確認或錯誤頁回顯；錯誤保留原HTTP狀態。
- 截面輸入改變立即清除舊屬性/形心；返回舊請求不能覆蓋新輸入。
- CSV/單筆管理操作仍兩步確認、readonly、noop、訪問策略不變。

## Task 1 — 共用shell與賬號/專案

Files: 新增projects/static/ui/{tokens,product,header}.css、forms.js、icons.svg及資產；templates/shared/{base,form_field,form_errors,icon,footer}.html；修改shared/product_header.html、accounts三頁、project_create.html。Tests: tests/endpoints/test_ui_phase2a.py、既有event_landing/project_creation/workspace tests。

Interfaces: SSR shell使用ui_shell=True；新樣式限.issa-ui及.issa-header；保留原表單action/name、CSRF、輸入值與next；Header供舊Workspace消費。

- [x] 先執行新shell/關聯錯誤測試，確認基準缺少設計框架而失敗；記錄RED。
- [x] 實現上述共用層與所有賬號/專案模板；不更改認證或專案建立服務。
- [x] 執行針對賬號/專案/入口的endpoint tests，確認GREEN；記錄結果。

## Task 2 — 材料/截面/條材

Files: templates/materials全部六頁；materials/static/materials/section-designer.js與僅繪圖module。Tests: material_pages/projects_sections；新截面客戶端驗證納入最終Browser集合。

Interfaces: 保留data-section-designer/data-preview-url、formset字首、data元件掛鉤及section-properties-v1響應；圖形模組僅消費rectangles和後端properties，不求截面性質。

- [x] 用既有endpoint tests確認寫入、只讀及刪除影響基準；新增動態圖形驗收後再改圖形。
- [x] 統一catalog/全部新建編輯/刪除/指派頁；螢幕畫素描邊、真實比例/旋轉、後端形心與獨立屬性表。
- [x] targeted material/section endpoints與前端純繪圖斷言透過；保留異常響應/過期狀態不顯示舊值。

## Task 3 — 賽事管理

Files: templates/competitions全部九模板/片段、shared/request_error.html；competitions/views.py及materials/views.py僅錯誤響應呈現。

Interfaces: 兩步preview_ref、operation、CSV欄位/限制、PRG通知和狀態碼不變；無新管理能力。

- [x] 新管理錯誤shell測試先RED；既有participant/provision tests作業務邊界。
- [x] 實現導航、所有表單/確認/結果/CSV及readonly/error呈現；不改變服務/鑑權。
- [x] targeted management endpoints/application tests透過，敏感資料無回顯。

## Task 4 — 隔離展示與受影響Browser Regression

Files: 新增config/phase2a_review_settings.py、scripts/run_phase2a_review.py；tests/browser/test_ui_phase2a.py；docs/development/ISSA_UI_PHASE2A_*。

Interfaces: review環境只繫結127.0.0.1:50584；專用臨時目錄及DB、issa_phase2a_session/issa_phase2a_csrf；不復用正式DB。種子資料透過現有模型/服務建立，不偽造分析結果。

- [x] 建立一次性私人DB，執行遷移/種子與真實伺服器；保留基準Before圖片及最終After。
- [x] 一次執行受影響Browser集合：entry/project creation、participant management、section designer、新三尺寸/焦點/真實提交及workspace/results入口檢查。
- [x] 只在有失敗時針對根因補驗；不跑Full Browser/Mechanics Suite，不弱化斷言。
- [x] 逐項對映38項Inventory：2A完成與2B/2C保留；記錄targeted QA計數、範圍、已知問題和review訪問方法。
- [x] 最終獨立review、驗證受保護路徑無diff、提交本地commit並STOP。

## Implementation decisions

- 原CSV結果是PRG回到隊伍列表的processed/noop通知；保留該實際流程，統一樣式，不新增偽造結果數。
- 截面繪圖單獨模組只做座標/旋轉/標註；後端仍是屬性權威。
- 現有Browser fixture使用隔離瀏覽器context和sessionid；測試沿用，獨立展示環境另用專用cookie名稱。
