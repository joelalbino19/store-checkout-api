export class FeesResponse {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export class ConsentResponse {
  token: string;
  permalink: string;
}

export class PaymentSetupResponse {
  publicKey: string;
  tokenizationUrl: string;
  terms: ConsentResponse;
  personalData: ConsentResponse;
}

export class CheckoutSetupResponse {
  fees: FeesResponse;
  payment: PaymentSetupResponse;
}
