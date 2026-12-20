# 本機 Demo 資料

僅在本機開發設定（`DEBUG=True`）下執行：

```bash
python3 manage.py seed_demo --confirm
```

該命令建立或複用明確標識的 `demo_student`、Demo 賽事，以及兩個專案：

- `B/T01 桁架 Demo`：預置可檢查、可分析的 B/T01 草稿；
- `空白建模 Demo`：用於驗收材料、矩形截面和第一根構件的真實建立流程。

命令不會自動執行分析，也不會建立 Prediction、Reasoning 或 Reflection。它會輸出登入資訊、Events 入口、兩個 Workspace URL 和手動驗收順序。重複執行不會重複建立這些記錄。命令拒絕在 `DEBUG=False` 下執行，不能用於 production provisioning。

建議先執行：

```bash
python3 manage.py runserver
```

隨後使用命令輸出的本機賬號登入，從 `/events/` 進入專案。預置專案用於驗收 Model Check → Prediction → Analyze → Compare / Explain → Report → Reasoning → Reflection；空白專案用於驗收 Material / Section → Node / Member → Save / Reload。
