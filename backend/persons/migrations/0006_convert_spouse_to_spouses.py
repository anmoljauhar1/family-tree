# Generated migration to convert spouse OneToOneField to spouses ManyToManyField

from django.db import migrations, models


def migrate_spouse_data(apps, schema_editor):
    """Migrate data from OneToOneField spouse to ManyToManyField spouses"""
    Person = apps.get_model('persons', 'Person')

    for person in Person.objects.filter(spouse__isnull=False):
        spouse = person.spouse
        if spouse:
            # Add to ManyToMany relationship (avoiding duplicates)
            person.spouses.add(spouse)


def reverse_migrate(apps, schema_editor):
    """Reverse migration - convert back to OneToOne if needed"""
    Person = apps.get_model('persons', 'Person')

    for person in Person.objects.all():
        # This is irreversible as ManyToMany can't go back to OneToOne cleanly
        # Just clear the ManyToMany
        person.spouses.clear()


class Migration(migrations.Migration):

    dependencies = [
        ('persons', '0005_alter_person_spouse'),
    ]

    operations = [
        # Step 1: Create the new spouses ManyToManyField
        migrations.AddField(
            model_name='person',
            name='spouses',
            field=models.ManyToManyField(blank=True, related_name='married_to', to='persons.person'),
        ),
        # Step 2: Run Python code to migrate data from spouse to spouses
        migrations.RunPython(migrate_spouse_data, reverse_migrate),
        # Step 3: Remove the old spouse OneToOneField
        migrations.RemoveField(
            model_name='person',
            name='spouse',
        ),
    ]
