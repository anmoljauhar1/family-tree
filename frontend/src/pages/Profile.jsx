import { useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import Navbar from '../components/layout/Navbar';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await updateUser({ name: name.trim(), email: email.trim() });
      setMessage({ text: 'Profile updated.' });
    } catch (error) {
      const details = error.response?.data;
      const text = details?.name?.[0] || details?.email?.[0] || 'Could not save your profile.';
      setMessage({ error: true, text });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-gray-50 dark:bg-gray-900">
      <Navbar />
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="card max-w-3xl mx-auto p-6 sm:p-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">Edit Profile</h1>
          {message && (
            <p role={message.error ? 'alert' : 'status'} className="mb-5">{message.text}</p>
          )}
          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block">
              <span className="block mb-2">Full Name</span>
              <input className="input-field" autoComplete="name" value={name} maxLength={150}
                onChange={event => setName(event.target.value)} />
            </label>
            <label className="block">
              <span className="block mb-2">Email Address</span>
              <input className="input-field" type="email" autoComplete="email" value={email}
                onChange={event => setEmail(event.target.value)} />
            </label>
            <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
