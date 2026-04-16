import { log } from '@graphprotocol/graph-ts';
import {
  ArbitrationRequested,
  BorrowerBTCTransferProofSubmitted,
  BorrowSuccessful,
  LenderBTCTransferProofSubmitted,
  OrderClosed,
  OrderTaken,
  RepaymentMade,
  TimeoutRepaymentMade
} from '../../generated/templates/Order/Order';
import {
  orderBorrowed,
  orderBorrowerPaymentProofSubmitted,
  orderClosed,
  orderLenderPaymentProofSubmitted,
  orderRepaid,
  orderTimeoutRepaid,
  takeOrder
} from '../entities/Order';
import { getRealSender } from '../utils/account-abstraction-helpers';

/**
 * First step after order creation, when a borrower accepts to take the (lending) order.
 * Order status is now TAKEN.
 */
export function handleOrderTaken(event: OrderTaken): void {
  // Get the real sender address, handling both regular and ERC-4337 (AA) transactions.
  // transaction.from is the bundler with AAs, so we can't use it.
  let realSender = getRealSender(event.transaction.input, event.transaction.from);

  // Log transaction details for debugging
  log.info('OrderTaken - Tx hash: {}, Transaction from: {}, Real sender: {}, Order address: {}, BTC address: {}', [
    event.transaction.hash.toHexString(),
    event.transaction.from.toHexString(),
    realSender.toHexString(),
    event.address.toHexString(),
    event.params.takerBtcAddress
  ]);

  takeOrder(
    event.address.toHexString(),
    realSender,
    event.params.takerBtcAddress,
    event.params.arbitratorFeeBtcAddress,
    event.block.timestamp.toI32()
  );
}

/**
 * Emitted when the proof of BTC payment from the borrower has been submitted (NOT verified yet).
 * Order status is now BORROWER_PROOF_SUBMITTED.
 */
export function handleBorrowerBtcTransferProofSubmitted(event: BorrowerBTCTransferProofSubmitted): void {
  orderBorrowerPaymentProofSubmitted(event.address.toHexString());
}

/**
 * Emitted when the proof of regular BTC unlock from the lender has been submitted (NOT verified yet).
 * Order status is now LENDER_PROOF_SUBMITTED.
 */
export function handleLenderBtcTransferProofSubmitted(event: LenderBTCTransferProofSubmitted): void {
  orderLenderPaymentProofSubmitted(event.address.toHexString());
}

/**
 * Emitted after the borrower's BTC payment has been proven, then claimBorrowedToken() has been called.
 * Lent tokens are not transfered to the borrower. Order status is now BORROWED.
 */
export function handleBorrowSuccessful(event: BorrowSuccessful): void {
  orderBorrowed(event.address.toHexString());
}

export function handleOrderClosed(event: OrderClosed): void {
  orderClosed(event.address.toHexString());
}

export function handleRepaymentMade(event: RepaymentMade): void {
  orderRepaid(event.address.toHexString(), event.block.timestamp);
}

export function handleArbitrationRequested(event: ArbitrationRequested): void {}

export function handleTimeoutRepaymentMade(event: TimeoutRepaymentMade): void {
  orderTimeoutRepaid(
    event.address.toHexString(),
    event.block.timestamp,
    event.params.repayer.toHexString(),
    event.params.repayerBtcAddress
  );
}
