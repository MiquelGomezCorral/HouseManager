// Buttons, status marks, sections, banners and empty states.
import { BellIcon } from '@phosphor-icons/react/Bell';
import { CpuIcon } from '@phosphor-icons/react/Cpu';
import { DesktopTowerIcon } from '@phosphor-icons/react/DesktopTower';
import { EyeIcon } from '@phosphor-icons/react/Eye';
import { HardDrivesIcon } from '@phosphor-icons/react/HardDrives';
import { HouseIcon } from '@phosphor-icons/react/House';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { useState } from 'react';
import { Banner } from '../../ui/Banner.tsx';
import { Button, type ButtonVariant } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { Section } from '../../ui/Section.tsx';
import { SplitButton } from '../../ui/SplitButton.tsx';
import { IconTile, type Status, StatusDot, StatusLine } from '../../ui/Status.tsx';
import { Tooltip } from '../../ui/Tooltip.tsx';
import { Demo, Line } from './Demo.tsx';

const VARIANTS: ButtonVariant[] = [
  'primary', 'soft', 'tonal', 'quiet', 'ghost', 'plain', 'danger', 'remove',
];

const STATES: [Status, string][] = [
  ['up', 'Up'],
  ['down', 'Down'],
  ['starting', 'Starting'],
  ['checking', 'Checking'],
  ['sent', 'Sent'],
  ['failed', 'Failed'],
];

export function Controls() {
  const [picked, setPicked] = useState('nothing yet');
  const items = (names: string[]) =>
    names.map((label, index) => ({
      label,
      hint: index === 0 ? 'default' : undefined,
      onSelect: () => setPicked(label),
    }));

  return (
    <>
      <Demo title="Buttons: default, busy, disabled">
        {VARIANTS.map((variant) => (
          <Line key={variant}>
            <Button variant={variant} icon={<PencilSimpleIcon />}>
              {variant}
            </Button>
            <Button variant={variant} busy>
              Saving…
            </Button>
            <Button variant={variant} disabled>
              Disabled
            </Button>
          </Line>
        ))}
        <Line>
          <Button size="lg" variant="quiet">
            Cancel
          </Button>
          <Button size="lg" variant="primary" icon={<PlusIcon />}>
            Add device
          </Button>
          <Button variant="remove" icon={<TrashIcon />}>
            Remove
          </Button>
          <Button variant="plain" icon={<TrashIcon />} aria-label="Delete the example" />
          <Button variant="soft" className="max-w-52">
            <span className="truncate">A label far longer than the room it has</span>
          </Button>
        </Line>
      </Demo>

      <Demo title="Split button and menu">
        <Line>
          {(['default', 'busy', 'disabled'] as const).map((state) => (
            <div key={state} className="w-31">
              <SplitButton
                variant="tonal"
                icon={<PowerIcon />}
                busy={state === 'busy'}
                disabled={state === 'disabled'}
                onClick={() => setPicked('the main button')}
                menuLabel={`Choose a system (${state})`}
                items={items(['Ubuntu', 'Windows'])}
              >
                {state === 'busy' ? 'Starting…' : 'Turn on'}
              </SplitButton>
            </div>
          ))}
          <div className="w-31">
            <SplitButton
              onClick={() => setPicked('the main button')}
              menuLabel="Choose a system (long names)"
              items={[
                ...items(['Ubuntu 26.04 with a very long system label', 'Windows']),
                { label: 'Unavailable', disabled: true, onSelect: () => {} },
              ]}
            >
              More
            </SplitButton>
          </div>
        </Line>
        <p aria-live="polite" className="text-meta text-muted">
          Chosen: {picked}
        </p>
      </Demo>

      <Demo title="Status dots, icon tiles, chips and tooltip">
        <Line>
          {STATES.map(([status, label]) => (
            <span key={status} className="me-2 flex items-center gap-1.5 text-meta text-muted">
              <StatusDot status={status} />
              {label}
            </span>
          ))}
        </Line>
        <Line>
          <IconTile icon={<DesktopTowerIcon />} status="up" statusLabel="Up" />
          <IconTile icon={<CpuIcon />} status="down" statusLabel="Down" />
          <IconTile icon={<HardDrivesIcon />} status="starting" statusLabel="Starting" />
          <IconTile icon={<DesktopTowerIcon />} status="checking" statusLabel="Checking" />
          <Chip icon={<HouseIcon aria-hidden weight="fill" />}>This host</Chip>
          <Chip>Chip without an icon</Chip>
          <Tooltip text="This device has no turn-on and no turn-off method.">
            <EyeIcon aria-hidden />
            Watch only
          </Tooltip>
          <Tooltip disabledButton text="Power control is not available yet.">
            <PowerIcon aria-hidden />
            Turn off
          </Tooltip>
        </Line>
        <ul className="max-w-88">
          <StatusLine state="ok" name="Tailscale" value="tower" result="12 s ago" />
          <StatusLine state="failed" name="LAN" value="192.0.2.10" result="failed" />
          <StatusLine state="retrying" name="Tailscale" value="a-very-long-address-name.example.invalid" result="retrying" />
          <StatusLine state="off" name="LAN" value="" result="not configured" />
          <StatusLine state="checking" name="LAN" value="192.0.2.10" result="checking" />
        </ul>
      </Demo>

      <Demo title="Sections">
        <div>
          <Section title="Closed section" meta="Next: today 23:30">
            <p className="text-small">Body of the section.</p>
          </Section>
          <Section title="Open section" defaultOpen>
            <p className="text-small">Body of the section.</p>
          </Section>
          <Section title="A section title that is far too long to fit on one line of a narrow phone screen, so it is cut">
            <p className="text-small">Body of the section.</p>
          </Section>
        </div>
      </Demo>

      <Demo title="Banners">
        <Banner>Server unreachable. Showing the last data.</Banner>
        <Banner tone="info">Power is in dry run: nothing is sent.</Banner>
        <Banner action={{ label: 'Connect', onClick: () => setPicked('Connect') }}>
          Not connected to Notion.
        </Banner>
        <Banner>
          A much longer warning, long enough to need a second line on a phone, so that wrapping
          inside the banner can be checked against the icon and the edges.
        </Banner>
      </Demo>

      <Demo title="Empty states">
        <EmptyState icon={<PowerIcon />} title="No devices yet" text="Without an action." />
        <EmptyState
          icon={<BellIcon />}
          title="No reminders yet"
          text="With an action."
          action={
            <Button variant="primary" icon={<PlusIcon />}>
              New reminder
            </Button>
          }
        />
      </Demo>
    </>
  );
}
