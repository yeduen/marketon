from django.db import models
from django.db.models import Case, F, Q, Value, When
from django.db.models.signals import post_delete

from apps.settlements.rules import today
from apps.stories.models import delete_photo_file


class EventQuerySet(models.QuerySet):
    def visible_to(self, user):
        """시작하는 날부터 누구나 봄. 시작하기 전에는 관리자만"""
        return self if user.is_staff else self.filter(starts_on__lte=today())

    def ended_last(self):
        ended = Case(When(ends_on__lt=today(), then=Value(1)), default=Value(0))
        return self.order_by(ended, '-starts_on', '-id')


class Event(models.Model):
    """관리자가 기간을 정해 올리는 할인이나 행사 소식"""
    title = models.CharField(max_length=60)
    starts_on = models.DateField()
    # 끝나는 날까지 진행함. 정하지 않았으면 null
    ends_on = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = EventQuerySet.as_manager()

    class Meta:
        constraints = [models.CheckConstraint(
            condition=Q(ends_on=None) | Q(ends_on__gte=F('starts_on')), name='event_ends_after_it_starts')]

    @property
    def status(self):
        day = today()
        if day < self.starts_on:
            return 'upcoming'
        return 'ended' if self.ends_on and self.ends_on < day else 'ongoing'


class EventBlock(models.Model):
    """이벤트 내용의 한 칸. 글이나 사진 하나이며 order 순서대로 보여줌"""
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='body')
    text = models.TextField(blank=True)
    image = models.ImageField(upload_to='events/%Y/%m/', blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']


post_delete.connect(delete_photo_file, sender=EventBlock)
