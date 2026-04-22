import { Users, GitBranch, Heart, Calendar, User } from 'lucide-react';

export default function StatsCards({ stats }) {
  const malePercentage = stats.total_members > 0 
    ? ((stats.male_count / stats.total_members) * 100).toFixed(1)
    : 0;
  const femalePercentage = stats.total_members > 0 
    ? ((stats.female_count / stats.total_members) * 100).toFixed(1)
    : 0;

  const cards = [
    {
      title: 'Total Members',
      value: stats.total_members,
      icon: Users,
      color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
    },
    {
      title: 'Generations',
      value: stats.generations,
      icon: GitBranch,
      color: 'bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400',
    },
    {
      title: 'Male/Female',
      value: `${stats.male_count}/${stats.female_count}`,
      subtext: `${malePercentage}% / ${femalePercentage}%`,
      icon: Heart,
      color: 'bg-pink-100 text-pink-600 dark:bg-pink-900/20 dark:text-pink-400',
    },
    {
      title: 'Oldest',
      value: stats.oldest_person?.name || '—',
      subtext: stats.oldest_person?.age ? `${stats.oldest_person.age} years` : '',
      icon: Calendar,
      color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400',
    },
    {
      title: 'Youngest',
      value: stats.youngest_person?.name || '—',
      subtext: stats.youngest_person?.age ? `${stats.youngest_person.age} years` : '',
      icon: User,
      color: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {cards.map((card, idx) => (
        <div key={idx} className="card p-4">
          <div className="flex items-center justify-between">
            <div className={`p-2 rounded-lg ${card.color}`}>
              <card.icon className="w-5 h-5" />
            </div>
            <span className="text-2xl font-bold text-gray-800 dark:text-white">{card.value}</span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">{card.title}</p>
          {card.subtext && <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">{card.subtext}</p>}
        </div>
      ))}
    </div>
  );
}