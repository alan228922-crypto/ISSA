import time
from django.http import JsonResponse


_requests = {}


class FreeLimitsMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path == "/free/analyze/" and request.method == "POST":
            now = time.monotonic()
            address = request.META.get("REMOTE_ADDR", "unknown")
            window = _requests.setdefault(address, [])
            window[:] = [timestamp for timestamp in window if now - timestamp < 60]
            if len(window) >= 30:
                return JsonResponse({"ok": False, "error": {"code": "RATE_LIMITED", "message": "分析请求过于频繁，请稍后再试。"}}, status=429)
            window.append(now)
        return self.get_response(request)
