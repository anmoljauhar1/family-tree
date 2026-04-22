from rest_framework import viewsets, generics, status, serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth.models import User
from django.db.models import Count
from .models import Person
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
            'father', 'mother', 'spouse'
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