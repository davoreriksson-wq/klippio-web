import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Cloud,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { M3_SEEDS, type M3SeedId } from '../lib/theme';
import {
  formatSwedishDateShort,
  formatSwedishMonth,
  type FilmClip,
  type FilmProject,
} from '../types/clip';

interface SidebarProps {
  user: User | null;
  signingIn: boolean;
  authError: string | null;
  clips: FilmClip[];
  projectScopedClips: FilmClip[];
  projects: FilmProject[];
  activeProjectId: string | null;
  selectedMonth: string | null;
  selectedDate: string | null;
  selectedTags: string[];
  onSelectProject: (projectId: string | null) => void;
  onOpenNewProject: () => void;
  onSelectAllDates: () => void;
  onSelectMonth: (month: string) => void;
  onSelectDate: (date: string) => void;
  onToggleTag: (tag: string) => void;
  resolvedTheme: 'light' | 'dark';
  m3Seed: M3SeedId;
  onOpenSettings: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface MonthNode {
  month: string;
  count: number;
  days: Array<{ date: string; count: number }>;
}

export function Sidebar({
  user,
  signingIn,
  authError,
  clips,
  projectScopedClips,
  projects,
  activeProjectId,
  selectedMonth,
  selectedDate,
  selectedTags,
  onSelectProject,
  onOpenNewProject,
  onSelectAllDates,
  onSelectMonth,
  onSelectDate,
  onToggleTag,
  resolvedTheme,
  m3Seed,
  onOpenSettings,
  onSignIn,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});
  const [avatarError, setAvatarError] = useState(false);

  const dateTree = useMemo<MonthNode[]>(() => {
    const monthMap = new Map<string, Map<string, number>>();
    for (const clip of projectScopedClips) {
      if (!clip.shootDate || clip.shootDate.length < 7) continue;
      const month = clip.shootDate.slice(0, 7);
      if (!monthMap.has(month)) monthMap.set(month, new Map());
      const dayMap = monthMap.get(month)!;
      dayMap.set(clip.shootDate, (dayMap.get(clip.shootDate) ?? 0) + 1);
    }

    return Array.from(monthMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([month, dayMap]) => {
        const days = Array.from(dayMap.entries())
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([date, count]) => ({ date, count }));
        const count = days.reduce((sum, d) => sum + d.count, 0);
        return { month, count, days };
      });
  }, [projectScopedClips]);

  const tagCounts = useMemo<Array<{ tag: string; count: number }>>(() => {
    const counts = new Map<string, number>();
    for (const clip of projectScopedClips) {
      for (const tag of clip.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'en'));
  }, [projectScopedClips]);

  const projectClipCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const clip of clips) {
      if (clip.projectId) {
        counts.set(clip.projectId, (counts.get(clip.projectId) ?? 0) + 1);
      }
    }
    return counts;
  }, [clips]);

  const activeProjects = projects.filter((p) => !p.archived);
  const activeSeedObj = M3_SEEDS.find((s) => s.id === m3Seed) ?? M3_SEEDS[0];
  const activeSwatch =
    resolvedTheme === 'dark' ? activeSeedObj.swatchDark : activeSeedObj.swatchLight;

  const toggleMonthExpand = (month: string) => {
    setExpandedMonths((prev) => ({ ...prev, [month]: !prev[month] }));
  };

  const initials = (user?.displayName || user?.email || 'K')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  const drawerContent = (
    <div className="w-[264px] h-full flex flex-col bg-m3-shell select-none">
      {/* Mobile Drawer Header */}
      <div className="flex lg:hidden items-center justify-between px-5 pt-4 pb-2">
        <span className="font-brand text-2xl font-light tracking-normal text-m3-on-surface">
          Klippio
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-high cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 pt-2 pb-4 space-y-6">
        {/* 1. PROJECTS */}
        <div>
          <div className="flex items-center justify-between px-3 mb-1.5">
            <h2 className="text-[11px] font-bold text-m3-on-surface-variant">Projects</h2>
          </div>

          <div className="space-y-0.5">
            {activeProjects.map((proj) => {
              const isActive = activeProjectId === proj.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(proj.id);
                    onCloseMobile();
                  }}
                  className={`w-full h-9 px-3.5 rounded-full flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-m3-primary-container text-m3-on-primary-container font-bold'
                      : 'text-m3-on-surface hover:bg-m3-surface-container'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {isActive ? (
                      <FolderOpen className="w-4 h-4 shrink-0" strokeWidth={2} />
                    ) : (
                      <Folder
                        className="w-4 h-4 shrink-0 text-m3-on-surface-variant"
                        strokeWidth={2}
                      />
                    )}
                    <span className="truncate">{proj.name}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums opacity-75 shrink-0">
                    {projectClipCounts.get(proj.id) ?? 0}
                  </span>
                </button>
              );
            })}

            {activeProjects.length === 0 && (
              <p className="px-3.5 py-2 text-xs text-m3-on-surface-variant leading-relaxed">
                No projects yet.
              </p>
            )}

            {activeProjects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSelectProject(null);
                  onCloseMobile();
                }}
                className={`w-full h-9 px-3.5 rounded-full flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                  activeProjectId === null
                    ? 'bg-m3-primary-container text-m3-on-primary-container font-bold'
                    : 'text-m3-on-surface-variant hover:bg-m3-surface-container hover:text-m3-on-surface'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Clapperboard className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span className="truncate">All projects</span>
                </span>
                <span className="font-mono text-xs tabular-nums opacity-75">{clips.length}</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. DATES */}
        {projectScopedClips.length > 0 && (
          <div>
            <div className="flex items-center justify-between px-3 mb-1.5">
              <h2 className="text-[11px] font-bold text-m3-on-surface-variant">Dates</h2>
              {(selectedMonth || selectedDate) && (
                <button
                  type="button"
                  onClick={onSelectAllDates}
                  className="text-xs font-bold text-m3-primary hover:underline cursor-pointer"
                >
                  All
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectAllDates();
                onCloseMobile();
              }}
              className={`w-full h-8 px-3.5 rounded-full flex items-center justify-between text-xs transition-colors cursor-pointer ${
                !selectedMonth && !selectedDate
                  ? 'bg-m3-surface-high text-m3-on-surface font-bold'
                  : 'text-m3-on-surface-variant hover:bg-m3-surface-container hover:text-m3-on-surface'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Film className="w-3.5 h-3.5 shrink-0 opacity-80" strokeWidth={2} />
                <span className="truncate">All shoot days</span>
              </span>
              <span className="font-mono tabular-nums opacity-80">
                {projectScopedClips.length}
              </span>
            </button>

            <div className="mt-0.5 space-y-0.5">
              {dateTree.map((node, index) => {
                const isExpanded =
                  expandedMonths[node.month] !== undefined
                    ? expandedMonths[node.month]
                    : index === 0 ||
                      selectedMonth === node.month ||
                      (selectedDate !== null && selectedDate.startsWith(node.month));
                const isMonthActive = selectedMonth === node.month && !selectedDate;

                return (
                  <div key={node.month}>
                    <div
                      className={`h-8 rounded-full flex items-center justify-between transition-colors ${
                        isMonthActive
                          ? 'bg-m3-surface-high text-m3-on-surface font-bold'
                          : 'text-m3-on-surface-variant hover:bg-m3-surface-container hover:text-m3-on-surface'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMonthExpand(node.month)}
                        aria-label={isExpanded ? 'Collapse month' : 'Expand month'}
                        className="pl-2.5 pr-1 py-1.5 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectMonth(node.month);
                          onCloseMobile();
                        }}
                        className="flex-1 flex items-center justify-between pr-3.5 text-xs text-left min-w-0 cursor-pointer"
                      >
                        <span className="truncate">{formatSwedishMonth(node.month)}</span>
                        <span className="font-mono tabular-nums opacity-75 ml-2">
                          {node.count}
                        </span>
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="ml-6 pl-1 mt-0.5 space-y-0.5">
                        {node.days.map((day) => {
                          const isDayActive = selectedDate === day.date;
                          return (
                            <button
                              key={day.date}
                              type="button"
                              onClick={() => {
                                onSelectDate(day.date);
                                onCloseMobile();
                              }}
                              className={`w-full h-8 px-3 rounded-full flex items-center justify-between text-xs transition-colors cursor-pointer ${
                                isDayActive
                                  ? 'bg-m3-primary-container text-m3-on-primary-container font-bold'
                                  : 'text-m3-on-surface-variant hover:bg-m3-surface-container hover:text-m3-on-surface'
                              }`}
                            >
                              <span className="truncate">
                                {formatSwedishDateShort(day.date)}
                              </span>
                              <span className="font-mono tabular-nums opacity-75">
                                {day.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. TAGS */}
        {tagCounts.length > 0 && (
          <div>
            <div className="flex items-center justify-between px-3 mb-1.5">
              <h2 className="text-[11px] font-bold text-m3-on-surface-variant">Tags</h2>
              {selectedTags.length > 0 && (
                <span className="text-xs font-mono tabular-nums text-m3-primary">
                  {selectedTags.length} selected
                </span>
              )}
            </div>
            <div className="space-y-0.5">
              {tagCounts.map(({ tag, count }) => {
                const isActive = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      onToggleTag(tag);
                      onCloseMobile();
                    }}
                    className={`w-full h-8 px-3.5 rounded-full flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-m3-primary-container text-m3-on-primary-container font-bold'
                        : 'text-m3-on-surface-variant hover:bg-m3-surface-container hover:text-m3-on-surface'
                    }`}
                  >
                    <span className="truncate">{tag}</span>
                    <span className="font-mono tabular-nums opacity-75 ml-2">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Footer: + New project moved down + Settings + Account */}
      <div className="px-3 pb-4 pt-2 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenNewProject();
            onCloseMobile();
          }}
          className="w-full h-10 px-3.5 rounded-full bg-m3-primary-container text-m3-on-primary-container hover:brightness-95 text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer"
        >
          <FolderPlus className="w-4 h-4 shrink-0" strokeWidth={2} />
          <span>New project</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="w-full h-10 px-3.5 rounded-full bg-m3-surface-container hover:bg-m3-surface-high text-xs font-bold text-m3-on-surface flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-m3-primary" strokeWidth={2} />
            <span>Settings</span>
          </span>
          <span
            aria-hidden="true"
            title={`Theme: ${activeSeedObj.label}`}
            className="w-3.5 h-3.5 rounded-full shrink-0"
            style={{ backgroundColor: activeSwatch }}
          />
        </button>

        {user ? (
          <div className="p-3 rounded-2xl bg-m3-surface-container space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              {user.photoURL && !avatarError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Profile picture'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center text-xs font-bold shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-m3-on-surface truncate">
                  {user.displayName || 'Signed in'}
                </p>
                <p className="text-[11px] text-m3-on-surface-variant truncate">{user.email}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void onSignOut()}
              className="w-full h-8 px-3 text-xs font-bold rounded-full bg-m3-surface-high text-m3-on-surface-variant hover:text-[#DC2626] dark:hover:text-[#F87171] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-m3-surface-container space-y-2.5">
            <div>
              <p className="text-xs font-bold text-m3-on-surface">Sync across devices</p>
              <p className="text-[11px] text-m3-on-surface-variant mt-0.5 leading-snug">
                Saved locally. Sign in with Google for cloud sync.
              </p>
            </div>
            {authError && (
              <p role="alert" className="text-[11px] text-[#DC2626] dark:text-[#F87171]">
                {authError}
              </p>
            )}
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="w-full h-9 px-3.5 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Cloud className="w-4 h-4" strokeWidth={2} />
              <span>{signingIn ? 'Signing in...' : 'Sign in'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 h-full">{drawerContent}</div>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-black/40 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          {drawerContent}
        </div>
      )}
    </>
  );
}
