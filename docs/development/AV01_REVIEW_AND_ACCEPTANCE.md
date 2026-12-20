# AV-01 Owner 視覺驗收

Task 1–7 保留；本輪授權 Task 8–10。技術 QA 不代表產品驗收。
M9/CAD 完整 Owner Acceptance：PENDING；Teacher Review：DEFERRED（不是 PASS）。不包含合併或釋出授權。

本地完整報告、QA 原始日誌/JUnit、三尺寸 A–K 截圖與獨立環境交接儲存在：
`.superpowers/sdd/2026-10-27-av01-analysis-visualization/`。
該目錄及私人執行目錄不納入 Git；密碼僅在許可權 0600 的私人憑證檔案中。

## 最小 Owner Checklist

所有專案初始為 **PENDING**，僅由 Owner 填寫。

| 專案 | 操作與觀察 | Owner 狀態 |
|---|---|---|
| 反力 | 在演示分析檢查 Rx/Ry 的位置、正負方向、N 單位；同節點關聯支座不重複分配反力 | PENDING |
| 荷載 | 檢查每筆荷載與節點關聯、箭頭方向；顯示分道的細引線仍指向原節點 | PENDING |
| 零與極小值 | 真零無方向箭頭；極小非零值仍非零，原值可展開檢視 | PENDING |
| 變形 | 開關變形層，比較原始淺灰虛線與主線；倍率說明清楚，沒有安全判定暗示 | PENDING |
| 可用性 | 缺值與暫不可用提示不會假裝為零；數值檢視不依賴教學解釋成功 | PENDING |
| 分段 | 中間節點保持折線段；MIXED 按各段事實檢視，不顯示平均構件軸力 | PENDING |
| 證據 | Hover 摘要、點選 Inspector 與鍵盤物件清單顯示同一物件事實；完整原值按需展開 | PENDING |
| 生命週期 | 切換 A→B→A、離開 Results、Fit/Pan/Zoom 後不殘留舊 Hover 或 Inspector | PENDING |
| 歷史隔離 | 修改當前 Draft 後，歷史圖仍屬於選定的 Saved Run | PENDING |
| 三種尺寸 | 1024×768、1280×800、1440×900：圖、控制項、Inspector 和文字可讀，無遮蓋關鍵數值 | PENDING |
| 只讀 | Results 無 CAD 編輯、Grip、變換右鍵；Manager/Developer/GRACE 只讀，PURGED 拒絕訪問 | PENDING |
| 教學與 CAD | Explanation/Reflection、儲存與切 Run 正常；建模快捷鍵和儲存行為不退步 | PENDING |

## 已知驗收邊界

B–G 受控矩陣用於可重複檢查儲存事實的顯示，不冒充自然 Solver 輸出。實際 Solver 三角桁架與歷史/許可權案例另有證據。
較密圖形的標籤可能移至側邊並使用較長引線；空間不足時保留明確提示和完整數值入口。
真實中文 IME/輔助技術實機體驗不因 Browser 自動化而自動透過。
歷史 memory-SQLite 截面 HTTP 500 風險維持原記錄；file-SQLite 透過不代表修復。

下一步由 Owner 進行人工視覺驗收並決定後續整合；本輪不 merge、push 或 deploy。

## 本輪技術證據（2026-11-14）

QA candidate：`254e08422bae8082f9a7bbb52b54df46241ae0eb`；產品行為程式碼為其祖先 `90c38f0`，之後僅同步既有 Browser 測試的 readonly Saved Run 契約。

- 單次完整 Browser：770 passed，0 failed / 0 skipped（含219項AV-01；99項M9命名模組、188項CAD命名模組均為子集，其他舊旅程/Workspace也包含在770內）。
- 單次完整 non-browser：983 passed /22 skipped；Mechanics131 passed為子集。22項併發測試仍未驗證。
- Django check無問題、migration dry-run無變更；儲存事實、原始碼指紋及受保護工作核對透過。
- 一位獨立 reviewer 完整審查及同上下文最終差異補充核對：0 Critical；2 Important以真實RED→GREEN關閉（裝飾支座引線不搶節點命中；可見反力箭頭選擇節點證據）；1項hidden/reopen測試強度建議明確deferred。
- 766 passed /4 failed的前次完整執行和所有中斷/RED均保留，未合併計數冒充GREEN。四項舊測試按批准Spec§11改用可見SavedRun證據入口和明確載入條件，原M9/A-B/儲存/Reflection/文案數值斷言保留。

本機最終交付見 `.superpowers/sdd/2026-10-27-av01-analysis-visualization/` 中的 `AV01_FINALIZATION_REPORT.md`、`QA_INDEX.md`、`SCREENSHOT_GALLERY.md`、`OWNER_RUNTIME_HANDOFF.md`。執行環境須在QA後全新建立並透過公開UI smoke；密碼和DB不納入Git。

本節僅交付檔案，不改變產品程式碼、測試、批准Spec/Plan、機械假設或人工Gate；所有Owner狀態仍為PENDING。
