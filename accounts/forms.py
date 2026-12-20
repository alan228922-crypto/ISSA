from django.contrib.auth.forms import PasswordChangeForm


class ForcedPasswordChangeForm(PasswordChangeForm):
    """使用 Django 正規改密與雜湊流程，成功後解除首次改密狀態。"""
