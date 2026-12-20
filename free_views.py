import json
import hashlib
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.http import require_GET

from idealization.truss2d import IdealizationError, idealize
from mechanics.truss2d.solver import Truss2DSolver
from mechanics.truss2d.postprocess import member_mass, member_stress, total_mass_g
from mechanics.truss2d.errors import MechanicsError
from math import hypot


MATERIALS = [
    {"id": 1, "name": "默认钢材", "E_MPa": 200000.0, "density_g_per_mm3": 0.00000785},
]
SECTIONS = [
    {"id": 1, "name": "默认矩形 10×10", "section_type": "RECTANGLE", "A_mm2": 100.0, "Ix_mm4": 833.3333333333, "Iy_mm4": 833.3333333333},
]


def empty_draft():
    return {
        "schema_version": "physical-draft-v2",
        "version": 1,
        "nodes": [],
        "physical_members": [],
        "member_joint_incidences": [],
        "supports": [],
        "node_loads": [],
    }


def free_workspace(request):
    project_id = "free"
    base = "/free"
    bootstrap = {
        "schema_version": "workspace-bootstrap-v1",
        "project": {"id": project_id, "name": "ISSA", "analysis_type": "TRUSS_2D"},
        "draft": empty_draft(),
        "read_only": False,
        "migration_blocked": False,
        "access": {"current_user": {"id": None, "username": "ISSA", "role": "USER"}, "owner": {"id": None, "username": "ISSA"}, "event": {"id": None, "name": "结构分析工作区"}, "editable": True, "read_only_reason": ""},
        "materials": MATERIALS,
        "sections": SECTIONS,
        "urls": {
            "save": f"{base}/model/save/",
            "check": f"{base}/model/check/",
            "prediction_current": f"{base}/predictions/current/",
            "prediction_create": f"{base}/predictions/",
            "prediction_complete_template": f"{base}/predictions/{{prediction_id}}/complete/",
            "analyze": f"{base}/analyze/",
            "analysis_runs": f"{base}/runs/",
            "visualization_template": f"{base}/analyses/{{run_id}}/visualization/",
            "result_template": f"{base}/analyses/{{run_id}}/data/",
            "report_template": f"{base}/analyses/{{run_id}}/report/",
            "reasoning_template": f"{base}/analyses/{{run_id}}/reasoning/",
            "comparison_template": f"{base}/analyses/{{run_id}}/comparison/",
            "explanation_template": f"{base}/analyses/{{run_id}}/explanation/",
            "reflection_template": f"{base}/analyses/{{run_id}}/reflection/",
            "reflection_complete_template": f"{base}/analyses/{{run_id}}/reflection/complete/",
            "materials": "/free/settings/",
        },
    }
    return render(request, "projects/workspace.html", {"bootstrap": bootstrap})


@require_GET
def healthz(request):
    return JsonResponse({"status": "ok"})


@require_GET
def free_runs(request):
    return JsonResponse({"ok": True, "runs": []})


@require_GET
def free_prediction_current(request):
    return JsonResponse({"ok": True, "prediction": None})


def free_prediction_stub(request, prediction_id=None):
    return JsonResponse({"ok": False, "error": {"code": "FEATURE_UNAVAILABLE", "message": "此功能未提供。"}}, status=404)


def _json(request):
    try:
        return json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        return None


def free_save(request):
    payload = _json(request)
    if not isinstance(payload, dict):
        return JsonResponse({"ok": False, "error": {"code": "INVALID_JSON"}}, status=400)
    draft = payload
    return JsonResponse({"ok": True, "project_id": "free", "draft_version": int(draft.get("version", 1)), "schema_version": draft.get("schema_version"), "validation": {"valid": True}})


def free_check(request):
    payload = _json(request)
    if not isinstance(payload, dict):
        return JsonResponse({"ok": False, "error": {"code": "INVALID_JSON"}}, status=400)
    draft = payload.get("draft")
    if not isinstance(draft, dict):
        return JsonResponse({"ok": False, "error": {"code": "MODEL_REQUIRED"}}, status=400)
    issues = []
    nodes = {row.get("client_key") for row in draft.get("nodes", [])}
    members = draft.get("physical_members", [])
    for member in members:
        if member.get("start_node_client_key") not in nodes or member.get("end_node_client_key") not in nodes:
            issues.append({"code": "MEMBER_ENDPOINT_MISSING", "message": "构件端点不完整。"})
        if not member.get("material_id") or not member.get("section_id"):
            issues.append({"code": "MEMBER_PROPERTIES_REQUIRED", "message": "构件未指定材料和截面。"})
    if not nodes:
        issues.append({"code": "NO_NODES", "message": "模型没有节点。"})
    if not members:
        issues.append({"code": "NO_MEMBERS", "message": "模型没有构件。"})
    if not draft.get("supports"):
        issues.append({"code": "NO_SUPPORT", "message": "模型没有支座。"})
    if not draft.get("node_loads"):
        issues.append({"code": "NO_LOAD", "message": "模型没有荷载。"})
    return JsonResponse({"ok": True, "issues": issues, "valid": not issues})


def snapshot_from_draft(draft):
    materials = {row["id"]: row for row in MATERIALS}
    materials.update({row["id"]: row for row in draft.get("custom_materials", [])})
    sections = {row["id"]: row for row in SECTIONS}
    sections.update({row["id"]: row for row in draft.get("custom_sections", [])})
    snapshot = {
        "schema_version": "physical-snapshot-v2",
        "nodes": [{"id": row["client_key"], "x_mm": row["x_mm"], "y_mm": row["y_mm"]} for row in draft.get("nodes", [])],
        "physical_members": [],
        "member_joint_incidences": [{"member_id": row["member_client_key"], "node_id": row["node_client_key"]} for row in draft.get("member_joint_incidences", [])],
        "supports": [{"node_id": row["target_node_client_key"], "support_type": row["support_type"], "restrained_axis": row.get("restrained_axis")} for row in draft.get("supports", [])],
        "node_loads": [{"node_id": row["target_node_client_key"], "fx_N": row["fx_N"], "fy_N": row["fy_N"]} for row in draft.get("node_loads", [])],
    }
    for row in draft.get("physical_members", []):
        mid = row.get("material_id") if row.get("material_id") is not None else 1
        sid = row.get("section_id") if row.get("section_id") is not None else 1
        snapshot["physical_members"].append({
            "id": row["client_key"],
            "start_node_id": row["start_node_client_key"],
            "end_node_id": row["end_node_client_key"],
            "material": {"E_MPa": materials.get(mid, MATERIALS[0])["E_MPa"], "density_g_per_mm3": materials.get(mid, MATERIALS[0]).get("density_g_per_mm3")},
            "section": {"A_mm2": sections.get(sid, SECTIONS[0])["A_mm2"]},
        })
    return snapshot


def result_from_solver(model, solved, mapping, snapshot):
    forces = {row.member_id: row.axial_force_N for row in solved.member_axial_forces}
    nodes = {row.id: row for row in model.nodes}
    members = {row.id: row for row in model.members}
    physical = {row["id"]: row for row in snapshot["physical_members"]}
    results = []
    masses = []
    for mid in sorted(members):
        member = members[mid]
        pid = mapping[mid]
        data = physical[pid]
        stress = member_stress(mid, forces[mid], member.A_mm2)
        length = hypot(nodes[member.node_j].x_mm - nodes[member.node_i].x_mm, nodes[member.node_j].y_mm - nodes[member.node_i].y_mm)
        mass = member_mass(mid, data["material"]["density_g_per_mm3"], member.A_mm2, length)
        masses.append(mass)
        results.append({"analysis_member_id": mid, "physical_member_id": pid, "axial_force_N": forces[mid], "axial_stress_MPa": stress.axial_stress_MPa, "state": stress.state, "mass_g": mass.mass_g, "buckling": None})
    return {"schema_version": "truss2d-result-v1", "node_displacements": [{"analysis_node_id": row.node_id, "ux_mm": row.ux_mm, "uy_mm": row.uy_mm} for row in solved.node_displacements], "support_reactions": [{"analysis_node_id": row.node_id, "rx_N": row.rx_N, "ry_N": row.ry_N} for row in solved.support_reactions], "member_results": results, "total_mass_g": total_mass_g(masses), "diagnostics": solved.diagnostics.__dict__}


def _teaching_state(force, maximum_abs_force):
    threshold = max(1e-6, 0.001 * maximum_abs_force)
    if abs(force) <= threshold:
        return "ZERO_FORCE"
    return "TENSION" if force > threshold else "COMPRESSION"


def build_free_contract(draft, snapshot, ideal, result, model_hash, input_hash):
    run_id = 1
    revision_id = 1
    version = draft.get("version")
    project_id = "free"
    analysis_segments = [
        {
            "id": member.id,
            "analysis_segment_id": member.id,
            "physical_member_id": ideal.analysis_member_to_physical[member.id],
            "start_analysis_node_id": member.node_i,
            "end_analysis_node_id": member.node_j,
        }
        for member in ideal.model.members
    ]
    analysis_member_mapping = {
        segment["analysis_segment_id"]: segment["physical_member_id"]
        for segment in analysis_segments
    }
    report = {
        "metadata": {
            "project_id": project_id,
            "project_name": "ISSA",
            "event_id": None,
            "event_code": None,
            "analysis_run_id": run_id,
            "analysis_status": "SUCCESS",
            "model_revision_id": revision_id,
            "source_draft_version": version,
            "model_hash": model_hash,
            "solver_version": Truss2DSolver.version,
            "input_schema_version": "truss2d-input-v1",
            "result_schema_version": "truss2d-result-v1",
            "generated_at": None,
        },
        "assumptions": {
            "analysis_type": "TRUSS_2D",
            "kinematics": "2D_LINEAR_ELASTIC_SMALL_DISPLACEMENT",
            "joint_model": "PIN_JOINTED",
            "member_behavior": "AXIAL_ONLY",
            "degrees_of_freedom": ["ux", "uy"],
            "load_model": "NODAL_FX_FY",
            "units": {"length": "mm", "force": "N", "stress": "MPa", "mass": "g"},
        },
        "geometry_connectivity": {
            "status": "READY",
            "nodes": snapshot["nodes"],
            "physical_members": snapshot["physical_members"],
            "analysis_member_mapping": analysis_member_mapping,
            "analysis_segments": analysis_segments,
            "member_joint_incidences": snapshot["member_joint_incidences"],
        },
        "supports_loads": {"status": "READY", "supports": snapshot["supports"], "loads": snapshot["node_loads"]},
        "node_results": {"status": "READY", "items": result["node_displacements"], "support_reactions": result["support_reactions"]},
        "member_results": {"status": "READY", "items": result["member_results"]},
        "provenance": {
            "analysis_run_id": run_id,
            "model_revision_id": revision_id,
            "source_draft_version": version,
            "current_draft_version": version,
            "model_hash": model_hash,
            "input_hash": input_hash,
            "solver_version": Truss2DSolver.version,
            "is_stale": False,
        },
    }
    forces = [row["axial_force_N"] for row in result["member_results"]]
    maximum_abs_force = max((abs(force) for force in forces), default=0.0)
    evidence = {}
    for row in result["member_results"]:
        evidence.setdefault(row["physical_member_id"], []).append({
            "analysis_member_id": row["analysis_member_id"],
            "axial_force_N": row["axial_force_N"],
            "teaching_state": _teaching_state(row["axial_force_N"], maximum_abs_force),
        })
    member_blocks = []
    for physical_id in sorted(evidence):
        segments = evidence[physical_id]
        states = {segment["teaching_state"] for segment in segments}
        actual = next(iter(states)) if len(states) == 1 else "MIXED"
        member_blocks.append({
            "type": "MEMBER_FORCE_STATE",
            "subject": {"kind": "PHYSICAL_MEMBER", "physical_member_client_key": physical_id},
            "facts": {"actual_state": actual, "segments": segments},
            "message_zh_CN": {"level_1": f"该构件的分析结果状态为{actual}。", "level_2": "可结合各分析段的真实轴力数值进一步观察。", "level_3": "轴力符号和大小来自本次求解。"},
            "professional_values": {"segments": [
                {"analysis_member_id": segment["analysis_member_id"], "axial_force_N": segment["axial_force_N"], "teaching_state": segment["teaching_state"]}
                for segment in segments
            ]},
        })
    displacements = result["node_displacements"]
    candidates = []
    if displacements:
        maximum = max((row["ux_mm"] ** 2 + row["uy_mm"] ** 2) ** 0.5 for row in displacements)
        tolerance = max(1e-9, 1e-9 * maximum)
        candidates = [row for row in displacements if maximum - (row["ux_mm"] ** 2 + row["uy_mm"] ** 2) ** 0.5 <= tolerance]
        candidate_ids = sorted(row["analysis_node_id"] for row in candidates)
    else:
        maximum = 0.0
        tolerance = 1e-9
        candidate_ids = []
    maximum_block = {
        "type": "MAXIMUM_DISPLACEMENT",
        "subject": {"kind": "ANALYSIS_NODE_SET", "analysis_node_ids": candidate_ids},
        "facts": {"maximum_displacement_mm": maximum, "tie_tolerance_mm": tolerance, "candidate_analysis_node_ids": candidate_ids},
        "message_zh_CN": {"level_1": f"最大位移出现在 {'、'.join(candidate_ids)}，大小为 {maximum} mm。", "level_2": "可以观察该位置和相邻构件的变形关系。", "level_3": "专业数值保留最大位移、候选节点的 ux、uy 和位移大小。"},
        "professional_values": {"maximum_displacement_mm": maximum, "tie_tolerance_mm": tolerance, "candidates": [
            {"analysis_node_id": row["analysis_node_id"], "ux_mm": row["ux_mm"], "uy_mm": row["uy_mm"], "displacement_mm": (row["ux_mm"] ** 2 + row["uy_mm"] ** 2) ** 0.5}
            for row in candidates
        ]},
    }
    comparison = {
        "schema_version": "comparison-v1",
        "project_id": project_id,
        "analysis_run_id": run_id,
        "model_revision_id": revision_id,
        "source_draft_version": version,
        "comparison_available": False,
        "comparison_reason": "NO_PREDICTION",
        "member_comparisons": [],
        "load_path_evidence": [],
        "maximum_displacement": None,
    }
    explanation = {
        "schema_version": "explanation-v1",
        "explanation_available": True,
        "project_id": project_id,
        "analysis_run_id": run_id,
        "model_revision_id": revision_id,
        "source_draft_version": version,
        "comparison_available": False,
        "comparison_reason": "NO_PREDICTION",
        "blocks": member_blocks + [maximum_block],
    }
    return {"report": report, "comparison": comparison, "explanation": explanation}


def free_analyze(request):
    payload = _json(request)
    if not isinstance(payload, dict):
        return JsonResponse({"ok": False, "error": {"code": "INVALID_JSON"}}, status=400)
    draft = payload.get("draft")
    if not isinstance(draft, dict):
        return JsonResponse({"ok": False, "error": {"code": "MODEL_REQUIRED"}}, status=400)
    if len(draft.get("nodes", [])) > 500 or len(draft.get("physical_members", [])) > 1000:
        return JsonResponse({"ok": False, "error": {"code": "MODEL_TOO_LARGE", "message": "模型规模超过免费运行限制（最多 500 个节点、1000 根构件）。"}}, status=413)
    try:
        snapshot = snapshot_from_draft(draft)
        ideal = idealize(snapshot)
        solved = Truss2DSolver().solve(ideal.model)
        result = result_from_solver(ideal.model, solved, ideal.analysis_member_to_physical, snapshot)
    except (IdealizationError, MechanicsError, ValueError, KeyError) as exc:
        return JsonResponse({"ok": False, "status": "FAILED", "error": {"code": "ANALYSIS_FAILED", "message": str(exc)}}, status=400)
    canonical = json.dumps(draft, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    model_hash = hashlib.sha256(canonical).hexdigest()
    input_hash = hashlib.sha256(json.dumps({"nodes": ideal.model.nodes, "members": ideal.model.members}, sort_keys=True, default=str).encode()).hexdigest()
    contract = build_free_contract(draft, snapshot, ideal, result, model_hash, input_hash)
    data = {
        "ok": True,
        "project_id": "free",
        "analysis_run_id": 1,
        "model_revision_id": 1,
        "result_schema_version": "truss2d-result-v1",
        "source_draft_version": draft.get("version"),
        "model_hash": model_hash,
        "input_hash": input_hash,
        "solver_version": Truss2DSolver.version,
        "input_schema_version": "truss2d-input-v1",
        "status": "SUCCESS",
        "result_json": result,
        "report": contract["report"],
        "comparison": contract["comparison"],
        "explanation": contract["explanation"],
    }
    return JsonResponse({
        "ok": True,
        "analysis_run_id": 1,
        "model_revision_id": 1,
        "status": "SUCCESS",
        "result_schema_version": "truss2d-result-v1",
        "result_data": data,
    })
