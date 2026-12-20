import {createUiIcon} from '../../ui/icons.js';

// 只投影已有Run元資料；唯一選擇權威仍是原native select與run-context。
export function bindLearningPresentation({root,select}) {
  const context=root.querySelector('[data-learning-run-context]');
  const history=root.querySelector('#workspace-history');
  const title=document.createElement('h2');title.textContent='本次會話分析記錄';title.prepend(createUiIcon('history'));
  const note=document.createElement('p');note.textContent='獨立部署不儲存伺服器歷史；選擇本次頁面會話中的一次分析，重新整理或關閉頁面後需重新分析。';
  const list=document.createElement('div');list.className='learning-history-list';
  const empty=document.createElement('p');empty.className='learning-notice';empty.textContent='還沒有分析記錄。請回到建模，儲存並完成分析。';history.replaceChildren(title,note,list,empty);
  const buttons=new Map();let rows=[];
  const number=id=>[...rows].sort((a,b)=>a.analysis_run_id-b.analysis_run_id).findIndex(r=>r.analysis_run_id===id)+1;
  const sync=()=>{for(const [id,button] of buttons)button.setAttribute('aria-pressed',String(String(id)===select.value));};
  return Object.freeze({
    renderHistory(runs) {
      rows=[...runs];empty.hidden=rows.length>0;
      const ids=new Set(rows.map(r=>r.analysis_run_id));
      for(const [id,button] of buttons)if(!ids.has(id)){button.remove();buttons.delete(id);}
      rows.forEach((row,index)=>{
        let button=buttons.get(row.analysis_run_id);
        if(!button){button=document.createElement('button');button.type='button';button.dataset.historyRun=String(row.analysis_run_id);button.addEventListener('click',()=>{select.value=String(row.analysis_run_id);select.dispatchEvent(new Event('change',{bubbles:true}));});buttons.set(row.analysis_run_id,button);}
        button.dataset.runStatus=row.status;button.dataset.stale=String(Boolean(row.is_stale));
        const name=document.createElement('strong');name.textContent=`第 ${number(row.analysis_run_id)} 次分析`;
        const state=document.createElement('span');state.className='learning-badge';state.textContent=row.status==='SUCCESS'?'已完成':'未完成';
        const source=document.createElement('span');source.textContent=`當前會話草稿 v${row.source_draft_version} · ${row.is_stale?'較早模型，結果不可作為當前模型依據':'與當前草稿一致' }`;
        const date=document.createElement('time');date.dateTime=row.created_at;date.textContent=new Date(row.created_at).toLocaleString('zh-CN',{hour12:false});
        button.replaceChildren(name,state,source,date);if(list.children[index]!==button)list.insertBefore(button,list.children[index]||null);
      });sync();
    },
    setSelection(metadata,{loading=false}={}) {
      sync();root.dataset.learningSelection=metadata?(loading?'loading':metadata.status==='SUCCESS'?'ready':'failed'):'empty';
      const emptyNote=root.querySelector('[data-ux-summary-empty]');
      if(emptyNote)emptyNote.textContent=metadata?(loading?'正在載入所選分析，請稍候…':metadata.status!=='SUCCESS'?'這次分析未完成，沒有可檢視的學習資料。請選擇其他分析記錄。':'請先選擇一次分析。'):'請先選擇一次分析。';
      context.dataset.stale=String(Boolean(metadata?.is_stale));
      context.textContent=metadata?`第 ${number(metadata.analysis_run_id)} 次分析 · 會話草稿 v${metadata.source_draft_version} · ${loading?'正在載入…':metadata.status!=='SUCCESS'?'分析未完成，無可用結果':metadata.is_stale?'較早模型，結果不可作為當前模型依據':'所選分析的數值與來源'}`:'尚未選定分析記錄。';
    },
    showRequestError(){if(root.dataset.learningSelection==='loading'){root.dataset.learningSelection='error';const emptyNote=root.querySelector('[data-ux-summary-empty]');if(emptyNote)emptyNote.textContent='所選分析載入失敗，請重新選擇後重試。';context.textContent='所選分析暫時無法載入，請重新選擇分析記錄後重試。';}}
  });
}
