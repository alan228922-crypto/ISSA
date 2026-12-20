from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        DEVELOPER='DEVELOPER','開發者'
        MANAGER='MANAGER','管理員'
        USER='USER','使用者'

    role=models.CharField(max_length=16,choices=Role.choices,default=Role.USER)
    must_change_password=models.BooleanField(default=False)
