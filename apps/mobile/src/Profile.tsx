import { ActionLine } from './TripTools';
import PinPicker from './PinPicker';
import React from 'react';
import {
  B,
  H,
  T,
  Sub,
  Panel,
  Form,
  Select,
  Toggle,
  Badge,
  Row,
  useTheme,
} from './ui';
import { Confirm } from './Operations';
import {
  api,
  go,
  field,
  useApp,
  run,
  reset,
  patch,
  saveToken,
  mock,
  openJob,
  required,
} from './store';
import {
  MapPin,
  UserRoundPen,
  Landmark,
  Bell,
  Headset,
  FileText,
  ShieldCheck,
  BellRing,
  Inbox,
  LogOut,
} from 'lucide-react-native';
import { Platform, View } from 'react-native';
const actions = {
  'Saved pickups': MapPin,
  'Edit profile': UserRoundPen,
  'Bank details': Landmark,
  Notifications: Bell,
  Support: Headset,
  'Terms and conditions': FileText,
  'Privacy policy': ShieldCheck,
};
function Setting({
  title,
  on,
}: {
  title: keyof typeof actions;
  on?: () => void;
}) {
  return (
    <ActionLine
      icon={actions[title]}
      title={title}
      on={
        on ||
        (() => {
          patch({ f: {}, id: '' });
          go(title);
        })
      }
    />
  );
}
export function Profile() {
  const c = useTheme();

  const { data, page, f, id } = useApp(),
    { me, notices, issues } = data!,
    rider = me.role === 'Rider';
  if (page === 'Notifications')
    return (
      <>
        <Row>
          <H>{notices.filter((n) => !n.read).length} unread</H>
          <B
            kind="link"
            disabled={!notices.some((n) => !n.read)}
            title="Mark all read"
            on={() => run(() => api.call('notification/read', {}))}
          />
        </Row>
        {!notices.length && (
          <View style={{ alignItems: 'center', padding: 24, gap: 12 }}>
            <Inbox size={42} color={c.accent} />
            <T bold>No notifications yet.</T>
            <Sub>Delivery updates will appear here.</Sub>
          </View>
        )}
        {notices.map((n) => (
          <Panel key={n.id}>
            <Row>
              <BellRing size={20} color={n.read ? c.muted : c.accent} />
              <Badge value={n.read ? 'Read' : 'Unread'} />
            </Row>
            <T>{n.message}</T>
            {n.job && (
              <B kind="link" title="View delivery" on={() => openJob(n.job!)} />
            )}
          </Panel>
        ))}
      </>
    );
  if (page === 'Support')
    return (
      <>
        <View style={{ gap: 8 }}>
          <Headset color={c.accent} size={32} />
          <T bold size={28}>
            How can we help?
          </T>
          {id ? (
            <T color={c.accent} bold>
              Delivery · {id}
            </T>
          ) : null}
          <Sub>
            For immediate danger, contact local emergency services directly.
            This form is for follow-up.
          </Sub>
        </View>
        <Select
          label="Issue"
          value={f.Type}
          values={[
            'Lost parcel',
            'Damaged parcel',
            'Seller',
            'Rider',
            'Customer',
            'Other',
          ]}
          on={(v) => field('Type', v)}
        />
        <Form labels={['Details']} f={f} set={field} />
        <B
          title="Submit report"
          on={() =>
            run(async () => {
              required(f, ['Type', 'Details']);
              await api.call('support/report', {
                Type: f.Type,
                Details: f.Details,
                id,
              });
              field('Details', '');
            }, 'Report received')
          }
        />
        {issues.length > 0 && <H>Your reports</H>}
        {issues.map((x) => (
          <Panel key={x.id}>
            <T>
              {x.fields.Type} · {x.status}
            </T>
            <Sub>{x.fields.Details}</Sub>
          </Panel>
        ))}
      </>
    );
  if (page === 'Edit profile')
    return (
      <>
        <Form
          f={f}
          set={field}
          labels={[
            'Name',
            'Email',
            ...(rider
              ? ['Motorcycle', 'Vehicle registration']
              : ['Business', 'Pickup address', 'Pickup pin']),
          ]}
        />
        <B
          title="Save changes"
          on={() => run(() => api.call('account/profile', f), 'Changes saved')}
        />
      </>
    );
  if (page === 'Saved pickups' && !rider)
    return (
      <>
        <Panel>
          <Row>
            <MapPin color={c.accent} />
            <Badge value="Primary" />
          </Row>
          <T>{me.profile['Pickup address']}</T>
          <Sub>Change your primary pickup in Edit profile.</Sub>
        </Panel>
        {me.pickups?.map((x) => (
          <Panel key={x.label}>
            <H>{x.label}</H>
            <T>{x.address}</T>
            <Sub>{x.pin}</Sub>
            <B
              title={'Edit ' + x.label}
              kind="outline"
              on={() =>
                patch({ f: { Label: x.label, Address: x.address, Pin: x.pin } })
              }
            />
            <Confirm
              title={'Remove ' + x.label}
              on={() =>
                run(async () => {
                  await api.call('account/pickup', {
                    action: 'Remove',
                    label: x.label,
                  });
                  patch({ f: {} });
                }, 'Location removed')
              }
            />
          </Panel>
        ))}
        <H>Save a location</H>
        <Sub>
          Use an existing label to update its address. Enter latitude,longitude
          for the pin.
        </Sub>
        <Form labels={['Label', 'Address', 'Pin']} f={f} set={field} />
        <PinPicker value={f.Pin} on={(v) => field('Pin', v)} />
        <B
          title="Save pickup"
          on={() =>
            run(async () => {
              required(f, ['Label', 'Address', 'Pin']);
              await api.call('account/pickup', {
                action: 'Save',
                label: f.Label,
                address: f.Address,
                pin: f.Pin,
              });
              patch({ f: {} });
            }, 'Location saved')
          }
        />
      </>
    );
  if (page === 'Bank details')
    return (
      <>
        <Panel hero>
          <Landmark color={c.mint} size={32} />
          <T color={c.white} bold size={21}>
            Payout account
          </T>
          <T color={c.mint} size={18}>
            {me.profile.Bank
              ? '•••• ' + me.profile.Bank.slice(-4)
              : 'No account saved'}
          </T>
        </Panel>
        <Sub>
          {mock ? 'Use sample digits only.' : 'Enter your payout account.'}
        </Sub>
        <Form f={f} set={field} labels={['Bank']} />
        <B
          title="Save account"
          on={() =>
            run(async () => {
              if (!f.Bank || f.Bank.length < 4)
                throw Error('Enter an account number.');
              await api.call('payment/method', { Bank: f.Bank });
              patch({ f: {} });
            }, 'Account saved')
          }
        />
      </>
    );
  const leave = (remove = false) =>
    run(async () => {
      await api.call(remove ? 'auth/delete' : 'auth/logout', undefined);
      await saveToken();
      reset();
    });
  return (
    <>
      <View style={{ gap: 8, alignItems: 'center', paddingVertical: 12 }}>
        <View
          style={{
            minWidth: 76,
            minHeight: 76,
            padding: 14,
            borderRadius: 48,
            backgroundColor: c.navy,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T bold color={c.mint} size={26}>
            {me.name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((n) => n[0])
              .join('')}
          </T>
        </View>
        <T size={26} bold>
          {me.business || me.name}
        </T>
        <Sub>
          {me.role} · {me.phone}
        </Sub>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <Badge value={me.status} />
          {rider && <Sub>Rating {me.profile.Rating || 'New'}</Sub>}
        </View>
        {rider ? (
          <>
            <Sub>{me.profile.Motorcycle || me.profile.vehicle}</Sub>
            <Sub>{me.profile.Documents || 'Document status unavailable'}</Sub>
          </>
        ) : (
          <>
            <Sub>{me.name}</Sub>
            <Sub>{me.profile['Pickup address']}</Sub>
          </>
        )}
      </View>
      <H>Account</H>
      <Panel>
        <Setting
          title="Edit profile"
          on={() => {
            patch({
              f: {
                Email: me.profile.Email || '',
                Motorcycle: me.profile.Motorcycle || '',
                'Vehicle registration':
                  me.profile['Vehicle registration'] || '',
                'Pickup address': me.profile['Pickup address'] || '',
                'Pickup pin': me.profile['Pickup pin'] || '',
                Name: me.name,
                Business: me.business,
              },
            });
            go('Edit profile');
          }}
        />
        {!rider && <Setting title="Saved pickups" />}
        <Setting title="Bank details" />
      </Panel>
      <H>Preferences</H>
      <Panel>
        <Select
          label="Appearance"
          values={['System', 'Light', 'Dark']}
          value={me.profile.Theme || 'System'}
          on={(Theme) => run(() => api.call('account/profile', { Theme }))}
        />

        <Toggle
          title="Push notifications"
          value={me.profile.Push === 'Yes'}
          on={(v) =>
            run(async () => {
              if (v && !mock) {
                if (Platform.OS === 'web')
                  throw Error('Use the native app for notifications.');
                const notifications = await import('expo-notifications');
                if (Platform.OS === 'android')
                  await notifications.setNotificationChannelAsync('dispatch', {
                    name: 'Delivery requests',
                    importance: notifications.AndroidImportance.HIGH,
                    sound: 'default',
                    enableVibrate: true,
                  });
                if (!(await notifications.requestPermissionsAsync()).granted)
                  throw Error('Notifications disabled in device settings.');
                const token = await notifications.getDevicePushTokenAsync();
                await api.call('notification/device', {
                  platform: Platform.OS,
                  token: String(token.data),
                });
              }
              await api.call('account/profile', { Push: v ? 'Yes' : 'No' });
            })
          }
        />
        <Setting title="Notifications" />
      </Panel>
      <H>Help and privacy</H>
      <Panel>
        <Setting title="Support" />
        <Setting title="Terms and conditions" />
        <Setting title="Privacy policy" />
      </Panel>
      <B
        kind="outline"
        icon={<LogOut color={c.accent} size={20} />}
        title="Log out"
        on={() => leave()}
      />
      <Confirm title="Delete account" on={() => leave(true)} />
    </>
  );
}
