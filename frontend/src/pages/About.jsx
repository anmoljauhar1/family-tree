import Navbar from '../components/layout/Navbar';

export default function About() {
  return (
    <div className="min-h-screen w-full bg-gray-50 dark:bg-gray-900">
      <Navbar />
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto">
          <div className="card p-6 sm:p-8">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-6">
              About Family Tree
            </h1>
            
            <div className="space-y-6 text-gray-700 dark:text-gray-300">
              <section>
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-3">Our Mission</h2>
                <p>
                  Family Tree is dedicated to helping you discover, preserve, and share your family history. 
                  We believe that understanding your roots strengthens family bonds and creates a lasting legacy 
                  for future generations.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-3">Features</h2>
                <ul className="list-disc list-inside space-y-2 ml-4">
                  <li>Interactive family tree visualization</li>
                  <li>Add photos and personal information for each family member</li>
                  <li>Track relationships (parents, spouses, children)</li>
                  <li>Blood group distribution analytics</li>
                  <li>Multi-generational timeline</li>
                  <li>Secure cloud storage of your family data</li>
                </ul>
              </section>

              <section>
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-3">Our Story</h2>
                <p>
                  Founded in 2024, Family Tree started as a small project to help families reconnect. 
                  Today, we serve thousands of users worldwide, helping them preserve their heritage 
                  and share stories across generations.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-3">Privacy & Security</h2>
                <p>
                  Your family data is private and encrypted. We never share your information with third parties. 
                  You control who can see your family tree.
                </p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}