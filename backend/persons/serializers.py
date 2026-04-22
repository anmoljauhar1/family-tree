from rest_framework import serializers
from django.contrib.auth.models import User
from django.db.models import Q
from .models import Person, Marriage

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
    spouses = serializers.SerializerMethodField()
    children = serializers.SerializerMethodField()
    age = serializers.SerializerMethodField()

    def get_age(self, obj):
        return obj.get_age()

    def get_children(self, obj):
        children = obj.get_children()
        return [{'id': child.id, 'name': child.name, 'gender': child.gender} for child in children]

    def get_spouses(self, obj):
        """Get all spouses with marriage details"""
        marriages = Marriage.objects.filter(
            Q(person1=obj) | Q(person2=obj)
        )
        spouses_data = []
        for marriage in marriages:
            spouse = marriage.person2 if marriage.person1 == obj else marriage.person1
            spouses_data.append({
                'id': spouse.id,
                'name': spouse.name,
                'gender': spouse.gender,
                'marriage_id': marriage.id,
                'marriage_date': marriage.marriage_date,
                'marriage_place': marriage.marriage_place,
                'divorce_date': marriage.divorce_date,
                'is_divorced': marriage.divorce_date is not None
            })
        return spouses_data

    class Meta:
        model = Person
        fields = [
            'id', 'user', 'name', 'gender', 'date_of_birth', 'birth_place',
            'blood_group', 'dna_info', 'photo', 'photo_url', 'is_alive',
            'death_date', 'death_place', 'father', 'father_name',
            'mother', 'mother_name', 'spouses',
            'age', 'children', 'created_at', 'updated_at'
        ]
        read_only_fields = ['user', 'photo_url', 'children', 'spouses']

    def validate(self, data):
        request = self.context.get('request')
        user = request.user if request else None

        # Validate that family members belong to the same user
        for field in ['father', 'mother']:
            value = data.get(field)
            if value and user and value.user != user:
                raise serializers.ValidationError(
                    {field: f"Selected {field} does not belong to you."}
                )
        
        # Ensure person doesn't reference themselves as parent
        instance_id = self.instance.id if self.instance else None
        if data.get('father') and data.get('father').id == instance_id:
            raise serializers.ValidationError(
                {"father": "A person cannot be their own father."}
            )
        if data.get('mother') and data.get('mother').id == instance_id:
            raise serializers.ValidationError(
                {"mother": "A person cannot be their own mother."}
            )
        
        return data