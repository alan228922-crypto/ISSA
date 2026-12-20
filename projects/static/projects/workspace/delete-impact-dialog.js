import { studentObjectName } from "./incomplete-objects.js";

const TYPES = { GEOMETRY_NODE: "節點", PHYSICAL_MEMBER: "構件", SUPPORT: "支座", NODE_LOAD: "荷載" };
const countText = counts => Object.entries(TYPES).filter(([kind]) => counts[kind]).map(([kind, name]) => `${counts[kind]} 個${name}`).join(" · ") || "無";

export function confirmDeleteImpact({ workspace, originalDraft, preview }) {
  const dialog = workspace.querySelector("[data-delete-impact-dialog]");
  const previousFocus = document.activeElement;
  const restoreFocus = () => (previousFocus?.isConnected ? previousFocus : workspace.querySelector("#workspace-canvas"))?.focus({ preventScroll: true });
  const content = dialog.querySelector("[data-delete-impact-content]");
  content.replaceChildren();
  const text = (value, marker) => {
    const element = document.createElement("p"); element.textContent = value;
    if (marker) element.dataset[marker] = "";
    content.append(element);
  };
  text("這些物件會失去連線或作用位置。");
  text(countText(preview.summary.related), "deleteImpactRelatedSummary");
  text("以下為「一起刪除相關物件」的完整影響範圍。保留選項只刪除已選物件。");
  text("保留後，部分物件可能不會顯示在畫布上，但仍會儲存在模型中。");
  text(`已選物件：${countText(preview.summary.selected)}`);
  text(`一起刪除合計：${countText(preview.summary.total)}`, "deleteImpactTotalSummary");
  const details = document.createElement("details");
  const summary = document.createElement("summary"); summary.textContent = "檢視受影響物件"; details.append(summary);
  for (const [title, targets] of [["刪除已選物件後受影響", preview.directAffected], ["一起刪除相關構件後額外受影響", preview.newlyUnattached]]) {
    if (!targets.length) continue;
    const heading = document.createElement("h3"); heading.textContent = title; details.append(heading);
    const list = document.createElement("ul");
    for (const target of targets) {
      const item = document.createElement("li"); item.textContent = studentObjectName(originalDraft, target.kind, target.clientKey); list.append(item);
    }
    details.append(list);
  }
  content.append(details);
  return new Promise(resolve => {
    const listeners = new AbortController();
    let settled = false;
    const finish = choice => {
      if (settled) return;
      settled = true;
      listeners.abort(); dialog.close();
      resolve({ choice, restoreFocus });
    };
    for (const button of dialog.querySelectorAll("[data-delete-impact-choice]")) {
      button.addEventListener("click", () => finish(button.dataset.deleteImpactChoice), { signal: listeners.signal });
    }
    dialog.addEventListener("cancel", event => { event.preventDefault(); finish("cancel"); }, { signal: listeners.signal });
    // Existing Canvas handlers bubble on document. Isolate them here while native
    // Tab, Enter and Space activation still work inside the modal dialog.
    const isolate = event => {
      if (!dialog.open) return;
      // Release cleanup must reach the existing owners of held-key state. It is
      // not a selection command; suppress any Space-tap repeat it would emit below.
      if (event.type === "keyup" && (event.code === "Space" || event.key === "Shift")) return;
      event.stopImmediatePropagation();
      if (event.type === "keydown" && event.key === "Escape") { event.preventDefault(); finish("cancel"); }
      else if (["Delete", "Backspace"].includes(event.key)) event.preventDefault();
    };
    document.addEventListener("keydown", isolate, { capture: true, signal: listeners.signal });
    document.addEventListener("keyup", isolate, { capture: true, signal: listeners.signal });
    document.addEventListener("cad-space-tap", event => { if (dialog.open) event.stopImmediatePropagation(); }, { capture: true, signal: listeners.signal });
    dialog.showModal();
    dialog.querySelector('[data-delete-impact-choice="cancel"]').focus();
  });
}
