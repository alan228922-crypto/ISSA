import { postJson, requestJson, urlFromTemplate } from "./api.js";
import { normalizeApiError } from "./errors.js";

// Presentation only: server issue codes remain the sole validation authority.
const CHECK_RECOVERY = Object.freeze({
  CONNECTION_OFF_MEMBER: { title: "連線點偏離構件", explanation: "連線點不位於指定杆件上。請檢查連線點位置和參與杆件。", actionLabel: "回建模檢查連線", action: "SELECT" },
  NO_SUPPORT: { title: "缺少支座", explanation: "當前結構沒有支承條件，尚不能進行分析。請在構件節點上新增適當支座。", actionLabel: "回建模新增支座", action: "SUPPORT" },
  INSUFFICIENT_RESTRAINT: { title: "支座約束不足", explanation: "現有支座不足以限制結構整體移動。請檢查支座位置與限制的方向，再儲存並重新檢查。", actionLabel: "回建模檢查支座", action: "SELECT" },
  SINGULAR_GLOBAL_STIFFNESS: { title: "結構可能不穩定", explanation: "結構可能整體移動或形成機構，暫時無法得到唯一解。請檢查支座約束與構件連線；不能僅憑這項問題確定唯一原因。", actionLabel: "回建模檢查支座與連線", action: "SELECT" },
  MISSING_MEMBER_START_NODE: { title: "構件缺少起點", explanation: "構件尚未指定起點，無法確定完整幾何。請在物件屬性中重新指定起點。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-start-node]" },
  MISSING_MEMBER_END_NODE: { title: "構件缺少終點", explanation: "構件尚未指定終點，無法確定完整幾何。請在物件屬性中重新指定終點。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-end-node]" },
  MISSING_MEMBER_MATERIAL: { title: "構件缺少材料", explanation: "構件缺少材料，無法確定剛度。請在物件屬性中選擇材料。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-material]" },
  MISSING_MEMBER_SECTION: { title: "構件缺少截面", explanation: "構件缺少截面，無法確定剛度。請在物件屬性中選擇截面。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-section]" },
  MISSING_CONNECTION_NODE: { title: "連線缺少位置", explanation: "連線尚未指定位置節點，請重新指定。缺漏補齊前不能分析。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-connection-node]" },
  MISSING_CONNECTION_PARTICIPANT: { title: "連線缺少參與構件", explanation: "連線的參與構件尚未完整，請重新指定。缺漏補齊前不能分析。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-participant]" },
  MISSING_SUPPORT_NODE: { title: "支座尚未指定作用節點", explanation: "支座沒有明確作用位置，無法提供約束。請重新指定作用位置。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-support-target]" },
  MISSING_LOAD_NODE: { title: "荷載尚未指定作用節點", explanation: "荷載沒有明確作用位置，不能進入分析。請在物件屬性中重新指定作用節點。", actionLabel: "重新指定", action: "REBIND", field: "[data-property-load-target]" },
  UNATTACHED_SUPPORT_NODE: { title: "支座所在節點未參與構件", explanation: "支座所在節點尚未參與任何構件，不能為結構提供約束。請檢查作用節點與構件的連線關係。" },
  UNATTACHED_LOAD_NODE: { title: "荷載所在節點未參與構件", explanation: "荷載所在節點尚未參與任何構件，無法將荷載傳入結構。請檢查作用節點與構件的連線關係。" },
  DUPLICATE_NODE_COORDINATE: { title: "節點位置重合", explanation: "多個節點位於同一位置，但不一定是同一個結構節點。請檢查並明確節點身份與連線關係。" },
  INVALID_MEMBER_INCIDENCE: { title: "構件的節點參與關係無效", explanation: "構件與節點的顯式參與關係需要檢查。請回到建模檢查節點位置和構件連線。" },
  MEMBER_PASSES_THROUGH_NODE_WITHOUT_INCIDENCE: { title: "構件經過節點但尚未連線", explanation: "構件經過節點，但尚未明確建立節點參與關係。請檢查並明確該位置是否需要連線。" },
});

export function presentModelCheckIssue(issue, missingFields = []) {
  const presentation = Object.hasOwn(CHECK_RECOVERY, issue?.code) ? CHECK_RECOVERY[issue.code] : {
    title: "發現一個需要檢查的地方",
    explanation: "模型需要進一步檢查。請回到建模檢查物件與連線關係，再儲存並重新檢查。",
    actionLabel: null, action: null,
  };
  if (issue?.physical_object?.kind !== "PHYSICAL_MEMBER" || missingFields.length < 2) return presentation;
  const bothEndpoints = missingFields.length === 2 && missingFields.includes("起點") && missingFields.includes("終點");
  const fields = missingFields.join(bothEndpoints ? "和" : "、");
  return { ...presentation, title: `構件缺少${fields}`, explanation: bothEndpoints
    ? "這根構件尚未指定起點和終點，因此無法確定完整位置。請重新指定兩個端點。"
    : `這根構件尚未指定${fields}，缺漏補齊前不能分析。請在物件屬性中逐項重新指定。` };
}

function failed(body) {
  const error = normalizeApiError(body);
  const exception = new Error(error.message);
  Object.assign(exception, error);
  return exception;
}

export function createWorkspaceWorkflow({ urls, request = postJson, get = requestJson }) {
  return Object.freeze({
    async saveDraft(draft) {
      const result = await request(urls.save, { ...draft, expected_draft_version: draft.version });
      if (!result.response.ok || !result.body?.ok) throw failed(result.body);
      return result.body;
    },
    async checkModel(version, draft) {
      const result = await request(urls.check, { expected_draft_version: version, draft });
      if (!result.response.ok) throw failed(result.body);
      return result.body;
    },
    async loadPrediction() { const result = await get(urls.prediction_current); if (!result.response.ok) throw failed(result.body); return result.body; },
    async createPrediction(version) { const result = await request(urls.prediction_create, { expected_draft_version: version }); if (!result.response.ok || !result.body?.ok) throw failed(result.body); return result.body; },
    async completePrediction(predictionId, version, payload) { const result = await request(urlFromTemplate(urls.prediction_complete_template, { prediction_id: predictionId }), { expected_draft_version: version, payload }); if (!result.response.ok || !result.body?.ok) throw failed(result.body); return result.body; },
    async analyze(version, predictionId) { const result = await request(urls.analyze, { expected_draft_version: version, prediction_id: predictionId }); if (!result.response.ok || !result.body?.ok) throw failed(result.body); return result.body; },
    async result(runId) { const result = await get(urlFromTemplate(urls.result_template, { run_id: runId })); if (!result.response.ok || !result.body?.ok) throw failed(result.body); return result.body; },
    async loadReflection(runId) {
      const result = await get(urlFromTemplate(urls.reflection_template, { run_id: runId }));
      if (result.response.status === 404 && result.body?.error?.code === "REFLECTION_NOT_FOUND") return null;
      if (!result.response.ok || !result.body?.ok) throw failed(result.body);
      return result.body;
    },
    async saveReflection(runId, fields) {
      const result = await request(urlFromTemplate(urls.reflection_template, { run_id: runId }), fields);
      if (!result.response.ok || !result.body?.ok) throw failed(result.body);
      return result.body;
    },
    async completeReflection(runId) {
      const result = await request(urlFromTemplate(urls.reflection_complete_template, { run_id: runId }), {});
      if (!result.response.ok || !result.body?.ok) throw failed(result.body);
      return result.body;
    },
  });
}
