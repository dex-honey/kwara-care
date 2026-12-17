import {
  Activity,
  Building2,
  ShieldAlert,
  Stethoscope,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Clinic, UserRole } from '../types';

interface TopNavProps {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  clinics: Clinic[];
  selectedClinicId: string;
  onClinicChange: (clinicId: string) => void;
  muted: boolean;
  onToggleMute: () => void;
  isOnline: boolean;
  activeAlertCount: number;
}

export function TopNav({
  role,
  onRoleChange,
  clinics,
  selectedClinicId,
  onClinicChange,
  muted,
  onToggleMute,
  isOnline,
  activeAlertCount,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
      <div className="mx-auto max-w-7xl px-3 py-2.5 sm:px-6">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Brand + Offline Indicator */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    KwaraCare <span className="text-teal-700">Triage &amp; Stock</span>
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isOnline
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-300'
                    }`}
                    title={
                      isOnline
                        ? 'Connected — all updates also saved locally for offline resilience'
                        : 'Offline mode — working seamlessly from local device storage'
                    }
                  >
                    {isOnline ? (
                      <>
                        <Wifi className="h-3 w-3" />
                        <span className="hidden sm:inline">Offline-Ready</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-3 w-3" />
                        <span>Offline Mode</span>
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Kwara State Primary Health Care &bull; Two-Way Voice AI Assistant
                </p>
              </div>
            </div>

            {/* Mobile Mute Button */}
            <button
              type="button"
              onClick={onToggleMute}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition lg:hidden ${
                muted
                  ? 'border-slate-300 bg-slate-100 text-slate-700'
                  : 'border-teal-200 bg-teal-50 text-teal-800'
              }`}
              aria-label={muted ? 'Unmute Voice Agent' : 'Mute Voice Agent'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Muted' : 'Audio On'}</span>
            </button>
          </div>

          {/* Controls: Role Switcher, Clinic Dropdown, Desktop Audio Toggle */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Role Toggle */}
            <div
              className="grid flex-1 grid-cols-2 rounded-xl bg-slate-100 p-1 sm:flex-none"
              role="tablist"
              aria-label="Select User Role"
            >
              <button
                type="button"
                role="tab"
                aria-selected={role === 'health_worker'}
                onClick={() => onRoleChange('health_worker')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  role === 'health_worker'
                    ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Stethoscope className="h-4 w-4 shrink-0" />
                <span>Clinic Worker</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'coordinator'}
                onClick={() => onRoleChange('coordinator')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  role === 'coordinator'
                    ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>State Coordinator</span>
                {activeAlertCount > 0 && (
                  <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                    {activeAlertCount}
                  </span>
                )}
              </button>
            </div>

            {/* Clinic Selector */}
            <div className="relative flex-1 sm:flex-none">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-700" />
              <select
                aria-label="Select Primary Healthcare Centre"
                value={selectedClinicId}
                onChange={(e) => onClinicChange(e.target.value)}
                className="min-h-[42px] w-full appearance-none rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-teal-500 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20 sm:w-64 sm:text-sm"
              >
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name} — {clinic.lga} LGA
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                ▾
              </span>
            </div>

            {/* Desktop Audio Toggle */}
            <button
              type="button"
              onClick={onToggleMute}
              className={`hidden min-h-[42px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition lg:inline-flex ${
                muted
                  ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
              }`}
              title={muted ? 'Unmute Voice Assistant audio responses' : 'Mute Voice Assistant audio responses'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Voice Muted' : 'Voice Audio On'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
