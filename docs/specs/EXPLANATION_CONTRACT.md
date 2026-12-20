# Explanation Contract — M4B

## 狀態與範圍

- 狀態：**CONFIRMED — M4B Gate 2A contract freeze**
- 父級權威：`MASTER_SPEC.md v1.7`
- Schema：`explanation-v1`
- 範圍：由成功 AnalysisRun 的凍結權威事實、不可變 ModelRevision provenance，以及可選 `comparison-v1` 派生的確定性初學者教學說明。

Explain 不是 Solver，不呼叫 Solver，不重新計算位移、反力、軸力、應力、質量或結構正確性，也不得修改任何數值結果。它只將已有權威事實投影為可理解的簡體中文說明；這一投影不構成結構評價、設計決策或安全判斷。

P0 Explain Core 只使用確定性模板和規則。它不呼叫 AI/LLM，不引入通用 CMS 或 i18n 框架；未來的語言輔助也只能消費該權威輸出，不能改變工程結論。

## 輸入與 Soft Gate

Explain 的基礎輸入是 `SUCCESS` AnalysisRun、其 `truss2d-result-v1` 結果和 linked immutable ModelRevision snapshot。它使用與 `COMPARISON_CONTRACT.md` 相同的確定性 teaching-member evidence projection：O-007 閾值先作用於全部 analysis segments，再將 segment evidence 投影為 PhysicalMember `actual_state` 和完整 segments。這個投影不求解或改寫 mechanics；它只消費既有 authoritative forces 與凍結 idealization provenance，且實現時必須複用同一純規則，不能複製出不同閾值語義。

`comparison-v1` 是可選輸入：

- 有 completed Prediction 且可比較時，Explain 可消費 member comparison、maximum displacement 和 representative load-path evidence。
- `AnalysisRun.prediction = null` 時，Explain 仍返回 member-force 和 maximum-displacement blocks；`comparison_available` 為 `false`，`comparison_reason` 為 `NO_PREDICTION`，並省略 prediction-comparison / load-path blocks。
- `NO_PREDICTION` 是合法產品流，不是 Explain error，也不阻止 Analyze 或 Explain。

Explain 必須 fail closed 於非成功 Run、未知 result schema 或不一致的 immutable provenance；這些是 contract failure，不得使用 mutable Project draft、座標接近猜測或 ORM primary key 回退。

## `explanation-v1` 輸出

輸出是穩定順序的結構化 blocks，不是不可測試的自由長文：

```json
{
  "schema_version": "explanation-v1",
  "explanation_available": true,
  "project_id": 1,
  "analysis_run_id": 3,
  "source_draft_version": 7,
  "comparison_available": true,
  "comparison_reason": null,
  "blocks": [
    {
      "type": "MEMBER_FORCE_STATE",
      "subject": {"kind": "PHYSICAL_MEMBER", "physical_member_client_key": "m1"},
      "facts": {
        "actual_state": "TENSION",
        "segments": [
          {"analysis_member_id": "m1:1", "axial_force_N": 12.5, "teaching_state": "TENSION"}
        ]
      },
      "message_zh_CN": {
        "level_1": "該構件當前為受拉。",
        "level_2": "分析段的受力狀態均顯示為受拉。",
        "level_3": "可結合各分析段的軸力數值進一步觀察。"
      },
      "professional_values": {"segments": [{"analysis_member_id": "m1:1", "axial_force_N": 12.5}]}
    }
  ]
}
```

`type`、`subject`、`facts` 和三層 `message_zh_CN` 是每個 block 的最低結構。所有使用者可見 message 必須為 zh-CN；`professional_values` 只放支援說明的真實數值/標識，不得複製完整 snapshot、solver input 或 result payload。

固定 block 排序如下：

1. `MEMBER_FORCE_STATE`，按 `physical_member_client_key`；
2. `MAXIMUM_DISPLACEMENT`；
3. 有 comparison 時的 `PREDICTION_COMPARISON`，按 `physical_member_client_key`；
4. 有 comparison load-path evidence 時的 `REPRESENTATIVE_LOAD_PATH`，保持 Prediction path 的成員順序。

同一輸入必須產生相同 blocks、事實、排序和模板文字。數值格式化只可改變展示精度，不得改變 facts 中的 authoritative numeric value。

## Member force-state templates

`MEMBER_FORCE_STATE.facts` 必須保留 PhysicalMember `actual_state` 和所有 segment 的穩定 `analysis_member_id`、真實 `axial_force_N`、`teaching_state`。模板語義固定如下：

| `actual_state` | Level 1 | Level 2 必須表達 | Level 3 |
| --- | --- | --- | --- |
| `TENSION` | “該構件當前為受拉。” | 該 PhysicalMember 的 analysis segments 均為受拉。 | 各 segment 的真實軸力 N。 |
| `COMPRESSION` | “該構件當前為受壓。” | 該 PhysicalMember 的 analysis segments 均為受壓。 | 各 segment 的真實軸力 N。 |
| `ZERO_FORCE` | “該構件為近似零力構件。” | 這是教學閾值下的近似零力，不表示軸力數學上嚴格等於 0。 | 各 segment 的真實軸力 N。 |
| `MIXED` | “該構件的不同分析段呈現不同受力狀態。” | 顯式說明理想化後的不同 segments 不能被壓成單一受拉或受壓。 | 每個 segment 的真實軸力 N 與 teaching state。 |

Explain 不得把 `MIXED` 簡化為任一單一狀態，也不得以最大絕對軸力 segment 代表 PhysicalMember。

## Prediction-comparison templates

`PREDICTION_COMPARISON` 只在 `comparison-v1` 可用時出現，複用其 `comparison_status`、predicted state、actual state 與 segment evidence：

| `comparison_status` | Level 1 | Level 2 必須表達 |
| --- | --- |
| `MATCH` | “你的預測與分析結果一致。” | 可對照構件的受力狀態理解原因。 |
| `MISMATCH` | “你的預測與分析結果不同。” | 可重新觀察節點平衡和受力關係。 |
| `UNSURE` | “你在分析前尚未確定該構件的受力狀態。” | 現在可依據分析結果觀察。 |
| `NOT_COMPARABLE` | “該構件的多個分析段呈現不同受力狀態，不能用一個單一類別直接判斷預測對錯。” | 保留各 segment evidence，且不得改寫為 `MISMATCH`。 |

這些 blocks 不得出現“錯誤”“答錯”“失分”、分數、百分比、等級、排名或透過/不透過語義。

## Maximum-displacement templates

`MAXIMUM_DISPLACEMENT` 從 authoritative node displacement facts 按 `COMPARISON_CONTRACT.md` 的固定 magnitude 與 tie policy 派生。它必須報告真實 maximum magnitude 和所有 maximum candidate 的穩定 analysis-node identity/provenance；不得用座標猜測位置。

- Level 1：說明“最大位移出現在 [候選位置]，大小為 [magnitude] mm。”
- Level 2：只引導學生觀察該位置和相鄰構件的變形關係。
- Level 3：保留真實 `ux_mm`、`uy_mm`、magnitude 和 tie candidates。
- 有 comparison 時，可額外說明 Prediction location 是否命中 candidate set；沒有 Prediction 時不生成比較判斷。

不得據此評價結構優劣、安全性、是否失效，或自動建議加固/修改設計。

## Representative-load-path templates

`REPRESENTATIVE_LOAD_PATH` 只在 `comparison-v1.load_path_evidence` 存在時出現。它只能複用 Prediction 的 representative path 和其中每個 PhysicalMember 的 `actual_state`、完整 segment evidence。

- Level 1 必須稱為“你預測的一條重要傳力路徑”。
- Level 2 說明路徑上構件/segments 呈現的軸力證據，供學生觀察。
- Level 3 保留各 segment 的 `analysis_member_id`、真實 `axial_force_N` 與 teaching state。

它不得生成 `actual_load_path`、`correct_path`、`incorrect_path`、唯一“真實傳力路徑”、path score 或正確性判斷。

## Explicit exclusions

`explanation-v1` 不包含 Reflection、Design Rationale、自動最佳化、設計推薦、Euler final risk explanation、Frame explanation、UI、AI generation、ORM Explanation/ExplanationBlock/TeachingMessage model 或任何 persistence。Explain Core 本身不實現 HTTP；其單獨定義的 GET disclosure boundary 見下節。Explain 只幫助理解，不替學生完成設計決策。

## HTTP disclosure boundary

M4B Explain 的 HTTP boundary 是 `GET /projects/<project_id>/analyses/<run_id>/explanation/`，其完整規則見 `API_AND_APPLICATION_FLOW.md`。它沿用 M3 `ok` success envelope，唯一 domain payload 為巢狀的 `explanation-v1`。它同樣是 result disclosure boundary：Student owner 在任何 authoritative explanation blocks 返回前，必須經既有 StudentResultReveal service 完成 reveal persistence；Manager/Developer 的合法 read 不建立 student reveal。無 Prediction 仍返回完整的無比較 Explain，並使用 `comparison_reason: "NO_PREDICTION"`，不是 error。

## Gate 2A self-review

- 無 Prediction 時 Explain 仍可用，`NO_PREDICTION` 不成為錯誤。
- Explain 不重新計算 mechanics，不改動數值結果。
- `ZERO_FORCE` 使用“近似零力構件”；`MIXED` 保留 segment differences。
- `UNSURE` 和 `NOT_COMPARABLE` 都不是錯誤或失分判斷。
- Load path 是學生預測的一條重要路徑，不是 Solver truth。
- 沒有結構評分、自動設計建議、AI dependency 或 persistence。
