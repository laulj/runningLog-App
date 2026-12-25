"""Strategies, runs with their laps, totals, and the CSV copy.

Distances are whole metres and times are whole seconds. Every query starts from
`request.user`, so nobody can reach what belongs to someone else.
"""
import csv

from django.db.models import Count, Sum
from django.http import HttpResponse, JsonResponse

from config.http import NotFound, api, invalid, read_json

from .forms import FilterForm, RunForm, StrategyForm
from .models import Run, Strategy
from .units import clock, kilometres, pace


def own(owned, pk):
    found = owned.filter(pk=pk).first()
    if found is None:
        raise NotFound
    return found


def strategy_json(strategy):
    return {"id": strategy.id, "name": strategy.name, "description": strategy.description}


def run_json(run):
    return {
        "id": run.id,
        "date": run.run_date.isoformat(),
        "strategy": run.strategy_id,
        "distance_m": run.distance_m,
        "duration_s": run.duration_s,
        "pace_s": run.pace,
        "laps": [lap.duration_s for lap in run.laps.all()],
        "note": run.note,
    }


def saved(form, to_json, status):
    if not form.is_valid():
        return invalid(form)
    return JsonResponse(to_json(form.save()), status=status)


@api("GET", "POST")
def strategies(request):
    if request.method == "POST":
        form = StrategyForm(read_json(request), instance=Strategy(user=request.user))
        return saved(form, strategy_json, 201)
    return JsonResponse({"strategies": [strategy_json(one) for one in request.user.strategies.all()]})


@api("PUT", "DELETE")
def strategy(request, pk):
    found = own(request.user.strategies, pk)
    if request.method == "DELETE":
        found.delete()
        return HttpResponse(status=204)
    return saved(StrategyForm(read_json(request), instance=found), strategy_json, 200)


@api("GET", "POST")
def runs(request):
    if request.method == "POST":
        return saved(RunForm(read_json(request), instance=Run(user=request.user)), run_json, 201)
    chosen = FilterForm(request.GET)
    if not chosen.is_valid():
        return invalid(chosen)
    found = chosen.apply(request.user.runs.prefetch_related("laps"))
    return JsonResponse({"runs": [run_json(run) for run in found]})


@api("GET", "PUT", "DELETE")
def run(request, pk):
    found = own(request.user.runs, pk)
    if request.method == "DELETE":
        found.delete()
        return HttpResponse(status=204)
    if request.method == "PUT":
        return saved(RunForm(read_json(request), instance=found), run_json, 200)
    return JsonResponse(run_json(found))


@api("GET")
def summary(request):
    chosen = FilterForm(request.GET)
    if not chosen.is_valid():
        return invalid(chosen)
    found = chosen.apply(request.user.runs.prefetch_related("laps"))
    total = found.aggregate(runs=Count("id"), distance_m=Sum("distance_m"), duration_s=Sum("duration_s"))
    longest = found.order_by("-distance_m", "-run_date", "-id").first()
    fastest = found.filter(distance_m=5000).order_by("duration_s", "-run_date", "-id").first()
    return JsonResponse(
        {
            "runs": total["runs"],
            "distance_m": total["distance_m"] or 0,
            "duration_s": total["duration_s"] or 0,
            "pace_s": pace(total["distance_m"], total["duration_s"]) if total["runs"] else None,
            "longest": longest and run_json(longest),
            "fastest_5k": fastest and run_json(fastest),
        }
    )


@api("GET")
def export(request):
    """Every run as a table that a spreadsheet opens."""
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="runs.csv"'
    response.write("\ufeff")  # tells Excel that the text is UTF-8
    table = csv.writer(response)
    table.writerow(["date", "strategy", "distance_km", "time", "pace_per_km", "laps", "note"])
    for run in request.user.runs.select_related("strategy").prefetch_related("laps"):
        table.writerow(
            [
                run.run_date.isoformat(),
                run.strategy.name if run.strategy else "",
                kilometres(run.distance_m),
                clock(run.duration_s),
                clock(run.pace),
                " ".join(clock(lap.duration_s) for lap in run.laps.all()),
                run.note,
            ]
        )
    return response
