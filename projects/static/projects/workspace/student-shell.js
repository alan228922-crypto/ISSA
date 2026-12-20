import { renderWorkspace } from "./renderer.js";
const STAGES = Object.freeze({
  build: ["建模", "選擇「構件」，點選起點，再點選終點，繪製第一根構件。"],
  check: ["檢查", "檢查當前草稿模型"],
  analyze: ["分析", "分析當前草稿模型"],
  understanding: ["理解", "先看結論，再檢視證據"],
  summary: ["總結", "整理這次分析的依據和判斷"],
});

export function bindTabKeys(tablist) {
  tablist.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const currentIndex = tabs.indexOf(event.target);
    if (currentIndex < 0 || !tabs.length) return;
    event.preventDefault();
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[nextIndex].click();
    tabs[nextIndex].focus();
  });
}

function buildTask(draft) {
  if (!draft.physical_members.length) return STAGES.build[1];
  if (draft.schema_version === "physical-draft-v2") {
    if (!draft.supports.length) return "為結構新增支座";
    if (!draft.node_loads.length) return "為結構新增荷載";
    return "儲存模型，然後檢查";
  }
  if (!draft.connections.length) return "標明構件端點的連線";
  if (!draft.supports.length) return "為結構新增支座";
  if (!draft.node_loads.length) return "為結構新增荷載";
  return "儲存模型，然後檢查";
}

export function bindStudentShell({ root, canvasController }) {
  const current = root.querySelector("[data-ux-current-stage]");
  const next = root.querySelector("[data-ux-next-task]");
  const empty = root.querySelector("[data-ux-empty-state]");
  const saveIndicator = root.querySelector("[data-ux-save-indicator]");
  const saveStatus = root.querySelector("#workspace-save-status");
  function selectStage(stage) {
    if (!STAGES[stage]) return;
    if (stage !== "build") root.querySelector('[data-workspace-tool="SELECT"]')?.click();
    root.dataset.uxStage = stage;
    if (stage === "understanding") root.querySelector('#workspace-results [role="tab"][data-result-view="conclusion"]')?.click();
    current.textContent = `當前：${STAGES[stage][0]}`;
    next.textContent = `下一步：${stage === "build" ? buildTask(canvasController.getState().draft) : STAGES[stage][1]}`;
    const analyzeContext = root.querySelector("[data-ux-analyze-context]");
    if (analyzeContext && stage === "analyze") analyzeContext.textContent = `將分析當前草稿 v${canvasController.getState().draftVersion}。${canvasController.getState().dirty ? "當前有未下載修改，請先下載模型或放棄修改。" : "可下載模型檔案；頁面不會儲存到伺服器。"}`;
    const panel = root.querySelector("[data-ux-panel-title]");
    const guidance = root.querySelector("[data-ux-panel-guidance]");
    if (stage !== "build") {
      const messages = { check: ["模型檢查", "檢查當前草稿，再根據問題回到建模。"], analyze: ["開始分析", "先確認當前草稿版本，再檢視結果。"], understanding: ["理解結果", "先看結論，再檢視工程證據和說明。"], summary: ["總結", "選擇一次會話分析，整理計算依據和自己的設計說明。"] };
      if (panel) panel.textContent = messages[stage][0];
      if (guidance) guidance.textContent = messages[stage][1];
    } else {
      if (panel) panel.textContent = "當前任務";
      if (guidance) guidance.textContent = canvasController.getState().draft.physical_members.length ? "選擇工具後，點選畫布或已有物件繼續。" : STAGES.build[1];
    }
    const presentation = canvasController.getState();
    renderWorkspace(root.querySelector("#workspace-canvas"), presentation.draft, presentation);
    for (const button of root.querySelectorAll("[data-ux-stage-target]")) {
      button.setAttribute("aria-current", button.dataset.uxStageTarget === stage ? "step" : "false");
    }
  }
  root.querySelectorAll("[data-ux-stage-target]").forEach(button => button.addEventListener("click", () => selectStage(button.dataset.uxStageTarget)));
  root.querySelector("[data-ux-start-modeling]")?.addEventListener("click", () => {
    selectStage("build");
    root.querySelector('[data-workspace-tool="MEMBER"]')?.click();
    if (empty) empty.hidden = true;
    root.querySelector("#workspace-canvas")?.focus();
  });
  root.querySelector('[data-workspace-tool="NODE"]')?.addEventListener("click", () => {
    if (empty) empty.hidden = true;
  });
  root.querySelector('[data-workspace-tool="MEMBER"]')?.addEventListener("click", () => {
    if (empty) empty.hidden = true;
  });
  canvasController.subscribeStateChange(state => {
    if (empty && state.draft.nodes.length) empty.hidden = true;
    if (root.dataset.uxStage === "build") next.textContent = `下一步：${buildTask(state.draft)}`;
  });
  const syncSave = () => {
    const text = saveStatus.textContent;
    saveIndicator.textContent = text.includes("有") ? "有未下載修改" : "已下載";
  };
  new MutationObserver(syncSave).observe(saveStatus, { childList: true, characterData: true, subtree: true });
  syncSave();
  selectStage("build");
  return Object.freeze({ selectStage, setSaveState: (label) => { saveIndicator.textContent = label; } });
}
