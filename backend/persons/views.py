from rest_framework import viewsets, generics, status, serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth.models import User
from django.db.models import Count, Q
from .models import Person, Marriage
from .serializers import PersonSerializer, RegisterSerializer, UserSerializer
from .permissions import IsOwner

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer
    
    def create(self, request, *args, **kwargs):
        try:
            response = super().create(request, *args, **kwargs)
            return Response(
                {'message': 'Registration successful. Please login.'},
                status=status.HTTP_201_CREATED
            )
        except serializers.ValidationError as e:
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)

class MeView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

class PersonViewSet(viewsets.ModelViewSet):
    serializer_class = PersonSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    pagination_class = None

    def get_queryset(self):
        return Person.objects.filter(user=self.request.user).select_related(
            'father', 'mother'
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def create(self, request, *args, **kwargs):
        try:
            return super().create(request, *args, **kwargs)
        except serializers.ValidationError as e:
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    def update(self, request, *args, **kwargs):
        try:
            return super().update(request, *args, **kwargs)
        except serializers.ValidationError as e:
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'])
    def dashboard_stats(self, request):
        user = request.user
        persons = Person.objects.filter(user=user)

        total = persons.count()
        male_count = persons.filter(gender='M').count()
        female_count = persons.filter(gender='F').count()
        other_count = persons.filter(gender='O').count()

        blood_groups = persons.values('blood_group').annotate(count=Count('id'))

        oldest = persons.filter(date_of_birth__isnull=False).order_by('date_of_birth').first()
        youngest = persons.filter(date_of_birth__isnull=False).order_by('-date_of_birth').first()

        # Optimized generation depth
        depth_cache = {}
        def get_depth(person):
            if not person:
                return 0
            if person.id in depth_cache:
                return depth_cache[person.id]
            father_depth = get_depth(person.father)
            mother_depth = get_depth(person.mother)
            depth = 1 + max(father_depth, mother_depth)
            depth_cache[person.id] = depth
            return depth

        max_depth = 0
        for p in persons:
            depth = get_depth(p)
            if depth > max_depth:
                max_depth = depth

        stats = {
            'total_members': total,
            'male_count': male_count,
            'female_count': female_count,
            'other_count': other_count,
            'generations': max_depth,
            'oldest_person': {
                'id': oldest.id if oldest else None,
                'name': oldest.name if oldest else None,
                'age': oldest.get_age() if oldest else None,
            },
            'youngest_person': {
                'id': youngest.id if youngest else None,
                'name': youngest.name if youngest else None,
                'age': youngest.get_age() if youngest else None,
            },
            'blood_group_distribution': list(blood_groups),
        }
        return Response(stats)

    @action(detail=False, methods=['delete'])
    def delete_account(self, request):
        try:
            user = request.user
            username = user.username
            user.delete()
            return Response(
                {'message': f'Account {username} deleted successfully'},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )

    @action(detail=True, methods=['post'])
    def add_spouse(self, request, pk=None):
        """Add a marriage/spouse relationship"""
        person = self.get_object()
        spouse_id = request.data.get('spouse_id')
        marriage_date = request.data.get('marriage_date')
        marriage_place = request.data.get('marriage_place', '')
        
        if not spouse_id:
            return Response({'error': 'spouse_id is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            spouse = Person.objects.get(id=spouse_id, user=request.user)
        except Person.DoesNotExist:
            return Response({'error': 'Spouse not found'}, status=status.HTTP_404_NOT_FOUND)
        
        if person.id == spouse.id:
            return Response({'error': 'Cannot marry yourself'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Create marriage (avoid duplicates by ensuring person1.id < person2.id)
        if person.id < spouse.id:
            marriage, created = Marriage.objects.get_or_create(
                person1=person,
                person2=spouse,
                defaults={'marriage_date': marriage_date, 'marriage_place': marriage_place}
            )
        else:
            marriage, created = Marriage.objects.get_or_create(
                person1=spouse,
                person2=person,
                defaults={'marriage_date': marriage_date, 'marriage_place': marriage_place}
            )
        
        if created:
            return Response({'message': 'Marriage added successfully', 'marriage_id': marriage.id}, 
                          status=status.HTTP_201_CREATED)
        else:
            return Response({'message': 'Marriage already exists', 'marriage_id': marriage.id}, 
                          status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def remove_spouse(self, request, pk=None):
        """Remove a marriage relationship"""
        person = self.get_object()
        marriage_id = request.data.get('marriage_id')
        
        if not marriage_id:
            return Response({'error': 'marriage_id is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            marriage = Marriage.objects.get(id=marriage_id)
            if marriage.person1 != person and marriage.person2 != person:
                return Response({'error': 'Not authorized'}, status=status.HTTP_403_FORBIDDEN)
            marriage.delete()
            return Response({'message': 'Marriage removed successfully'}, status=status.HTTP_200_OK)
        except Marriage.DoesNotExist:
            return Response({'error': 'Marriage not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=True, methods=['post'])
    def divorce(self, request, pk=None):
        """Mark a marriage as divorced"""
        person = self.get_object()
        marriage_id = request.data.get('marriage_id')
        divorce_date = request.data.get('divorce_date')
        
        if not marriage_id:
            return Response({'error': 'marriage_id is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            marriage = Marriage.objects.get(id=marriage_id)
            if marriage.person1 != person and marriage.person2 != person:
                return Response({'error': 'Not authorized'}, status=status.HTTP_403_FORBIDDEN)
            marriage.divorce_date = divorce_date
            marriage.save()
            return Response({'message': 'Divorce recorded successfully'}, status=status.HTTP_200_OK)
        except Marriage.DoesNotExist:
            return Response({'error': 'Marriage not found'}, status=status.HTTP_404_NOT_FOUND)