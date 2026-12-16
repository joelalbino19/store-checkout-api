import { CheckoutRepository } from '../ports/checkout.repository';
import { Clock } from '../ports/system';
import { SyncPaymentUseCase } from './sync-payment.use-case';

const GRACE_PERIOD_MS = 30 * 1000;
const BATCH_SIZE = 20;

export class ReconcilePaymentsUseCase {
  constructor(
    private readonly checkouts: CheckoutRepository,
    private readonly syncPayment: SyncPaymentUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<number> {
    const startedBefore = new Date(this.clock.now().getTime() - GRACE_PERIOD_MS);
    const ids = await this.checkouts.findIdsAwaitingPayment(startedBefore, BATCH_SIZE);
    const results = await Promise.all(ids.map((id) => this.syncPayment.execute(id)));
    return results.filter((result) => result.isOk() && result.value.transaction.finalizedAt).length;
  }
}
