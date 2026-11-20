import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Profile() {
  const { user } = useAuth();
  const initials = getInitials(user.name);
  const roles = Array.isArray(user.roles) ? user.roles : [];

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-cdrd-background py-12 sm:py-20">
      
      {/* --- Soft Mesh Gradient Background --- */}
      <div aria-hidden="true" className="absolute left-0 top-0 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cdrd-blue/15 blur-[100px]" />
      <div aria-hidden="true" className="absolute bottom-0 right-0 h-[500px] w-[500px] translate-x-1/3 translate-y-1/3 rounded-full bg-cdrd-orange/10 blur-[100px]" />
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple-400/5 blur-[120px]" />

      {/* --- Bento Grid Container --- */}
      <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6">
        
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-cdrd-navy">Your Profile</h1>
          <p className="mt-2 text-sm text-cdrd-secondary-text">Manage your personal information and security.</p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          
          {/* 1. Hero Card (Spans 2 columns) */}
          <div className="col-span-1 flex flex-col items-center justify-center rounded-3xl border border-white/80 bg-white/60 p-8 shadow-sm backdrop-blur-xl md:col-span-2 md:flex-row md:justify-start md:gap-8 md:p-10">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cdrd-navy to-cdrd-navy/80 text-3xl font-bold text-white shadow-lg ring-4 ring-white">
              {initials}
            </div>
            <div className="mt-6 text-center md:mt-0 md:text-left">
              <h2 className="text-3xl font-bold text-cdrd-navy">{user.name || 'Unnamed User'}</h2>
              <p className="mt-1 text-base font-medium text-cdrd-secondary-text">@{user.username}</p>
              
              <div className="mt-4 flex flex-wrap justify-center gap-2 md:justify-start">
                {roles.length > 0 ? roles.map(role => (
                  <span key={role} className="inline-flex items-center rounded-full border border-cdrd-line bg-white px-3 py-1 text-xs font-semibold text-cdrd-navy shadow-sm">
                    {role}
                  </span>
                )) : (
                  <span className="text-sm text-cdrd-muted">No roles assigned</span>
                )}
              </div>
            </div>
          </div>

          {/* 2. Action Card */}
          <div className="col-span-1 flex flex-col justify-between rounded-3xl border border-white/80 bg-gradient-to-br from-cdrd-navy to-[#021b3d] p-8 text-white shadow-lg shadow-cdrd-navy/20">
            <div>
              <h3 className="text-lg font-semibold">Security</h3>
              <p className="mt-2 text-sm text-white/70">Ensure your account stays protected by updating your password regularly.</p>
            </div>
            <Link 
              to="/change-password" 
              className="mt-8 inline-flex w-full items-center justify-center rounded-xl bg-white/10 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
            >
              Change Password
            </Link>
          </div>

          {/* 3. Combined Details Card (Spans full width across all 3 columns) */}
          <div className="col-span-1 flex flex-col rounded-3xl border border-white/80 bg-white/60 p-8 shadow-sm backdrop-blur-xl md:col-span-3 md:flex-row md:items-center md:justify-between md:p-10">
            
            {/* Designation Section */}
            <div className="flex flex-1 flex-col">
              <div className="flex items-center gap-3 text-cdrd-muted">
                <BadgeIcon />
                <h3 className="text-xs font-bold uppercase tracking-wider">Designation</h3>
              </div>
              <p className="mt-4 text-xl font-semibold text-cdrd-navy">
                {user.designation?.name || 'Not assigned'}
              </p>
            </div>

            {/* Divider (Hidden on mobile, shown on desktop) */}
            <div className="my-6 h-px w-full bg-cdrd-line/60 md:mx-10 md:my-0 md:h-16 md:w-px" />

            {/* Wing Section */}
            <div className="flex flex-1 flex-col">
              <div className="flex items-center gap-3 text-cdrd-muted">
                <BuildingIcon />
                <h3 className="text-xs font-bold uppercase tracking-wider">Wing</h3>
              </div>
              <p className="mt-4 text-xl font-semibold text-cdrd-navy">
                {user.wing?.name || 'Not assigned'}
              </p>
            </div>

          </div>

          {/* 5. Notice Card */}
          <div className="col-span-1 flex flex-col justify-center rounded-3xl border border-white/80 bg-white/60 p-8 shadow-sm backdrop-blur-xl md:col-span-3">
            <div className="flex items-center gap-3 text-cdrd-muted">
              <InfoIcon />
              <h3 className="text-xs font-bold uppercase tracking-wider">Notice</h3>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-cdrd-secondary-text">
              Need to change your name, designation, or wing? Please contact your system administrator.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

/* Inline Icons */
function BadgeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3" width="16" height="18" rx="1" />
      <path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M9 16h.01M15 16h.01" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M8 8h.01" />
    </svg>
  );
}