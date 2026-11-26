import { useState, useEffect } from 'react';
import { createPerson, updatePerson } from '../../services/api';
import { getApiErrorMessage } from '../../services/apiErrors';
import { useDropzone } from 'react-dropzone';

/**
 * Compute all descendant IDs of a given person to prevent circular parent assignments.
 */
function getDescendantIds(personId, persons) {
  const descendants = new Set();
  const queue = [personId];
  while (queue.length > 0) {
    const current = queue.shift();
    persons.forEach(p => {
      if ((p.father === current || p.mother === current) && !descendants.has(p.id)) {
        descendants.add(p.id);
        queue.push(p.id);
      }
    });
  }
  return descendants;
}

export default function PersonForm({ person, persons, onSuccess, onCancel }) {
  const [formData, setFormData] = useState(() => ({
    name: person?.name ?? '',
    gender: person?.gender ?? 'M',
    date_of_birth: person?.date_of_birth ?? '',
    birth_place: person?.birth_place ?? '',
    blood_group: person?.blood_group ?? 'Unknown',
    dna_info: person?.dna_info ?? '',
    is_alive: person?.is_alive ?? true,
    death_date: person?.death_date ?? '',
    death_place: person?.death_place ?? '',
    father: person?.father ?? '',
    mother: person?.mother ?? '',
    spouse: person?.spouse ?? '',
    marriage_date: person?.marriage_date ?? '',
    marriage_place: person?.marriage_place ?? '',
    marital_status: person?.spouse || person?.marriage_date || person?.marriage_place ? 'married' : 'unmarried'
  }));
  const [photoFile, setPhotoFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [showNewSpouseForm, setShowNewSpouseForm] = useState(false);
  const [newSpouseName, setNewSpouseName] = useState('');
  const [newSpouseGender, setNewSpouseGender] = useState('F');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const { getRootProps, getInputProps } = useDropzone({
    accept: { 'image/*': [] },
    maxFiles: 1,
    onDropRejected: () => setError('Choose one image file to upload.'),
    onDrop: (acceptedFiles) => {
      const file = acceptedFiles[0];
      if (!file) return;
      setError('');
      setPhotoFile(file);
      setPreview(URL.createObjectURL(file));
    }
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: type === 'checkbox' ? checked : value };
      // Clear spouse fields when switching to unmarried
      if (name === 'marital_status' && value === 'unmarried') {
        updated.spouse = '';
        updated.marriage_date = '';
        updated.marriage_place = '';
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');

    const payload = new FormData();
    for (const [field, value] of Object.entries(formData)) {
      if (field !== 'marital_status') payload.append(field, value);
    }
    if (!formData.is_alive && !formData.death_date) {
      setError('Enter a death date for this person.');
      setSaving(false);
      return;
    }
    if (formData.marital_status === 'married' && showNewSpouseForm) {
      payload.set('spouse', '');
      payload.append('new_spouse_name', newSpouseName.trim());
      payload.append('new_spouse_gender', newSpouseGender);
    }
    if (photoFile) payload.append('photo', photoFile);

    try {
      if (person) {
        await updatePerson(person.id, payload);
      } else {
        await createPerson(payload);
      }
      onSuccess();
    } catch (error) {
      setError(getApiErrorMessage(error, 'Could not save this person. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const descendantIds = person ? getDescendantIds(person.id, persons) : new Set();
  const selectOptions = persons.filter(
    p => p.id !== person?.id && !descendantIds.has(p.id)
  );

  const potentialSpouses = persons.filter(p =>
    p.id !== person?.id && (!p.spouse || p.spouse === person?.id)
  );

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md max-h-[90vh] overflow-y-auto">
      <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">
        {person ? 'Edit' : 'Add'} Person
      </h3>
      {error && <p role="alert" className="mb-4 text-red-600 dark:text-red-400">{error}</p>}
      <fieldset disabled={saving}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Photo Upload */}
          <div className="md:col-span-2">
            <div {...getRootProps()} className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4 text-center cursor-pointer hover:border-blue-500 transition">
              <input {...getInputProps()} />
              {preview || person?.photo_url ? (
                <img src={preview || person?.photo_url} alt="Preview" className="w-24 h-24 rounded-full object-cover mx-auto" />
              ) : (
                <p className="text-gray-500 dark:text-gray-400">Drag & drop a photo, or click to select</p>
              )}
            </div>
          </div>

          <input name="name" placeholder="Full Name" value={formData.name} onChange={handleChange} required className="input-field" />
          <select name="gender" value={formData.gender} onChange={handleChange} className="input-field">
            <option value="M">Male</option>
            <option value="F">Female</option>
            <option value="O">Other</option>
          </select>
          <input type="date" name="date_of_birth" value={formData.date_of_birth} onChange={handleChange} className="input-field" placeholder="Date of Birth" />
          <input name="birth_place" placeholder="Birth Place" value={formData.birth_place} onChange={handleChange} className="input-field" />

          <select name="blood_group" value={formData.blood_group} onChange={handleChange} className="input-field">
            {['A+','A-','B+','B-','AB+','AB-','O+','O-','Unknown'].map(bg => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </select>

          <textarea name="dna_info" placeholder="DNA Info (optional)" value={formData.dna_info} onChange={handleChange} className="input-field md:col-span-2" rows="2" />

          <label className="flex items-center space-x-2">
            <input type="checkbox" name="is_alive" checked={formData.is_alive} onChange={handleChange} />
            <span className="text-gray-700 dark:text-gray-300">Is Alive</span>
          </label>
          {!formData.is_alive && (
            <>
              <input type="date" name="death_date" value={formData.death_date} onChange={handleChange} className="input-field" placeholder="Death Date" />
              <input name="death_place" placeholder="Death Place" value={formData.death_place} onChange={handleChange} className="input-field" />
            </>
          )}

          {/* Marital Status */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Marital Status</label>
            <div className="flex gap-4">
              <label className="flex items-center space-x-2">
                <input type="radio" name="marital_status" value="unmarried" checked={formData.marital_status === 'unmarried'} onChange={handleChange} />
                <span>Unmarried</span>
              </label>
              <label className="flex items-center space-x-2">
                <input type="radio" name="marital_status" value="married" checked={formData.marital_status === 'married'} onChange={handleChange} />
                <span>Married</span>
              </label>
            </div>
          </div>

          {/* Spouse Section */}
          {formData.marital_status === 'married' && (
            <>
              <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
                <h4 className="font-semibold text-gray-800 dark:text-white mb-2">Spouse Information</h4>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Select Spouse</label>
                <select name="spouse" value={showNewSpouseForm ? '' : formData.spouse} onChange={handleChange} disabled={showNewSpouseForm} className="input-field">
                  <option value="">-- Select Existing Spouse --</option>
                  {potentialSpouses.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.gender === 'M' ? 'Male' : p.gender === 'F' ? 'Female' : 'Other'})</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewSpouseForm(!showNewSpouseForm)}
                  className="mt-2 text-sm text-blue-600 hover:text-blue-700"
                >
                  {showNewSpouseForm ? 'Choose an existing spouse' : '+ Create new spouse'}
                </button>
              </div>

              {showNewSpouseForm && (
                <div className="md:col-span-2 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <p className="text-sm font-medium mb-2">New Spouse Details</p>
                  <input
                    type="text"
                    placeholder="Spouse's full name"
                    required
                    maxLength={100}
                    value={newSpouseName}
                    onChange={(e) => setNewSpouseName(e.target.value)}
                    className="input-field mb-2"
                  />
                  <select value={newSpouseGender} onChange={(e) => setNewSpouseGender(e.target.value)} className="input-field mb-2">
                    <option value="F">Female</option>
                    <option value="M">Male</option>
                    <option value="O">Other</option>
                  </select>
                </div>
              )}

              <input type="date" name="marriage_date" value={formData.marriage_date} onChange={handleChange} className="input-field" placeholder="Marriage Date" />
              <input name="marriage_place" placeholder="Marriage Place" value={formData.marriage_place} onChange={handleChange} className="input-field" />
            </>
          )}

          {/* Parents Selection */}
          <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
            <h4 className="font-semibold text-gray-800 dark:text-white mb-2">Parents</h4>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
              To add a grandparent: first save this person, then edit the parent and set their own father/mother.
            </p>
          </div>
          <select name="father" value={formData.father} onChange={handleChange} className="input-field">
            <option value="">-- Select Father --</option>
            {selectOptions.filter(p => p.gender === 'M').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select name="mother" value={formData.mother} onChange={handleChange} className="input-field">
            <option value="">-- Select Mother --</option>
            {selectOptions.filter(p => p.gender === 'F').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div className="mt-6 flex gap-3">
          <button type="submit" className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
          <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
        </div>
      </fieldset>
    </form>
  );
}
