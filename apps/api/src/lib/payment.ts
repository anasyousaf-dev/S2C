import crypto from 'node:crypto';
import { PaymentProvider, PaymentPurpose } from '@prisma/client';
import { config, isTestMode } from '../config';
import { AppError } from './errors';

export interface InitiatePaymentInput {
  paymentId: string;
  amountPaisa: number;
  purpose: PaymentPurpose;
  phone: string;
  description: string;
}

export interface InitiatePaymentResult {
  provider: PaymentProvider;
  providerRef: string;
  redirectUrl: string | null;
  payload: Record<string, string | number>;
  autoSucceed: boolean;
}

export interface CallbackVerificationResult {
  valid: boolean;
  paymentId: string;
  providerRef: string;
  succeeded: boolean;
  amountPaisa?: number;
}

export interface PaymentProviderAdapter {
  readonly provider: PaymentProvider;
  initiate(input: InitiatePaymentInput): InitiatePaymentResult;
  verifyCallback(body: Record<string, unknown>): CallbackVerificationResult;
}

class SimulatedPaymentProvider implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.SIMULATED;

  initiate(input: InitiatePaymentInput): InitiatePaymentResult {
    const providerRef = `SIM-${Date.now()}-${input.paymentId.slice(-6).toUpperCase()}`;
    return {
      provider: PaymentProvider.SIMULATED,
      providerRef,
      redirectUrl: null,
      payload: {
        mode: 'SIMULATED',
        paymentId: input.paymentId,
        providerRef,
        amountPaisa: input.amountPaisa,
      },
      autoSucceed: true,
    };
  }

  verifyCallback(body: Record<string, unknown>): CallbackVerificationResult {
    const paymentId = String(body.paymentId || '');
    const providerRef = String(body.providerRef || `SIM-CB-${Date.now()}`);
    const status = String(body.status || 'SUCCEEDED').toUpperCase();
    return {
      valid: Boolean(paymentId),
      paymentId,
      providerRef,
      succeeded: status === 'SUCCEEDED' || status === '000',
      amountPaisa: body.amountPaisa ? Number(body.amountPaisa) : undefined,
    };
  }
}

class JazzCashPaymentProvider implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.JAZZCASH;

  private sign(params: Record<string, string>): string {
    const salt = process.env.JAZZCASH_INTEGRITY_SALT || '';
    const sorted = Object.keys(params)
      .filter((k) => params[k] !== '' && k !== 'pp_SecureHash')
      .sort()
      .map((k) => params[k])
      .join('&');
    return crypto
      .createHmac('sha256', salt)
      .update(`${salt}&${sorted}`)
      .digest('hex')
      .toUpperCase();
  }

  initiate(input: InitiatePaymentInput): InitiatePaymentResult {
    const merchantId = process.env.JAZZCASH_MERCHANT_ID || '';
    const password = process.env.JAZZCASH_PASSWORD || '';
    const salt = process.env.JAZZCASH_INTEGRITY_SALT || '';
    if ((!merchantId || !password || !salt) && !isTestMode()) {
      throw new AppError(
        500,
        'JazzCash credentials missing (set JAZZCASH_MERCHANT_ID, JAZZCASH_PASSWORD, JAZZCASH_INTEGRITY_SALT)',
        'PAYMENT_PROVIDER_UNCONFIGURED',
      );
    }
    const providerRef = `JC-${Date.now()}-${input.paymentId.slice(-6).toUpperCase()}`;
    const fields: Record<string, string> = {
      pp_Version: '1.1',
      pp_TxnType: 'MWALLET',
      pp_MerchantID: merchantId || 'TEST_MERCHANT',
      pp_TxnRefNo: providerRef,
      pp_Amount: String(input.amountPaisa),
      pp_TxnCurrency: 'PKR',
      pp_BillReference: input.paymentId,
      pp_Description: input.description,
      pp_ReturnURL:
        process.env.JAZZCASH_RETURN_URL ||
        `${config.publicApiUrl}/payments/callback/jazzcash`,
    };
    const pp_SecureHash = salt ? this.sign(fields) : 'TEST_SIGNATURE';
    return {
      provider: PaymentProvider.JAZZCASH,
      providerRef,
      redirectUrl: 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
      payload: { ...fields, pp_SecureHash },
      autoSucceed: isTestMode(),
    };
  }

  verifyCallback(body: Record<string, unknown>): CallbackVerificationResult {
    const paymentId = String(body.pp_BillReference || body.paymentId || '');
    const providerRef = String(body.pp_TxnRefNo || body.providerRef || '');
    const responseCode = String(body.pp_ResponseCode || body.status || '');
    const salt = process.env.JAZZCASH_INTEGRITY_SALT || '';

    if (!isTestMode() && salt) {
      const provided = String(body.pp_SecureHash || '').toUpperCase();
      const stringFields: Record<string, string> = {};
      for (const [k, v] of Object.entries(body)) {
        if (k.startsWith('pp_') && k !== 'pp_SecureHash' && v != null) {
          stringFields[k] = String(v);
        }
      }
      const expected = this.sign(stringFields);
      if (provided !== expected) {
        return { valid: false, paymentId, providerRef, succeeded: false };
      }
    }

    return {
      valid: Boolean(paymentId),
      paymentId,
      providerRef: providerRef || `JC-CB-${Date.now()}`,
      succeeded: responseCode === '000' || responseCode.toUpperCase() === 'SUCCEEDED',
      amountPaisa: body.pp_Amount
        ? Number(body.pp_Amount)
        : body.amountPaisa
          ? Number(body.amountPaisa)
          : undefined,
    };
  }
}

class EasypaisaPaymentProvider implements PaymentProviderAdapter {
  readonly provider = PaymentProvider.EASYPAISA;

  initiate(input: InitiatePaymentInput): InitiatePaymentResult {
    const storeId = process.env.EASYPAISA_STORE_ID || '';
    const hashKey = process.env.EASYPAISA_HASH_KEY || '';
    if ((!storeId || !hashKey) && !isTestMode()) {
      throw new AppError(
        500,
        'Easypaisa credentials missing (set EASYPAISA_STORE_ID, EASYPAISA_HASH_KEY)',
        'PAYMENT_PROVIDER_UNCONFIGURED',
      );
    }
    const providerRef = `EP-${Date.now()}-${input.paymentId.slice(-6).toUpperCase()}`;
    return {
      provider: PaymentProvider.EASYPAISA,
      providerRef,
      redirectUrl: 'https://easypay.easypaisa.com.pk/easypay/Index.jsf',
      payload: {
        storeId: storeId || 'TEST_STORE',
        orderRefNum: input.paymentId,
        amount: (input.amountPaisa / 100).toFixed(2),
        providerRef,
      },
      autoSucceed: isTestMode(),
    };
  }

  verifyCallback(body: Record<string, unknown>): CallbackVerificationResult {
    const paymentId = String(body.orderRefNum || body.paymentId || '');
    const providerRef = String(body.transactionId || body.providerRef || `EP-CB-${Date.now()}`);
    const status = String(body.status || 'SUCCEEDED').toUpperCase();
    return {
      valid: Boolean(paymentId),
      paymentId,
      providerRef,
      succeeded: status === '0000' || status === 'SUCCEEDED' || status === 'PAID',
      amountPaisa: body.amountPaisa ? Number(body.amountPaisa) : undefined,
    };
  }
}

export function getPaymentProvider(preferred?: string): PaymentProviderAdapter {
  const key = (
    preferred ||
    (isTestMode() ? 'simulated' : process.env.PAYMENT_PROVIDER || 'jazzcash')
  ).toLowerCase();
  if (key === 'jazzcash') return new JazzCashPaymentProvider();
  if (key === 'easypaisa') return new EasypaisaPaymentProvider();
  if (!isTestMode() && process.env.NODE_ENV === 'production') {
    throw new AppError(
      500,
      'Simulated payment provider cannot be used in production',
      'PAYMENT_PROVIDER_UNCONFIGURED',
    );
  }
  return new SimulatedPaymentProvider();
}
