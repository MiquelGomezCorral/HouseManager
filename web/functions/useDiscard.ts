import { useEffect, useRef, useState } from 'react';

/**
 * Asks before a changed form is dropped: render DiscardDialog with what this returns. Use it in
 * the component that is mounted once per opening of the form. A link to another page asks as
 * Cancel does; the browser's Back does not.
 */
export function useDiscard(close: () => void) {
  const dirty = useRef(false);
  /** Where the pressed link leads, while asking because of it. */
  const link = useRef<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const href = (event.target as Element).closest('a[href^="#/"]')?.getAttribute('href');
      if (!href || !dirty.current) return;
      event.preventDefault();
      event.stopPropagation();
      link.current = href;
      setAsking(true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return {
    asking,
    /** For the form's onChange. */
    edited: () => {
      dirty.current = true;
    },
    /** The form is back to what is saved, so there is nothing to lose. */
    clean: () => {
      dirty.current = false;
    },
    /** For Cancel and Escape. */
    leave: () => {
      if (!dirty.current) return close();
      link.current = null;
      setAsking(true);
    },
    /** The dialog's Keep editing. */
    stay: () => {
      setAsking(false);
    },
    /** The dialog's Discard: on to the pressed link, or out as Cancel does. */
    drop: () => {
      if (link.current) location.hash = link.current;
      else close();
    },
  };
}
