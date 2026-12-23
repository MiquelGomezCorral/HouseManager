import { useEffect, useRef, useState } from 'react';

/**
 * Asks once before a changed form is dropped. Use it in the component that is mounted once per
 * opening of the form. A link to another page asks as Cancel does; the browser's Back does not.
 */
export function useDiscard(close: () => void) {
  const dirty = useRef(false);
  const [asking, setAsking] = useState(false);
  /** True, after asking, while leaving would lose changes. */
  const held = () => {
    if (!dirty.current || asking) return false;
    setAsking(true);
    return true;
  };

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest('a[href^="#/"]') || !held()) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  });

  return {
    asking,
    /** For the form's onChange, and at the start of submit while asking. */
    edited: () => {
      dirty.current = true;
      setAsking(false);
    },
    /** The form is back to what is saved, so there is nothing to lose. */
    clean: () => (dirty.current = false),
    /** For Cancel and Escape. */
    leave: () => held() || close(),
  };
}
