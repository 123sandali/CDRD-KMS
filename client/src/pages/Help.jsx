import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

const topics = [
  {
    permission: 'publication:read',
    title: 'Find and read publications',
    steps: 'Search by title or author, or filter by wing, category, type, and year. Select a title to see its details and available documents. Use Preview PDF to read restricted PDFs in the scrolling reader.',
    link: '/library',
    label: 'Open Knowledge Library'
  },
  {
    permission: 'publication:create',
    title: 'Submit and revise your work',
    steps: 'Save a draft and upload one PDF or Word main paper. Use Replace main paper to change it. Add supporting documents, images, videos, source code, links or dataset locations if needed. Dataset locations record a server or VM path. Submit for review, then check My Publications for feedback.',
    link: '/my-publications',
    label: 'Open My Publications'
  },
  {
    permission: 'publication:assess',
    title: 'Assess submissions',
    steps: 'Open a pending submission in your scope. Review the documents, claim the submission if you have permission, and record a decision with feedback where required.',
    link: '/assessments',
    label: 'Open Assessment Queue'
  },
  {
    permission: 'publication:publish',
    title: 'Release approved publications',
    steps: 'When separate release is required, open Release Publications to publish approved work. Released publications appear in the library according to their access rules.',
    link: '/releases',
    label: 'Open Release Publications'
  },
  {
    permission: 'admin:users',
    title: 'Manage the portal',
    steps: 'Use Administration to manage accounts, roles, wings, and categories. Set publication access and release rules, and review changes in Activity History.',
    link: '/admin',
    label: 'Open Administration'
  },
  {
    title: 'Manage your account',
    steps: 'Open your profile to check your designation, wing, and roles or change your password. Contact your administrator if you need an account or access change.',
    link: '/profile',
    label: 'Open Profile'
  }
];

export default function Help() {
  const { user } = useAuth();

  return (
    <div>
      <div className="cdrd-page-intro">
        <h1 className="cdrd-page-title">Help</h1>
        <p className="cdrd-page-description">Find guidance for the portal features available to your account.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {topics.filter(topic => !topic.permission || user.permissions.includes(topic.permission)).map(topic => (
          <section key={topic.title} className="cdrd-card flex flex-col items-start">
            <h2 className="text-lg font-semibold text-cdrd-navy">{topic.title}</h2>
            <p className="mt-2 grow text-sm leading-relaxed text-cdrd-secondary-text">{topic.steps}</p>
            <Link to={topic.link} className="cdrd-button cdrd-button--secondary mt-4 text-sm">
              {topic.label}
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}
