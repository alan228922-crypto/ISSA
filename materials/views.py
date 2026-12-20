from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.http import Http404, HttpResponseForbidden
from django.shortcuts import get_object_or_404, redirect, render

from projects.models import Project

from .forms import CompositeComponentFormSet, CompositeSectionForm, MaterialForm, RectangleSectionForm
from .models import Material, Section, Strip
from .services import SectionServiceError, create_section, delete_resource, rebind_strip_material, update_section, update_material


def _owned_project(request, project_id, *, write=False):
    from projects.services import can_view_project, can_modify_project
    project = get_object_or_404(Project, pk=project_id, owner_user=request.user)
    if not can_view_project(request.user, project):
        raise Http404
    if write and not can_modify_project(request.user, project):
        raise PermissionDenied('當前專案只讀，不能修改資源。請返回賽事頁檢視歷史。')
    return project


def _readonly_resource_response(request):
    return render(request, "shared/request_error.html", {"error_message": "此資源被只讀歷史專案使用，不能修改或刪除。請返回材料與截面列表，選擇其他可用資源。"}, status=403)


def _section_initial(section):
    definition = section.definition_json
    return {
        "name": section.name,
        "width_mm": definition.get("width_mm"),
        "height_mm": definition.get("height_mm"),
        "density_g_per_mm3": definition.get("density_g_per_mm3"),
    }


@login_required
def index(request, project_id):
    from projects.services import can_modify_project
    project = _owned_project(request, project_id)
    return render(request, "materials/index.html", {
        "project": project,
        "read_only": not can_modify_project(request.user, project),
        "materials": Material.objects.filter(owner_user=request.user).order_by("name", "id"),
        "sections": Section.objects.filter(owner_user=request.user).order_by("name", "id"),
        "strips": Strip.objects.filter(owner_user=request.user).select_related("material").order_by("name", "id"),
        "delete_feedback": request.session.pop("resource_delete_feedback", None),
    })


@login_required
def material_create(request, project_id):
    project = _owned_project(request, project_id, write=True)
    form = MaterialForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        material = form.save(commit=False)
        material.owner_user = request.user
        material.save()
        return redirect("materials:index", project_id=project.id)
    return render(request, "materials/material_form.html", {"project": project, "form": form, "editing": False})


@login_required
def material_edit(request, project_id, material_id):
    project = _owned_project(request, project_id, write=True)
    material = get_object_or_404(Material, pk=material_id, owner_user=request.user)
    form = MaterialForm(request.POST or None, instance=material)
    if request.method == "POST" and form.is_valid():
        try:
            update_material(actor=request.user, material=material, fields=form.cleaned_data)
        except SectionServiceError:
            return _readonly_resource_response(request)
        return redirect("materials:index", project_id=project.id)
    return render(request, "materials/material_form.html", {"project": project, "form": form, "editing": True})


def _delete_page(request, project, resource):
    from modeling.models import PhysicalMember
    from .models import Strip

    if request.method == "POST":
        try:
            receipt = delete_resource(actor=request.user, resource=resource)
        except SectionServiceError:
            return _readonly_resource_response(request)
        request.session["resource_delete_feedback"] = (
            f"已刪除{resource.name}。{receipt.object_counts_json['members']} 個構件"
            f"和 {receipt.object_counts_json['strips']} 個條材需要重新指定；這些物件不會被刪除。"
        )
        return redirect("materials:index", project_id=project.id)
    return render(request, "materials/delete_confirm.html", {
        "project": project,
        "resource": resource,
        "resource_kind": "材料" if isinstance(resource, Material) else "截面",
        "affected_member_count": PhysicalMember.objects.filter(**{"material" if isinstance(resource, Material) else "section": resource}).count(),
        "affected_strip_count": Strip.objects.filter(material=resource).count() if isinstance(resource, Material) else 0,
    })


@login_required
def material_delete(request, project_id, material_id):
    project = _owned_project(request, project_id, write=True)
    material = get_object_or_404(Material, pk=material_id, owner_user=request.user)
    return _delete_page(request, project, material)


@login_required
def section_delete(request, project_id, section_id):
    project = _owned_project(request, project_id, write=True)
    section = get_object_or_404(Section, pk=section_id, owner_user=request.user)
    return _delete_page(request, project, section)


@login_required
def strip_material(request, project_id, strip_id):
    project = _owned_project(request, project_id, write=True)
    strip = get_object_or_404(Strip, pk=strip_id, owner_user=request.user)
    error = None
    if request.method == "POST":
        try:
            rebind_strip_material(actor=request.user, strip=strip, material_id=request.POST.get("material_id") or None)
        except SectionServiceError as exc:
            if str(exc) == 'PROJECT_WRITE_DENIED':
                return _readonly_resource_response(request)
            error = "請選擇自己的材料。"
        else:
            return redirect("materials:index", project_id=project.id)
    return render(request, "materials/strip_material.html", {
        "project": project, "strip": strip,
        "materials": Material.objects.filter(owner_user=request.user).order_by("name", "id"),
        "error": error,
    })


@login_required
def section_create(request, project_id):
    project = _owned_project(request, project_id, write=True)
    form = RectangleSectionForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        try:
            create_section(owner=request.user, name=form.cleaned_data["name"], definition=form.definition())
        except SectionServiceError:
            form.add_error(None, "請檢查截面尺寸與密度。")
        else:
            return redirect("materials:index", project_id=project.id)
    return render(request, "materials/section_form.html", {"project": project, "form": form, "editing": False})


def _composite_editor(request, project, section=None):
    initial = section.definition_json.get("components", []) if section else None
    form = CompositeSectionForm(request.POST or None, initial={"name": section.name} if section else None)
    formset = CompositeComponentFormSet(request.POST or None, initial=initial, prefix="components")
    if request.method == "POST" and form.is_valid() and formset.is_valid():
        components = [row.definition() for row in formset.forms if row.cleaned_data and not row.cleaned_data.get("DELETE")]
        if not components:
            form.add_error(None, "請至少保留一個矩形元件。")
        else:
            definition = {"schema_version": "section-definition-v1", "type": "composite", "components": components}
            if section and section.definition_json.get("strip_id") is not None:
                definition["strip_id"] = section.definition_json["strip_id"]
            try:
                if section:
                    update_section(actor=request.user, section=section, name=form.cleaned_data["name"], definition=definition)
                else:
                    create_section(owner=request.user, name=form.cleaned_data["name"], definition=definition)
            except SectionServiceError as exc:
                if str(exc) == 'PROJECT_WRITE_DENIED':
                    return _readonly_resource_response(request)
                form.add_error(None, "矩形元件不能重疊，請調整位置或尺寸。" if str(exc) == "OVERLAP_UNSUPPORTED" else "請檢查元件尺寸、位置與密度。")
            else:
                return redirect("materials:index", project_id=project.id)
    return render(request, "materials/composite_section_form.html", {
        "project": project, "form": form, "formset": formset, "editing": bool(section),
    })


@login_required
def composite_section_create(request, project_id):
    project = _owned_project(request, project_id, write=True)
    return _composite_editor(request, project)


@login_required
def section_edit(request, project_id, section_id):
    project = _owned_project(request, project_id, write=True)
    section = get_object_or_404(Section, pk=section_id, owner_user=request.user)
    if section.section_type == "COMPOSITE":
        return _composite_editor(request, project, section)
    if section.section_type != "RECTANGLE":
        raise Http404("不支援編輯此截面型別")
    form = RectangleSectionForm(request.POST or None, initial=_section_initial(section))
    if request.method == "POST" and form.is_valid():
        try:
            update_section(actor=request.user, section=section, name=form.cleaned_data["name"], definition=form.definition())
        except SectionServiceError as exc:
            if str(exc) == 'PROJECT_WRITE_DENIED':
                return _readonly_resource_response(request)
            form.add_error(None, "請檢查截面尺寸與密度。")
        else:
            return redirect("materials:index", project_id=project.id)
    return render(request, "materials/section_form.html", {"project": project, "form": form, "editing": True})
