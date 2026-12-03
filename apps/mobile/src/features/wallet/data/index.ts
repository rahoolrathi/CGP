import { FakeWalletRepository } from './FakeWalletRepository';
import { HttpWalletRepository } from './HttpWalletRepository';
import type { WalletRepository } from './WalletRepository';

/**
 * Picks the wallet data source. Fake data is the default until the backend ships;
 * set EXPO_PUBLIC_WALLET_SOURCE=api to use the real endpoint.
 */
function createRepository(): WalletRepository {
  if (process.env.EXPO_PUBLIC_WALLET_SOURCE === 'api') return new HttpWalletRepository();
  return new FakeWalletRepository();
}

export const walletRepository: WalletRepository = createRepository();

export * from './model';
export type { WalletRepository } from './WalletRepository';
