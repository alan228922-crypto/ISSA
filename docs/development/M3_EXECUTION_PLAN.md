# M3 執行計劃

依據 MASTER_SPEC v1.3 與 CODEX_IMPLEMENTATION_PLAN 執行；本記錄不取代 Source of Truth。

1. Task 8/9：建立最小 Project、Section 與 physical-draft-v1 全量儲存；以 server-side ownership、optimistic concurrency、原子替換與 Support restrained_axis contract 為測試 gate。
2. Task 10：建立不可變 physical-snapshot-v1、ModelRevision 與 canonical SHA-256 hash；驗證 draft/material/section 後續修改不會改變既有 revision。
3. Task 16：將顯式 Connection 轉為 TrussModel，保持未連線的同坐標端點獨立；支援中間 Connection 拆分與穩定 mapping。
4. Task 17：建立 SolverVersion、AnalysisRun 和 revision reuse；M1 solver 保持不變。
5. Task 18/19：實現 Model Check 的簡體中文解釋對映，以及 save/check/analyze/result 的最小 server-side JSON endpoints。

約束：不進入 M4；不實現 Frame、任意角度支座、Self Weight、自動 Euler K、Project dashboard 或完整 UI；O-001、O-003、O-004、O-005 保持開放。
