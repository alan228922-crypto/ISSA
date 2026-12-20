import { requestJson, urlFromTemplate } from "./api.js";
import { normalizeApiError } from "./errors.js";

function failure(body) {
  const error = normalizeApiError(body);
  return Object.assign(new Error(error.message), error);
}

async function required(get, url) {
  const result = await get(url);
  if (!result.response.ok || !result.body?.ok) throw Object.assign(failure(result.body),{status:result.response.status});
  return result.body;
}

async function optionalReflection(get, url, { deniedAsEmpty = false } = {}) {
  const result = await get(url);
  if (result.response.status === 404 && result.body?.error?.code === "REFLECTION_NOT_FOUND") return null;
  if (deniedAsEmpty && result.response.status === 403) return null;
  if (!result.response.ok || !result.body?.ok) throw Object.assign(failure(result.body),{status:result.response.status});
  return result.body;
}

export function createRunContext({ urls, select, editable = true, get = requestJson, onSelect = () => {}, onRunsChange = () => {}, projectId = null, onVisualization = () => {} }) {
  let current = Object.freeze({ runs: Object.freeze([]), currentRunId: null, selectionToken: 0, payload: null });
  let refreshGeneration = 0;
  let visualizationAnchor=null,visualizationRequest=0,visualizationAbort=null,deniedToken=null;
  const visualizationEnabled=typeof urls.visualizationTemplate==='string';
  const resetVisualization=()=>{visualizationAnchor=null;visualizationRequest++;visualizationAbort?.abort();visualizationAbort=null;deniedToken=null;};
  const isDenied=value=>[401,403].includes(value?.status)||(value?.status===404&&['PROJECT_NOT_FOUND','ANALYSIS_RUN_NOT_FOUND'].includes(value?.code));
  const emitVisualization=(kind,metadata,epoch,extra={})=>onVisualization(Object.freeze({kind,runId:metadata.analysis_run_id,epoch,metadata,...extra}));
  const selectionOwns=(metadata,token)=>current.currentRunId===metadata.analysis_run_id&&current.selectionToken===token;
  const denyVisualization=async(metadata,token)=>{
    if(!selectionOwns(metadata,token))return;
    deniedToken=token;visualizationAnchor=null;visualizationRequest++;visualizationAbort?.abort();visualizationAbort=null;
    current=Object.freeze({...current,payload:null});await onSelect(null,token);
    if(selectionOwns(metadata,token))emitVisualization('DENIED',metadata,token);
  };
  const freeVisualizationProjection=(metadata,data)=>{
    const report=data?.report;
    const geometry=report?.geometry_connectivity;
    if(!geometry||!Array.isArray(geometry.nodes)||!Array.isArray(geometry.physical_members)||!Array.isArray(geometry.analysis_segments)||!data?.result_json)return null;
    const nodes=geometry.nodes.map((node)=>({
      analysis_node_id:`node:${node.id}`,
      x_mm:Number(node.x_mm),
      y_mm:Number(node.y_mm),
      displacement:(data.result_json.node_displacements||[]).find(row=>row.analysis_node_id===`node:${node.id}`)||null,
    }));
    const nodeIds=new Set(nodes.map(node=>node.analysis_node_id));
    const segments=geometry.analysis_segments.map(segment=>({
      analysis_segment_id:segment.analysis_segment_id,
      physical_member_id:segment.physical_member_id,
      start_analysis_node_id:String(segment.start_analysis_node_id),
      end_analysis_node_id:String(segment.end_analysis_node_id),
    })).filter(segment=>nodeIds.has(segment.start_analysis_node_id)&&nodeIds.has(segment.end_analysis_node_id));
    if(!segments.length)return null;
    const forceBySegment=new Map((data.result_json.member_results||[]).map(row=>[row.analysis_member_id,row.axial_force_N]));
    for(const segment of segments) segment.axial_force_N=forceBySegment.get(segment.analysis_segment_id);
    const supports=(report.supports_loads?.supports||[]).map((support,index)=>({
      support_id:`support-${index+1}`, analysis_node_id:`node:${support.node_id}`,
      support_type:support.support_type, restrained_axis:support.restrained_axis||null,
    })).filter(support=>nodeIds.has(support.analysis_node_id));
    const loads=(report.supports_loads?.loads||[]).map((load,index)=>({
      load_id:`load-${index+1}`, analysis_node_id:`node:${load.node_id}`, fx_N:Number(load.fx_N||0), fy_N:Number(load.fy_N||0),
    })).filter(load=>nodeIds.has(load.analysis_node_id));
    const reactions=(data.result_json.support_reactions||[]).map(row=>({
      analysis_node_id:String(row.analysis_node_id), rx_N:Number(row.rx_N), ry_N:Number(row.ry_N),
    })).filter(row=>nodeIds.has(row.analysis_node_id));
    const ready=()=>Object.freeze({status:"READY"});
    return {
      schema_version:"analysis-visualization-v1",status:"READY",
      provenance:{
        project_id:projectId,analysis_run_id:metadata.analysis_run_id,model_revision_id:metadata.model_revision_id,
        source_draft_version:metadata.source_draft_version,physical_snapshot_schema_version:"physical-snapshot-v2",
        input_schema_version:data.input_schema_version,result_schema_version:data.result_schema_version,
        model_hash:data.model_hash,input_hash:data.input_hash,readonly:true,
      },
      capabilities:{geometry:ready(),loads:ready(),reactions:ready(),axial_forces:ready(),deformation:ready()},
      label_source:{nodes:nodes.map(row=>({id:row.analysis_node_id,label:""})),physical_members:geometry.physical_members.map(row=>({id:row.id,label:""})),connections:[],supports:supports.map(row=>({id:row.support_id})),node_loads:loads.map(row=>({id:row.load_id,label:""})),analysis_member_mapping:geometry.analysis_member_mapping},
      nodes,segments,supports,loads,reactions,
    };
  };
  const dataAnchor=(metadata,data)=>{
    if(!((typeof projectId==='string'&&projectId.length)|| (Number.isInteger(projectId)&&projectId>0))||data?.status!=='SUCCESS'
      ||data.analysis_run_id!==metadata.analysis_run_id||data.model_revision_id!==metadata.model_revision_id
      ||data.source_draft_version!==metadata.source_draft_version
      ||![metadata.analysis_run_id,metadata.model_revision_id,metadata.source_draft_version].every(Number.isInteger)
      ||!['model_hash','input_hash'].every(key=>typeof data[key]==='string'&&/^[a-f0-9]{64}$/i.test(data[key]))
      ||!['input_schema_version','result_schema_version'].every(key=>typeof data[key]==='string'&&data[key].length))return null;
    return Object.freeze({projectId,runId:metadata.analysis_run_id,revisionId:metadata.model_revision_id,sourceDraftVersion:metadata.source_draft_version,
      modelHash:data.model_hash,inputHash:data.input_hash,inputSchemaVersion:data.input_schema_version,resultSchemaVersion:data.result_schema_version});
  };
  const requestVisualization=async(metadata,token)=>{
    if(!visualizationEnabled||!visualizationAnchor||!selectionOwns(metadata,token)||deniedToken===token)return false;
    const expectedContext=visualizationAnchor,request=++visualizationRequest;
    visualizationAbort?.abort();visualizationAbort=new AbortController();
    const obsolete=()=>!selectionOwns(metadata,token)||request!==visualizationRequest||deniedToken===token;
    emitVisualization('LOADING',metadata,token);
    let result;
    try{result=await get(urlFromTemplate(urls.visualizationTemplate,{run_id:metadata.analysis_run_id}),{signal:visualizationAbort.signal});}
    catch(error){if(obsolete())return false;emitVisualization('ERROR',metadata,token);return false;}
    if(obsolete())return false;
    if(!result.response.ok||!result.body?.ok){
      const error=Object.assign(failure(result.body),{status:result.response.status});
      if(isDenied(error))await denyVisualization(metadata,token);else emitVisualization(result.response.status===422?'UNAVAILABLE':'ERROR',metadata,token);
      return false;
    }
    const projection=result.body.visualization;
    if(!['READY','PARTIAL'].includes(projection?.status)||projection.capabilities?.geometry?.status!=='READY'){emitVisualization('UNAVAILABLE',metadata,token);return false;}
    emitVisualization('READY',metadata,token,{expectedContext,projection});return true;
  };
  const retryVisualization=()=>{
    const metadata=current.runs.find(run=>run.analysis_run_id===current.currentRunId);
    return metadata?requestVisualization(metadata,current.selectionToken):Promise.resolve(false);
  };
  const state = () => current;
  const replaceOptions = (runs) => {
    const chronological = [...runs].sort((left, right) => left.analysis_run_id - right.analysis_run_id);
    select.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "请选择分析记录";
    select.append(placeholder);
    for (const run of runs) {
      const option = document.createElement("option");
      option.value = String(run.analysis_run_id);
      option.textContent = `第 ${chronological.findIndex(item => item.analysis_run_id === run.analysis_run_id) + 1} 次分析 · ${run.status === "SUCCESS" ? "已完成" : "未完成"}${run.is_stale ? " · 较早模型" : ""}`;
      select.append(option);
    }
  };
  const selectRun = async (runId) => {
    const id = Number(runId);
    if (runId === null || runId === "" || !Number.isInteger(id)) {
      resetVisualization();
      const token = current.selectionToken + 1;
      current = Object.freeze({ ...current, currentRunId: null, selectionToken: token, payload: null });
      select.value = "";
      await onSelect(null, token);
      return null;
    }
    const metadata = current.runs.find((run) => run.analysis_run_id === id);
    if (!metadata) throw Object.assign(new Error("请选择列表中的分析记录。"), { code: "RUN_NOT_DISCOVERED" });
    resetVisualization();
    const token = current.selectionToken + 1;
    current = Object.freeze({ ...current, currentRunId: id, selectionToken: token, payload: null });
    select.value = String(id);
    await onSelect(null, token);
    if (metadata.status !== "SUCCESS") {
      const payload = Object.freeze({ metadata, status: metadata.status });
      if (current.selectionToken !== token) return null;
      current = Object.freeze({ ...current, payload });
      await onSelect(payload, token);
      return payload;
    }
    if (metadata.free_data) {
      const data=metadata.free_data;
      const payload = Object.freeze({
        metadata,
        status: "SUCCESS",
        data,
        comparison: data.comparison,
        explanation: data.explanation,
        report: { report: data.report },
        reasoning: null,
        reflection: null,
      });
      if (current.selectionToken !== token) return null;
      current = Object.freeze({ ...current, payload });
      await onSelect(payload, token);
      if(visualizationEnabled){
        const anchor=dataAnchor(metadata,data);
        if(anchor){
          visualizationAnchor=anchor;
          emitVisualization('LOADING',metadata,token);
          const projection=freeVisualizationProjection(metadata,data);
          if(projection&&selectionOwns(metadata,token))emitVisualization('READY',metadata,token,{expectedContext:anchor,projection});
          else if(selectionOwns(metadata,token))emitVisualization('UNAVAILABLE',metadata,token);
        }else if(selectionOwns(metadata,token))emitVisualization('UNAVAILABLE',metadata,token);
      }
      return payload;
    }
    const obsolete = () => current.selectionToken !== token || current.currentRunId !== id || deniedToken===token;
    if(visualizationEnabled)emitVisualization('LOADING',metadata,token);
    let data; let comparison; let explanation; let report; let reasoning; let reflection;
    try {
      data = await required(get, urlFromTemplate(urls.resultTemplate, { run_id: id })); if (obsolete()) return null;
      if(visualizationEnabled){visualizationAnchor=dataAnchor(metadata,data);if(visualizationAnchor)void requestVisualization(metadata,token);else emitVisualization('UNAVAILABLE',metadata,token);}
      comparison = await required(get, urlFromTemplate(urls.comparisonTemplate, { run_id: id })); if (obsolete()) return null;
      explanation = await required(get, urlFromTemplate(urls.explanationTemplate, { run_id: id })); if (obsolete()) return null;
      report = await required(get, urlFromTemplate(urls.reportTemplate, { run_id: id })); if (obsolete()) return null;
      reasoning = editable ? await required(get, urlFromTemplate(urls.reasoningTemplate, { run_id: id })) : null; if (obsolete()) return null;
      reflection = await optionalReflection(get, urlFromTemplate(urls.reflectionTemplate, { run_id: id }), { deniedAsEmpty: !editable });
    } catch (error) {
      if (obsolete()) return null;
      if(visualizationEnabled&&isDenied(error))await denyVisualization(metadata,token);
      throw error;
    }
    if (obsolete()) return null;
    const payload = Object.freeze({ metadata, status: "SUCCESS", data, comparison: comparison.comparison, explanation: explanation.explanation, report, reasoning, reflection });
    current = Object.freeze({ ...current, payload });
    await onSelect(payload, token);
    return payload;
  };
  const refreshRuns = async ({ selectRunId = null, runsOverride = null } = {}) => {
    const generation = ++refreshGeneration;
    // Clear synchronously, before requesting a new list; don't keep obsolete panels visible.
    const clearing = selectRun(null);
    const token = current.selectionToken;
    const request = runsOverride === null ? required(get, urls.runs) : Promise.resolve({ ok: true, runs: runsOverride });
    const obsolete = () => generation !== refreshGeneration || token !== current.selectionToken;
    let result;
    try {
      await clearing;
      result = await request;
    } catch (error) {
      if (obsolete()) return null;
      throw error;
    }
    if (obsolete()) return null;
    const runs = Object.freeze([...(result.runs || [])].map((run) => Object.freeze({ ...run })));
    current = Object.freeze({ ...current, runs });
    replaceOptions(runs);
    onRunsChange(runs);
    if (Number.isInteger(selectRunId) && runs.some((run) => run.analysis_run_id === selectRunId)) return selectRun(selectRunId);
    select.value = "";
    return runs;
  };
  return Object.freeze({ refreshRuns, selectRun, state, retryVisualization });
}
