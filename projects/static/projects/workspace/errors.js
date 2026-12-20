export function normalizeApiError(response) {
  const error = response?.error || response || {};
  return { code: error.code || "REQUEST_FAILED", message: error.message || "請求暫時無法完成。", details: error.details || {} };
}

export function presentWorkspaceError(error) {
  const normalized = normalizeApiError(error);
  if (normalized.code === "CAD_INPUT_MALFORMED" && normalized.details.input_context === "NODE_DIRECT_XY_ENTRY") return { what: "節點座標未完成", why: "請輸入完整的絕對座標 X,Y，例如 120,350；支援負數和小數。", nextAction: "修正座標後按 Enter 確認。" };
  if (normalized.code === "EDITOR_DEPENDENCY_CONFLICT") return { what: "暫時不能刪除這個物件", why: "模型中還有其他物件依賴它。", nextAction: "請先刪除或調整依賴該物件的構件、連線、支座或荷載。", technicalCode: normalized.code };
  if (["SINGULAR_GLOBAL_STIFFNESS", "UNSTABLE_MODEL"].includes(normalized.code)) return { what: "當前模型還不能完成分析", why: "模型可能存在整體穩定性或約束不足，但僅憑這一提示不能確定唯一原因。", nextAction: "請依次檢查支座、連線、孤立節點和整體穩定性，再執行模型檢查。", technicalCode: normalized.code };
  if (normalized.code === "STALE_DRAFT") return { what: "無法儲存當前模型", why: "當前模型版本已發生變化，請重新載入後再繼續。", nextAction: "重新載入頁面後再繼續編輯。", technicalCode: normalized.code };
  if (normalized.code === "PREDICTION_AMBIGUOUS") return { what: "預測記錄暫時無法使用", why: "當前預測記錄存在資料歧義，暫時無法繼續使用預測。請聯絡管理員處理。", nextAction: "請聯絡管理員處理後再繼續。", technicalCode: normalized.code };
  if (normalized.code === "REQUEST_FAILED") return { what: "當前操作未完成", why: "網路或伺服器暫時不可用。", nextAction: "請檢查網路連線後重試。", technicalCode: normalized.code };
  const safe = {
    UNSAVED_DRAFT: "本地修改尚未儲存，請先儲存模型。",
    EDITOR_NODE_MOVE_ZERO_LENGTH: "此位置會使構件長度為零，原節點未移動。",
    EDITOR_NODE_MOVE_BREAKS_CONNECTION: "移動會使連線脫離構件，原節點未移動。",
    STALE_DELETE_PREVIEW: "模型已發生變化，請重新執行刪除。",
    EDITOR_EXPLICIT_NODE_REQUIRED: "此處已有節點，請透過節點捕捉明確選擇節點。",
    EDITOR_UNJOINED_CROSSING_ENDPOINT: "此處是尚未連線的構件交點；請先用「節點」工具建立連線。",
    EDITOR_DUPLICATE_PARTICIPANT: "該構件已在此連線中參與，請選擇其他構件。",
    MEMBER_PROPERTIES_REQUIRED: "請選擇新構件使用的材料和截面。",
    CAD_COMMAND_CONTEXT: "請先選擇節點或構件工具。",
    CAD_INPUT_MALFORMED: "輸入格式無效，請輸入有效的座標、長度或角度；可輸入 x,y、@dx,dy 或 長度<角度。",
    CAD_INPUT_EMPTY: "請輸入座標、長度或角度後再確認。",
    CAD_INPUT_INCOMPLETE: "座標、長度或角度尚未輸入完整，請補齊後再確認。",
    NODE_MOVE_CONFLICT: "目標位置已有節點，請換一個位置；原節點未移動。",
    NODE_NOT_ON_MEMBER: "此節點未連線構件；請先繪製構件。",
    MULTIPLE_JOINTS_AT_NODE: "此節點有多箇舊連線，無法確定支座或荷載目標；請先整理模型。",
    RUN_NOT_DISCOVERED: "請選擇列表中的分析記錄。",
    REPORT_RUN_REQUIRED: "請先選擇一次分析記錄。",
  };
  return { what: "當前操作未完成", why: Object.hasOwn(safe, normalized.code) ? safe[normalized.code] : "暫時無法完成這項操作。", nextAction: "請檢查模型後重試；若仍無法完成，請聯絡管理員。" };
}

export function renderWorkspaceError(root, error) {
  const view = presentWorkspaceError(error);
  root.hidden = false;
  root.replaceChildren();
  const what = document.createElement("h3"); what.dataset.errorWhat = ""; what.textContent = view.what;
  const why = document.createElement("p"); why.dataset.errorWhy = ""; why.textContent = `原因：${view.why}`;
  const next = document.createElement("p"); next.dataset.errorNext = ""; next.textContent = `下一步：${view.nextAction}`;
  root.append(what, why, next);
  return view;
}
