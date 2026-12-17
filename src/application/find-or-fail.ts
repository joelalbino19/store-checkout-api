import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { DomainError } from '../domain/domain-error';

export const findOrFail = <T>(
  query: Promise<T | null>,
  error: DomainError,
  isVisible: (found: T) => boolean = () => true,
): ResultAsync<T, DomainError> =>
  ResultAsync.fromSafePromise(query).andThen((found) =>
    found && isVisible(found) ? okAsync(found) : errAsync(error),
  );
