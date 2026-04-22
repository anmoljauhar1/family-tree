import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#6b7280'];

export default function BloodGroupChart({ data }) {
  // data should be an array of { blood_group, count }
  const chartData = data
    .filter(item => item.count > 0)
    .map(item => ({
      name: item.blood_group,
      value: item.count,
    }))
    .sort((a, b) => b.value - a.value);

  if (chartData.length === 0) {
    return (
      <div className="card p-4">
        <h3 className="font-semibold text-gray-800 dark:text-white mb-2">Blood Group Distribution</h3>
        <p className="text-gray-500 dark:text-gray-400 text-sm">No blood group data available.</p>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <h3 className="font-semibold text-gray-800 dark:text-white mb-2">Blood Group Distribution</h3>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={40}
              outerRadius={70}
              paddingAngle={2}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend layout="horizontal" verticalAlign="bottom" align="center" />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}