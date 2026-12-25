"""Checks on what the API receives. The server owns the rules; the screens only show them."""
from datetime import timedelta

from django import forms
from django.db import transaction
from django.utils import timezone

from config.http import as_text

from .models import Lap, Run, Strategy
from .units import clock

LONGEST_M = 1_000_000
LONGEST_S = 7 * 24 * 60 * 60
MOST_LAPS = 500


class StrategyForm(forms.ModelForm):
    class Meta:
        model = Strategy
        fields = ["name", "description"]

    def __init__(self, data, *, instance):
        super().__init__(as_text(data, "name", "description"), instance=instance)

    def clean_name(self):
        name = self.cleaned_data["name"]
        others = self.instance.user.strategies.filter(name__iexact=name).exclude(pk=self.instance.pk)
        if others.exists():
            raise forms.ValidationError("You already have a strategy with that name.")
        return name


class LapsField(forms.Field):
    """A list of whole seconds, one for each lap, in the order they were run."""

    def to_python(self, value):
        if value in self.empty_values:
            return []
        # True counts as 1 in Python, so ask for the exact type
        if not isinstance(value, list) or any(type(lap) is not int or lap < 1 for lap in value):
            raise forms.ValidationError("Every lap needs a time above 0, in whole seconds.")
        if len(value) > MOST_LAPS:
            raise forms.ValidationError(f"A run can have {MOST_LAPS} laps at most.")
        return value


class RunForm(forms.Form):
    """A run together with its laps, which are saved or refused as one."""

    date = forms.DateField(input_formats=["%Y-%m-%d"])
    strategy = forms.ModelChoiceField(
        Strategy.objects.none(),
        required=False,
        error_messages={"invalid_choice": "That strategy does not exist."},
    )
    distance_m = forms.IntegerField(min_value=1, max_value=LONGEST_M)
    duration_s = forms.IntegerField(min_value=1, max_value=LONGEST_S)
    note = forms.CharField(required=False, max_length=2000)
    laps = LapsField(required=False)

    def __init__(self, data, *, instance):
        plain = as_text(data, "date", "strategy", "distance_m", "duration_s", "note")
        super().__init__({**plain, "laps": data.get("laps")})
        self.instance = instance
        self.fields["strategy"].queryset = instance.user.strategies.all()

    def clean_date(self):
        date = self.cleaned_data["date"]
        # Tomorrow here can be today already where the runner is
        if date > timezone.now().date() + timedelta(days=1):
            raise forms.ValidationError("That day is in the future.")
        return date

    def clean(self):
        data = super().clean()
        whole, laps = data.get("duration_s"), sum(data.get("laps") or [])
        if whole and laps > whole:
            self.add_error("laps", f"The laps come to {clock(laps)}, more than the {clock(whole)} of the run.")
        return data

    @transaction.atomic
    def save(self):
        run = self.instance
        run.run_date = self.cleaned_data["date"]
        for name in ("strategy", "distance_m", "duration_s", "note"):
            setattr(run, name, self.cleaned_data[name])
        run.save()
        run.laps.all().delete()
        Lap.objects.bulk_create(
            Lap(run=run, position=position, duration_s=lap) for position, lap in enumerate(self.cleaned_data["laps"], 1)
        )
        return run


class FilterForm(forms.Form):
    """?strategy=3&month=2026-12, both optional. strategy=none finds runs without one."""

    strategy = forms.RegexField(r"^(none|\d{1,18})$", required=False)
    month = forms.DateField(input_formats=["%Y-%m"], required=False)

    def apply(self, runs):
        strategy, month = self.cleaned_data["strategy"], self.cleaned_data["month"]
        if strategy:
            runs = runs.filter(strategy=None if strategy == "none" else int(strategy))
        if month:
            runs = runs.filter(run_date__year=month.year, run_date__month=month.month)
        return runs
