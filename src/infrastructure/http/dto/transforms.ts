import { Transform } from 'class-transformer';

export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export const Normalize = (pattern: RegExp) =>
  Transform(({ value }) =>
    typeof value === 'string' ? value.replace(pattern, '').toLowerCase() : value,
  );
