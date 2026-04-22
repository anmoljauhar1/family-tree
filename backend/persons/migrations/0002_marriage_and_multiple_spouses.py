# Generated migration for Marriage model and multiple spouses

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('persons', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='Marriage',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('marriage_date', models.DateField(blank=True, null=True)),
                ('marriage_place', models.CharField(blank=True, max_length=200)),
                ('divorce_date', models.DateField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('person1', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='marriages_as_person1', to='persons.person')),
                ('person2', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='marriages_as_person2', to='persons.person')),
            ],
            options={
                'verbose_name_plural': 'Marriages',
            },
        ),
        migrations.AlterField(
            model_name='person',
            name='father',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='children_as_father', to='persons.person'),
        ),
        migrations.AlterField(
            model_name='person',
            name='mother',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='children_as_mother', to='persons.person'),
        ),
        migrations.RemoveField(
            model_name='person',
            name='spouse',
        ),
        migrations.RemoveField(
            model_name='person',
            name='marriage_date',
        ),
        migrations.RemoveField(
            model_name='person',
            name='marriage_place',
        ),
        migrations.AddConstraint(
            model_name='marriage',
            constraint=models.UniqueConstraint(fields=('person1', 'person2'), name='unique_marriage'),
        ),
    ]
