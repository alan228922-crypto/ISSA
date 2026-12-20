"""Prediction JSON endpoints adapt HTTP to the existing lifecycle services."""

import json

from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.http import require_GET, require_POST, require_http_methods

from analysis.models import AnalysisRun
from projects.models import Project
from projects.services import can_view_project

from .models import CalculationReportReasoning, Prediction, Reflection
from .services import (
    PredictionError, ReasoningError, ReflectionError, complete_prediction, complete_reflection,
    create_prediction, create_reflection, discover_current_prediction, get_reflection_for_read, update_reflection,
    reasoning_for_run, save_reasoning,
)


# 閱讀提示：這裡接收預測和反思的網路請求；真正的規則由 learning service 處理。


MESSAGES = {
    "MALFORMED_JSON": "請求內容不是有效的 JSON。",
    "INVALID_REQUEST": "請求欄位不完整或格式不正確。",
    "PROJECT_NOT_FOUND": "未找到指定的專案。",
    "PROJECT_READ_DENIED": "您沒有檢視該專案的許可權。",
    "PROJECT_WRITE_DENIED": "您沒有修改該專案預測的許可權。",
    "PREDICTION_NOT_FOUND": "未找到指定的預測記錄。",
    "PREDICTION_INVALID_SCHEMA": "預測內容格式不正確。",
    "PREDICTION_INCOMPLETE": "請完成所有預測內容後再提交。",
    "INVALID_PHYSICAL_POINT_REF": "預測位置不屬於當前模型。",
    "INVALID_LOAD_PATH": "代表性傳力路徑與當前模型不一致。",
    "PREDICTION_STALE_DRAFT": "預測對應的模型版本已過期，請重新建立預測。",
    "PREDICTION_ALREADY_COMPLETED": "該預測已經完成，不能再次修改。",
    "PREDICTION_INVALIDATED": "該預測已經失效，不能再次修改。",
    "PREDICTION_AFTER_RESULT_REVEAL": "該模型版本的分析結果已檢視，不能再完成預測。",
    "PREDICTION_AMBIGUOUS": "當前預測記錄存在資料歧義，暫時無法繼續使用預測。請聯絡管理員處理。",
    "INTERNAL_ERROR": "伺服器暫時無法處理請求，請稍後重試。",
    "REFLECTION_NOT_FOUND": "未找到該分析記錄的反思。",
    "REFLECTION_WRITE_DENIED": "您沒有填寫該反思的許可權。",
    "REFLECTION_READ_DENIED": "您沒有檢視該反思的許可權。",
    "REFLECTION_ALREADY_EXISTS": "該分析記錄已有反思。",
    "REFLECTION_ALREADY_COMPLETED": "該反思已經完成，不能再修改。",
    "REFLECTION_NOT_DRAFT": "該反思不處於可編輯草稿狀態。",
    "REFLECTION_NOT_ELIGIBLE": "尚未滿足填寫反思的結果檢視條件。",
    "REFLECTION_RUN_NOT_SUCCESS": "分析尚未成功完成，暫不能填寫反思。",
    "REFLECTION_INCOMPLETE": "請完成三項反思內容後再提交。",
    "REFLECTION_INVALID_FIELDS": "反思欄位不正確或超出長度限制。",
    "REFLECTION_EVENT_NOT_ACTIVE": "當前賽事狀態不允許填寫反思。",
    "REASONING_READ_DENIED": "您沒有檢視該設計說明的許可權。",
    "REASONING_WRITE_DENIED": "您沒有填寫該設計說明的許可權。",
    "REASONING_RUN_NOT_SUCCESS": "分析尚未成功完成，暫不能填寫設計說明。",
    "REASONING_INVALID_FIELDS": "設計說明欄位不正確或超出長度限制。",
}

_VALIDATION_CODES = {
    "PREDICTION_INVALID_SCHEMA",
    "PREDICTION_INCOMPLETE",
    "INVALID_PHYSICAL_POINT_REF",
    "INVALID_LOAD_PATH",
}


def _error(code, status):
    return JsonResponse(
        {
            "ok": False,
            "error": {
                "code": code,
                "message": MESSAGES.get(code, "請求無法處理，請檢查輸入。"),
                "details": {},
            },
        },
        status=status,
    )


def _json_body(request):
    # 先確認請求是 JSON 物件；預測和反思的內容檢查交給後面的服務處理。
    try:
        payload = json.loads(request.body)
    except (TypeError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def _project(project_id):
    return (
        Project.objects.select_related("event", "owner_user")
        .filter(pk=project_id)
        .first()
    )


def _prediction_payload(prediction):
    return {
        "prediction_id": prediction.id,
        "project_id": prediction.project_id,
        "source_draft_version": prediction.source_draft_version,
        "status": prediction.status,
        "prediction_schema_version": prediction.prediction_schema_version,
        "payload": prediction.payload_json,
        "created_at": prediction.created_at.isoformat(),
        "completed_at": prediction.completed_at.isoformat() if prediction.completed_at else None,
        "invalidated_at": prediction.invalidated_at.isoformat() if prediction.invalidated_at else None,
        "invalidation_code": prediction.invalidation_code,
    }


def _prediction_response(prediction, *, status=200):
    # 把預測的內容、版本和狀態整理成前端固定使用的格式。
    return JsonResponse({"ok": True, **_prediction_payload(prediction)}, status=status)


def _service_error(exc):
    status = 422 if exc.code in _VALIDATION_CODES else exc.status_code
    return _error(exc.code, status)


def _reflection_response(reflection, *, status=200):
    # 回傳反思時一併帶上分析版本，讓使用者知道這段反思對應哪一次分析。
    return JsonResponse({
        "ok": True,
        "analysis_run_id": reflection.analysis_run_id,
        "project_id": reflection.analysis_run.project_id,
        "source_draft_version": reflection.analysis_run.model_revision.source_draft_version,
        "status": reflection.status,
        "original_reasoning": reflection.original_reasoning,
        "unexpected_results": reflection.unexpected_results,
        "next_iteration_intent": reflection.next_iteration_intent,
        "reflection_schema_version": reflection.reflection_schema_version,
        "created_at": reflection.created_at.isoformat(),
        "updated_at": reflection.updated_at.isoformat(),
        "completed_at": reflection.completed_at.isoformat() if reflection.completed_at else None,
    }, status=status)


def _reflection_run(project, run_id):
    return AnalysisRun.objects.select_related("model_revision").filter(pk=run_id, project=project).first()


def _reflection_error(exc):
    return _error(exc.code, exc.status_code)


def _reasoning_response(run, reasoning):
    fields = ("modeling_rationale", "material_section_rationale", "support_load_rationale", "result_interpretation", "design_change_rationale", "scheme_comparison", "final_conclusion")
    return JsonResponse({"ok": True, "exists": reasoning is not None, "analysis_run_id": run.id, "reasoning": {field: getattr(reasoning, field) if reasoning else "" for field in fields}})


@login_required
@require_http_methods(["GET", "POST"])
def reasoning_detail(request, project_id, run_id):
    try:
        project = _project(project_id)
        if project is None: return _error("PROJECT_NOT_FOUND", 404)
        run = _reflection_run(project, run_id)
        if run is None: return _error("PROJECT_NOT_FOUND", 404)
        if request.method == "GET": return _reasoning_response(run, reasoning_for_run(run=run, actor=request.user))
        payload = _json_body(request)
        if payload is None: return _error("MALFORMED_JSON", 400)
        return _reasoning_response(run, save_reasoning(run=run, actor=request.user, fields=payload))
    except ReasoningError as exc:
        return _error(exc.code, exc.status_code)
    except Exception:
        return _error("INTERNAL_ERROR", 500)


@login_required
@require_POST
def prediction_create(request, project_id):
    # 先建立一份繫結目前模型版本的空白預測，內容由後續步驟提交。
    try:
        project = _project(project_id)
        if project is None:
            return _error("PROJECT_NOT_FOUND", 404)
        payload = _json_body(request)
        if payload is None:
            return _error("MALFORMED_JSON", 400)
        if set(payload) != {"expected_draft_version"} or type(
            payload.get("expected_draft_version")
        ) is not int:
            return _error("INVALID_REQUEST", 400)
        prediction = create_prediction(
            project=project,
            actor=request.user,
            expected_draft_version=payload["expected_draft_version"],
        )
        return _prediction_response(prediction, status=201 if prediction._created_for_current_draft else 200)
    except PredictionError as exc:
        return _service_error(exc)
    except Exception:
        return _error("INTERNAL_ERROR", 500)


@login_required
@require_GET
def prediction_current(request, project_id):
    try:
        project = _project(project_id)
        if project is None:
            return _error("PROJECT_NOT_FOUND", 404)
        if not can_view_project(request.user, project):
            return _error("PROJECT_READ_DENIED", 403)
        current = discover_current_prediction(project, request.user)
        if current["state"] == "NONE":
            return JsonResponse({"ok": True, **current})
        return JsonResponse({"ok": True, "state": current["state"], "prediction": _prediction_payload(current["prediction"])})
    except PredictionError as exc:
        details = {}
        if exc.code == "PREDICTION_AMBIGUOUS":
            duplicates = Prediction.objects.filter(project_id=project_id, source_draft_version=project.draft_version)
            details = {"project_id": project_id, "source_draft_version": project.draft_version, "duplicate_count": duplicates.count()}
        response = _error(exc.code, exc.status_code)
        if details:
            response = JsonResponse({"ok": False, "error": {"code": exc.code, "message": MESSAGES[exc.code], "details": details}}, status=exc.status_code)
        return response
    except Exception:
        return _error("INTERNAL_ERROR", 500)


@login_required
@require_POST
def prediction_complete(request, project_id, prediction_id):
    # 提交預測前會再檢查模型版本、構件連線和結果揭示狀態，確保流程順序正確。
    try:
        project = _project(project_id)
        if project is None:
            return _error("PROJECT_NOT_FOUND", 404)
        if not can_view_project(request.user, project):
            return _error("PROJECT_WRITE_DENIED", 403)
        prediction = Prediction.objects.filter(
            pk=prediction_id, project_id=project.id
        ).first()
        if prediction is None:
            return _error("PREDICTION_NOT_FOUND", 404)
        payload = _json_body(request)
        if payload is None:
            return _error("MALFORMED_JSON", 400)
        if (
            set(payload) != {"expected_draft_version", "payload"}
            or type(payload.get("expected_draft_version")) is not int
            or not isinstance(payload.get("payload"), dict)
        ):
            return _error("INVALID_REQUEST", 400)
        prediction = complete_prediction(
            prediction=prediction,
            actor=request.user,
            expected_draft_version=payload["expected_draft_version"],
            payload=payload["payload"],
        )
        return _prediction_response(prediction)
    except PredictionError as exc:
        return _service_error(exc)
    except Exception:
        return _error("INTERNAL_ERROR", 500)


@login_required
@require_GET
def prediction_detail(request, project_id, prediction_id):
    # 這個回應讓預測頁可以恢復內容；能不能繼續修改，要看預測目前的狀態。
    try:
        project = _project(project_id)
        if project is None:
            return _error("PROJECT_NOT_FOUND", 404)
        if not can_view_project(request.user, project):
            return _error("PROJECT_READ_DENIED", 403)
        prediction = Prediction.objects.filter(
            pk=prediction_id, project_id=project.id
        ).first()
        if prediction is None:
            return _error("PREDICTION_NOT_FOUND", 404)
        return _prediction_response(prediction)
    except Exception:
        return _error("INTERNAL_ERROR", 500)


@login_required
@require_http_methods(["GET", "POST"])
def reflection_detail(request, project_id, run_id):
    try:
        project = _project(project_id)
        if project is None:
            return _error("PROJECT_NOT_FOUND", 404)
        if not can_view_project(request.user, project):
            return _error("PROJECT_READ_DENIED", 403)
        run = _reflection_run(project, run_id)
        if run is None:
            return _error("PROJECT_NOT_FOUND", 404)
        reflection = Reflection.objects.filter(analysis_run=run).first()
        if request.method == "GET":
            if reflection is None:
                return _error("REFLECTION_NOT_FOUND", 404)
            return _reflection_response(get_reflection_for_read(reflection=reflection, actor=request.user))
        payload = _json_body(request)
        if payload is None:
            return _error("MALFORMED_JSON", 400)
        allowed = {"original_reasoning", "unexpected_results", "next_iteration_intent"}
        if set(payload) - allowed:
            return _error("INVALID_REQUEST", 400)
        if reflection is None:
            reflection = create_reflection(run=run, actor=request.user)
            if payload:
                reflection = update_reflection(reflection=reflection, actor=request.user, fields=payload)
            return _reflection_response(reflection, status=201)
        return _reflection_response(update_reflection(reflection=reflection, actor=request.user, fields=payload))
    except ReflectionError as exc:
        return _reflection_error(exc)
    except Exception:
        return _error("INTERNAL_ERROR", 500)


@login_required
@require_POST
def reflection_complete(request, project_id, run_id):
    try:
        project = _project(project_id)
        if project is None:
            return _error("PROJECT_NOT_FOUND", 404)
        if not can_view_project(request.user, project):
            return _error("PROJECT_READ_DENIED", 403)
        run = _reflection_run(project, run_id)
        if run is None:
            return _error("PROJECT_NOT_FOUND", 404)
        payload = _json_body(request)
        if payload is None:
            return _error("MALFORMED_JSON", 400)
        if payload != {}:
            return _error("INVALID_REQUEST", 400)
        reflection = Reflection.objects.filter(analysis_run=run).first()
        if reflection is None:
            return _error("REFLECTION_NOT_FOUND", 404)
        return _reflection_response(complete_reflection(reflection=reflection, actor=request.user))
    except ReflectionError as exc:
        return _reflection_error(exc)
    except Exception:
        return _error("INTERNAL_ERROR", 500)
