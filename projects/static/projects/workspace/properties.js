import { EditorActionError } from "./editor.js";
import { applyWorkspaceEditorAction } from "./state.js";
import { createStudentLabelResolver } from "./labels.js";
import { incompleteDraftObjects } from "./incomplete-objects.js";
import { previewDeleteImpact } from "./delete-impact.js";
import { confirmDeleteImpact } from "./delete-impact-dialog.js";

const OBJECTS = Object.freeze({
  GEOMETRY_NODE: { collection: "nodes", label: "節點" },
  PHYSICAL_MEMBER: { collection: "physical_members", label: "構件" },
  CONNECTION: { collection: "connections", label: "連線" },
  SUPPORT: { collection: "supports", label: "支座" },
  NODE_LOAD: { collection: "node_loads", label: "荷載" },
});
const propertyEditing = new WeakSet();
const propertyRenderers = new WeakMap();
let deleteFeedback = "";

function hasTargetLocation(draft, targetKey) {
  if (!targetKey) return false;
  if (draft.schema_version === "physical-draft-v2") return draft.nodes.some((item) => item.client_key === targetKey);
  return Boolean(draft.connections.find((item) => item.client_key === targetKey)?.geometry_node_client_key);
}

function selectedRecord(state) {
  const selected = state.selectedObject;
  const definition = OBJECTS[selected?.kind];
  if (!definition) return null;
  const record = state.draft[definition.collection]?.find((item) => item.client_key === selected.clientKey);
  return record ? { definition, record, selected } : null;
}

function updateState(canvasController, action, showError = null) {
  const current = canvasController.getState();
  try {
    const next = applyWorkspaceEditorAction(current, action);
    if (next !== current) {
      propertyEditing.add(canvasController);
      try { canvasController.replaceState(next); }
      finally { propertyEditing.delete(canvasController); }
      propertyRenderers.get(canvasController)?.(next);
    }
    document.getElementById("workspace-save-status").textContent = next.dirty ? "未儲存修改：有" : "未儲存修改：無";
  } catch (error) {
    if (!(error instanceof EditorActionError) || !showError) throw error;
    showError({ code: error.code, message: error.code === "EDITOR_NODE_MOVE_BREAKS_CONNECTION" ? "移動會使連線脫離構件，原節點未移動。" : "此位置會使構件長度為零，原節點未移動。" });
    canvasController.replaceState(current);
  }
}

function labeledInput(root, { text, value, type = "text", dataName, onChange }) {
  const label = document.createElement("label");
  label.textContent = text;
  const input = document.createElement("input");
  input.type = type;
  if (type === "number") input.step = "any";
  input.dataset[dataName] = "";
  input.value = String(value ?? "");
  input.addEventListener("change", () => onChange(input));
  label.append(input);
  root.append(label);
}

function appendLabelControl(root, selected, record, canvasController) {
  labeledInput(root, { text: "標籤", value: record.label, dataName: "propertyLabel", onChange: (input) => {
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { label: input.value } });
  } });
}

function appendNodeControls(root, selected, node, canvasController, showError) {
  for (const [field, text, dataName] of [["x_mm", "X（mm）", "propertyX"], ["y_mm", "Y（mm）", "propertyY"]]) {
    labeledInput(root, { text, value: node[field], type: "number", dataName, onChange: (input) => {
      const value = Number(input.value);
      if (input.value !== "" && Number.isFinite(value)) updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { [field]: value } }, showError);
    } });
  }
  appendLabelControl(root, selected, node, canvasController);
}

function appendChoice(root, { text, value, choices, dataName, onChange, allowNull = false }) {
  const label = document.createElement("label");
  label.textContent = text;
  const select = document.createElement("select");
  select.dataset[dataName] = "";
  if (allowNull) {
    const option = document.createElement("option"); option.value = ""; option.textContent = "未指定"; select.append(option);
  }
  for (const choice of choices) {
    const option = document.createElement("option");
    option.value = String(choice.id);
    option.textContent = choice.name;
    select.append(option);
  }
  select.value = String(value ?? "");
  select.addEventListener("change", () => onChange(select));
  label.append(select);
  root.append(label);
}

function appendMemberControls(root, selected, member, canvasController, materials, sections, draft, labels) {
  const nodes = draft.nodes.map((node) => ({ id: node.client_key, name: labels.label("GEOMETRY_NODE", node.client_key) }));
  for (const [field, text, dataName] of [["start_node_client_key", "起點", "propertyStartNode"], ["end_node_client_key", "終點", "propertyEndNode"]]) {
    appendChoice(root, { text, value: member[field], choices: nodes, dataName, allowNull: true, onChange: (select) => {
      updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { [field]: select.value || null } });
    } });
  }
  appendChoice(root, { text: "材料", value: member.material_id, choices: materials, dataName: "propertyMaterial", allowNull: true, onChange: (select) => {
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { material_id: select.value ? Number(select.value) : null } });
  } });
  appendChoice(root, { text: "截面", value: member.section_id, choices: sections, dataName: "propertySection", allowNull: true, onChange: (select) => {
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { section_id: select.value ? Number(select.value) : null } });
  } });
  appendLabelControl(root, selected, member, canvasController);
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.dataset.propertyActive = "";
  checkbox.checked = member.is_active;
  checkbox.addEventListener("change", () => updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { is_active: checkbox.checked } }));
  label.append(checkbox, " 參與分析");
  root.append(label);
  const material = materials.find(item => item.id === member.material_id);
  const section = sections.find(item => item.id === member.section_id);
  const details = document.createElement("details");
  details.className = "ux-advanced-properties";
  const summary = document.createElement("summary"); summary.textContent = "專業引數"; details.append(summary);
  const values = [
    ["彈性模量 E", material?.E_MPa, "MPa"], ["密度", material?.density_g_per_mm3, "g/mm³"],
    ["截面面積 A", section?.A_mm2, "mm²"], ["Ix", section?.Ix_mm4, "mm⁴"], ["Iy", section?.Iy_mm4, "mm⁴"],
  ];
  for (const [name, value, unit] of values) { const line = document.createElement("p"); line.textContent = `${name}：${value == null ? "未提供" : `${value} ${unit}`}`; details.append(line); }
  root.append(details);
}

function appendConnectionDetails(root, connection, labels, selected, canvasController, draft, editable, showError) {
  const node = document.createElement("p");
  node.dataset.propertyConnectionNodeText = "";
  node.textContent = connection.geometry_node_client_key ? labels.label("GEOMETRY_NODE", connection.geometry_node_client_key) : "位置節點：未指定";
  const members = document.createElement("p");
  members.dataset.propertyConnectionMembers = "";
  members.textContent = `參與構件：${connection.participating_member_client_keys.map((key) => key ? labels.label("PHYSICAL_MEMBER", key) : "未指定").join("、") || "無"}`;
  root.append(node, members);
  if (!editable) return;
  const nodeChoices = draft.nodes.map((item) => ({ id: item.client_key, name: labels.label("GEOMETRY_NODE", item.client_key) }));
  appendChoice(root, { text: "位置節點", value: connection.geometry_node_client_key, choices: nodeChoices, dataName: "propertyConnectionNode", allowNull: true, onChange: (select) => {
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { geometry_node_client_key: select.value || null } });
  } });
  connection.participating_member_client_keys.forEach((key, index) => {
    const choices = draft.physical_members.map((item) => ({ id: item.client_key, name: labels.label("PHYSICAL_MEMBER", item.client_key) }));
    appendChoice(root, { text: `參與構件 ${index + 1}`, value: key, choices, dataName: "propertyParticipant", allowNull: true, onChange: (select) => {
      const current = canvasController.getState().draft.connections.find((item) => item.client_key === selected.clientKey);
      if (!current) return;
      const slots = [...current.participating_member_client_keys];
      const chosen = select.value || null;
      if (chosen && slots.some((value, slotIndex) => slotIndex !== index && value === chosen)) {
        select.value = slots[index] || "";
        showError({ code: "EDITOR_DUPLICATE_PARTICIPANT", message: "該構件已在此連線中參與，請選擇其他構件。" });
        return;
      }
      slots[index] = chosen;
      updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { participating_member_client_keys: slots } });
    } });
    root.lastElementChild.querySelector("select").dataset.propertyParticipant = String(index);
  });
}

function supportValue(support) {
  return support.support_type === "ROLLER" ? `ROLLER_${support.restrained_axis}` : "PINNED";
}

function appendSupportControls(root, selected, support, canvasController, draft, labels) {
  const v2 = draft.schema_version === "physical-draft-v2";
  const field = v2 ? "target_node_client_key" : "target_connection_client_key";
  const choices = v2 ? draft.nodes.map((item) => ({ id: item.client_key, name: labels.label("GEOMETRY_NODE", item.client_key) })) : draft.connections.map((item) => ({ id: item.client_key, name: labels.label("CONNECTION", item.client_key) }));
  appendChoice(root, { text: "作用位置", value: support[field], choices, dataName: "propertySupportTarget", allowNull: true, onChange: (select) => {
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { [field]: select.value || null } });
  } });
  const label = document.createElement("label");
  label.textContent = "支座型別";
  const select = document.createElement("select");
  select.dataset.propertySupportType = "";
  for (const [value, text] of [["PINNED", "鉸支座"], ["ROLLER_X", "滾動支座（限制水平移動）"], ["ROLLER_Y", "滾動支座（限制豎向移動）"]]) {
    const option = document.createElement("option"); option.value = value; option.textContent = text; select.append(option);
  }
  select.value = supportValue(support);
  select.addEventListener("change", () => {
    const changes = select.value === "PINNED" ? { support_type: "PINNED", restrained_axis: null } : { support_type: "ROLLER", restrained_axis: select.value.at(-1) };
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes });
  });
  label.append(select); root.append(label);
}

function appendLoadControls(root, selected, load, canvasController, draft, labels) {
  const v2 = draft.schema_version === "physical-draft-v2";
  const field = v2 ? "target_node_client_key" : "target_connection_client_key";
  const choices = v2 ? draft.nodes.map((item) => ({ id: item.client_key, name: labels.label("GEOMETRY_NODE", item.client_key) })) : draft.connections.map((item) => ({ id: item.client_key, name: labels.label("CONNECTION", item.client_key) }));
  appendChoice(root, { text: "作用位置", value: load[field], choices, dataName: "propertyLoadTarget", allowNull: true, onChange: (select) => {
    updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { [field]: select.value || null } });
  } });
  for (const [field, text, dataName] of [["fx_N", "水平力 Fx (N)", "propertyFx"], ["fy_N", "豎向力 Fy (N)", "propertyFy"]]) {
    labeledInput(root, { text, value: load[field], type: "number", dataName, onChange: (input) => {
      const value = Number(input.value);
      if (input.value !== "" && Number.isFinite(value)) updateState(canvasController, { type: "UPDATE_OBJECT", target: selected, changes: { [field]: value } });
    } });
  }
  appendLabelControl(root, selected, load, canvasController);
}

async function deleteSelection(canvasController, showError, explicitTargets = null) {
  const state = canvasController.getState();
  const targets = explicitTargets || (state.selectedObjects?.length ? state.selectedObjects : state.selectedObject ? [state.selectedObject] : []);
  if (!targets.length) return;
  try {
    if (state.draft.schema_version === "physical-draft-v2") {
      const workspace = document.getElementById("workspace-root");
      if (workspace.querySelector("[data-delete-impact-dialog]").open) return;
      const preview = previewDeleteImpact(state.draft, targets);
      let deletion = preview.selected;
      let answer = null;
      try {
        if (preview.directAffected.length || preview.newlyUnattached.length) {
          answer = await confirmDeleteImpact({ workspace, originalDraft: state.draft, preview });
          if (answer.choice === "cancel") return;
          if (answer.choice === "related") deletion = preview.finalDeleteSet;
        }
        const current = canvasController.getState();
        // Check at the actual commit boundary, after the modal's async result.
        if (current.draft !== state.draft || current.draft.version !== state.draft.version) {
          showError({ code: "STALE_DELETE_PREVIEW", message: "模型已發生變化，請重新執行刪除。" }); return;
        }
        const next = applyWorkspaceEditorAction(current, { type: "DELETE_OBJECTS", targets: deletion });
        deleteFeedback = answer?.choice === "keep" ? "已刪除所選物件；相關物件已保留，請檢查並重新指定。" : "已刪除所選物件及本次明確選擇的相關物件。";
        canvasController.replaceState({ ...next, selectedObject: null, selectedObjects: [], focusedObject: null }, true);
        document.getElementById("workspace-save-status").textContent = next.dirty ? "未儲存修改：有" : "未儲存修改：無";
      } finally { answer?.restoreFocus(); }
      return;
    }
    // Preserve the legacy v1 confirmation path; no v1 closure/conversion is added.
    const next = applyWorkspaceEditorAction(state, { type: "DELETE_OBJECTS", targets });
    const newlyIncomplete = [
      ...next.draft.physical_members.filter((item) => {
        const prior = state.draft.physical_members.find((old) => old.client_key === item.client_key);
        return prior && ((prior.start_node_client_key && !item.start_node_client_key) || (prior.end_node_client_key && !item.end_node_client_key));
      }),
      ...(next.draft.connections || []).filter((item) => {
        const prior = state.draft.connections.find((old) => old.client_key === item.client_key);
        return prior && ((prior.geometry_node_client_key && !item.geometry_node_client_key) || item.participating_member_client_keys.some((key, index) => key === null && prior.participating_member_client_keys[index]));
      }),
      ...next.draft.supports.filter((item) => state.draft.supports.some((old) => old.client_key === item.client_key && hasTargetLocation(state.draft, old.target_node_client_key ?? old.target_connection_client_key) && !hasTargetLocation(next.draft, item.target_node_client_key ?? item.target_connection_client_key))),
      ...next.draft.node_loads.filter((item) => state.draft.node_loads.some((old) => old.client_key === item.client_key && hasTargetLocation(state.draft, old.target_node_client_key ?? old.target_connection_client_key) && !hasTargetLocation(next.draft, item.target_node_client_key ?? item.target_connection_client_key))),
    ];
    if (newlyIncomplete.length && !window.confirm(`刪除後，${newlyIncomplete.length} 個其他物件需要重新指定。這些物件不會被刪除。繼續？`)) return;
    deleteFeedback = newlyIncomplete.length ? `已刪除所選物件；${newlyIncomplete.length} 個物件需要重新指定，且不會被刪除。` : "已刪除所選物件。";
    canvasController.replaceState({ ...next, selectedObject: null, selectedObjects: [], focusedObject: null }, true);
    document.getElementById("workspace-save-status").textContent = next.dirty ? "未儲存修改：有" : "未儲存修改：無";
  } catch (error) {
    if (error instanceof EditorActionError) {
      showError({ code: error.code, message: "所選物件無法刪除，請重新選擇。" });
      return;
    }
    throw error;
  }
}

function appendDelete(root, selected, canvasController, showError) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.propertyDelete = "";
  button.textContent = "刪除所選物件";
  button.addEventListener("click", () => deleteSelection(canvasController, showError));
  root.append(button);
}

export function bindPropertyPanel({ root, canvasController, materials = [], sections = [], showError = () => {} }) {
  let incompleteExpanded = false;
  const checkedIncomplete = new Set();
  canvasController.setPropertiesHandler(() => {
    root.scrollIntoView({ block: "nearest", behavior: "smooth" });
    (root.querySelector("input, select, [data-property-delete]") || root).focus({ preventScroll: true });
  });
  document.addEventListener("keydown", (event) => {
    if (!["Delete", "Backspace"].includes(event.key) || event.defaultPrevented) return;
    const target = event.target;
    if (target?.closest?.("input, textarea, select, [contenteditable], [role='textbox']")) return;
    const state = canvasController.getState();
    if (state.readOnly || root.closest("#workspace-root")?.dataset.uxStage !== "build" || !(state.selectedObjects?.length || state.selectedObject)) return;
    event.preventDefault();
    deleteSelection(canvasController, showError);
  });
  const renderIncomplete = (state) => {
    const incomplete = incompleteDraftObjects(state.draft);
    const inventoryKeys = new Set(incomplete.map((item) => `${item.kind}:${item.clientKey}`));
    for (const key of checkedIncomplete) if (!inventoryKeys.has(key)) checkedIncomplete.delete(key);
    const incompletePanel = document.createElement("details"); incompletePanel.dataset.incompleteInventory = ""; incompletePanel.open = incompleteExpanded;
    const incompleteSummary = document.createElement("summary"); incompleteSummary.textContent = `⚠ 未完成物件 ${incomplete.length}`; incompletePanel.append(incompleteSummary);
    incompletePanel.addEventListener("toggle", () => { if (incompletePanel.isConnected) incompleteExpanded = incompletePanel.open; });
    if (incomplete.length) {
      const explanation = document.createElement("p"); explanation.textContent = "無真實位置的物件不會顯示；有真實位置的部分仍可能顯示，但缺漏補齊前不能分析。請重新指定或刪除。"; incompletePanel.append(explanation);
      const countByKind = new Map();
      for (const item of incomplete) countByKind.set(item.kind, (countByKind.get(item.kind) || 0) + 1);
      const counts = document.createElement("p"); counts.dataset.incompleteCounts = "";
      counts.textContent = [...countByKind].map(([kind, count]) => `${count} 個${OBJECTS[kind].label}`).join(" · "); incompletePanel.append(counts);
      for (const item of incomplete) {
        const card = document.createElement("article"); card.dataset.incompleteObjectKind = item.kind; card.dataset.incompleteObjectKey = item.clientKey;
        const title = document.createElement("h4"); title.textContent = `${item.name} · 尚未完整`; card.append(title);
        const missing = document.createElement("p"); missing.textContent = `缺少：${item.fields.join("、")}`; card.append(missing);
        if (!state.readOnly) {
          const check = document.createElement("input"); check.type = "checkbox"; check.checked = checkedIncomplete.has(`${item.kind}:${item.clientKey}`); check.setAttribute("aria-label", `選擇${item.name}`);
          check.addEventListener("change", () => { const key = `${item.kind}:${item.clientKey}`; if (check.checked) checkedIncomplete.add(key); else checkedIncomplete.delete(key); }); card.prepend(check);
          const rebind = document.createElement("button"); rebind.type = "button"; rebind.textContent = "重新指定";
          rebind.addEventListener("click", () => { const target = { kind: item.kind, clientKey: item.clientKey }; const current = canvasController.getState(); canvasController.replaceState({ ...current, selectedObject: target, selectedObjects: [target], focusedObject: target }); root.querySelector("[data-property-connection-node], [data-property-start-node], [data-property-support-target], [data-property-load-target]")?.focus({ preventScroll: true }); }); card.append(rebind);
          const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "刪除"; remove.dataset.incompleteDelete = "";
          remove.addEventListener("click", () => deleteSelection(canvasController, showError, [{ kind: item.kind, clientKey: item.clientKey }])); card.append(remove);
        }
        incompletePanel.append(card);
      }
      if (!state.readOnly) {
        const removeSelected = document.createElement("button"); removeSelected.type = "button"; removeSelected.textContent = "刪除所選未完成物件";
        removeSelected.addEventListener("click", () => { const targets = incomplete.filter((item) => checkedIncomplete.has(`${item.kind}:${item.clientKey}`)).map((item) => ({ kind: item.kind, clientKey: item.clientKey })); if (targets.length) deleteSelection(canvasController, showError, targets); }); incompletePanel.append(removeSelected);
      }
    }
    return incompletePanel;
  };
  const render = (state) => {
    if (propertyEditing.has(canvasController)) return;
    incompleteExpanded = root.querySelector("[data-incomplete-inventory]")?.open ?? incompleteExpanded;
    root.replaceChildren();
    if (deleteFeedback) { const feedback = document.createElement("p"); feedback.dataset.deleteFeedback = ""; feedback.setAttribute("role", "status"); feedback.textContent = deleteFeedback; root.append(feedback); }
    const labels = createStudentLabelResolver(state.draft);
    const incompleteKeys = new Set(incompleteDraftObjects(state.draft).map((item) => `${item.kind}:${item.clientKey}`));
    root.append(renderIncomplete(state));
    const inventory = document.createElement("section"); inventory.dataset.draftObjectList = "";
    const inventoryHeading = document.createElement("h3"); inventoryHeading.textContent = "草稿物件"; inventory.append(inventoryHeading);
    for (const [kind, definition] of Object.entries(OBJECTS)) for (const record of state.draft[definition.collection] || []) {
      const button = document.createElement("button"); button.type = "button";
      button.dataset.draftObjectKind = kind; button.dataset.draftObjectKey = record.client_key;
      button.textContent = labels.label(kind, record.client_key);
      if (incompleteKeys.has(`${kind}:${record.client_key}`)) button.textContent += " · ⚠ 尚未完整 · 未指定";
      button.addEventListener("click", () => { const target = { kind, clientKey: record.client_key }; const current = canvasController.getState(); canvasController.replaceState({ ...current, selectedObject: target, selectedObjects: [target], focusedObject: target }); });
      inventory.append(button);
    }
    root.append(inventory);
    const current = selectedRecord(state);
    const parent = root.closest("#workspace-workflow-panel");
    const workspace = root.closest("#workspace-root");
    if (workspace) workspace.dataset.uxSelection = current ? "object" : "none";
    const title = parent?.querySelector("[data-ux-panel-title]");
    const guidance = parent?.querySelector("[data-ux-panel-guidance]");
    if (workspace?.dataset.uxStage === "build") {
      if (title) title.textContent = current ? "當前物件" : "當前任務";
      if (guidance) guidance.textContent = current ? "選中的物件會在畫布中高亮。" : state.draft.physical_members.length ? "選擇工具後，點選畫布或已有物件繼續。" : "選擇「構件」，點選起點，再點選終點，繪製第一根構件。";
    }
    const heading = (text) => { const element = document.createElement("h3"); element.textContent = text; root.append(element); };
    const note = (text) => { const element = document.createElement("p"); element.textContent = text; root.append(element); };
    heading("這是什麼");
    if (!current) { note("這裡是你的結構草稿。"); heading("可以做什麼"); note("選擇「構件」，點選起點，再點選終點，繪製第一根構件。"); heading("下一步"); note(state.draft.physical_members.length ? "繼續建立結構，或選擇物件修改。" : "起點、終點可選擇空白位置或已有節點。"); return; }
    if ((state.selectedObjects?.length || 0) > 1) note(`已選擇 ${state.selectedObjects.length} 個物件；下方顯示最後選中的物件。刪除會作用於全部所選物件。`);
    const identity = document.createElement("p"); identity.dataset.propertyIdentity = ""; identity.textContent = labels.label(current.selected.kind, current.selected.clientKey); root.append(identity);
    const kind = current.selected.kind;
    if (kind === "GEOMETRY_NODE") { note(`結構上的一個位置：X ${current.record.x_mm} mm，Y ${current.record.y_mm} mm。`); note("節點用於獨立位置或明確連線；只有參與構件的結構節點才能放置支座與荷載。"); }
    if (kind === "PHYSICAL_MEMBER") { const from = current.record.start_node_client_key ? labels.label("GEOMETRY_NODE", current.record.start_node_client_key) : "未指定"; const to = current.record.end_node_client_key ? labels.label("GEOMETRY_NODE", current.record.end_node_client_key) : "未指定"; note(`從 ${from} 到 ${to}。材料與截面決定它的基本剛度。`); }
    if (kind === "CONNECTION") note("這裡明確連線參與的構件；構件相交不等於連線。");
    if (kind === "SUPPORT") { note(current.record.support_type === "PINNED" ? "鉸支座限制水平和豎直位移。" : `滾動支座限制 ${current.record.restrained_axis} 方向位移。`); if (!hasTargetLocation(state.draft, current.record.target_node_client_key ?? current.record.target_connection_client_key)) note("作用位置未指定，請重新指定節點。"); }
    if (kind === "NODE_LOAD") { note(`作用在節點上的荷載：水平 ${current.record.fx_N} N，豎直 ${current.record.fy_N} N。正負號表示方向。`); if (!hasTargetLocation(state.draft, current.record.target_node_client_key ?? current.record.target_connection_client_key)) note("作用位置未指定，請重新指定節點。"); }
    heading("可以做什麼");
    if (current.selected.kind === "CONNECTION") appendConnectionDetails(root, current.record, labels, current.selected, canvasController, state.draft, !state.readOnly, showError);
    if (!state.readOnly) {
      if (kind === "GEOMETRY_NODE") appendNodeControls(root, current.selected, current.record, canvasController, showError);
      if (kind === "PHYSICAL_MEMBER") appendMemberControls(root, current.selected, current.record, canvasController, materials, sections, state.draft, labels);
      if (kind === "SUPPORT") appendSupportControls(root, current.selected, current.record, canvasController, state.draft, labels);
      if (kind === "NODE_LOAD") appendLoadControls(root, current.selected, current.record, canvasController, state.draft, labels);
      appendDelete(root, current.selected, canvasController, showError);
    }
    heading("下一步");
    note(kind === "GEOMETRY_NODE" ? "選擇「構件」繼續繪製；需要明確連線位置時使用「節點」。" : kind === "PHYSICAL_MEMBER" ? "檢查材料與截面，必要時調整。" : kind === "CONNECTION" ? "需要時新增支座或荷載。" : "儲存模型，再執行檢查。 ");
  };
  propertyRenderers.set(canvasController, (state) => {
    const current = root.querySelector("[data-incomplete-inventory]");
    incompleteExpanded = current?.open ?? incompleteExpanded;
    current?.replaceWith(renderIncomplete(state));
    const labels = createStudentLabelResolver(state.draft);
    const incompleteKeys = new Set(incompleteDraftObjects(state.draft).map((item) => `${item.kind}:${item.clientKey}`));
    for (const button of root.querySelectorAll("[data-draft-object-kind]")) {
      const { draftObjectKind: kind, draftObjectKey: key } = button.dataset;
      button.textContent = labels.label(kind, key) + (incompleteKeys.has(`${kind}:${key}`) ? " · ⚠ 尚未完整 · 未指定" : "");
    }
  });
  canvasController.subscribeStateChange(render);
  render(canvasController.getState());
}
