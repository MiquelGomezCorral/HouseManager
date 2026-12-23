import type { ReactNode } from 'react';

export const PageTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="mb-3.75 text-page font-bold max-sm:text-[1.125rem]">{children}</h1>
);
