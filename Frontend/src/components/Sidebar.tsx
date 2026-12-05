// Frontend/src/components/Sidebar.tsx
import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import { getAuthRole, getAuthUserName, getAuthDivisiNama, clearAuthSession } from '../utils/authStorage';
import { getMenuItems } from './navConfig';

interface SidebarProps {
  onNavigate?: () => void;
  onClose?: () => void;
}

const getInitials = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

const Sidebar: React.FC<SidebarProps> = ({ onNavigate, onClose }) => {
  const navigate = useNavigate();

  const userRole = getAuthRole() || 'STAF';
  const userName = getAuthUserName('Pegawai RSIA');
  const userDivisi = getAuthDivisiNama();

  const visibleMenus = getMenuItems(userRole, userDivisi);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  return (
    <aside className="relative w-full lg:w-64 max-w-full bg-brand-deep text-white border-r border-brand-deeper flex flex-col h-full min-h-0 overflow-y-auto overflow-x-hidden sidebar-custom-scroll scroll-smooth overscroll-contain">
      {/* Header Brand: tinggi tepat 4rem (64px) sejajar garis bawah Topbar */}
      <div className="h-16 shrink-0 px-4 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/15 flex items-center justify-center font-extrabold text-xs tracking-wider shrink-0">
            RS
          </div>
          <div className="min-w-0">
            <p className="font-extrabold text-sm leading-tight truncate tracking-tight">E-Ticketing RSIA</p>
            <p className="text-[11px] text-white/65 truncate">{"Qurrata A'yun"}</p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu navigasi"
            className="lg:hidden p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Profil Pengguna */}
      <div className="px-4 py-3.5 border-b border-white/10">
        <div className="p-2.5 rounded-lg bg-white/8 border border-white/10 min-w-0 flex items-start gap-2.5">
          <div className="w-8 h-8 mt-0.5 rounded-lg bg-brand-peach text-brand-deep font-extrabold text-xs flex items-center justify-center shrink-0">
            {getInitials(userName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white leading-snug break-words" title={userName}>
              {userName}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1 min-w-0">
              <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold bg-white text-brand-deep rounded uppercase tracking-wide">
                {userRole}
              </span>
              {userRole !== 'ADMIN' && userDivisi && (
                <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-white/12 text-white/90 rounded leading-tight break-words">
                  {userDivisi}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Menu Utama */}
      <div className="px-3 py-4 flex-1">
        <p className="px-2.5 text-[10px] font-bold text-white/55 uppercase tracking-[0.1em] mb-2">
          Menu Utama
        </p>
        <nav className="space-y-1" aria-label="Menu utama">
          {visibleMenus.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onNavigate?.()}
                className={({ isActive }) =>
                  `group flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-white text-brand-deep shadow-xs font-bold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                        isActive ? 'bg-brand-orange text-white' : 'bg-white/10 text-white/90 group-hover:bg-white/15'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{item.title}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Tombol Keluar */}
      <div className="p-3 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-white/10 hover:bg-brand-orange text-white rounded-lg text-xs font-bold transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Keluar Sistem
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
