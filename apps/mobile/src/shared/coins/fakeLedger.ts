/**
 * One coin balance shared by every fake repository, standing in for the server's single
 * ledger, so fake data never shows different balances on different screens.
 */
let balance = 240;

export const fakeLedger = {
  balance: () => balance,
  change(delta: number) {
    balance += delta;
    return balance;
  },
};
