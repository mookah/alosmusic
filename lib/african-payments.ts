export const SUPPORTED_CURRENCIES = [
  "ZMW",
  "NGN",
  "KES",
  "GHS",
  "ZAR",
  "TZS",
  "UGX",
  "USD",
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export type PaymentMethodOption = {
  id: string;
  label: string;
  subtitle: string;
  kind: "mobile_money" | "card" | "bank";
};

export const CURRENCY_META: Record<
  SupportedCurrency,
  {
    name: string;
    country: string;
    tipPresetsMajor: number[];
    minTipMinor: number;
    maxTipMinor: number;
    methods: PaymentMethodOption[];
  }
> = {
  ZMW: {
    name: "Zambian Kwacha",
    country: "Zambia",
    tipPresetsMajor: [10, 25, 50, 100],
    minTipMinor: 200,
    maxTipMinor: 5000000,
    methods: [
      {
        id: "mobilemoneyzambia",
        label: "Mobile Money (Zambia)",
        subtitle: "MTN MoMo, Airtel Money, Zamtel",
        kind: "mobile_money",
      },
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard",
        kind: "card",
      },
    ],
  },
  KES: {
    name: "Kenyan Shilling",
    country: "Kenya",
    tipPresetsMajor: [100, 250, 500, 1000],
    minTipMinor: 2000,
    maxTipMinor: 50000000,
    methods: [
      {
        id: "mpesa",
        label: "M-Pesa",
        subtitle: "Safaricom M-Pesa instant STK push",
        kind: "mobile_money",
      },
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard",
        kind: "card",
      },
    ],
  },
  NGN: {
    name: "Nigerian Naira",
    country: "Nigeria",
    tipPresetsMajor: [500, 1500, 3000, 5000],
    minTipMinor: 10000,
    maxTipMinor: 200000000,
    methods: [
      {
        id: "card",
        label: "Card (Visa / Mastercard / Verve)",
        subtitle: "Instant local & international cards",
        kind: "card",
      },
      {
        id: "banktransfer",
        label: "Bank Transfer / USSD",
        subtitle: "Instant Nigerian bank transfer",
        kind: "bank",
      },
    ],
  },
  GHS: {
    name: "Ghanaian Cedi",
    country: "Ghana",
    tipPresetsMajor: [10, 25, 50, 100],
    minTipMinor: 200,
    maxTipMinor: 5000000,
    methods: [
      {
        id: "mobilemoneyghana",
        label: "Mobile Money (Ghana)",
        subtitle: "MTN MoMo, Telecel, AirtelTigo",
        kind: "mobile_money",
      },
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard",
        kind: "card",
      },
    ],
  },
  ZAR: {
    name: "South African Rand",
    country: "South Africa",
    tipPresetsMajor: [20, 50, 100, 250],
    minTipMinor: 500,
    maxTipMinor: 10000000,
    methods: [
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard",
        kind: "card",
      },
    ],
  },
  TZS: {
    name: "Tanzanian Shilling",
    country: "Tanzania",
    tipPresetsMajor: [2000, 5000, 10000, 25000],
    minTipMinor: 100000,
    maxTipMinor: 500000000,
    methods: [
      {
        id: "mpesa",
        label: "Mobile Money (Tanzania)",
        subtitle: "M-Pesa, Tigo Pesa, Airtel Money",
        kind: "mobile_money",
      },
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard",
        kind: "card",
      },
    ],
  },
  UGX: {
    name: "Ugandan Shilling",
    country: "Uganda",
    tipPresetsMajor: [2000, 5000, 10000, 25000],
    minTipMinor: 100000,
    maxTipMinor: 500000000,
    methods: [
      {
        id: "mobilemoneyuganda",
        label: "Mobile Money (Uganda)",
        subtitle: "MTN MoMo, Airtel Money",
        kind: "mobile_money",
      },
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard",
        kind: "card",
      },
    ],
  },
  USD: {
    name: "US Dollar",
    country: "Global / Diaspora",
    tipPresetsMajor: [2, 5, 10, 25],
    minTipMinor: 100,
    maxTipMinor: 1000000,
    methods: [
      {
        id: "card",
        label: "Debit / Credit Card",
        subtitle: "Visa, Mastercard, Amex",
        kind: "card",
      },
    ],
  },
};

export const ALL_PAYMENT_METHODS = [
  "card",
  "mobilemoneyzambia",
  "mpesa",
  "mobilemoneyghana",
  "mobilemoneyuganda",
  "mobilemoneyrwanda",
  "mobilemoneyfranco",
  "banktransfer",
  "ussd",
] as const;

export function isSupportedCurrency(value: unknown): value is SupportedCurrency {
  return (
    typeof value === "string" &&
    (SUPPORTED_CURRENCIES as readonly string[]).includes(value)
  );
}

export function isMethodAllowedForCurrency(
  currency: SupportedCurrency,
  method: string,
) {
  if (method === "card") return true;
  return CURRENCY_META[currency].methods.some((m) => m.id === method);
}

export function formatMoney(currency: string, minor: number) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}
