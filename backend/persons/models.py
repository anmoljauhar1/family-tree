from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.utils import timezone

class Marriage(models.Model):
    """Model to track marriages between two people"""
    person1 = models.ForeignKey('Person', on_delete=models.CASCADE, related_name='marriages_as_person1')
    person2 = models.ForeignKey('Person', on_delete=models.CASCADE, related_name='marriages_as_person2')
    marriage_date = models.DateField(null=True, blank=True)
    marriage_place = models.CharField(max_length=200, blank=True)
    divorce_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('person1', 'person2')
        verbose_name_plural = 'Marriages'

    def __str__(self):
        return f"{self.person1.name} & {self.person2.name}"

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

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def clean(self):
        # Ownership validation - ensure all family members belong to same user
        for field in ['father', 'mother']:
            related = getattr(self, field)
            if related and related.user != self.user:
                raise ValidationError({field: f"{field.capitalize()} must belong to the same user."})
        
        # Self-reference validation
        if self.father == self or self.mother == self:
            raise ValidationError("A person cannot be their own parent.")
        
        # Death date validation - only required if person is deceased
        if not self.is_alive and not self.death_date:
            raise ValidationError("Death date is required if person is deceased.")
        
        # Clear death info if alive
        if self.is_alive:
            self.death_date = None
            self.death_place = ""

    def save(self, *args, **kwargs):
        self.full_clean()
        try:
            super().save(*args, **kwargs)
        except Exception as e:
            raise ValidationError(f"Error saving person: {str(e)}")
                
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

    def get_spouses(self):
        """Get all spouses (current and past) through Marriage model"""
        marriages = Marriage.objects.filter(
            models.Q(person1=self) | models.Q(person2=self)
        )
        spouses = set()
        for marriage in marriages:
            if marriage.person1 == self:
                spouses.add(marriage.person2)
            else:
                spouses.add(marriage.person1)
        return list(spouses)

    def get_age(self):
        if not self.date_of_birth:
            return None
        today = timezone.now().date()
        end = self.death_date if not self.is_alive and self.death_date else today
        return end.year - self.date_of_birth.year - (
            (end.month, end.day) < (self.date_of_birth.month, self.date_of_birth.day)
        )