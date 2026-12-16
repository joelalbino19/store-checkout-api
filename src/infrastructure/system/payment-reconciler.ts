import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ReconcilePaymentsUseCase } from '../../application/use-cases/reconcile-payments.use-case';

const INTERVAL_MS = 30 * 1000;

@Injectable()
export class PaymentReconciler implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(PaymentReconciler.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly reconcilePayments: ReconcilePaymentsUseCase) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), INTERVAL_MS);
    this.timer.unref();
  }

  beforeApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const settled = await this.reconcilePayments.execute();
      if (settled > 0) this.logger.log(`Pagos conciliados: ${settled}`);
    } catch (error) {
      this.logger.error('Falló la conciliación de pagos', error);
    } finally {
      this.running = false;
    }
  }
}
