from rest_framework.routers import SimpleRouter

from .views import QuestionViewSet

app_name = 'questions'

router = SimpleRouter()
router.register('', QuestionViewSet, basename='question')
urlpatterns = router.urls
