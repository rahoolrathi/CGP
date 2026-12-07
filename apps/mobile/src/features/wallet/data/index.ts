import { HttpWalletRepository } from './HttpWalletRepository';
import type { WalletRepository } from './WalletRepository';

export const walletRepository: WalletRepository = new HttpWalletRepository();

export * from './model';
export type { WalletRepository } from './WalletRepository';
