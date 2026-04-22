from django.db import models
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
        # Ownership validation - ensure all family members belong to same user
        for field in ['father', 'mother', 'spouse']:
            related = getattr(self, field)
            if related and related.user != self.user:
                raise ValidationError({field: f"{field.capitalize()} must belong to the same user."})
        
        # Self-reference validation
        if self.father == self or self.mother == self:
            raise ValidationError("A person cannot be their own parent.")
        if self.spouse == self:
            raise ValidationError("A person cannot be their own spouse.")
        
        # Death date validation - only required if person is deceased
        if not self.is_alive and not self.death_date:
            raise ValidationError("Death date is required if person is deceased.")
        
        # Clear death info if alive
        if self.is_alive:
            self.death_date = None
            self.death_place = ""

    def save(self, *args, **kwargs):
        self.full_clean()
        is_new = self.pk is None
        old_spouse_id = None if is_new else Person.objects.filter(pk=self.pk).values_list('spouse_id', flat=True).first()
        
        try:
            super().save(*args, **kwargs)
        except Exception as e:
            raise ValidationError(f"Error saving person: {str(e)}")
        
        # Handle bidirectional spouse relationship
        if self.spouse_id != old_spouse_id:
            # Remove old spouse link if changed
            if old_spouse_id:
                try:
                    old_spouse = Person.objects.get(pk=old_spouse_id)
                    if old_spouse.spouse_id == self.pk:
                        old_spouse.spouse = None
                        old_spouse.save(update_fields=['spouse'])
                except Person.DoesNotExist:
                    pass
            
            # Create new spouse link if spouse exists
            if self.spouse_id:
                try:
                    spouse = Person.objects.get(pk=self.spouse_id)
                    if spouse.spouse_id != self.pk:
                        spouse.spouse = self
                        spouse.save(update_fields=['spouse'])
                except Person.DoesNotExist:
                    pass
                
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