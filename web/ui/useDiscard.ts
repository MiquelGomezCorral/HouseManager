import { useRef, useState } from 'react';

/**
 * Asks once, inside the same dialog, before a changed form is dropped. Use it in the component
 * that is mounted once per opening of the form.
 */
export function useDiscard(close: () => void) {
  const dirty = useRef(false);
  const [asking, setAsking] = useState(false);
  return {
    asking,
    /** For the form's onChange, and at the start of submit while asking. */
    edited: () => {
      dirty.current = true;
      setAsking(false);
    },
    /** For Cancel, Escape and the X. */
    leave: () => (dirty.current && !asking ? setAsking(true) : close()),
  };
}
