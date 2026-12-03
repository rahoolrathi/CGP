import type { WalletPage, WalletQuery } from './model';

/** Reads the employee's coin ledger. Balances come from the server; the app never sums them. */
export interface WalletRepository {
  page(query: WalletQuery, cursor: string | null, limit: number): Promise<WalletPage>;
}
