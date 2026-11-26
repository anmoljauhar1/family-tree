import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchPersons, deletePerson, fetchDashboardStats } from '../services/api';
import { getApiErrorMessage } from '../services/apiErrors';
import PersonForm from '../components/persons/PersonForm';
import FamilyTree from '../components/tree/FamilyTree';
import StatsCards from '../components/dashboard/StatsCards';
import BloodGroupChart from '../components/dashboard/BloodGroupChart';
import Navbar from '../components/layout/Navbar';
import { Link, useSearchParams } from 'react-router-dom';
import { LocateFixed, RefreshCw, UserPlus, X } from 'lucide-react';

const emptyMembers = [];

export default function Home() {
  const [members, setMembers] = useState(null);
  const persons = members ?? emptyMembers;
  const [stats, setStats] = useState(null);
  const [editingPerson, setEditingPerson] = useState(null);
  const [focusedPerson, setFocusedPerson] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const [membersError, setMembersError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [loadVersion, setLoadVersion] = useState(0);

  const loadData = useCallback(() => {
    setLoading(true);
    setMembersError('');
    setStatsError('');
    setLoadVersion(version => version + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const membersRequest = fetchPersons({ signal })
      .then(({ data }) => {
        if (!signal.aborted) setMembers(data.results ?? data);
      })
      .catch(error => {
        if (!signal.aborted) setMembersError(getApiErrorMessage(error, 'Please try again.'));
      });
    const statsRequest = fetchDashboardStats({ signal })
      .then(({ data }) => {
        if (!signal.aborted) setStats(data);
      })
      .catch(error => {
        if (!signal.aborted) setStatsError(getApiErrorMessage(error, 'Please try again.'));
      });
    Promise.all([membersRequest, statsRequest]).finally(() => {
      if (!signal.aborted) setLoading(false);
    });
    document.title = 'Home - Family Tree';
    return () => controller.abort();
  }, [loadVersion]);

  const handleDelete = async (id, name) => {
    if (window.confirm(`Delete ${name} and all their relationships?`)) {
      try {
        await deletePerson(id);
        loadData();
      } catch {
        alert('Failed to delete person.');
      }
    }
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingPerson(null);
    loadData();
  };

  const [searchParams] = useSearchParams();
  const query = searchParams.get('search')?.trim().toLocaleLowerCase() || '';
  const visiblePersons = persons.filter(person => person.name.toLocaleLowerCase().includes(query));
  const treePanel = useRef(null);

  return ( <>
    <Navbar />
    <div className="min-h-screen w-full bg-gray-50 dark:bg-gray-900">
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-white">
              Home
            </h1>
            <button
              onClick={() => { setEditingPerson(null); setShowForm(true); }}
              className="btn-primary flex items-center gap-2 w-full sm:w-auto justify-center"
            >
              <UserPlus className="w-5 h-5" />
              Add Person
            </button>
          </div>

          {(membersError || statsError) && (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              <div role="alert">
                {membersError && <p>Could not load family members. {membersError}</p>}
                {statsError && <p>Could not load statistics. {statsError}</p>}
              </div>
              <button type="button" disabled={loading} onClick={loadData} className="btn-secondary shrink-0">
                Retry
              </button>
            </div>
          )}

          {/* Statistics Cards */}
          {stats && <StatsCards stats={stats} />}

          {/* Person Form Modal */}
          {showForm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
              <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <button
                  onClick={() => { setShowForm(false); setEditingPerson(null); }}
                  className="absolute top-2 right-2 z-10 p-2 bg-white dark:bg-gray-800 rounded-full shadow-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                >
                  <X className="w-5 h-5" />
                </button>
                <PersonForm
                  key={editingPerson?.id ?? 'new'}
                  person={editingPerson}
                  persons={persons}
                  onSuccess={handleFormSuccess}
                  onCancel={() => { setShowForm(false); setEditingPerson(null); }}
                />
              </div>
            </div>
          )}

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mt-6">
            {/* Left Sidebar */}
            <div className="lg:col-span-1 space-y-6">

              {/* Blood Group Distribution */}
              {stats && stats.blood_group_distribution && (
                <BloodGroupChart data={stats.blood_group_distribution} />
              )}

              {/* Person List */}
              <div className="card" aria-busy={loading && !members}>
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                    Family Members
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {members && `${visiblePersons.length} ${visiblePersons.length === 1 ? 'person' : 'people'}`}
                  </p>
                  {query && <Link to="/Home" className="text-sm text-blue-600 dark:text-blue-400">Clear search</Link>}
                </div>
                <ul className="divide-y divide-gray-200 dark:divide-gray-700 max-h-[400px] overflow-y-auto">
                  {visiblePersons.length === 0 ? (
                    <li className="p-4 text-gray-500 dark:text-gray-400 text-center">
                      {membersError && !members ? 'Family members are unavailable.'
                        : !members ? 'Loading family members…'
                        : query ? 'No matching family members.'
                        : 'No family members yet.'}
                    </li>
                  ) : (
                    visiblePersons.map(p => (
                      <li key={p.id} className="flex items-center justify-between p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                        <div className="flex items-center space-x-3 min-w-0 flex-1">
                          {p.photo_url ? (
                            <img 
                              src={p.photo_url} 
                              alt={p.name} 
                              className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-gray-600 flex-shrink-0" 
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-semibold flex-shrink-0">
                              {p.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => {
                                setFocusedPerson({ id: p.id });
                                treePanel.current?.scrollIntoView({ block: 'nearest' });
                              }}
                              title={`Find ${p.name} in the tree`}
                              aria-label={`Find ${p.name} in the tree`}
                              className="flex max-w-full items-center gap-1 text-left font-medium text-gray-800 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                            >
                              <LocateFixed className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                              <span className="truncate">{p.name}</span>
                            </button>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {p.gender === 'M' ? '♂' : p.gender === 'F' ? '♀' : '⚥'} 
                              {p.date_of_birth && ` • ${p.date_of_birth.slice(0, 4)}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex space-x-1 flex-shrink-0 ml-2">
                          <button
                            onClick={() => { setEditingPerson(p); setShowForm(true); }}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition"
                            title="Edit"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDelete(p.id, p.name)}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition"
                            title="Delete"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              
            </div>

            {/* Right Panel: Family Tree */}
            <div ref={treePanel} className="scroll-mt-20 lg:col-span-3">
              <div className="card h-[500px] sm:h-[600px] flex flex-col">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center flex-shrink-0">
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                    Family Tree
                  </h2>
                  <button
                    onClick={loadData}
                    disabled={loading}
                    aria-label="Refresh tree"
                    className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition"
                    title="Refresh tree"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                <div className="flex-1 min-h-0">
                  {persons.length > 0 ? (
                    <FamilyTree persons={persons} focusedPerson={focusedPerson} onClearFocus={() => setFocusedPerson(null)} />
                  ) : (
                    <p role="status" className="flex h-full items-center justify-center p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                      {!members && membersError ? 'The tree is unavailable. Try refreshing.'
                        : !members ? 'Loading family tree…'
                        : 'Add a family member to start your tree.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </>);
}
