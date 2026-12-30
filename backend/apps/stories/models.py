from django.conf import settings
from django.db import models, transaction
from django.db.models import Q
from django.db.models.signals import post_delete
from django.dispatch import receiver


class StoryQuerySet(models.QuerySet):
    def public(self):
        """지금 팔고 있는 판매자와 관리자의 이야기만. 판매자 소개가 보이는 사람과 같음"""
        return self.filter(Q(seller__is_seller=True) | Q(seller__is_staff=True), seller__is_active=True)


class Story(models.Model):
    """농부스토리: 판매자가 쓴 농장 이야기"""
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='stories')
    title = models.CharField(max_length=60)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = StoryQuerySet.as_manager()

    class Meta:
        ordering = ['-id']


class StoryBlock(models.Model):
    """이야기의 한 칸. 글이나 사진 하나이며 order 순서대로 보여줌"""
    story = models.ForeignKey(Story, on_delete=models.CASCADE, related_name='body')
    text = models.TextField(blank=True)
    image = models.ImageField(upload_to='stories/%Y/%m/', blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']


@receiver(post_delete, sender=StoryBlock)
def delete_photo_file(instance, **kwargs):
    """사진을 빼거나 이야기를 지우거나 탈퇴할 때 사진 파일까지 지움"""
    if instance.image:
        storage, name = instance.image.storage, instance.image.name
        transaction.on_commit(lambda: storage.delete(name), robust=True)
