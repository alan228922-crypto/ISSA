import {createUiIcon} from "../../ui/icons.js";
import { postJson, requestJson, urlFromTemplate } from "./api.js";

const FIELDS = [["modeling_rationale", "建模說明", "為什麼採用這樣的結構形式和連線方式？"], ["material_section_rationale", "材料與截面說明", "為什麼選擇這些材料和截面？"], ["support_load_rationale", "支座與荷載說明", "為什麼這樣簡化支座和荷載？"], ["result_interpretation", "結果理解", "你如何理解這次分析結果？"], ["design_change_rationale", "設計修改", "根據結果，你做了哪些修改？為什麼？"], ["scheme_comparison", "方案比較", "不同方案之間有哪些差異和權衡？"], ["final_conclusion", "最終結論", "請用自己的話總結最終設計。"]];
export function bindReportReasoning({ root, template, get = requestJson, post = postJson, showError = () => {} }) {
  let activeRunId = null;
  let loadGeneration = 0;
  const url = (runId) => urlFromTemplate(template, { run_id: runId });
  const renderStatus = (message) => {
    root.replaceChildren();
    if (!message) return;
    const status = document.createElement("p");
    status.setAttribute("aria-live", "polite");
    status.textContent = message;
    root.append(status);
  };
  const renderEditor = (runId, reasoning = {}) => {
    root.replaceChildren();
    const title = document.createElement("h3");
    title.textContent = "我的設計說明";title.prepend(createUiIcon("member"));
    root.append(title);
    const notice = document.createElement("p"); notice.textContent = "由你自己填寫，平臺不會替你生成設計理由。"; root.append(notice);
    const overview = document.createElement("p"); overview.dataset.reasoningOverview = ""; root.append(overview);
    const form = document.createElement("form");
    const refreshOverview = () => { overview.textContent = `已填寫 ${FIELDS.filter(([name]) => form.elements[name]?.value.trim()).length} / ${FIELDS.length} 項；可隨時儲存草稿。`; };
    let group;
    for (const [index, [name, label, prompt]] of FIELDS.entries()) {
      if (index === 0 || index === 3 || index === 6) {group=document.createElement("fieldset");const legend=document.createElement("legend");legend.textContent=index===0?"01 / 結構與材料":index===3?"02 / 結果與修改":"03 / 最終結論";group.append(legend);form.append(group);}
      const field = document.createElement("label"); field.textContent = `${label}：${prompt}`;
      const area = document.createElement("textarea"); area.name = name; area.value = reasoning[name] || "";
      area.addEventListener("input", refreshOverview);
      field.append(area); group.append(field);
    }
    const save = document.createElement("button"); save.type = "submit"; save.textContent = "儲存設計說明";save.prepend(createUiIcon("save"));
    const status = document.createElement("p"); status.setAttribute("aria-live", "polite"); form.append(save, status);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (activeRunId !== runId) return;
      save.disabled = true; status.textContent = "正在儲存…";
      try {
        const fields = Object.fromEntries(new FormData(form));
        const result = await post(url(runId), fields);
        if (!result.response.ok || !result.body?.ok || result.body.analysis_run_id !== runId) throw Object.assign(new Error(result.body?.error?.message || "儲存失敗"), result.body?.error);
        status.textContent = "設計說明已儲存。";
      } catch (error) { status.textContent = "儲存失敗。"; showError(error); }
      finally { save.disabled = false; }
    });
    root.append(form);
    refreshOverview();
  };
  return Object.freeze({
    render(id, payload) {
      activeRunId = Number.isInteger(id) ? id : null;
      loadGeneration += 1;
      if (!activeRunId || !payload?.ok || payload.analysis_run_id !== activeRunId) { renderStatus(""); return; }
      renderEditor(activeRunId, payload.reasoning);
    },
    async load(id) {
      activeRunId = Number.isInteger(id) ? id : null;
      const requestedRunId = activeRunId;
      const generation = ++loadGeneration;
      if (!requestedRunId) { renderStatus(""); return; }
      renderStatus("正在載入這次分析的設計說明…");
      try {
        const result = await get(url(requestedRunId));
        if (generation !== loadGeneration || requestedRunId !== activeRunId) return;
        if (!result.response.ok || !result.body?.ok || result.body.analysis_run_id !== requestedRunId) throw Object.assign(new Error(result.body?.error?.message || "載入失敗"), result.body?.error);
        renderEditor(requestedRunId, result.body.reasoning);
        return result.body;
      } catch (error) {
        if (generation !== loadGeneration || requestedRunId !== activeRunId) return;
        renderStatus("設計說明載入失敗，請重新選擇分析記錄後重試。");
        showError(error);
        return null;
      }
    },
  });
}
