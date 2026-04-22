import { useState, useEffect } from 'react';
import { createPerson, updatePerson } from '../../services/api';
import { useDropzone } from 'react-dropzone';
import { X, Plus } from 'lucide-react';

export default function PersonForm({ person, persons, onSuccess, onCancel }) {
  const [formData, setFormData] = useState({
    name: '', gender: 'M', date_of_birth: '', birth_place: '',
    blood_group: 'Unknown', dna_info: '', is_alive: true,
    death_date: '', death_place: '', father: '', mother: ''
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [showNewSpouseForm, setShowNewSpouseForm] = useState(false);
  const [newSpouseName, setNewSpouseName] = useState('');
  const [newSpouseGender, setNewSpouseGender] = useState('F');
  const [newSpouseMarriageDate, setNewSpouseMarriageDate] = useState('');
  const [newSpouseMarriagePlace, setNewSpouseMarriagePlace] = useState('');
  const [selectedSpouseId, setSelectedSpouseId] = useState('');
  const [showNewChildForm, setShowNewChildForm] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newChildGender, setNewChildGender] = useState('M');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (person) {
      setFormData({
        name: person.name || '',
        gender: person.gender || 'M',
        date_of_birth: person.date_of_birth || '',
        birth_place: person.birth_place || '',
        blood_group: person.blood_group || 'Unknown',
        dna_info: person.dna_info || '',
        is_alive: person.is_alive,
        death_date: person.death_date || '',
        death_place: person.death_place || '',
        father: person.father || '',
        mother: person.mother || ''
      });
      setPreview(person.photo_url);
    }
  }, [person]);

  const { getRootProps, getInputProps } = useDropzone({
    accept: { 'image/*': [] },
    maxFiles: 1,
    onDrop: (acceptedFiles) => {
      const file = acceptedFiles[0];
      setPhotoFile(file);
      setPreview(URL.createObjectURL(file));
    }
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleCreateNewSpouse = async () => {
    if (!newSpouseName.trim()) return;
    setLoading(true);
    try {
      const spouseData = new FormData();
      spouseData.append('name', newSpouseName);
      spouseData.append('gender', newSpouseGender);
      spouseData.append('is_alive', true);
      const response = await createPerson(spouseData);
      const newSpouseId = response.data.id;
      
      // Add marriage
      await addSpouse(newSpouseId, newSpouseMarriageDate, newSpouseMarriagePlace);
      
      setShowNewSpouseForm(false);
      setNewSpouseName('');
      setNewSpouseGender('F');
      setNewSpouseMarriageDate('');
      setNewSpouseMarriagePlace('');
    } catch (error) {
      console.error('Failed to create spouse:', error);
      alert('Could not create spouse. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const addSpouse = async (spouseId, marriageDate, marriagePlace) => {
    if (!person) return;
    try {
      const response = await fetch(`http://localhost:8000/api/persons/${person.id}/add_spouse/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          spouse_id: spouseId,
          marriage_date: marriageDate || null,
          marriage_place: marriagePlace || ''
        })
      });
      if (response.ok) {
        onSuccess();
      } else {
        alert('Failed to add spouse');
      }
    } catch (error) {
      console.error('Error adding spouse:', error);
      alert('Error adding spouse');
    }
  };

  const removeSpouse = async (marriageId) => {
    if (!person) return;
    if (!window.confirm('Remove this marriage?')) return;
    
    try {
      const response = await fetch(`http://localhost:8000/api/persons/${person.id}/remove_spouse/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({ marriage_id: marriageId })
      });
      if (response.ok) {
        onSuccess();
      } else {
        alert('Failed to remove spouse');
      }
    } catch (error) {
      console.error('Error removing spouse:', error);
      alert('Error removing spouse');
    }
  };

  const handleCreateNewChild = async () => {
    if (!newChildName.trim()) return;
    setLoading(true);
    try {
      const childData = new FormData();
      childData.append('name', newChildName);
      childData.append('gender', newChildGender);
      childData.append('is_alive', true);
      if (person && person.gender === 'M') {
        childData.append('father', person.id);
      } else if (person && person.gender === 'F') {
        childData.append('mother', person.id);
      }
      await createPerson(childData);
      setShowNewChildForm(false);
      setNewChildName('');
      setNewChildGender('M');
      onSuccess();
    } catch (error) {
      console.error('Failed to create child:', error);
      alert('Could not create child. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = new FormData();
    Object.keys(formData).forEach(key => {
      if (formData[key] !== null && formData[key] !== '') {
        payload.append(key, formData[key]);
      }
    });
    if (photoFile) {
      payload.append('photo', photoFile);
    }

    try {
      if (person) {
        await updatePerson(person.id, payload);
      } else {
        await createPerson(payload);
      }
      onSuccess();
    } catch (error) {
      console.error(error);
      alert('Error saving person');
    }
  };

  const selectOptions = persons.filter(p => p.id !== person?.id);
  const potentialSpouses = selectOptions.filter(p => 
    (formData.gender === 'M' && p.gender === 'F') || 
    (formData.gender === 'F' && p.gender === 'M') ||
    (formData.gender === 'O')
  );

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md max-h-[90vh] overflow-y-auto">
      <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">
        {person ? 'Edit' : 'Add'} Person
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Photo Upload */}
        <div className="md:col-span-2">
          <div {...getRootProps()} className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4 text-center cursor-pointer hover:border-blue-500 transition">
            <input {...getInputProps()} />
            {preview ? (
              <img src={preview} alt="Preview" className="w-24 h-24 rounded-full object-cover mx-auto" />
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

        {/* Spouses Section */}
        {person && (
          <>
            <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
              <h4 className="font-semibold text-gray-800 dark:text-white mb-3">
                Spouses ({person.spouses?.length || 0})
              </h4>
              
              {person.spouses && person.spouses.length > 0 && (
                <div className="space-y-2 mb-4">
                  {person.spouses.map(spouse => (
                    <div key={spouse.marriage_id} className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg border border-purple-200 dark:border-purple-700 flex justify-between items-start">
                      <div>
                        <p className="font-medium text-gray-800 dark:text-white">{spouse.name}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {spouse.gender === 'M' ? '♂ Male' : spouse.gender === 'F' ? '♀ Female' : 'Other'}
                        </p>
                        {spouse.marriage_date && (
                          <p className="text-xs text-gray-600 dark:text-gray-300">
                            Married: {new Date(spouse.marriage_date).toLocaleDateString()}
                          </p>
                        )}
                        {spouse.is_divorced && spouse.divorce_date && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            Divorced: {new Date(spouse.divorce_date).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSpouse(spouse.marriage_id)}
                        className="text-red-600 hover:text-red-700 p-1"
                        title="Remove spouse"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Spouse Section */}
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={() => setShowNewSpouseForm(!showNewSpouseForm)}
                className="text-purple-600 hover:text-purple-700 font-medium flex items-center gap-1"
              >
                <Plus size={16} /> Add Spouse
              </button>
            </div>

            {showNewSpouseForm && (
              <div className="md:col-span-2 p-4 border border-purple-200 dark:border-purple-700 rounded-lg bg-purple-50 dark:bg-purple-900/10 space-y-3">
                <p className="text-sm font-medium text-gray-800 dark:text-white">Add New Spouse</p>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Select from existing</label>
                  <select 
                    value={selectedSpouseId} 
                    onChange={(e) => setSelectedSpouseId(e.target.value)} 
                    className="input-field mb-3"
                  >
                    <option value="">-- Create new --</option>
                    {potentialSpouses.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.gender === 'M' ? 'M' : 'F'})</option>
                    ))}
                  </select>
                  
                  {selectedSpouseId && (
                    <>
                      <input 
                        type="date" 
                        placeholder="Marriage Date" 
                        value={newSpouseMarriageDate}
                        onChange={(e) => setNewSpouseMarriageDate(e.target.value)}
                        className="input-field mb-2"
                      />
                      <input 
                        type="text" 
                        placeholder="Marriage Place" 
                        value={newSpouseMarriagePlace}
                        onChange={(e) => setNewSpouseMarriagePlace(e.target.value)}
                        className="input-field mb-3"
                      />
                      <button
                        type="button"
                        onClick={() => addSpouse(selectedSpouseId, newSpouseMarriageDate, newSpouseMarriagePlace)}
                        disabled={loading}
                        className="bg-purple-600 text-white px-4 py-2 rounded text-sm hover:bg-purple-700 transition disabled:opacity-50"
                      >
                        {loading ? 'Adding...' : 'Add Spouse'}
                      </button>
                    </>
                  )}
                </div>

                {!selectedSpouseId && (
                  <>
                    <hr className="my-2 border-purple-300 dark:border-purple-600" />
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="New spouse's name"
                        value={newSpouseName}
                        onChange={(e) => setNewSpouseName(e.target.value)}
                        className="input-field"
                      />
                      <select value={newSpouseGender} onChange={(e) => setNewSpouseGender(e.target.value)} className="input-field">
                        <option value="F">Female</option>
                        <option value="M">Male</option>
                        <option value="O">Other</option>
                      </select>
                      <input 
                        type="date" 
                        placeholder="Marriage Date" 
                        value={newSpouseMarriageDate}
                        onChange={(e) => setNewSpouseMarriageDate(e.target.value)}
                        className="input-field"
                      />
                      <input 
                        type="text" 
                        placeholder="Marriage Place" 
                        value={newSpouseMarriagePlace}
                        onChange={(e) => setNewSpouseMarriagePlace(e.target.value)}
                        className="input-field"
                      />
                      <button
                        type="button"
                        onClick={handleCreateNewSpouse}
                        disabled={loading}
                        className="bg-purple-600 text-white px-4 py-2 rounded text-sm hover:bg-purple-700 transition disabled:opacity-50 w-full"
                      >
                        {loading ? 'Creating...' : 'Create Spouse'}
                      </button>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => { 
                    setShowNewSpouseForm(false);
                    setSelectedSpouseId('');
                    setNewSpouseName('');
                    setNewSpouseMarriageDate('');
                    setNewSpouseMarriagePlace('');
                  }}
                  className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        )}

        {/* Parents Selection */}
        <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
          <h4 className="font-semibold text-gray-800 dark:text-white mb-2">Parents</h4>
        </div>
        <select name="father" value={formData.father} onChange={handleChange} className="input-field">
          <option value="">-- Select Father --</option>
          {selectOptions.filter(p => p.gender === 'M').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select name="mother" value={formData.mother} onChange={handleChange} className="input-field">
          <option value="">-- Select Mother --</option>
          {selectOptions.filter(p => p.gender === 'F').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>

        {/* Children Display Section */}
        {person && person.children && person.children.length > 0 && (
          <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
            <h4 className="font-semibold text-gray-800 dark:text-white mb-3">Children ({person.children.length})</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {person.children.map(child => (
                <div key={child.id} className="bg-gray-50 dark:bg-gray-700 p-3 rounded-lg border border-gray-200 dark:border-gray-600">
                  <p className="font-medium text-gray-800 dark:text-white">{child.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {child.gender === 'M' ? '♂ Male' : child.gender === 'F' ? '♀ Female' : 'Other'}
                  </p>
                </div>
              ))}
            </div>
            {person && (
              <button
                type="button"
                onClick={() => setShowNewChildForm(!showNewChildForm)}
                className="mt-3 text-sm text-green-600 hover:text-green-700 font-medium flex items-center gap-1"
              >
                <Plus size={16} /> Add another child
              </button>
            )}
          </div>
        )}

        {/* Add Child Section (for editing only) */}
        {person && (!person.children || person.children.length === 0) && (
          <div className="md:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
            <button
              type="button"
              onClick={() => setShowNewChildForm(!showNewChildForm)}
              className="text-sm text-green-600 hover:text-green-700 font-medium flex items-center gap-1"
            >
              <Plus size={16} /> Add child
            </button>
          </div>
        )}

        {showNewChildForm && person && (
          <div className="md:col-span-2 p-4 border border-green-200 dark:border-green-700 rounded-lg bg-green-50 dark:bg-green-900/10">
            <p className="text-sm font-medium mb-3 text-gray-800 dark:text-white">Add New Child</p>
            <input
              type="text"
              placeholder="Child's full name"
              value={newChildName}
              onChange={(e) => setNewChildName(e.target.value)}
              className="input-field mb-2"
            />
            <select value={newChildGender} onChange={(e) => setNewChildGender(e.target.value)} className="input-field mb-3">
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="O">Other</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateNewChild}
                disabled={loading}
                className="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700 transition font-medium disabled:opacity-50"
              >
                {loading ? 'Adding...' : 'Add Child'}
              </button>
              <button
                type="button"
                onClick={() => { setShowNewChildForm(false); setNewChildName(''); }}
                className="bg-gray-300 dark:bg-gray-600 text-gray-800 dark:text-white px-4 py-2 rounded text-sm hover:bg-gray-400 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 flex gap-3">
        <button type="submit" className="btn-primary">Save</button>
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
      </div>
    </form>
  );
}
