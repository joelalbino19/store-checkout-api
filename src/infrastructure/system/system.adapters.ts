import { randomUUID } from 'node:crypto';
import { Clock, IdGenerator } from '../../application/ports/system';

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

export class UuidGenerator extends IdGenerator {
  next(): string {
    return randomUUID();
  }
}
