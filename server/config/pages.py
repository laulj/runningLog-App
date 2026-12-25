"""Hands the browser the built screens, which then draw the page themselves."""
from django.conf import settings
from django.http import HttpResponse
from django.views.decorators.cache import never_cache

NOT_BUILT = (
    "The screens are not built yet. Run `npm ci && npm run build` in web/, "
    "or `npm run dev` there while working on them."
)


@never_cache
def page(request, status=200, **kwargs):
    index = settings.WEB_BUILD / "index.html"
    if not index.exists():
        return HttpResponse(NOT_BUILT, status=503, content_type="text/plain")
    return HttpResponse(index.read_bytes(), status=status)


def unknown_page(request):
    """The screens say that there is no page here; browsers and robots get the 404."""
    return page(request, status=404)
