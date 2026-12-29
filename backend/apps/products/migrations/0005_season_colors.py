import django.core.validators
from django.db import migrations, models

# 예전 기본 색 → '제철 색' 디자인의 색. 색 위에 흰 글씨를 올려도 읽히도록 더 진함
SEASON_COLORS = {
    '#4CAF50': '#27804A',
    '#FF9800': '#CF4520',
    '#795548': '#96660F',
    '#2196F3': '#2467A6',
    '#E91E63': '#C23A56',
    '#9C27B0': '#74508F',
}


def use_season_colors(apps, schema_editor):
    """관리자가 직접 고른 색은 그대로 두고, 예전 기본 색만 바꿈"""
    Category = apps.get_model('products', 'Category')
    for old, new in SEASON_COLORS.items():
        Category.objects.filter(color__iexact=old).update(color=new)


def use_old_colors(apps, schema_editor):
    Category = apps.get_model('products', 'Category')
    for old, new in SEASON_COLORS.items():
        Category.objects.filter(color__iexact=new).update(color=old)


class Migration(migrations.Migration):

    dependencies = [
        ('products', '0004_category'),
    ]

    operations = [
        migrations.AlterField(
            model_name='category',
            name='color',
            field=models.CharField(
                default='#27804A',
                max_length=7,
                validators=[django.core.validators.RegexValidator(
                    '^#[0-9A-Fa-f]{6}\\Z', '색상은 #27804A 같은 형식이어야 합니다.')],
                verbose_name='색상',
            ),
        ),
        migrations.RunPython(use_season_colors, use_old_colors),
    ]
