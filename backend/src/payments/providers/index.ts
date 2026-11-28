import type { PaymentProvider } from "../payment.interface.js";
import { MockPaymentProvider, mockPaymentProvider } from "./mock.provider.js";
import {
  RazorpayPaymentProvider,
  razorpayPaymentProvider,
} from "./razorpay.provider.js";
import { AppError } from "../../utils/AppError.js";

class PaymentProviderRegistry {
  private providers: Map<string, PaymentProvider> = new Map();

  constructor() {
    this.register("mock", mockPaymentProvider);
    this.register("test", mockPaymentProvider);
    this.register("razorpay", razorpayPaymentProvider);
  }

  public register(name: string, provider: PaymentProvider): void {
    this.providers.set(name.toLowerCase(), provider);
  }

  public getProvider(name?: string): PaymentProvider {
    const hasRazorpayKeys = Boolean(
      process.env["RAZORPAY_KEY_ID"] && process.env["RAZORPAY_KEY_SECRET"]
    );
    const providerName = (
      name ||
      process.env["PAYMENT_PROVIDER"] ||
      (hasRazorpayKeys ? "razorpay" : "mock")
    ).toLowerCase();

    if (
      process.env["NODE_ENV"] === "production" &&
      (providerName === "mock" || providerName === "test")
    ) {
      throw new AppError("Mock payment provider is disabled in production", 500);
    }

    const provider = this.providers.get(providerName);
    if (!provider) {
      throw new AppError(`Unsupported payment provider: ${providerName}`, 400);
    }
    return provider;
  }
}

export const providerRegistry = new PaymentProviderRegistry();

export function getPaymentProvider(name?: string): PaymentProvider {
  return providerRegistry.getProvider(name);
}

export { MockPaymentProvider, RazorpayPaymentProvider };
