from django.shortcuts import redirect


class ForcedPasswordChangeMiddleware:
    """服務端限制強制改密使用者，避免直接輸入業務 URL 繞過安全狀態。"""
    allowed_prefixes=('/accounts/password-change/','/accounts/logout/','/accounts/login/','/static/')

    def __init__(self,get_response):
        self.get_response=get_response

    def __call__(self,request):
        user=getattr(request,'user',None)
        if user and user.is_authenticated and user.must_change_password and not request.path.startswith(self.allowed_prefixes):
            return redirect('accounts:password_change')
        return self.get_response(request)
