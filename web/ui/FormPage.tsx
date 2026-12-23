// The shell of a form on its own page: the title, the section index at the left (a menu on a
// phone), the groups at the right and a footer that stays at the bottom of the window.
import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import { ListIcon } from '@phosphor-icons/react/List';
import { type ReactNode, type Ref, useEffect, useId, useRef, useState } from 'react';
import { Button } from './Button.tsx';
import { cx } from './cx.ts';
import { MenuButton } from './MenuButton.tsx';

export type PageSection = {
  /** The id of the Group, or other element, it goes to. */
  id: string;
  label: string;
  icon?: ReactNode;
  /** Indented under the one above. */
  sub?: boolean;
  /** Opens what hides the target, before going to it. */
  reveal?: () => void;
};

/** Listed under the sections, below a rule, in the same style. */
export type PageAction = {
  label: string;
  icon: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Why it is off. */
  note?: string;
  onSelect: () => void;
};

const entry =
  'flex min-h-control w-full items-center gap-2 rounded-control px-2.5 text-left text-small font-strong [&_svg]:size-4.25 [&_svg]:shrink-0';

/** The section at the top of the window, or the one just chosen. */
function useCurrent(ids: string[]) {
  const [current, setCurrent] = useState(ids[0]);
  /** A chosen section that may not be able to scroll to the top. */
  const picked = useRef(false);
  const key = ids.join(' ');
  useEffect(() => {
    const update = () => {
      if (picked.current) {
        picked.current = false;
        return;
      }
      const list = key.split(' ');
      const passed = list.filter(
        (id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight / 3,
      );
      const end = document.documentElement.scrollHeight - window.innerHeight;
      setCurrent((window.scrollY > 0 && window.scrollY >= end - 2 ? list.at(-1) : passed.at(-1)) ?? list[0]);
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [key]);
  return [
    current,
    (id: string) => {
      picked.current = true;
      setCurrent(id);
    },
  ] as const;
}

export function FormPage(props: {
  /** Over the title, such as "Edit device". */
  eyebrow: string;
  title: string;
  sections: PageSection[];
  actions?: PageAction[];
  /** The buttons of the footer, and what is said between them. */
  cancel: ReactNode;
  save: ReactNode;
  note?: string;
  error?: string;
  children: ReactNode;
}) {
  const [current, pick] = useCurrent(props.sections.map((section) => section.id));
  const heading = useRef<HTMLHeadingElement>(null);
  const actionsId = useId();

  // A page starts at its top, with the focus on its title unless a field asked for it.
  useEffect(() => {
    window.scrollTo(0, 0);
    const first = document.querySelector<HTMLElement>('[data-autofocus]');
    (first ?? heading.current!).focus({ preventScroll: true });
  }, []);

  function goTo({ id, reveal }: PageSection) {
    reveal?.();
    const target = document.getElementById(id)!;
    target.querySelector(':scope > details')?.setAttribute('open', '');
    pick(id);
    // Once what reveal() changed is drawn.
    requestAnimationFrame(() => {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  const items = [
    ...props.sections.map((section) => ({
      label: section.label,
      icon: section.icon,
      sub: section.sub,
      onSelect: () => goTo(section),
    })),
    ...(props.actions ?? []).map(({ note: _note, ...action }, index) => ({ ...action, separated: index === 0 })),
  ];

  return (
    <div className="mb-8">
      <div className="mb-4 flex items-end justify-between gap-3">
        {/* Focused only to be read out when the page opens, so it takes no ring. */}
        <h1 ref={heading} tabIndex={-1} className="min-w-0 outline-hidden">
          <span className="block text-meta font-heavy tracking-widest text-muted uppercase">{props.eyebrow}</span>
          <span className="block text-hero font-heavy wrap-anywhere">{props.title}</span>
        </h1>
        <MenuButton
          variant="quiet"
          icon={<ListIcon />}
          menuLabel="Sections"
          items={items}
          className="sm:hidden"
        >
          Sections
        </MenuButton>
      </div>

      <div className="grid grid-cols-[11rem_minmax(0,1fr)] items-start gap-5 max-sm:grid-cols-1">
        {/* Below the sticky top bar. */}
        <nav aria-label="Sections" className="sticky top-18.5 grid gap-1 max-sm:hidden">
          {props.sections.map((section) => (
            <button
              key={section.id}
              type="button"
              aria-current={current === section.id || undefined}
              onClick={() => goTo(section)}
              className={cx(
                entry,
                section.sub && 'ps-8.75 font-normal text-muted',
                'hover:bg-inset aria-current:bg-accent-soft aria-current:text-on-accent-soft',
              )}
            >
              {section.icon}
              <span className="min-w-0 truncate" title={section.label}>
                {section.label}
              </span>
            </button>
          ))}
          {props.actions && (
            <div className="mt-1 grid gap-1 border-t border-border pt-2">
              {props.actions.map((action, index) => (
                <div key={action.label}>
                  <button
                    type="button"
                    disabled={action.disabled}
                    aria-describedby={action.note ? `${actionsId}-${index}` : undefined}
                    onClick={action.onSelect}
                    className={cx(
                      entry,
                      'enabled:hover:bg-inset disabled:text-muted',
                      action.danger && 'text-down-text',
                    )}
                  >
                    {action.icon}
                    {action.label}
                  </button>
                  {action.note && (
                    <p id={`${actionsId}-${index}`} className="px-2.5 text-meta text-muted">
                      {action.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </nav>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">{props.children}</div>
      </div>

      <div className="page-footer fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface shadow-menu">
        <div className="mx-auto flex max-w-page items-center justify-between gap-3 px-5 py-2.5 max-sm:px-3.5">
          {props.cancel}
          <div className="min-w-0 text-center text-small">
            <p role="alert" className="text-down-text">
              {!props.note && props.error}
            </p>
            {/* The note answers the last press, so it takes the refusal's place. */}
            <p role="status" className="text-muted">
              {props.note}
            </p>
          </div>
          {props.save}
        </div>
      </div>
    </div>
  );
}

/** The footer's Cancel and Save, the same on every form page. */
export function footerButtons(props: {
  formId: string;
  discard: { asking: boolean; leave: () => void };
  saving: boolean;
  /** Another action of the page is running. */
  busy?: boolean;
}) {
  return {
    cancel: (
      <Button variant="quiet" size="lg" onClick={props.discard.leave} disabled={props.saving || props.busy}>
        {props.discard.asking ? 'Discard' : 'Cancel'}
      </Button>
    ),
    save: (
      <Button variant="primary" size="lg" type="submit" form={props.formId} busy={props.saving}>
        {props.saving ? 'Saving…' : 'Save'}
      </Button>
    ),
    note: props.discard.asking ? 'Unsaved changes. Press Discard to lose them.' : undefined,
  };
}

/** One group of a form page, on its own background. */
export function Group(props: {
  id: string;
  title: string;
  /** A line under the title. */
  help?: ReactNode;
  /** Makes it closed at first, with this at the right of its title. */
  summary?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  const titleId = `${props.id}-title`;
  const title = (
    <h2 id={titleId} className="text-heading font-heavy">
      {props.title}
    </h2>
  );
  const body = (
    <>
      {props.help && <p className="text-small text-muted">{props.help}</p>}
      <div className="mt-3">{props.children}</div>
    </>
  );
  return (
    <section
      ref={props.ref}
      id={props.id}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="@container min-w-0 rounded-card border border-border bg-surface p-5 shadow-card max-sm:p-3.5"
    >
      {props.summary === undefined ? (
        <>
          {title}
          {body}
        </>
      ) : (
        <details className="group">
          <summary className="flex min-h-control list-none items-center gap-2 rounded-control [&::-webkit-details-marker]:hidden">
            <CaretRightIcon
              aria-hidden
              className="size-3.5 shrink-0 text-muted transition-transform group-open:rotate-90"
            />
            {title}
            <span className="ms-auto min-w-0 truncate text-meta text-muted" title={props.summary}>
              {props.summary}
            </span>
          </summary>
          {body}
        </details>
      )}
    </section>
  );
}

/** Two columns of fields, one when the @container around them is narrow. */
export const fieldGrid = 'grid grid-cols-2 items-start gap-x-4 gap-y-3 @max-[30rem]:grid-cols-1';
