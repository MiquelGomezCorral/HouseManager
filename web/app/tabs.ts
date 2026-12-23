// The registry of pages: a tab is a folder under web/tabs/ and one entry here.
import type { ComponentType } from 'react';
import type { AppState } from '../../server/routes.ts';
import { DevicesTab } from '../tabs/devices/DevicesTab.tsx';
import { KitPage } from '../tabs/kit/KitPage.tsx';
import { RemindersTab } from '../tabs/reminders/RemindersTab.tsx';

/** `state` is null until the first answer arrives. */
export type TabProps = { state: AppState | null; unreachable: boolean };

export type Tab = { id: string; label: string; View: ComponentType<TabProps>; inBar: boolean };

export const tabs: [Tab, ...Tab[]] = [
  { id: 'devices', label: 'Devices', View: DevicesTab, inBar: true },
  { id: 'reminders', label: 'Reminders', View: RemindersTab, inBar: true },
  { id: 'kit', label: 'Kit', View: KitPage, inBar: false },
];
