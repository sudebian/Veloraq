import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  Braces,
  Code2,
  Globe2,
  Search,
  TextCursorInput,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '../core/types';

const categoryIcons: Record<Category, LucideIcon> = {
  text: TextCursorInput,
  developer: Code2,
  data: Braces,
  web: Globe2,
  generate: Wand2,
};

export function ActionIcon({ category, size = 20 }: { category: Category; size?: number }) {
  const Icon = categoryIcons[category];
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />;
}

export function LoadingSkeleton({ label }: { label: string }) {
  return (
    <div className="loading-skeleton" role="status" aria-label={label}>
      <div className="skeleton-lines" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <span className="loading-caption">{label}</span>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Search,
  children,
}: {
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">
        <Icon size={23} strokeWidth={1.5} />
      </span>
      <p>{children}</p>
    </div>
  );
}

/** One tooltip surface keeps hints outside clipped cards and scrollable sidebars. */
export function TooltipLayer() {
  const id = useId();
  const surface = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<{ element: HTMLElement; text: string } | null>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: HTMLElement | null = null;
    const clear = () => {
      clearTimeout(timer);
      setTarget(null);
    };
    const enter = (event: Event) => {
      const element =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-tooltip]')
          : null;
      if (!element || element.matches(':disabled')) return;
      if (event.type === 'focusin' && !element.matches(':focus-visible')) return;
      if (
        event instanceof PointerEvent &&
        event.relatedTarget instanceof Node &&
        element.contains(event.relatedTarget)
      )
        return;
      clearTimeout(timer);
      pending = element;
      if (event.type === 'focusin') setTarget({ element, text: element.dataset.tooltip! });
      else timer = setTimeout(() => setTarget({ element, text: element.dataset.tooltip! }), 350);
    };
    const leave = (event: Event) => {
      const element =
        event.target instanceof Element ? event.target.closest('[data-tooltip]') : null;
      if (!element) return;
      const related = (event as FocusEvent).relatedTarget;
      if (related instanceof Node && element.contains(related)) return;
      if (event.type === 'pointerout' && element === document.activeElement) return;
      if (pending === element) clearTimeout(timer);
      setTarget((current) => (current?.element === element ? null : current));
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') clear();
    };
    const scroll = () => {
      clearTimeout(timer);
      setTarget((current) => (current?.element === document.activeElement ? current : null));
    };
    document.addEventListener('pointerover', enter);
    document.addEventListener('pointerout', leave);
    document.addEventListener('focusin', enter);
    document.addEventListener('focusout', leave);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', clear);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', clear);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', enter);
      document.removeEventListener('pointerout', leave);
      document.removeEventListener('focusin', enter);
      document.removeEventListener('focusout', leave);
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', clear);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', clear);
    };
  }, []);

  useLayoutEffect(() => {
    if (!target || !surface.current) return;
    const rect = target.element.getBoundingClientRect();
    const { width, height } = surface.current.getBoundingClientRect();
    const right = target.element.dataset.tooltipSide === 'right';
    const left = right ? rect.right + 10 : rect.left + (rect.width - width) / 2;
    const top = right ? rect.top + (rect.height - height) / 2 : rect.bottom + 8;
    setPosition({
      left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
      top: Math.max(8, top + height > window.innerHeight - 8 ? rect.top - height - 8 : top),
    });
    const previous = target.element.getAttribute('aria-describedby');
    target.element.setAttribute('aria-describedby', [previous, id].filter(Boolean).join(' '));
    return () => {
      if (previous) target.element.setAttribute('aria-describedby', previous);
      else target.element.removeAttribute('aria-describedby');
    };
  }, [target, id]);

  return target
    ? createPortal(
        <div ref={surface} id={id} className="tooltip" role="tooltip" style={position}>
          {target.text}
        </div>,
        document.body,
      )
    : null;
}
