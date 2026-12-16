import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { DomainError } from '../domain/domain-error';

export const findOrFail = <T>(
  query: Promise<T | null>,
  error: DomainError,
): ResultAsync<T, DomainError> =>
  ResultAsync.fromSafePromise(query).andThen((found) => (found ? okAsync(found) : errAsync(error)));
