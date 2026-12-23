// The power control of a device (P29): turn on, with the system menu, turn off, or why neither.
import { CircleNotchIcon } from '@phosphor-icons/react/CircleNotch';
import { EyeIcon } from '@phosphor-icons/react/Eye';
import { PowerIcon } from '@phosphor-icons/react/Power';
import { bootTargets, type DeviceView, systemName } from '@/server/devices-types.ts';
import { Button } from '@/web/components/Button.tsx';
import { SplitButton } from '@/web/components/SplitButton.tsx';
import { Tooltip } from '@/web/components/Tooltip.tsx';

/** On a phone the word alone: the column is narrow. */
const power = <PowerIcon className="@max-[32.25rem]:hidden" />;

export function PowerControl(props: {
  device: DeviceView;
  /** A press is on its way to the server. */
  sending: boolean;
  onTurnOn: (action: 'wake' | 'boot', systemId?: string) => void;
  onTurnOff: () => void;
}) {
  const { device, sending, onTurnOn } = props;
  const { name, systems } = device;

  if (!device.canWake && !device.canOff) {
    return (
      <Tooltip
        label={`Watch only: ${name}`}
        text={
          device.isHost
            ? 'This is the host, and it has no turn-off method.'
            : 'This device has no turn-on and no turn-off method.'
        }
      >
        <EyeIcon aria-hidden className="@max-[32.25rem]:hidden" />
        Watch only
      </Tooltip>
    );
  }
  const stopping = device.busy && device.lastPower?.action === 'off';
  if (stopping || device.busy || device.state === 'starting') {
    const word = stopping ? 'Turning off' : 'Starting';
    return (
      <Tooltip
        disabledButton
        label={`${word} ${name}`}
        text={stopping ? 'The command is on its way.' : 'Waiting for it to answer.'}
      >
        <CircleNotchIcon aria-hidden className="animate-spin @max-[32.25rem]:hidden" />
        {word}…
      </Tooltip>
    );
  }
  // Without a sign that it runs, offer to turn it on: that is the harmless one of the two.
  if (device.canOff && (device.state === 'up' || !device.canWake)) {
    return (
      <Button icon={power} aria-label={`Turn off ${name}`} onClick={props.onTurnOff}>
        Turn off
      </Button>
    );
  }
  if (device.state === 'up') {
    return (
      <Tooltip disabledButton label={`Turn on ${name}`} text="It is on, and it has no turn-off method.">
        <PowerIcon aria-hidden className="@max-[32.25rem]:hidden" />
        Turn on
      </Tooltip>
    );
  }
  const others = bootTargets(device);
  if (others.length === 0) {
    return (
      <Button
        variant="tonal"
        icon={power}
        busy={sending}
        aria-label={`Turn on ${name}`}
        onClick={() => onTurnOn('wake')}
      >
        Turn on
      </Button>
    );
  }
  return (
    <SplitButton
      variant="tonal"
      icon={power}
      busy={sending}
      label={`Turn on ${name}`}
      onClick={() => onTurnOn('wake')}
      menuLabel={`Choose a system of ${name}`}
      items={[
        {
          label: systemName(systems[0], systems),
          hint: 'default',
          onSelect: () => onTurnOn('wake'),
        },
        ...others.map((system) => ({
          label: systemName(system, systems),
          onSelect: () => onTurnOn('boot', system.id),
        })),
      ]}
    >
      Turn on
    </SplitButton>
  );
}
