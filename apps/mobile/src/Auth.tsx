import React, { useEffect, useState } from 'react';
import { View, Keyboard, Pressable } from 'react-native';
import { Image } from 'expo-image';
import {
  Store,
  Bike,
  KeyRound,
  ShieldCheck,
  Upload,
  CheckCircle2,
} from 'lucide-react-native';
import { phone, type Fields } from '@s2c/shared';
import { Welcome, Roles } from './Welcome';
import { illustrations } from './illustrations';
import { apiFetch, ApiRequestError } from './apiClient';
import { pickImageFile, type PickedImage } from './imagePicker';
import {
  B,
  Sub,
  Input,
  Check,
  OtpBoxes,
  Select,
  Panel,
  HeroBanner,
  StatusPill,
  useTheme,
  T,
} from './ui';
import {
  go,
  back,
  field,
  patch,
  useApp,
  refresh,
  run,
  saveToken,
} from './store';

const VEHICLE_TYPES = ['Motorcycle', 'Bicycle', 'Car', 'Loader'];
const PAYOUT_METHODS = ['JazzCash', 'Easypaisa', 'Bank'];

function maskPhone(raw?: string) {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 7) return raw || 'your mobile';
  return `${digits.slice(0, 4)} •••• ${digits.slice(-3)}`;
}

function DocUploadRow({
  label,
  required,
  picked,
  errorText,
  onPick,
}: {
  label: string;
  required?: boolean;
  picked: PickedImage | null;
  errorText?: string;
  onPick: () => void;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <T size={13} semibold color={c.text}>
          {label}
          {required ? ' *' : ' (optional)'}
        </T>
        {picked ? <StatusPill value="Attached" toneOverride="success" /> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPick}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderStyle: picked ? 'solid' : 'dashed',
          borderColor: errorText
            ? c.danger
            : picked
              ? c.primary
              : c.inputBorder,
          backgroundColor: picked
            ? c.primaryTintBg
            : pressed
              ? c.primarySoft
              : c.inputFill,
        })}
      >
        {picked ? (
          <Image
            source={{ uri: picked.base64 }}
            contentFit="cover"
            style={{ width: 44, height: 36, borderRadius: 8 }}
          />
        ) : (
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Upload size={16} color={c.primaryPressed} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <T size={13} semibold color={c.text}>
            {picked ? picked.name : `Upload ${label}`}
          </T>
          <Sub size={11}>
            {picked
              ? `${Math.round(picked.sizeBytes / 1024)} KB • Tap to replace`
              : 'JPG, PNG or WebP (max 5 MB)'}
          </Sub>
        </View>
        {picked && <CheckCircle2 size={18} color={c.success} />}
      </Pressable>
      {errorText ? (
        <T size={12} color={c.danger}>
          {errorText}
        </T>
      ) : null}
    </View>
  );
}

export function Auth() {
  const c = useTheme();
  const { page, f, step, busy, error, zones, devOtp, apiTestMode } = useApp();
  const rider = f.Role === 'Rider';
  const register = page === 'Register';
  const login = page === 'Sign in';
  const verify = page === 'Verify phone';
  const [fieldErrors, setFieldErrors] = useState<Fields>({});
  const [resendSeconds, setResendSeconds] = useState(30);

  const [cnicFront, setCnicFront] = useState<PickedImage | null>(null);
  const [cnicBack, setCnicBack] = useState<PickedImage | null>(null);
  const [licencePhoto, setLicencePhoto] = useState<PickedImage | null>(null);
  const [vehiclePhoto, setVehiclePhoto] = useState<PickedImage | null>(null);

  const zoneOptions = zones.map((z) => z.name);

  useEffect(() => {
    setFieldErrors({});
  }, [page, step, f.Role]);

  useEffect(() => {
    if (!verify) return;
    setResendSeconds(30);
    const id = setInterval(() => {
      setResendSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [verify]);

  if (page === 'Welcome') return <Welcome />;
  if (page === 'Choose your role') return <Roles />;

  function updateField(key: string, val: string) {
    field(key, val);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  async function pickDoc(
    key: string,
    setter: (img: PickedImage | null) => void,
  ) {
    try {
      const picked = await pickImageFile();
      if (picked) {
        setter(picked);
        if (fieldErrors[key]) {
          setFieldErrors((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
        }
      }
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        [key]: err instanceof Error ? err.message : 'Invalid image file.',
      }));
    }
  }

  function validate(): boolean {
    const errs: Fields = {};
    if (login) {
      if (!f.Phone?.trim()) errs.Phone = 'Enter your phone number.';
      else if (!phone(f.Phone))
        errs.Phone = 'Use a Pakistani mobile number (03XX XXXXXXX).';
      if (!f.Password?.trim()) errs.Password = 'Enter your password.';
      else if (f.Password.length < 6)
        errs.Password = 'Password must be at least 6 characters.';
    } else if (register) {
      if (!f.Name?.trim()) errs.Name = 'Enter your full name.';
      if (!f.Phone?.trim()) errs.Phone = 'Enter your phone number.';
      else if (!phone(f.Phone))
        errs.Phone = 'Use a Pakistani mobile number (03XX XXXXXXX).';
      if (!f.Password?.trim()) errs.Password = 'Create a password.';
      else if (f.Password.length < 6)
        errs.Password = 'Password must be at least 6 characters.';
      if (!f.Zone?.trim()) errs.Zone = 'Select your Lahore zone.';

      if (rider) {
        if (!f.Vehicle?.trim()) errs.Vehicle = 'Select your vehicle type.';
        const cnicDigits = (f.CNIC || '').replace(/\D/g, '');
        if (cnicDigits && !/^\d{13}$/.test(cnicDigits)) {
          errs.CNIC = 'CNIC must be 13 digits (e.g. 35202-1234567-1).';
        } else if (!cnicDigits && !apiTestMode) {
          errs.CNIC = 'Enter your 13-digit CNIC number.';
        }

        const plate = (f.Plate || '').trim();
        if (plate && !/^[A-Za-z]{2,4}[-\s]?\d{1,5}$/.test(plate)) {
          errs.Plate = 'Enter a valid plate number (e.g. LED-4821).';
        } else if (!plate && !apiTestMode) {
          errs.Plate = 'Enter your vehicle plate number.';
        }

        if (!f.Licence?.trim() && !apiTestMode) {
          errs.Licence = 'Enter your driving licence number.';
        }
        if (!f.PayoutAccount?.trim() && !apiTestMode) {
          errs.PayoutAccount =
            'Enter your JazzCash, Easypaisa or bank account.';
        }
        if (!cnicFront && !apiTestMode) {
          errs.cnicFront = 'Upload your CNIC front photo.';
        }
        if (!cnicBack && !apiTestMode) {
          errs.cnicBack = 'Upload your CNIC back photo.';
        }
        if (!licencePhoto && !apiTestMode) {
          errs.licencePhoto = 'Upload your driving licence photo.';
        }
      } else {
        if (!f.Business?.trim())
          errs.Business = 'Enter your store or company name.';
        if (!f['Pickup address']?.trim())
          errs['Pickup address'] = 'Enter your Lahore pickup address.';
      }
      if (f.Terms !== 'Yes') {
        errs.Terms = 'Please agree to the terms to continue.';
      }
    } else if (verify) {
      if (!f.OTP || f.OTP.length < 6) {
        errs.OTP = 'Enter the 6-digit verification code.';
      }
      if (f.flow === 'Reset' && (!f.Password || f.Password.length < 6)) {
        errs.Password = 'Choose a new password with at least 6 characters.';
      }
    } else {
      if (!f.Phone?.trim()) errs.Phone = 'Enter your registered phone number.';
      else if (!phone(f.Phone))
        errs.Phone = 'Use a Pakistani mobile number (03XX XXXXXXX).';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function submit() {
    Keyboard.dismiss();
    if (!validate()) return;
    void run(async () => {
      const apiRole = f.Role === 'Rider' ? 'RIDER' : 'SELLER';
      if (login) {
        try {
          const result = await apiFetch<{
            accessToken: string;
            refreshToken: string;
          }>('/auth/login', {
            method: 'POST',
            skipAuth: true,
            body: {
              phone: f.Phone,
              password: f.Password,
              role: apiRole,
            },
          });
          await saveToken(result.accessToken, result.refreshToken);
          await refresh();
          patch({ f: {}, step: 0, devOtp: '' });
          go('Home', true);
          return;
        } catch (err) {
          if (
            err instanceof ApiRequestError &&
            err.code === 'OTP_REQUIRED' &&
            err.payload
          ) {
            const otpObj = err.payload.otp as { devOtp?: string } | undefined;
            patch({
              devOtp: otpObj?.devOtp || '',
              f: { ...f, flow: 'Register' },
            });
            go('Verify phone');
            return;
          }
          throw err;
        }
      }

      if (register) {
        const selectedZone = zones.find((z) => z.name === f.Zone);
        const result = await apiFetch<{
          phone: string;
          otp: { devOtp?: string };
        }>('/auth/register', {
          method: 'POST',
          skipAuth: true,
          body: {
            role: apiRole,
            name: f.Name.trim(),
            phone: f.Phone.trim(),
            password: f.Password,
            zoneId: selectedZone?.id || f.Zone,
            ...(apiRole === 'SELLER'
              ? {
                  businessName: f.Business.trim(),
                  pickupAddress: f['Pickup address'].trim(),
                }
              : {
                  vehicleType: f.Vehicle.trim(),
                  vehicleNumber: f.Plate?.trim() || undefined,
                  cnic: f.CNIC?.trim() || undefined,
                  licenceNumber: f.Licence?.trim() || undefined,
                  payoutMethod: f.PayoutMethod || 'JazzCash',
                  payoutAccountNumber: f.PayoutAccount?.trim() || undefined,
                  cnicFrontBase64: cnicFront?.base64,
                  cnicBackBase64: cnicBack?.base64,
                  licencePhotoBase64: licencePhoto?.base64,
                  vehiclePhotoBase64: vehiclePhoto?.base64,
                }),
          },
        });
        patch({
          devOtp: result.otp?.devOtp || '',
          f: { ...f, Phone: result.phone, flow: 'Register' },
        });
        go('Verify phone');
        return;
      }

      if (verify) {
        if (f.flow === 'Reset') {
          await apiFetch('/auth/forgot-password', {
            method: 'POST',
            skipAuth: true,
            body: {
              phone: f.Phone,
              code: f.OTP,
              newPassword: f.Password,
            },
          });
          patch({
            step: 0,
            devOtp: '',
            f: { Phone: f.Phone, Role: f.Role || 'Seller' },
            message: 'Password updated. Sign in with your new password.',
          });
          go('Sign in', true);
          return;
        }

        const verified = await apiFetch<{
          accessToken: string;
          refreshToken: string;
        }>('/auth/otp/verify', {
          method: 'POST',
          skipAuth: true,
          body: {
            phone: f.Phone,
            code: f.OTP,
            purpose: 'REGISTER',
          },
        });
        await saveToken(verified.accessToken, verified.refreshToken);
        await refresh();
        patch({ f: {}, step: 0, devOtp: '' });
        go('Home', true);
        return;
      }

      const forgotRes = await apiFetch<{ otp?: { devOtp?: string } }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          skipAuth: true,
          body: { phone: f.Phone },
        },
      );
      patch({
        devOtp: forgotRes.otp?.devOtp || '',
        f: { ...f, flow: 'Reset' },
      });
      go('Verify phone');
    });
  }

  const otpInvalid = verify && (!!fieldErrors.OTP || !!error);

  return (
    <View style={{ gap: 18 }}>
      {login && (
        <>
          <HeroBanner
            source={illustrations.signinBanner}
            height={176}
            alt="Motorbike delivery rider cruising down a Lahore street with orange delivery box"
          />
          <View style={{ gap: 4 }}>
            <T bold size={22}>
              Sign in
            </T>
            <Sub size={14}>
              {rider
                ? 'Access your Lahore delivery batches and daily wallet.'
                : 'Manage orders, parcel labels and COD payouts.'}
            </Sub>
          </View>
          <View
            style={{
              flexDirection: 'row',
              gap: 6,
              padding: 4,
              backgroundColor: c.inputFill,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.inputBorder,
            }}
          >
            {(['Seller', 'Rider'] as const).map((roleOption) => {
              const activeRole = (f.Role || 'Seller') === roleOption;
              const Icon = roleOption === 'Seller' ? Store : Bike;
              return (
                <Pressable
                  key={roleOption}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activeRole }}
                  onPress={() => {
                    if (!activeRole) {
                      patch({ f: { Role: roleOption }, error: '' });
                    }
                  }}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    minHeight: 40,
                    borderRadius: 10,
                    backgroundColor: activeRole ? c.primary : 'transparent',
                  }}
                >
                  <Icon
                    size={16}
                    color={activeRole ? c.onPrimary : c.textSecondary}
                  />
                  <T
                    size={14}
                    semibold
                    color={activeRole ? c.onPrimary : c.textSecondary}
                  >
                    {roleOption}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {register && (
        <>
          <HeroBanner
            source={
              rider
                ? illustrations.riderHomeBanner
                : illustrations.registerBanner
            }
            height={156}
            alt={
              rider
                ? 'Lahore courier rider onboarding'
                : 'Small shop owner packing cardboard parcels at a Lahore store counter'
            }
          />
          <View style={{ gap: 4 }}>
            <T size={22} bold>
              {`${f.Role || 'Seller'} registration`}
            </T>
            <Sub size={14}>
              {rider
                ? 'Complete your zone, vehicle, and identity documents for admin verification.'
                : 'Register your Lahore store and select your pickup zone.'}
            </Sub>
          </View>
        </>
      )}

      {verify && (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 196,
              height: 150,
              borderRadius: 20,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.primaryTintBg,
            }}
          >
            <Image
              source={illustrations.otpIllustration}
              contentFit="contain"
              accessibilityLabel="Hand holding smartphone receiving verification code"
              style={{ width: '100%', height: '100%' }}
            />
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <T size={22} bold align="center">
              Verify your phone
            </T>
            <Sub size={14} align="center">
              Enter the 6-digit code sent to {maskPhone(f.Phone)}
            </Sub>
          </View>
          {!!devOtp && (
            <Pressable
              accessibilityRole="button"
              onPress={() => updateField('OTP', devOtp)}
              style={{
                width: '100%',
                padding: 12,
                borderRadius: 12,
                backgroundColor: c.warningSoft,
                borderWidth: 1,
                borderColor: c.warning,
                alignItems: 'center',
                gap: 4,
              }}
            >
              <T size={13} semibold color={c.warning}>
                TEST_MODE verification code: {devOtp}
              </T>
              <Sub size={12}>Tap here to fill code automatically</Sub>
            </Pressable>
          )}
        </View>
      )}

      {page === 'Reset password' && (
        <View style={{ gap: 10 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <KeyRound color={c.primaryPressed} size={22} />
          </View>
          <View style={{ gap: 4 }}>
            <T size={22} bold>
              Reset password
            </T>
            <Sub size={14}>
              Enter your registered phone number to receive a verification code.
            </Sub>
          </View>
        </View>
      )}

      <Panel variant="white">
        {login && (
          <>
            <Input
              label="Phone"
              variant="auth"
              value={f.Phone || ''}
              errorText={fieldErrors.Phone}
              on={(v) => updateField('Phone', v)}
            />
            <Input
              label="Password"
              variant="auth"
              value={f.Password || ''}
              errorText={fieldErrors.Password}
              autoComplete="current-password"
              onSubmit={busy ? undefined : submit}
              on={(v) => updateField('Password', v)}
            />
          </>
        )}

        {register && (
          <>
            <Input
              label="Name"
              variant="auth"
              value={f.Name || ''}
              errorText={fieldErrors.Name}
              on={(v) => updateField('Name', v)}
            />
            <Input
              label="Phone"
              variant="auth"
              value={f.Phone || ''}
              errorText={fieldErrors.Phone}
              on={(v) => updateField('Phone', v)}
            />
            <Input
              label="Password"
              variant="auth"
              value={f.Password || ''}
              errorText={fieldErrors.Password}
              on={(v) => updateField('Password', v)}
            />

            {/* Required Lahore Zone Select for BOTH Seller and Rider */}
            <View style={{ gap: 6 }}>
              <T size={14} semibold>
                {rider ? 'Lahore delivery zone *' : 'Lahore pickup zone *'}
              </T>
              <Select
                label="Zone"
                value={f.Zone || ''}
                values={
                  zoneOptions.length
                    ? zoneOptions
                    : ['Gulberg', 'DHA', 'Johar Town', 'Model Town']
                }
                on={(v) => updateField('Zone', v)}
              />
              {fieldErrors.Zone ? (
                <T size={12} color={c.danger}>
                  {fieldErrors.Zone}
                </T>
              ) : null}
            </View>

            {rider ? (
              <>
                <View style={{ gap: 6 }}>
                  <T size={14} semibold>
                    Vehicle type *
                  </T>
                  <Select
                    label="Vehicle"
                    value={f.Vehicle || ''}
                    values={VEHICLE_TYPES}
                    on={(v) => updateField('Vehicle', v)}
                  />
                  {fieldErrors.Vehicle ? (
                    <T size={12} color={c.danger}>
                      {fieldErrors.Vehicle}
                    </T>
                  ) : null}
                </View>

                <Input
                  label="Vehicle plate number"
                  variant="auth"
                  placeholder="LED-4821"
                  value={f.Plate || ''}
                  errorText={fieldErrors.Plate}
                  on={(v) => updateField('Plate', v)}
                />

                <View
                  style={{
                    borderTopWidth: 1,
                    borderColor: c.border,
                    paddingTop: 12,
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <T size={15} semibold>
                      Identity & licence verification
                    </T>
                    {apiTestMode && (
                      <StatusPill
                        value="TEST_MODE: optional"
                        toneOverride="warning"
                      />
                    )}
                  </View>

                  <Input
                    label="CNIC number (13 digits)"
                    variant="auth"
                    placeholder="35202-1234567-1"
                    value={f.CNIC || ''}
                    errorText={fieldErrors.CNIC}
                    on={(v) => updateField('CNIC', v)}
                  />

                  <DocUploadRow
                    label="CNIC front photo"
                    required={!apiTestMode}
                    picked={cnicFront}
                    errorText={fieldErrors.cnicFront}
                    onPick={() => void pickDoc('cnicFront', setCnicFront)}
                  />

                  <DocUploadRow
                    label="CNIC back photo"
                    required={!apiTestMode}
                    picked={cnicBack}
                    errorText={fieldErrors.cnicBack}
                    onPick={() => void pickDoc('cnicBack', setCnicBack)}
                  />

                  <Input
                    label="Driving licence number"
                    variant="auth"
                    placeholder="LHR-DL-123456"
                    value={f.Licence || ''}
                    errorText={fieldErrors.Licence}
                    on={(v) => updateField('Licence', v)}
                  />

                  <DocUploadRow
                    label="Driving licence photo"
                    required={!apiTestMode}
                    picked={licencePhoto}
                    errorText={fieldErrors.licencePhoto}
                    onPick={() => void pickDoc('licencePhoto', setLicencePhoto)}
                  />

                  <DocUploadRow
                    label="Vehicle photo"
                    required={false}
                    picked={vehiclePhoto}
                    errorText={fieldErrors.vehiclePhoto}
                    onPick={() => void pickDoc('vehiclePhoto', setVehiclePhoto)}
                  />
                </View>

                <View
                  style={{
                    borderTopWidth: 1,
                    borderColor: c.border,
                    paddingTop: 12,
                    gap: 10,
                  }}
                >
                  <T size={15} semibold>
                    Daily payout account
                  </T>
                  <Select
                    label="Payout channel"
                    value={f.PayoutMethod || 'JazzCash'}
                    values={PAYOUT_METHODS}
                    on={(v) => updateField('PayoutMethod', v)}
                  />
                  <Input
                    label="JazzCash / Easypaisa / Bank IBAN"
                    variant="auth"
                    placeholder="03XX XXXXXXX or IBAN"
                    value={f.PayoutAccount || ''}
                    errorText={fieldErrors.PayoutAccount}
                    on={(v) => updateField('PayoutAccount', v)}
                  />
                </View>
              </>
            ) : (
              <>
                <Input
                  label="Business name"
                  variant="auth"
                  placeholder="Your store name"
                  value={f.Business || ''}
                  errorText={fieldErrors.Business}
                  on={(v) => updateField('Business', v)}
                />
                <Input
                  label="Pickup address"
                  variant="auth"
                  placeholder="Shop address in Lahore"
                  value={f['Pickup address'] || ''}
                  errorText={fieldErrors['Pickup address']}
                  on={(v) => updateField('Pickup address', v)}
                />
              </>
            )}

            <View style={{ gap: 4 }}>
              <Check
                title="I agree to S2C Terms and Privacy Policy"
                checked={f.Terms === 'Yes'}
                on={(v) => updateField('Terms', v ? 'Yes' : 'No')}
              />
              <View style={{ flexDirection: 'row', gap: 12, paddingStart: 30 }}>
                <B
                  kind="link"
                  title="Terms"
                  on={() => go('Terms and conditions')}
                />
                <B
                  kind="link"
                  title="Privacy policy"
                  on={() => go('Privacy policy')}
                />
              </View>
              {fieldErrors.Terms ? (
                <T size={12} color={c.danger}>
                  {fieldErrors.Terms}
                </T>
              ) : null}
            </View>
          </>
        )}

        {verify && (
          <>
            <OtpBoxes
              length={6}
              value={f.OTP || ''}
              invalid={otpInvalid}
              errorText={fieldErrors.OTP || error}
              onChange={(code) => {
                updateField('OTP', code);
                if (error) patch({ error: '' });
              }}
            />
            {f.flow === 'Reset' && (
              <Input
                label="Password"
                variant="auth"
                value={f.Password || ''}
                errorText={fieldErrors.Password}
                on={(v) => updateField('Password', v)}
              />
            )}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              {resendSeconds > 0 ? (
                <Sub size={13}>Resend code in {resendSeconds}s</Sub>
              ) : (
                <B
                  kind="link"
                  title="Resend code"
                  on={() => {
                    setResendSeconds(30);
                    void run(async () => {
                      const res = await apiFetch<{ otp?: { devOtp?: string } }>(
                        '/auth/otp/send',
                        {
                          method: 'POST',
                          skipAuth: true,
                          body: {
                            phone: f.Phone,
                            purpose:
                              f.flow === 'Reset'
                                ? 'FORGOT_PASSWORD'
                                : 'REGISTER',
                          },
                        },
                      );
                      patch({ devOtp: res.otp?.devOtp || '' });
                    }, 'New verification code sent.');
                  }}
                />
              )}
              <B kind="link" title="Change number" on={() => back()} />
            </View>
          </>
        )}

        {page === 'Reset password' && (
          <Input
            label="Phone"
            variant="auth"
            value={f.Phone || ''}
            errorText={fieldErrors.Phone}
            on={(v) => updateField('Phone', v)}
          />
        )}

        <B
          busy={busy}
          title={
            login
              ? 'Sign in'
              : verify
                ? 'Verify code'
                : 'Send verification code'
          }
          on={submit}
        />
      </Panel>

      {verify && (
        <Panel variant="warm">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={18} color={c.primaryPressed} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={14} semibold color={c.text}>
                WhatsApp & SMS security
              </T>
              <Sub size={12}>
                Verification codes expire after 10 minutes. Never share your
                code with anyone.
              </Sub>
            </View>
          </View>
        </Panel>
      )}

      {login && (
        <View style={{ gap: 6, alignItems: 'center' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <Sub size={14}>New to S2C?</Sub>
            <B
              kind="link"
              title="Create account"
              on={() => {
                patch({ f: { Role: f.Role || 'Seller' }, step: 0 });
                go('Register');
              }}
            />
          </View>
          <B
            kind="link"
            title="Forgot password"
            on={() => {
              patch({ f: { Role: f.Role || 'Seller', Phone: f.Phone } });
              go('Reset password');
            }}
          />
        </View>
      )}
    </View>
  );
}
