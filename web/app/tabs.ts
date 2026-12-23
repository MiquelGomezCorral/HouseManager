// The registry of pages: a tab is a folder under web/tabs/ and one entry here.
import { BellIcon } from '@phosphor-icons/react/Bell';
import { DevicesIcon } from '@phosphor-icons/react/Devices';
import { WrenchIcon } from '@phosphor-icons/react/Wrench';
import type { ComponentType } from 'react';
import type { AppState } from '../../server/routes.ts';
import { DevicesTab } from '../tabs/devices/DevicesTab.tsx';
import { KitPage } from '../tabs/kit/KitPage.tsx';
import { RemindersTab } from '../tabs/reminders/RemindersTab.tsx';

/**
 * `state` is null until the first answer arrives. For `now`, see Poll in api.ts. `path` is what
 * the address holds after the tab: empty for the tab itself, else one of its pages.
 */
export type TabProps = { state: AppState | null; unreachable: boolean; now: number; path: string[] };

export type Tab = {
  id: string;
  label: string;
  /** Stands alone for the label in the bar of a phone. */
  Icon: typeof BellIcon;
  View: ComponentType<TabProps>;
  inBar: boolean;
};

export const tabs: [Tab, ...Tab[]] = [
  { id: 'devices', label: 'Devices', Icon: DevicesIcon, View: DevicesTab, inBar: true },
  { id: 'reminders', label: 'Reminders', Icon: BellIcon, View: RemindersTab, inBar: true },
  { id: 'kit', label: 'Kit', Icon: WrenchIcon, View: KitPage, inBar: false },
];
