// The About button of the top bar and the box it opens.
import { GithubLogoIcon } from '@phosphor-icons/react/GithubLogo';
import { InfoIcon } from '@phosphor-icons/react/Info';
import { type ReactNode, useState } from 'react';
import type { AppState } from '@/server/routes.ts';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';

const CREATOR = { name: 'Miquel Gómez', site: 'https://miquelgc.net' };
const OWNER = 'MiquelGomezCorral';
const REPO = 'HouseManager';

function Link({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-semibold wrap-anywhere text-accent underline underline-offset-2"
    >
      {children}
    </a>
  );
}

/** `about` is missing until the server has answered once. */
export function About({ about }: { about: AppState['about'] | undefined }) {
  const [open, setOpen] = useState(false);
  const facts: [string, ReactNode][] = [
    ['Version', about?.version ?? '…'],
    ['Hosted on', about?.host ?? '…'],
    ['Created by', <Link href={CREATOR.site}>{CREATOR.name}</Link>],
    [
      'Source code',
      // On a narrow screen the address breaks after the owner, not inside a word.
      <Link href={`https://github.com/${OWNER}/${REPO}`}>
        <GithubLogoIcon aria-hidden weight="fill" className="me-1 inline size-4.25 align-[-0.2em]" />
        <span className="sr-only">GitHub </span>@{OWNER}/<wbr />
        {REPO}
      </Link>,
    ],
  ];

  return (
    <>
      <Button variant="plain" icon={<InfoIcon />} aria-label="About HouseManager" onClick={() => setOpen(true)} />
      {open && (
        <Dialog title="About HouseManager" onClose={() => setOpen(false)}>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-small">
            {facts.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-muted">{name}</dt>
                <dd className="font-strong text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </Dialog>
      )}
    </>
  );
}
