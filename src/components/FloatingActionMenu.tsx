import { useEffect } from 'react';
import { Plus, type LucideIcon } from 'lucide-react';

export interface FabAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}

interface FloatingActionMenuProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  actions: FabAction[];
}

export function FloatingActionMenu({
  isOpen,
  onToggle,
  onClose,
  actions,
}: FloatingActionMenuProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const visibleActions = actions.filter((a) => !a.disabled);

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[1px] transition-opacity"
        />
      )}

      <div className="fixed right-5 bottom-6 sm:right-7 sm:bottom-7 z-40 flex flex-col items-end gap-2.5">
        {isOpen && (
          <div
            role="menu"
            aria-label="Quick actions"
            className="flex flex-col items-end gap-2 mb-1"
          >
            {visibleActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClose();
                    action.onClick();
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-2xl shadow-lg inline-flex items-center gap-3 text-xs font-bold transition-transform active:scale-95 whitespace-nowrap cursor-pointer ${
                    action.primary
                      ? 'bg-m3-primary text-m3-on-primary'
                      : 'bg-m3-surface-container-high text-m3-on-surface hover:bg-m3-surface-container-highest'
                  }`}
                >
                  <span>{action.label}</span>
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      action.primary ? 'text-m3-on-primary' : 'text-m3-secondary'
                    }`}
                    strokeWidth={2}
                  />
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          aria-label={isOpen ? 'Close quick actions' : 'Open quick actions'}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={onToggle}
          className="m3-fab w-14 h-14 rounded-2xl flex items-center justify-center cursor-pointer"
        >
          <Plus
            className={`w-6 h-6 transition-transform duration-150 ${
              isOpen ? 'rotate-45' : 'rotate-0'
            }`}
            strokeWidth={2}
          />
        </button>
      </div>
    </>
  );
}
