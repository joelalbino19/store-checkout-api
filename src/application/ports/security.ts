export abstract class PasswordVerifier {
  abstract verify(password: string, hash: string | null): Promise<boolean>;
}

export abstract class SessionTokens {
  abstract next(): string;
  abstract hash(token: string): string;
}
