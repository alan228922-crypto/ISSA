# M9 教師評審示範稿（約 8–12 分鐘）

## 使用方式與材料邊界

目標不是功能展示。請老師判斷：大一至大二初學者能否從結果找到依據，自己解釋，再提出下一次觀察。

本次準備的是**既有證據包**，沒有啟動現場平臺，也沒有執行本輪現場演示。A 用真實公開分析畫面；B、E 用既有真實公開操作記錄講解；C、D 用受控教學畫面。需要真實點選才能判斷時，記錄 UNCERTAIN，不能宣稱已現場驗證。

講者開啟[教師簡報](M9_TEACHER_REVIEW_BRIEF.md)與[空白評審表](M9_TEACHER_REVIEW_FORM.md)。截圖只儲存在本地 ignored evidence；行動資料包時須連同截圖目錄複製，不能只發 Markdown 後假定圖片仍可開啟。

## 10–12 分鐘講解順序

| 時間 | 講者操作／講法 | 請老師觀察 |
| --- | --- | --- |
| 0:00–1:00 | “不是教學生馬上選最佳設計，而是讓他知道自己在依據什麼解釋。”說明物件尚未學完力學。 | 五個核心問題是否適合作為最低活動。 |
| 1:00–3:00 | A：講解學生先預測受拉／受壓、最大位移位置與自己的傳力假設。開啟[預測對比](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/m9-1280-預測對比.png)。此圖是分析後的對照，不冒充預測輸入畫面。順帶說明 B：可以不預測。 | “一致／不同”會不會像對錯判分？[不確定示例](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/focused-unsure.png)是否合理？ |
| 3:00–5:00 | A：開啟[結論](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/m9-1280-結論.png)。請老師指出一根受拉構件、一根受壓構件及最大位移位置。說明這是已透過正常分析的記錄，不在此重跑分析。 | 是否能先看懂發生了什麼，而不先讀大量數值。 |
| 5:00–7:00 | 開啟[為什麼](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/m9-1280-為什麼.png)、[證據](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/m9-1280-evidence.png)、[展開的專業資料](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/m9-1280-level3.png)。用 E 解釋“回看舊分析不能跟著新模型改變”。 | 能否指出構件、節點、分析段、數值？三層順序及資訊量如何？ |
| 7:00–8:00 | C、D：明確說“以下是受控教學案例，不是剛才三角形自然算出的結果”。展示[不同分析段](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/focused-mixed-all-segments.png)和[位移並列](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/focused-tied-candidates.png)。 | 不強迫單一受力狀態，不強迫唯一最大位置。 |
| 8:00–10:00 | 開啟[反思](../../.superpowers/sdd/2026-10-21-m9-results-teaching-loop/screenshots/m9-1280-reflection.png)。說明文字是模擬操作者主動輸入，不是平臺生成。讓老師判斷三問能否讓學生自己解釋及提出下一次觀察。 | 不代答、不評分、不告訴學生怎麼改。 |
| 10:00–12:00 | 只問文末三個問題，記錄原話及表單選擇。若時間只有 8 分鐘，縮短講解，不刪去證據來源說明；詳細意見會後填寫。 | 不把看完演示當作透過。 |

## 五個最小案例卡

### CASE A — Normal Prediction

**來源：PUBLIC REAL ANALYZE。** 同一真實公開操作流程：填寫預測 → 正常分析 → 結論 → MATCH／MISMATCH → 三層說明 → 主動填寫、儲存並完成反思。均為 synthetic 資料，不是真實學生學習成效證明。

材料：上表六張 `m9-1280-*` 圖。底杆為受拉、斜杆為受壓；原預測選受拉，因此有一致與不同。請老師找依據，不問學生“答對幾題”。截圖是已有記錄，本輪沒有再次執行 Analyze。

### CASE B — No Prediction

**來源：既有 PUBLIC REAL ANALYZE 操作記錄；無獨立截圖。** 實際已執行過：同樣正常建模、儲存、檢查；跳過預測後分析，檢視實際結果與說明，再主動填寫並完成反思。對比面板說明沒有預測，不產生虛構對照。

講解句：“沒有先猜，也能從實際結果開始學習；只是不能回頭把結果當成自己的預測。”不拿 A 的有預測對照圖假裝 B。若老師需親眼看無預測介面，記為待補展示，不勾選現場已操作。

### CASE C — MIXED member

**來源：CONTROLLED SUPPLIED-FACT CASE。** 使用 `focused-mixed-all-segments.png`。同一實際構件包含兩個分析段：一個為受拉、軸力 12.5 N；另一個為受壓、軸力 −400.25 N。

講解句：“不能因為第二段數值絕對值較大，就說整根構件只有受壓一種狀態。”這是人為準備的已給定事實，用於檢查教學表達，不是 A 三角形的真實求解結果；不新增安全或強度判斷。

### CASE D — displacement ties

**來源：CONTROLLED SUPPLIED-FACT CASE。** 使用 `focused-tied-candidates.png`。給定最大位移為 0.5 mm，節點 N2、N3 都在候選集合中；兩者同樣合法，不指定第一名。

另有現存受控驗證記錄：最大值為 0 mm 時仍保留全部合法並列候選；缺漏資料則顯示不可用，而不是補成 0。本包沒有獨立的 0 mm 圖，**不能把 0.5 mm 圖改稱零值畫面**。請老師判斷零值並列是否需要另補教學說明或畫面。

### CASE E — Historical Run

**來源：既有真實公開操作記錄；無獨立 A／B 對照截圖。** 分析 A 後儲存其反思；修改當前構件描述、荷載、材料，產生分析 B 及不同反思；再回看 A。A 的構件名稱、數值、預測、反思仍屬於 A，不使用 B 的新描述或數值。

講解句：“舊分析像當時的實驗記錄。修改今天的模型，不應改寫昨天的記錄。”不向教師講軟體架構。A 的普通截圖不是這次歷史切換的截圖，不混用兩次記錄。需要直觀看到 A／B 切換時，記錄待補展示。

## 最後只問這三個問題

A. 這樣的順序對剛學力學的學生是否容易理解？

B. 哪一層資訊太多或太少？

C. 有沒有任何一句話在力學上可能誤導學生？

記錄教師原話。涉及安全、屈曲、最佳設計、真實唯一傳力路徑、分類規則等新增力學判斷，標記 **MECHANICS DECISION REQUIRED**，不現場修改。

## 講者內部核對（無需向老師講解）

實現來源固定為 `feat/results-teaching-loop-m9@3eeb50efcabf6ff8385313275f6562e005f59da2`。本輪只准備檔案；不建立 runtime、DB、賬號、假分析記錄或新增截圖。

現有證據定位：

- A、B：`tests/browser/test_m9_public_teaching_loop.py` 中正常預測與無預測兩個真實公開旅程。
- C：`test_mixed_retains_every_segment_fact`；D：`test_ties_display_all_candidates_without_winner`、`test_zero_ties_and_missing_displacement_are_distinct`。
- E：`test_historical_run_a_survives_b_and_changed_draft`。
- 既有結果：見 [M9 實作證據](M9_IMPLEMENTATION_EVIDENCE.md)，本輪不重跑測試、不將舊結果稱為新執行結果。

內部須保留的限制：R3 為反思已提交儲存、切換分析時提示語過於肯定的 minor，不是跨分析寫入缺陷；既有動態輸入框可能遮擋畫布點選，不屬於 M9；曾出現 Analyze HTTP 500，**ROOT CAUSE NOT PROVEN**，後續完整迴歸透過，但不得稱 fixed。

如改為真正現場操作，須使用本輪允許的全新獨立臨時 DB、唯一 `.localhost` 主機名及正常 cookie 設定，不能使用舊 DB；不修改程式碼、測試或 migration。沒有真實執行，就不填寫 URL／PID／賬號或 smoke PASS。此指令碼的準備不等於教師評審已完成。
