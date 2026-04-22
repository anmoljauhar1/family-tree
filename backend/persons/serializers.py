from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Person

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email')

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

    def get_age(self, obj):
        return obj.get_age()

    class Meta:
        model = Person
        fields = [
            'id', 'user', 'name', 'gender', 'date_of_birth', 'birth_place',
            'blood_group', 'dna_info', 'photo', 'photo_url', 'is_alive',
            'death_date', 'death_place', 'father', 'father_name',
            'mother', 'mother_name', 'spouse', 'spouse_name',
            'marriage_date', 'marriage_place', 'age', 'created_at', 'updated_at'
        ]
        read_only_fields = ['user', 'photo_url']

    def validate(self, data):
        request = self.context.get('request')
        user = request.user if request else None

        # Validate that family members belong to the same user
        for field in ['father', 'mother', 'spouse']:
            value = data.get(field)
            if value and user and value.user != user:
                raise serializers.ValidationError(
                    {field: f"Selected {field} does not belong to you."}
                )
        
        # Ensure person doesn't reference themselves
        instance_id = self.instance.id if self.instance else None
        if data.get('father') and data.get('father').id == instance_id:
            raise serializers.ValidationError(
                {"father": "A person cannot be their own father."}
            )
        if data.get('mother') and data.get('mother').id == instance_id:
            raise serializers.ValidationError(
                {"mother": "A person cannot be their own mother."}
            )
        if data.get('spouse') and data.get('spouse').id == instance_id:
            raise serializers.ValidationError(
                {"spouse": "A person cannot be their own spouse."}
            )
        
        return data