export interface CustomerData {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
}

export interface Customer extends CustomerData {
  readonly id: string;
}
