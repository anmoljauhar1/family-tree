from rest_framework import serializers
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError as ModelValidationError
from django.db import transaction
from .models import Person


class FamilyMemberField(serializers.PrimaryKeyRelatedField):
    def get_queryset(self):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Person.objects.filter(user=request.user)
        return Person.objects.none()


class UserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='first_name', max_length=150, allow_blank=True, required=False)

    class Meta:
        model = User
        fields = ('id', 'username', 'name', 'email')
        read_only_fields = ('id', 'username')

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    password2 = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'password2')

    def validate(self, data):
        if data['password'] != data['password2']:
            raise serializers.ValidationError({"password": "Passwords must match."})
        return data

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password']
        )

class PersonSerializer(serializers.ModelSerializer):
    father_name = serializers.ReadOnlyField(source='father.name')
    mother_name = serializers.ReadOnlyField(source='mother.name')
    spouse_name = serializers.ReadOnlyField(source='spouse.name')
    age = serializers.SerializerMethodField()
    is_alive = serializers.BooleanField(default=True)

    father = FamilyMemberField(required=False, allow_null=True)
    mother = FamilyMemberField(required=False, allow_null=True)
    spouse = FamilyMemberField(required=False, allow_null=True)

    photo_url = serializers.ImageField(source='photo', read_only=True)
    new_spouse_name = serializers.CharField(max_length=100, required=False, write_only=True)
    new_spouse_gender = serializers.ChoiceField(choices=Person.GENDER_CHOICES, required=False, write_only=True)

    def get_age(self, obj):
        return obj.get_age()

    def to_internal_value(self, data):
        data = data.copy()
        for field in ('date_of_birth', 'death_date', 'marriage_date', 'father', 'mother', 'spouse'):
            if field in data and data[field] == '':
                data[field] = None
        return super().to_internal_value(data)

    class Meta:
        model = Person
        fields = [
            'id', 'user', 'name', 'gender', 'date_of_birth', 'birth_place',
            'blood_group', 'dna_info', 'photo', 'photo_url', 'is_alive',
            'death_date', 'death_place', 'father', 'father_name',
            'mother', 'mother_name', 'spouse', 'spouse_name',
            'marriage_date', 'marriage_place', 'age', 'created_at', 'updated_at',
            'new_spouse_name', 'new_spouse_gender'
        ]
        read_only_fields = ['user', 'photo_url']

    def validate(self, data):
        name = data.get('new_spouse_name')
        gender = data.get('new_spouse_gender')
        if name and not gender:
            raise serializers.ValidationError({'new_spouse_gender': 'Select a gender for the new spouse.'})
        if gender and not name:
            raise serializers.ValidationError({'new_spouse_name': 'Enter the new spouse?s name.'})
        if name and data.get('spouse'):
            raise serializers.ValidationError({'spouse': 'Choose an existing spouse or enter a new name.'})
        return data

    def add_new_spouse(self, validated_data, user):
        name = validated_data.pop('new_spouse_name', None)
        gender = validated_data.pop('new_spouse_gender', None)
        if name:
            validated_data['spouse'] = Person.objects.create(user=user, name=name, gender=gender)

    @transaction.atomic
    def create(self, validated_data):
        try:
            self.add_new_spouse(validated_data, validated_data['user'])
            return super().create(validated_data)
        except ModelValidationError as error:
            raise serializers.ValidationError(error.message_dict) from error

    @transaction.atomic
    def update(self, instance, validated_data):
        try:
            # Refresh after locking so concurrent edits keep omitted fields intact.
            User.objects.select_for_update().get(pk=instance.user_id)
            instance.refresh_from_db()
            self.add_new_spouse(validated_data, instance.user)
            return super().update(instance, validated_data)
        except ModelValidationError as error:
            raise serializers.ValidationError(error.message_dict) from error
