import { Handle, Position } from 'reactflow';

export default function PersonNode({ data }) {
  const birthYear = data.date_of_birth ? data.date_of_birth.slice(0, 4) : '';
  const bloodColor = {
    'A+': 'bg-green-100 text-green-800', 'A-': 'bg-green-100 text-green-800',
    'B+': 'bg-blue-100 text-blue-800', 'B-': 'bg-blue-100 text-blue-800',
    'AB+': 'bg-purple-100 text-purple-800', 'AB-': 'bg-purple-100 text-purple-800',
    'O+': 'bg-yellow-100 text-yellow-800', 'O-': 'bg-yellow-100 text-yellow-800',
    'Unknown': 'bg-gray-100 text-gray-800'
  }[data.blood_group] || 'bg-gray-100 text-gray-800';

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden w-56 sm:w-60 transition hover:shadow-xl ${data.isFocused ? 'ring-4 ring-blue-500' : ''}`}>
      <Handle id="parents" type="target" position={Position.Top} className="w-3 h-3 bg-gray-400" />
      <Handle id="spouse-left" type="target" position={Position.Left} className="opacity-0" />
      <Handle id="spouse-right" type="source" position={Position.Right} className="opacity-0" />
      <div className="flex p-3">
        <div className="flex-shrink-0 mr-3">
          {data.photo_url ? (
            <img src={data.photo_url} alt={data.name} className="w-12 h-12 rounded-full object-cover border-2 border-gray-200 dark:border-gray-600" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-semibold text-lg">
              {data.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-gray-800 dark:text-white truncate">{data.name}</h4>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {birthYear} {!data.is_alive && '✝'}
          </p>
          <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded-full mt-1 ${bloodColor}`}>
            {data.blood_group}
          </span>
        </div>
      </div>
      <Handle id="children" type="source" position={Position.Bottom} className="w-3 h-3 bg-gray-400" />
    </div>
  );
}
