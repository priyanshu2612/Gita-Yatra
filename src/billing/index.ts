/**
 * Billing boundary. The UI talks only to `BillingAdapter`. The mock below drives every purchase
 * state (success, pending, failure, cancel, restore) for the sandbox UI. To ship, implement the
 * same interface with StoreKit / Play Billing (or RevenueCat) and have the backend validate each
 * transaction before granting entitlement. Prices here are test hypotheses from the PRD.
 */
export type PlanId = 'monthly' | 'annual';

export interface Plan {
  id: PlanId;
  productId: string;
  priceINR: number;
  period: 'month' | 'year';
}

export const PLANS: Plan[] = [
  { id: 'monthly', productId: 'gy.sadhana.monthly', priceINR: 149, period: 'month' },
  { id: 'annual', productId: 'gy.sadhana.annual', priceINR: 999, period: 'year' },
];

export const formatINR = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export type PurchaseResult =
  | { status: 'success'; transactionId: string }
  | { status: 'pending' }
  | { status: 'failed'; reason: string }
  | { status: 'cancelled' };

export type RestoreResult = { status: 'restored'; productId: string; transactionId: string } | { status: 'nothing' } | { status: 'failed'; reason: string };

export interface BillingAdapter {
  purchase(productId: string): Promise<PurchaseResult>;
  restore(): Promise<RestoreResult>;
}

export type MockOutcome = 'success' | 'pending' | 'failed' | 'cancelled';

class MockBilling implements BillingAdapter {
  outcome: MockOutcome = 'success';
  private owned: { productId: string; transactionId: string } | null = null;
  private inFlight = false;

  setOutcome(o: MockOutcome) {
    this.outcome = o;
  }

  async purchase(productId: string): Promise<PurchaseResult> {
    // Duplicate-purchase protection: a second tap while one is running, or re-buying an owned plan.
    if (this.inFlight) return { status: 'pending' };
    if (this.owned?.productId === productId) return { status: 'success', transactionId: this.owned.transactionId };
    this.inFlight = true;
    try {
      await new Promise((r) => setTimeout(r, 900));
      switch (this.outcome) {
        case 'success': {
          const transactionId = `sandbox-${Date.now()}`;
          this.owned = { productId, transactionId };
          return { status: 'success', transactionId };
        }
        case 'pending':
          return { status: 'pending' };
        case 'cancelled':
          return { status: 'cancelled' };
        default:
          return { status: 'failed', reason: 'The payment could not be completed. You have not been charged.' };
      }
    } finally {
      this.inFlight = false;
    }
  }

  async restore(): Promise<RestoreResult> {
    await new Promise((r) => setTimeout(r, 700));
    if (this.owned) return { status: 'restored', ...this.owned };
    return { status: 'nothing' };
  }
}

export const mockBilling = new MockBilling();
export const billing: BillingAdapter = mockBilling;
