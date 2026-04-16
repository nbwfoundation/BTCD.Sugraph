import { log } from '@graphprotocol/graph-ts';
import { OrderCreated } from '../../generated/LoanContract/LoanContract';
import { Order } from '../../generated/templates';
import { contractToGqlOrderType, createOrder } from '../entities/Order';
import { createOrderChange } from '../entities/OrderChange';
import { getRealSender } from '../utils/account-abstraction-helpers';

export function handleOrderCreated(event: OrderCreated): void {
  // Get the real sender address, handling both regular and ERC-4337 (AA) transactions.
  // transaction.from is the bundler with AAs, so we can't use it.
  let realSender = getRealSender(event.transaction.input, event.transaction.from);

  // Log transaction details for debugging
  log.info('OrderCreated - Tx hash: {}, Transaction from: {}, Real sender: {}, Order ID: {}, Order Type: {}', [
    event.transaction.hash.toHexString(),
    event.transaction.from.toHexString(),
    realSender.toHexString(),
    event.params.orderId.toHexString(),
    event.params.orderType.toString()
  ]);

  createOrder(
    realSender,
    event.params.orderId.toHexString(),
    contractToGqlOrderType(event.params.orderType, -1), // LENDING / BORROW
    event.params.token,
    event.params.tokenAmount,
    event.params.collateral,
    event.block.timestamp.toI32()
  );
  createOrderChange(event, event.params.orderId.toHexString(), 'CREATED');

  // Start indexing every new order contract events dynamically
  Order.create(event.params.orderId);
}
