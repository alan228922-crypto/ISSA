"""專案建立的薄 SSR adapter；學生只提交名稱，不提交歸屬與 schema。"""
import logging

from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect, render
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from competitions.models import CompetitionEvent
from .creation import ProjectCreationError, create_or_open_project, project_creation_error
from .forms import ProjectCreateForm

logger = logging.getLogger(__name__)

ERROR_COPY = {
    'PROJECT_CREATE_DENIED': '目前無法建立專案。請確認賬號有效，並已取得此賽事的參賽資格。',
    'EVENT_NOT_ACTIVE': '賽事尚未開放或已結束，不能建立專案。請返回賽事頁檢視現有專案。',
    'EVENT_PURGED': '此賽事已關閉，不能建立或進入專案。請返回賽事頁。',
    'EVENT_ACCESS_EXPIRED': '此賽事的操作期限已結束，不能建立專案。請返回賽事頁。',
    'EVENT_NOT_FOUND': '找不到此賽事。請返回賽事頁重新選擇。',
    'PROJECT_MULTIPLE_EXISTING': '此賽事中已有多個專案，請返回賽事頁選擇現有專案。',
    'PROJECT_EXISTING_UNAVAILABLE': '已有專案暫時無法繼續。請返回賽事頁檢視專案，或聯絡老師。',
    'PROJECT_CREATE_BUSY': '目前操作繁忙，專案尚未確認建立。請稍後重試或返回賽事頁檢視。',
    'INVALID_PROJECT_NAME': '請填寫有效的專案名稱（最多 200 個字）。',
    'INVALID_REQUEST': '無法提交這些內容。請僅填寫專案名稱後重試。',
}


@login_required
@require_http_methods(['GET', 'POST'])
def project_create(request, event_id):
    form = ProjectCreateForm(request.POST if request.method == 'POST' else None)

    def error_page(code, status):
        return render(request, 'projects/project_create.html', {
            'form': form, 'error': ERROR_COPY.get(code, '暫時無法完成操作。請返回賽事頁，稍後重試。'),
        }, status=status)

    event = CompetitionEvent.objects.filter(pk=event_id).first()
    if event is None:
        return error_page('EVENT_NOT_FOUND', 404)
    eligibility = project_creation_error(actor=request.user, event=event, now=timezone.now())
    if eligibility:
        return error_page(eligibility, 403)
    if request.method == 'POST':
        if set(request.POST) - {'name', 'csrfmiddlewaretoken'} or len(request.POST.getlist('name')) > 1:
            return error_page('INVALID_REQUEST', 400)
        if form.is_valid():
            try:
                result = create_or_open_project(actor=request.user, event_id=event_id, name=form.cleaned_data['name'])
            except ProjectCreationError as exc:
                logger.info('project_create_denied', extra={'actor_id': request.user.pk, 'event_id': event_id, 'outcome': exc.code})
                return error_page(exc.code, exc.status_code)
            except Exception:
                logger.error('project_create_failed', extra={'actor_id': request.user.pk, 'event_id': event_id})
                return error_page('INTERNAL_ERROR', 500)
            logger.info('project_create', extra={'actor_id': request.user.pk, 'event_id': event_id,
                'project_id': result.project.pk, 'outcome': 'created' if result.created else 'reopened'})
            return redirect('projects:workspace', project_id=result.project.pk)
    return render(request, 'projects/project_create.html', {'form': form, 'event': event})
