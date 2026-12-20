import math

from django.core.exceptions import ValidationError
from django.db import models

from materials.models import Material, Section
from projects.models import Project


def _finite(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


class GeometryNode(models.Model):
    # 這些資料儲存學生正在編輯的 physical draft，不是 Solver 直接使用的分析模型。
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="geometry_nodes")
    client_key = models.CharField(max_length=128)
    x_mm = models.FloatField()
    y_mm = models.FloatField()
    label = models.CharField(max_length=200, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["project", "client_key"], name="unique_geometry_node_client_key")]

    def clean(self):
        super().clean()
        if not _finite(self.x_mm) or not _finite(self.y_mm):
            raise ValidationError("INVALID_NUMERIC_VALUE")


class PhysicalMember(models.Model):
    # PhysicalMember 儲存學生設計中的完整構件，之後才會被轉成 Solver 使用的分析構件。
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="physical_members")
    client_key = models.CharField(max_length=128)
    start_geometry_node = models.ForeignKey(GeometryNode, on_delete=models.SET_NULL, null=True, blank=True, related_name="starting_physical_members")
    end_geometry_node = models.ForeignKey(GeometryNode, on_delete=models.SET_NULL, null=True, blank=True, related_name="ending_physical_members")
    material = models.ForeignKey(Material, on_delete=models.SET_NULL, null=True, blank=True, related_name="physical_members")
    section = models.ForeignKey(Section, on_delete=models.SET_NULL, null=True, blank=True, related_name="physical_members")
    label = models.CharField(max_length=200, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["project", "client_key"], name="unique_physical_member_client_key")]

    def clean(self):
        super().clean()
        errors = {}
        if self.start_geometry_node_id and self.start_geometry_node.project_id != self.project_id:
            errors["start_geometry_node"] = "杆件端點必須屬於同一專案。"
        if self.end_geometry_node_id and self.end_geometry_node.project_id != self.project_id:
            errors["end_geometry_node"] = "杆件端點必須屬於同一專案。"
        if self.material_id and self.material.owner_user_id != self.project.owner_user_id:
            errors["material"] = "材料必須屬於專案所有者。"
        if self.section_id and self.section.owner_user_id != self.project.owner_user_id:
            errors["section"] = "截面必須屬於專案所有者。"
        if self.start_geometry_node_id and self.end_geometry_node_id:
            start, end = self.start_geometry_node, self.end_geometry_node
            if start.x_mm == end.x_mm and start.y_mm == end.y_mm:
                errors["end_geometry_node"] = "物理杆件不能為零長度。"
        if errors:
            raise ValidationError(errors)


class Connection(models.Model):
    # Connection 是明確的連線點；兩個位置看起來接近，不代表程式會自動把它們連在一起。
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="connections")
    client_key = models.CharField(max_length=128)
    geometry_node = models.ForeignKey(GeometryNode, on_delete=models.SET_NULL, null=True, blank=True, related_name="connections")
    participating_members = models.ManyToManyField(PhysicalMember, through="ConnectionParticipation", related_name="connections", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["project", "client_key"], name="unique_connection_client_key")]

    def clean(self):
        super().clean()
        if self.project_id and self.project.draft_schema_version != "physical-draft-v1":
            raise ValidationError("Connection 僅屬於舊版 Draft。")
        if self.geometry_node_id and self.geometry_node.project_id != self.project_id:
            raise ValidationError({"geometry_node": "連線節點必須屬於同一專案。"})


class ConnectionParticipation(models.Model):
    """One intended participation; a NULL member is a rebindable gap."""

    connection = models.ForeignKey(Connection, on_delete=models.CASCADE, related_name="participation_slots")
    member = models.ForeignKey(PhysicalMember, on_delete=models.SET_NULL, null=True, blank=True, related_name="participation_slots")
    position = models.PositiveIntegerField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["connection", "position"], name="unique_connection_participation_position")]
        ordering = ["position"]

    def clean(self):
        super().clean()
        if self.member_id and self.connection_id and self.member.project_id != self.connection.project_id:
            raise ValidationError({"member": "參與構件必須屬於同一專案。"})


class MemberJointIncidence(models.Model):
    """Explicit intermediate participation in a v2 structural Node."""

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="member_joint_incidences")
    member = models.ForeignKey(PhysicalMember, on_delete=models.CASCADE, related_name="joint_incidences")
    node = models.ForeignKey(GeometryNode, on_delete=models.CASCADE, related_name="member_joint_incidences")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["member", "node"], name="unique_member_joint_incidence")]

    def clean(self):
        super().clean()
        if self.member_id and self.member.project_id != self.project_id:
            raise ValidationError({"member": "構件必須屬於同一專案。"})
        if self.node_id and self.node.project_id != self.project_id:
            raise ValidationError({"node": "節點必須屬於同一專案。"})


class DraftMigrationAudit(models.Model):
    """Durable per-project v1 conversion evidence; never a client authority."""

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="draft_migration_audits")
    status = models.CharField(max_length=16)
    source_draft_version = models.PositiveIntegerField()
    source_hash = models.CharField(max_length=64)
    source_payload_json = models.JSONField()
    node_mapping_json = models.JSONField(default=dict)
    legacy_exceptions_json = models.JSONField(default=dict)
    reason_code = models.CharField(max_length=100, blank=True)
    target_draft_version = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Support(models.Model):
    class Type(models.TextChoices):
        PINNED = "PINNED", "鉸支座"
        ROLLER = "ROLLER", "滾動支座"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="supports")
    client_key = models.CharField(max_length=128)
    target_connection = models.ForeignKey(Connection, on_delete=models.SET_NULL, null=True, blank=True, related_name="supports")
    target_node = models.ForeignKey(GeometryNode, on_delete=models.SET_NULL, null=True, blank=True, related_name="supports")
    support_type = models.CharField(max_length=16, choices=Type.choices)
    restrained_axis = models.CharField(max_length=1, null=True, blank=True)

    # Support 記錄哪個方向被固定；之後再轉成 Solver 使用的自由度限制。

    def clean(self):
        super().clean()
        errors = {}
        if self.target_connection_id and self.target_connection.project_id != self.project_id:
            errors["target_connection"] = "支座連線必須屬於同一專案。"
        if self.target_node_id and self.target_node.project_id != self.project_id:
            errors["target_node"] = "支座節點必須屬於同一專案。"
        if self.project_id and self.project.draft_schema_version == "physical-draft-v2" and self.target_connection_id:
            errors["target_connection"] = "新版支座只能指向節點。"
        if self.project_id and self.project.draft_schema_version == "physical-draft-v1" and self.target_node_id:
            errors["target_node"] = "舊版支座只能指向連線。"
        if self.support_type == self.Type.PINNED and self.restrained_axis is not None:
            errors["restrained_axis"] = "鉸支座不設定約束軸。"
        if self.support_type == self.Type.ROLLER and self.restrained_axis not in {"X", "Y"}:
            errors["restrained_axis"] = "滾動支座只能約束全域性 X 或 Y 軸。"
        if errors:
            raise ValidationError(errors)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["project", "client_key"], name="unique_support_client_key")]


class NodeLoad(models.Model):
    # v1 荷載定位在 Connection；v2 直接定位在 Node。
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="node_loads")
    client_key = models.CharField(max_length=128)
    target_connection = models.ForeignKey(Connection, on_delete=models.SET_NULL, null=True, blank=True, related_name="node_loads")
    target_node = models.ForeignKey(GeometryNode, on_delete=models.SET_NULL, null=True, blank=True, related_name="node_loads")
    fx_N = models.FloatField()
    fy_N = models.FloatField()
    label = models.CharField(max_length=200, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["project", "client_key"], name="unique_node_load_client_key")]

    def clean(self):
        super().clean()
        errors = {}
        if self.target_connection_id and self.target_connection.project_id != self.project_id:
            errors["target_connection"] = "節點荷載連線必須屬於同一專案。"
        if self.target_node_id and self.target_node.project_id != self.project_id:
            errors["target_node"] = "荷載節點必須屬於同一專案。"
        if self.project_id and self.project.draft_schema_version == "physical-draft-v2" and self.target_connection_id:
            errors["target_connection"] = "新版荷載只能指向節點。"
        if self.project_id and self.project.draft_schema_version == "physical-draft-v1" and self.target_node_id:
            errors["target_node"] = "舊版荷載只能指向連線。"
        if not _finite(self.fx_N) or not _finite(self.fy_N):
            errors["fx_N"] = "節點荷載必須是有限數值。"
        if errors:
            raise ValidationError(errors)
