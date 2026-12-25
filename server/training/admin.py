from django.contrib import admin

from .models import Lap, Run, Strategy


class LapInline(admin.TabularInline):
    model = Lap
    extra = 0


@admin.register(Run)
class RunAdmin(admin.ModelAdmin):
    list_display = ["run_date", "user", "strategy", "distance_m", "duration_s"]
    list_select_related = ["user", "strategy"]
    inlines = [LapInline]


admin.site.register(Strategy)
