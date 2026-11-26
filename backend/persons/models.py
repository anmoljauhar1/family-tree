from django.db import models, transaction
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.utils import timezone

class Person(models.Model):
    GENDER_CHOICES = (
        ('M', 'Male'),
        ('F', 'Female'),
        ('O', 'Other'),
    )
    BLOOD_GROUP_CHOICES = (
        ('A+', 'A+'), ('A-', 'A-'),
        ('B+', 'B+'), ('B-', 'B-'),
        ('AB+', 'AB+'), ('AB-', 'AB-'),
        ('O+', 'O+'), ('O-', 'O-'),
        ('Unknown', 'Unknown'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='persons')
    name = models.CharField(max_length=100)
    gender = models.CharField(max_length=1, choices=GENDER_CHOICES)
    date_of_birth = models.DateField(null=True, blank=True)
    birth_place = models.CharField(max_length=200, blank=True)
    blood_group = models.CharField(max_length=10, choices=BLOOD_GROUP_CHOICES, default='Unknown')
    dna_info = models.TextField(blank=True)
    photo = models.ImageField(upload_to='person_photos/', null=True, blank=True)
    is_alive = models.BooleanField(default=True)
    death_date = models.DateField(null=True, blank=True)
    death_place = models.CharField(max_length=200, blank=True)

    # Relationships
    father = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True,
                               related_name='children_as_father')
    mother = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True,
                               related_name='children_as_mother')
    spouse = models.OneToOneField('self', on_delete=models.SET_NULL, null=True, blank=True,
                                  related_name='spouse_of')
    marriage_date = models.DateField(null=True, blank=True)
    marriage_place = models.CharField(max_length=200, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def clean(self):
        family = Person.objects.filter(user_id=self.user_id)
        for field in ('father', 'mother', 'spouse'):
            related_id = getattr(self, f'{field}_id')
            if related_id is not None and not family.filter(pk=related_id).exists():
                raise ValidationError({field: f"{field.capitalize()} must belong to the same user."})
        
        if self.pk:
            parents = {
                pk: (father, mother) for pk, father, mother in
                family.values_list('pk', 'father_id', 'mother_id')
            }
            for field in ('father', 'mother'):
                pending = [getattr(self, f'{field}_id')]
                visited = {None}
                while pending:
                    parent_id = pending.pop()
                    if parent_id == self.pk:
                        raise ValidationError({field: "This parent would create an ancestry cycle."})
                    if parent_id not in visited:
                        visited.add(parent_id)
                        pending.extend(parents.get(parent_id, ()))

        if self.spouse_id is not None:
            if self.spouse_id == self.pk:
                raise ValidationError({'spouse': "A person cannot be their own spouse."})
            partner_id = family.filter(pk=self.spouse_id).values_list('spouse_id', flat=True).first()
            incoming = Person.objects.filter(spouse_id=self.spouse_id).exclude(pk=self.pk)
            occupied = partner_id not in (None, self.pk) or incoming.exists()
            if occupied:
                raise ValidationError({'spouse': "This person already has a spouse."})

        # Death date validation - only required if person is deceased
        if not self.is_alive and not self.death_date:
            raise ValidationError({'death_date': 'Enter a death date for this person.'})
        
        # Clear death info if alive
        if self.is_alive:
            self.death_date = None
            self.death_place = ""

    @transaction.atomic
    def save(self, *args, **kwargs):
        # Serialize relationship changes within a single family.
        User.objects.select_for_update().get(pk=self.user_id)
        self.full_clean()
        update_fields = kwargs.get('update_fields')
        if update_fields is not None and 'is_alive' in update_fields and self.is_alive:
            kwargs['update_fields'] = set(update_fields) | {'death_date', 'death_place'}

        sync_spouse = update_fields is None or bool({'spouse', 'spouse_id'} & set(update_fields))
        old_spouse_id = Person.objects.filter(pk=self.pk).values_list('spouse_id', flat=True).first()
        super().save(*args, **kwargs)

        if not sync_spouse:
            return
        if old_spouse_id and old_spouse_id != self.spouse_id:
            Person.objects.filter(pk=old_spouse_id, spouse_id=self.pk).update(spouse=None)
        if self.spouse_id:
            Person.objects.filter(pk=self.spouse_id).update(spouse_id=self.pk)

    def __str__(self):
        return self.name

    @property
    def photo_url(self):
        if self.photo:
            return self.photo.url
        return None

    def get_children(self):
        from django.db.models import Q
        return Person.objects.filter(Q(father=self) | Q(mother=self)).distinct()

    def get_age(self):
        if not self.date_of_birth:
            return None
        today = timezone.now().date()
        end = self.death_date if not self.is_alive and self.death_date else today
        return end.year - self.date_of_birth.year - (
            (end.month, end.day) < (self.date_of_birth.month, self.date_of_birth.day)
        )