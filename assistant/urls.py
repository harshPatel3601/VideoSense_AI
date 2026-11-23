from django.urls import path
from assistant import views

app_name = 'assistant'

urlpatterns = [
    path('', views.index, name='index'),
    path('healthz', views.healthz, name='healthz'),
    path('healthz/', views.healthz, name='healthz_slash'),
    path('meeting/<uuid:pk>/', views.index, name='meeting_detail'),
    path('api/process/', views.api_process, name='api_process'),
    path('api/status/<uuid:pk>/', views.api_status, name='api_status'),
    path('api/chat/<uuid:pk>/', views.api_chat, name='api_chat'),
    path('api/history/', views.api_history, name='api_history'),
]
