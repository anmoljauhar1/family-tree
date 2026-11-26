from datetime import timedelta
from io import BytesIO
from tempfile import TemporaryDirectory

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from .models import Person


class FamilyTreeAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(username='family', password='test-password')
        cls.other_user = User.objects.create_user(username='other')

    def setUp(self):
        self.client.force_authenticate(self.user)

    def person(self, name, **fields):
        return Person.objects.create(user=self.user, name=name, gender='M', **fields)

    def edit(self, person, data, format='json'):
        return self.client.patch(f'/api/persons/{person.pk}/', data, format=format)

    def test_multipart_can_clear_relationships_and_dates_without_removing_photo(self):
        parent = self.person('Parent')
        image = BytesIO()
        Image.new('RGB', (2, 2)).save(image, format='PNG')
        photo = SimpleUploadedFile('person.png', image.getvalue(), content_type='image/png')

        with TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            response = self.client.post('/api/persons/', {
                'name': 'Child', 'gender': 'F', 'is_alive': 'true',
                'father': parent.pk, 'date_of_birth': '2010-01-01', 'photo': photo,
            }, format='multipart')
            self.assertEqual(response.status_code, 201, response.data)
            original_url = response.data['photo_url']
            self.assertEqual(original_url, 'http://testserver/media/person_photos/person.png')

            child = Person.objects.get(pk=response.data['id'])
            response = self.edit(child, {'father': '', 'date_of_birth': '', 'name': 'New Name'}, 'multipart')
            self.assertEqual(response.status_code, 200, response.data)
            self.assertIsNone(response.data['father'])
            self.assertIsNone(response.data['date_of_birth'])
            self.assertEqual(response.data['photo_url'], original_url)
            self.assertTrue(response.data['is_alive'])

    def test_parent_cycle_is_rejected_and_legacy_cycle_does_not_break_stats(self):
        root = self.person('Root')
        child = self.person('Child', father=root)
        grandchild = self.person('Grandchild', father=child)
        response = self.edit(root, {'father': grandchild.pk})
        self.assertEqual(response.status_code, 400)
        self.assertIn('father', response.data)
        stats = '/api/persons/dashboard_stats/'
        self.assertEqual(self.client.get(stats).data['generations'], 3)

        Person.objects.filter(pk=root.pk).update(father_id=grandchild.pk)
        independent = self.person('Independent')
        self.person('Independent child', father=independent)
        response = self.client.get(stats)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['generations'], 2)

    def test_spouse_changes_are_reciprocal_and_occupied_spouse_is_rejected(self):
        first = self.person('First')
        second = self.person('Second')
        third = self.person('Third')
        self.assertEqual(self.edit(first, {'spouse': second.pk}).status_code, 200)
        second.refresh_from_db()
        self.assertEqual(second.spouse_id, first.pk)

        response = self.edit(third, {'spouse': second.pk})
        self.assertEqual(response.status_code, 400)
        self.assertIn('spouse', response.data)
        first.refresh_from_db()
        self.assertEqual(first.spouse_id, second.pk)

        self.assertEqual(self.edit(second, {'spouse': ''}, 'multipart').status_code, 200)
        first.refresh_from_db()
        self.assertIsNone(first.spouse_id)

    def test_inline_spouse_is_saved_with_member_and_rolled_back_on_validation_error(self):
        payload = {
            'name': 'Parent', 'gender': 'M', 'new_spouse_name': 'Partner',
            'new_spouse_gender': 'F', 'is_alive': 'false',
        }
        response = self.client.post('/api/persons/', payload, format='multipart')
        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn('death_date', response.data)
        self.assertFalse(Person.objects.exists())

        response = self.client.post('/api/persons/', {
            **payload, 'is_alive': 'true',
        }, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        spouse = Person.objects.get(pk=response.data['spouse'])
        self.assertEqual(spouse.spouse_id, response.data['id'])

    def test_relationships_are_scoped_to_the_signed_in_user(self):
        person = self.person('Owned')
        other = Person.objects.create(user=self.other_user, name='Other', gender='M')
        self.assertEqual(self.edit(person, {'father': other.pk}).status_code, 400)
        self.assertEqual(self.edit(other, {'name': 'Changed'}).status_code, 404)

    def test_profile_changes_persist(self):
        response = self.client.patch('/api/auth/me/', {
            'name': 'Tree Owner', 'email': 'owner@example.com', 'username': 'ignored',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, 'Tree Owner')
        self.assertEqual(self.user.email, 'owner@example.com')
        self.assertEqual(self.user.username, 'family')

    def test_expired_access_can_be_refreshed_and_rotated(self):
        self.client.force_authenticate(user=None)
        login = self.client.post('/api/token/', {
            'username': 'family', 'password': 'test-password',
        }, format='json')
        self.assertEqual(login.status_code, 200, login.data)
        expired = AccessToken(login.data['access'])
        expired.set_exp(lifetime=timedelta(seconds=-1))
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {expired}')
        self.assertEqual(self.client.get('/api/persons/').status_code, 401)

        refreshed = self.client.post('/api/token/refresh/', {
            'refresh': login.data['refresh'],
        }, format='json')
        self.assertEqual(refreshed.status_code, 200, refreshed.data)
        self.assertNotEqual(refreshed.data['refresh'], login.data['refresh'])
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access']}")
        response = self.client.post('/api/persons/', {'name': 'Member', 'gender': 'O'}, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(response.data['is_alive'])

    def test_deleting_member_preserves_their_relatives(self):
        spouse = self.person('Spouse')
        parent = self.person('Parent', spouse=spouse)
        child = self.person('Child', father=parent)
        response = self.client.delete(f'/api/persons/{parent.pk}/')
        self.assertEqual(response.status_code, 204)
        child.refresh_from_db()
        spouse.refresh_from_db()
        self.assertIsNone(child.father_id)
        self.assertIsNone(spouse.spouse_id)
