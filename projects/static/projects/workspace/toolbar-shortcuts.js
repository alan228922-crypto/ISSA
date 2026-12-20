const AIDS = Object.freeze([
  ['grid-visible', 'F7', 'GRID'], ['snap', 'F9', 'GSNAP'],
  ['object-snap', 'F3', 'OSNAP'], ['ortho', 'F8', 'ORTHO'],
  ['tracking', 'F11', 'TRACK'], ['dynamic-input', 'F12', 'DYN'],
]);
const TOOLTIPS = Object.freeze([
  ['[data-cad-grid-visible]', '網格', '顯示或隱藏畫布網格，不改變幾何。', 'F7 / GRID'],
  ['[data-cad-snap]', '網格吸附', '指標定位吸附到現有 1 mm 網格。', 'F9 / GSNAP'],
  ['[data-cad-object-snap]', '物件捕捉', '捕捉節點或構件交點；交叉不自動連線。', 'F3 / OSNAP'],
  ['[data-cad-ortho]', '正交', '限制指標方向為水平或豎直。', 'F8 / ORTHO'],
  ['[data-cad-tracking]', '追蹤', '沿已取得的捕捉位置顯示追蹤輔助。', 'F11 / TRACK'],
  ['[data-cad-dynamic-input]', '動態輸入', '切換隨指標顯示的動態數值；直接鍵盤輸入仍可用。', 'F12 / DYN'],
  ['[data-cad-undo]', '撤銷', '撤銷上一筆已提交的模型編輯。', 'Ctrl/Cmd+Z'],
  ['[data-cad-redo]', '重做', '恢復剛撤銷的模型編輯。', 'Ctrl+Y / Cmd+Shift+Z'],
  ['#workspace-save', '儲存模型', '儲存已提交的模型，不應用未完成的預覽。', 'Ctrl/Cmd+S'],
  ['[data-cad-copy]', '複製', '選擇杆件，指定基點和放置點，可連續複製；不復制支座與荷載。', 'CO → Enter'],
  ['[data-cad-paste]', '貼上', '貼上應用內杆件副本，預設每次偏移 20 mm。', 'Ctrl/Cmd+V（畫布）'],
  ['[data-cad-move]', '平移', '選擇杆件組，指定基點與目標點，或直接輸入相對位移。', 'M → Enter'],
  ['[data-cad-rotate]', '旋轉', '指定中心並輸入角度；直接輸入則使用群組端點中心。', 'RO → Enter'],
  ['[data-cad-stretch]', '拉伸', '移動既有節點；所有相連桿件跟隨同一節點。', 'ST → Enter'],
  ['[data-cad-length]', '修改長度', '選擇一根杆件的移動端點，輸入總長或帶符號增減量。', 'LEN → Enter'],
  ['[data-workspace-tool="SELECT"]', '選擇', '點選或拖框選擇物件，Shift 可追加選擇。', '工具按鈕'],
  ['[data-workspace-tool="NODE"]', '節點', '啟用節點工具後，直接輸入絕對座標 X,Y。', 'Enter 確認 / Esc 取消'],
  ['[data-workspace-tool="MEMBER"]', '構件', '指定起點與終點，或起點後直接輸入長度、Tab、角度。', 'Enter 確認 / Esc 取消'],
  ['[data-workspace-tool="SUPPORT"]', '支座', '啟用支座工具，選擇型別後點選節點。', '工具按鈕'],
  ['[data-workspace-tool="LOAD"]', '荷載', '啟用荷載工具，點選節點後編輯荷載分量。', '工具按鈕'],
  ['[data-cad-shortcuts-open]', '快捷鍵說明', '檢視命令、繪圖輔助和儲存操作說明。', '?（畫布空閒時）'],
]);

function bindGuidance(root, svg) {
  const tooltip = document.createElement('div');
  tooltip.dataset.cadToolbarTooltip = ''; tooltip.id = 'cad-toolbar-tooltip'; tooltip.setAttribute('role', 'tooltip'); tooltip.hidden = true;
  document.body.append(tooltip);
  let anchor = null, description = null, activeRow = null;
  const hide = () => {
    tooltip.hidden = true;
    if (anchor) { if (description === null) anchor.removeAttribute('aria-describedby'); else anchor.setAttribute('aria-describedby', description); }
    anchor = null; activeRow = null;
  };
  const update = () => {
    if (!anchor || !activeRow) return;
    const selected = anchor.matches('[data-workspace-tool]'), pressed = anchor.getAttribute('aria-pressed');
    tooltip.textContent = `${activeRow[1]}\n${activeRow[2]}\n快捷鍵：${activeRow[3]}` + (pressed === null ? '' : `\n當前：${selected ? pressed === 'true' ? '已選擇' : '未選擇' : pressed === 'true' ? '開啟' : '關閉'}`) + (anchor.disabled ? '\n當前不可用' : '');
    const a = anchor.getBoundingClientRect(), b = tooltip.getBoundingClientRect();
    tooltip.style.left = `${Math.max(8, Math.min(a.left, innerWidth - b.width - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(a.top - b.height - 8, innerHeight - b.height - 8))}px`;
  };
  for (const row of TOOLTIPS) for (const button of root.querySelectorAll(row[0])) {
    const show = () => { hide(); anchor = button; description = button.getAttribute('aria-describedby'); activeRow = row; button.setAttribute('aria-describedby', [description, tooltip.id].filter(Boolean).join(' ')); tooltip.hidden = false; update(); };
    button.addEventListener('pointerenter', show); button.addEventListener('focus', show);
    button.addEventListener('pointerleave', hide); button.addEventListener('blur', hide);
    new MutationObserver(update).observe(button, { attributes: true, attributeFilter: ['aria-pressed', 'disabled'] });
  }
  const dialog = document.createElement('dialog'); dialog.dataset.cadShortcutsDialog = ''; dialog.setAttribute('aria-labelledby', 'cad-shortcuts-title');
  dialog.innerHTML = `<header><h2 id="cad-shortcuts-title">快捷鍵說明</h2><button type="button" data-close>關閉</button></header>
    <p>僅在可編輯建模區使用。文字編輯和輸入法組字優先。Mac 可能需要 Fn；瀏覽器或系統可能保留 F11/F12，請使用按鈕或文字命令備援。</p>
    <section><h3>建模命令</h3><p>節點：點選工具後直接輸入 X,Y → Enter（絕對座標）。構件：點選工具並指定起點，再輸入長度 → Tab → 角度 → Enter。高階座標格式保留在精確繪製區。</p></section>
    <section><h3>幾何編輯</h3><p>選擇杆件後輸入 CO（複製）、M（平移）、RO（旋轉）、ST（拉伸）、LEN（修改長度），再按 Enter。指定基點／中心／端點後可直接輸入數值，無須點選輸入框。</p><p>M：ΔX,ΔY；RO：角度（°），未指定中心時使用唯一端點中心；ST：絕對 X,Y；LEN：總長或 +40 / -20。CO 指定基點後連續放置。共享節點與非法幾何仍受現有驗證約束。</p></section>
    <section><h3>繪圖輔助</h3><p>F7 網格 / GRID；F9 網格吸附 / GSNAP；F3 物件捕捉 / OSNAP；F8 正交 / ORTHO；F11 追蹤 / TRACK；F12 動態輸入 / DYN。</p><p>文字備援：選擇工具處於空閒時，在畫布直接鍵入命令並 Enter；當前幾何命令中不會解釋為輔助命令。交叉不自動連線。</p></section>
    <section><h3>撤銷／儲存</h3><p>Ctrl/Cmd+Z 撤銷；Ctrl+Y / Cmd+Shift+Z 重做；Ctrl/Cmd+S 儲存已提交模型，未完成的命令預覽不會儲存。Ctrl/Cmd+C / V 在畫布使用應用內杆件剪貼簿；Copy 不包含支座／荷載。</p></section>
    <section><h3>取消／確認</h3><p>Enter 確認當前合法輸入；Esc 按原命令規則取消。? 在畫布空閒時開啟本說明；Esc 關閉說明並返回原焦點。右鍵選單提供當前可用操作。</p></section>`;
  document.body.append(dialog);
  let opener = null;
  const close = () => { dialog.close(); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); event.stopPropagation(); close(); } });
  const open = () => { if (dialog.open) return; hide(); opener = document.activeElement; dialog.showModal(); dialog.querySelector('[data-close]').focus({ preventScroll: true }); };
  root.querySelector('[data-cad-shortcuts-open]').addEventListener('click', open);
  document.addEventListener('pointerdown', hide, true); document.addEventListener('scroll', hide, true); window.addEventListener('resize', hide); window.addEventListener('blur', hide);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  new MutationObserver(hide).observe(root, { attributes: true, attributeFilter: ['data-ux-stage'] });
  return { open };
}

const textEditor = target => Boolean(target?.closest?.('input,textarea,select,[contenteditable],[role="textbox"]'));

export function bindToolbarShortcuts({ root, svg, canvasController, transforms }) {
  const guidance = bindGuidance(root, svg);
  let composing = false;
  const editable = () => root.isConnected && !canvasController.getState().readOnly && root.dataset.uxStage === 'build';
  const notice = text => { const box = root.querySelector('[data-cad-shortcut-notice]'); box.textContent = text; box.hidden = !text; };
  const idle = () => !(transforms?.active() || canvasController.getState().cad?.activeCommand !== 'SELECT');
  let observedDraft = canvasController.getState().draft;
  canvasController.subscribeStateChange(state => { if (state.draft !== observedDraft) { observedDraft = state.draft; notice(''); } });
  root.addEventListener('input', () => notice(''));
  root.addEventListener('click', event => { if (!event.target.closest?.('#workspace-save')) notice(''); });

  const syncSaveAccess = () => { const button = root.querySelector('#workspace-save'); button.disabled = !editable() || button.getAttribute('aria-busy') === 'true'; };
  new MutationObserver(() => { syncSaveAccess(); notice(''); }).observe(root, { attributes: true, attributeFilter: ['data-ux-stage'] });
  syncSaveAccess();
  root.addEventListener('compositionstart', () => { composing = true; });
  root.addEventListener('compositionend', () => { composing = false; });
  root.addEventListener('focusout', () => { composing = false; });
  window.addEventListener('blur', () => { composing = false; });
  const handleKey = event => {
    if (!(event.key.toLowerCase() === 's' && (event.ctrlKey || event.metaKey))) notice('');
    if (event.defaultPrevented || !editable() || composing || event.isComposing || event.keyCode === 229 || event.altKey) return;
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 's') {
      event.preventDefault(); event.stopPropagation();
      const save = root.querySelector('#workspace-save');
      if (event.repeat || save.disabled) return;
      const pending = !idle() || canvasController.getState().cad?.gripPreview;
      notice((pending ? '當前命令尚未完成，預覽不會儲存；僅儲存已提交的模型。' : '') +
        (!canvasController.getState().dirty ? '當前沒有未儲存修改。' : ''));
      save.click();
      return;
    }
    const plain = !event.ctrlKey && !event.metaKey && !event.shiftKey;
    const fallback = event.target.matches?.('[data-cad-transform-command]') && event.key === 'Enter' && plain && idle()
      ? AIDS.find(row => row[2] === event.target.value.trim().toUpperCase()) : null;
    if (fallback) {
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) { event.target.value = ''; root.querySelector(`[data-cad-${fallback[0]}]`)?.click(); svg.focus({ preventScroll: true }); }
      return;
    }
    if (textEditor(event.target)) return;
    if (event.key === '?' && !event.ctrlKey && !event.metaKey && idle() && (event.target === svg || svg.contains(event.target))) {
      event.preventDefault(); event.stopPropagation(); if (!event.repeat) guidance.open(); return;
    }
    let control = plain ? AIDS.find(row => row[1] === event.key)?.[0] : null;
    if ((event.ctrlKey || event.metaKey) && ['z','y'].includes(event.key.toLowerCase())) {
      if (event.key.toLowerCase() === 'z') control = event.shiftKey ? 'redo' : 'undo';
      else if (!event.shiftKey) control = 'redo';
    }
    if (!control) return;
    event.preventDefault(); event.stopPropagation();
    if (!event.repeat) root.querySelector(`[data-cad-${control}]`)?.click();
  };
  root.addEventListener('keydown', handleKey, true);
  // A newly loaded Workspace has BODY focus before any Canvas interaction.
  document.addEventListener('keydown', event => {
    if (event.target === document.body && root.isConnected && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') handleKey(event);
  }, true);
}
