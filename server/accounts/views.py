"""Registering, and signing in and out, with a session cookie that scripts can't read."""
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import UserCreationForm
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.debug import sensitive_variables

from config.http import api, as_text, invalid, problem, read_json

from . import limits
from .models import User


class RegisterForm(UserCreationForm):
    class Meta:
        model = User
        fields = ("username", "email")


def user_json(user):
    return {"username": user.username, "email": user.email}


@ensure_csrf_cookie
@api("GET", public=True)
def session(request):
    """Who is signed in. Also hands out the token that every change needs."""
    return JsonResponse({"user": user_json(request.user) if request.user.is_authenticated else None})


@api("POST", public=True)
@sensitive_variables()
def sign_in(request):
    if limits.too_many(request):
        return problem("Too many wrong tries. Wait a minute, then try again.", 429)
    data = as_text(read_json(request), "username", "password")
    user = authenticate(
        request, username=User.normalize_username(data["username"]), password=data["password"]
    )
    if user is None:
        limits.count_wrong(request)
        return problem("That username and password don't match.", 400)
    login(request, user)
    return JsonResponse({"user": user_json(user)})


@api("POST", public=True)
def sign_out(request):
    logout(request)
    return HttpResponse(status=204)


@api("POST", public=True)
@sensitive_variables()
def register(request):
    form = RegisterForm(as_text(read_json(request), "username", "email", "password1", "password2"))
    if not form.is_valid():
        return invalid(form)
    user = form.save()
    login(request, user)
    return JsonResponse({"user": user_json(user)}, status=201)
