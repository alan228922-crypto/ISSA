import {formatVisualizationNumber} from "./analysis-visualization.js";
import {createUiIcon} from "../../ui/icons.js";
import { requestJson, urlFromTemplate } from "./api.js";
import { normalizeApiError } from "./errors.js";
import { renderEngineeringDetails } from './results.js';

const ISSUE_TEXT = Object.freeze({
  MISSING_MATERIAL_EVIDENCE: "缺少材料資料。", MISSING_MATERIAL_PROPERTY: "材料彈性模量或密度資料不完整。",
  MISSING_SECTION_EVIDENCE: "缺少截面資料。", MISSING_SECTION_PROPERTY: "截面面積資料不完整。",
  MISSING_GEOMETRY_EVIDENCE: "模型幾何資料不完整。", MISSING_CONNECTION_EVIDENCE: "顯式連線資料不完整。",
  MISSING_SUPPORT_EVIDENCE: "支座資料不完整。", MISSING_LOAD_EVIDENCE: "荷載資料不完整。",
  MISSING_NODE_RESULTS: "節點結果資料不完整。", MISSING_REACTION_RESULTS: "支座反力資料不完整。",
  MISSING_MEMBER_RESULTS: "構件結果資料不完整。", MISSING_DISPLACEMENT_RESULT: "最大位移資料不完整。",
  MISSING_MASS_RESULT: "質量資料不完整。", MISSING_ANALYSIS_MAPPING: "構件分析對映資料不完整。",
});

function failed(body) { const error = normalizeApiError(body); const exception = new Error(error.message); Object.assign(exception, error); return exception; }
function value(item, key) { const result = item?.[key]; return result === null || result === undefined ? "—" : String(result); }
function heading(level, text) { const node = document.createElement(level); node.textContent = text; return node; }
function table(title, headers, rows) { const section = document.createElement("section"); section.append(heading("h3", title)); const node = document.createElement("table"); const tr = document.createElement("tr"); headers.forEach((label) => { const th = document.createElement("th"); th.scope = "col"; th.textContent = label; tr.append(th); }); node.append(tr); rows.forEach((row) => { const line = document.createElement("tr"); row.forEach((cell) => { const td = document.createElement("td"); td.textContent = cell === null || cell === undefined ? "—" : String(cell); line.append(td); }); node.append(line); }); section.append(node); return section; }

export function createReportWorkspace({ urls, get = requestJson }) {
  return Object.freeze({
    async listRuns() { const result = await get(urls.runs); if (!result.response.ok || !result.body?.ok) throw failed(result.body); return result.body.runs || []; },
    async loadReport(runId) { if (!Number.isInteger(runId)) throw Object.assign(new Error("請選擇一次分析記錄。"), { code: "REPORT_RUN_REQUIRED" }); const result = await get(urlFromTemplate(urls.reportTemplate, { run_id: runId })); if (!result.response.ok || !result.body?.ok) throw failed(result.body); return result.body; },
  });
}

export function renderReport(root, payload, { runNumber = null } = {}) {
  const report = payload?.report || {}; const completeness = payload?.completeness || {}; const provenance = report.provenance || {};
  root.replaceChildren(); const title=heading("h2", "計算依據 · 計算書資料");title.prepend(createUiIcon("book"));root.append(title);
  const summary = document.createElement("section");summary.className="learning-report-summary"; summary.append(heading("h3", runNumber ? `第 ${runNumber} 次分析` : "這次分析"));
  const overall = completeness.overall?.status;
  const status = document.createElement("p"); status.textContent = provenance.is_stale ? "這份資料對應較早一次分析；你的模型後來已經修改。" : overall === "READY" ? "基礎工程資料已齊全。" : "還有資料需要補齊。"; status.className="learning-notice";status.dataset.warning=String(Boolean(provenance.is_stale||overall!=="READY"));summary.append(status);
  const findings = report.results_summary || {};
  const maximumValue = findings.maximum_displacement?.maximum_displacement?.maximum_displacement_mm;
  const maximum = document.createElement("p"); maximum.textContent = `主要結論：最大位移 ${Number.isFinite(maximumValue) ? (maximumValue!==0&&Math.abs(maximumValue)<.001?formatVisualizationNumber(maximumValue):Number(maximumValue.toFixed(3))) : "—"} mm；總質量 ${value(findings, "total_mass_g")} g。`; summary.append(maximum);
  const assumptionNote = document.createElement("p"); assumptionNote.textContent = "分析假定：二維、線彈性、鉸接、構件僅承受軸力。"; summary.append(assumptionNote);
  const issues = Object.values(completeness.blocks || {}).flatMap((block) => block?.status === "MISSING" ? (block.issues || []) : []);
  if (issues.length) { const list = document.createElement("ul"); issues.forEach((issue) => { const item = document.createElement("li"); item.dataset.completenessCode = issue.code; item.textContent = ISSUE_TEXT[issue.code] || "有一項工程資料需要補齊。"; list.append(item); }); summary.append(list); }
  const euler = document.createElement("p"); euler.textContent = "限制：當前版本未提供 Euler 穩定性自動報告；不能作為規範符合性審查或正式工程簽字。"; euler.className="learning-notice";summary.append(euler); root.append(summary);
  const main = document.createElement("details"); main.append(heading("summary", "展開材料、截面、支座、荷載與主要結果"));
  const model = report.geometry_connectivity || {};
  if (Object.hasOwn(model, "member_joint_incidences")) main.append(table("模型資訊", ["結構節點", "實體構件", "構件—節點參與"], [[(model.nodes || []).length, (model.physical_members || []).length, (model.member_joint_incidences || []).length]]));
  else main.append(table("模型資訊", ["節點", "實體構件", "顯式連線"], [[(model.nodes || []).length, (model.physical_members || []).length, (model.connections || []).length]]));
  const materialRows = (report.materials_sections?.materials || []).map((item) => [value(item, "name"), value(item, "E_MPa"), value(item, "density_g_per_mm3")]);
  const sectionRows = (report.materials_sections?.sections || []).map((item) => [value(item, "name"), value(item, "A_mm2"), value(item, "Ix_mm4")]);
  main.append(table("材料", ["材料", "E (MPa)", "密度 (g/mm³)"], materialRows)); main.append(table("截面", ["截面", "A (mm²)", "Ix (mm⁴)"], sectionRows));
  main.append(table("支座與荷載", ["支座", "約束軸", "Fx (N)", "Fy (N)"], [[(report.supports_loads?.supports || []).map((item) => item.support_type).join("、"), (report.supports_loads?.supports || []).map((item) => item.restrained_axis).join("、"), (report.supports_loads?.loads || []).map((item) => value(item, "fx_N")).join("、"), (report.supports_loads?.loads || []).map((item) => value(item, "fy_N")).join("、")]]));
  main.append(table("分析假定", ["型別", "運動學", "節點", "構件", "單位"], [["二維桁架", "小位移、線彈性", "鉸接", "僅承受軸力", "mm / N / MPa / g"]]));
  const results = report.results_summary || {};
  const states = {TENSION:'受拉',COMPRESSION:'受壓',ZERO:'近似零力',ZERO_FORCE:'近似零力',MIXED:'混合狀態'};
  const stateText = Object.entries(results.state_counts || {}).filter(([key,count])=>Object.hasOwn(states,key)&&Number.isFinite(count)).map(([key,count])=>`${states[key]} ${count}`).join('、');
  main.append(table("主要結果", ["最大位移 (mm)", "總質量 (g)", "受力狀態"], [[value(results.maximum_displacement?.maximum_displacement, "maximum_displacement_mm"), value(results, "total_mass_g"), stateText || '—']]));
  const limitation = document.createElement("p"); limitation.textContent = "限制說明：當前版本未提供 Euler 穩定性自動報告；本資料不是規範符合性審查或正式工程簽字。"; main.append(limitation); root.append(main);
  const details = document.createElement("details"); details.append(heading("summary", "專業資料"));
  const engineering = document.createElement('section');
  renderEngineeringDetails(engineering, {displacements:report.node_results?.items || [],reactions:report.node_results?.support_reactions || [],members:report.member_results?.items || [],total_mass_g:results.total_mass_g ?? null},Boolean(provenance.is_stale),model);
  details.append(engineering);
  root.append(details);
  const student = document.createElement("p"); student.textContent = "可在「我的設計說明」記錄你的判斷。"; root.append(student);
}
