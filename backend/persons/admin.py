from django.contrib import admin
from .models import Person, Marriage

class PersonAdmin(admin.ModelAdmin):
    list_display = ('name', 'gender', 'date_of_birth', 'is_alive', 'user')
    list_filter = ('gender', 'is_alive', 'user', 'created_at')
    search_fields = ('name', 'user__username')
    readonly_fields = ('created_at', 'updated_at')

class MarriageAdmin(admin.ModelAdmin):
    list_display = ('get_display', 'marriage_date', 'divorce_date', 'get_user')
    list_filter = ('marriage_date', 'divorce_date', 'created_at')
    search_fields = ('person1__name', 'person2__name')
    readonly_fields = ('created_at', 'updated_at')

    def get_display(self, obj):
        return f"{obj.person1.name} & {obj.person2.name}"
    get_display.short_description = 'Marriage'

    def get_user(self, obj):
        return obj.person1.user
    get_user.short_description = 'User'

admin.site.register(Person, PersonAdmin)
admin.site.register(Marriage, MarriageAdmin)
