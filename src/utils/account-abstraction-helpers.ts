import { Address, Bytes, log } from '@graphprotocol/graph-ts';

/**
 * Returns the actual sender for transactions.
 * - For ERC-4337 handleOps, extracts the first UserOperation.sender
 * - Otherwise, falls back to the transaction.from provided by the caller
 */
export function getRealSender(transactionInput: Bytes, fallbackFrom: Address): Address {
  return extractSenderFromHandleOpsOrFallback(transactionInput, fallbackFrom);
}

/**
 * Parses calldata for handleOps((UserOperation)[],address) and returns the first op.sender.
 * ABI layout:
 * - 4 bytes selector
 * - 32 bytes offset to ops array
 * - 32 bytes beneficiary (ignored)
 * - at selector+opsOffset: [
 *     32 bytes length (N),
 *     N x 32 bytes element offsets (since UserOperation is dynamic),
 *     element payloads ...
 *   ]
 * For the first element, jump to its offset, then the first 32 bytes of the tuple head
 * is the sender address (right-most 20 bytes of the 32-byte word).
 *
 * NOTE:
 * - Algorithm written by GPT5.
 * - Reason for custom parser is because ethereum.decode() from the graph protocol didn't work,
 * always failed to parse.
 */
function extractSenderFromHandleOpsOrFallback(input: Bytes, fallbackFrom: Address): Address {
  if (input.length < 4 + 32 + 32) {
    log.info('AA extract: input too short. length={} min={}', [input.length.toString(), (4 + 32 + 32).toString()]);
    return fallbackFrom;
  }

  log.info('extractSenderFromHandleOpsOrFallback - input: {}', [input.toHexString()]);

  let hex = input.toHexString();
  // Bytes.toHexString returns lowercase; avoid toLowerCase to keep compatibility
  let selector = hex.substr(2, 8);
  if (selector != '1fad948c') {
    log.info('AA extract: selector mismatch. got={} expected=1fad948c', [selector]);
    return fallbackFrom;
  }

  // Read ops offset from the first 32-byte slot after selector
  // Offsets are relative to the start of the parameters block (immediately after selector)
  let opsOffsetHex = hex.substr(10, 64);
  let opsOffset = parseHexWordToI32(opsOffsetHex);
  log.info('AA extract: opsOffsetHex={}, opsOffset={}', [opsOffsetHex, opsOffset.toString()]);

  // Compute start of ops array in bytes from beginning of calldata
  let opsStartByte = 4 + opsOffset;
  if (!isByteRangeWithinInput(opsStartByte, 32, input.length)) {
    log.info('AA extract: opsStartByte OOB. opsStartByte={} totalBytes={}', [
      opsStartByte.toString(),
      input.length.toString()
    ]);
    return fallbackFrom;
  }

  // Read ops length (N)
  let opsLenHexStart = byteToHexIndex(opsStartByte);
  let opsLenHex = hex.substr(opsLenHexStart, 64);
  let numOps = parseHexWordToI32(opsLenHex);
  if (numOps == 0) {
    log.info('AA extract: ops array empty. opsLenHex={} numOps={}', [opsLenHex, numOps.toString()]);
    return fallbackFrom;
  }

  // For dynamic array of dynamic elements, next comes N offsets relative to the start of the
  // array CONTENT (i.e., right after the length word).
  // Compute the start of the array content region (after the 32-byte length word)
  let opsContentStartByte = opsStartByte + 32;
  let firstElemOffsetHexStart = byteToHexIndex(opsContentStartByte); // first offset word
  if (!isHexRangeWithin(hex, firstElemOffsetHexStart, 64)) {
    log.info('AA extract: firstElemOffsetHexStart OOB. start={} hexLen={}', [
      firstElemOffsetHexStart.toString(),
      hex.length.toString()
    ]);
    return fallbackFrom;
  }
  let firstElemOffsetHex = hex.substr(firstElemOffsetHexStart, 64);
  let firstElemOffset = parseHexWordToI32(firstElemOffsetHex);
  log.info('AA extract: opsContentStartByte={} firstElemOffsetHex={} firstElemOffset={}', [
    opsContentStartByte.toString(),
    firstElemOffsetHex,
    firstElemOffset.toString()
  ]);

  // Start of first tuple (relative to calldata)
  // Offsets are relative to the start of the array content region (after the length word)
  let firstElemStartByte = opsContentStartByte + firstElemOffset;
  if (!isByteRangeWithinInput(firstElemStartByte, 32, input.length)) {
    log.info('AA extract: firstElemStartByte OOB. firstElemStartByte={} totalBytes={}', [
      firstElemStartByte.toString(),
      input.length.toString()
    ]);
    return fallbackFrom;
  }

  // First slot of tuple head is sender (address padded to 32 bytes)
  let senderSlotHexStart = byteToHexIndex(firstElemStartByte);
  let senderSlotHex = hex.substr(senderSlotHexStart, 64);
  let senderHex = senderSlotHex.substr(24, 40);
  log.info('AA extract: senderSlotHexStart={} senderSlotHex={} senderHex={}', [
    senderSlotHexStart.toString(),
    senderSlotHex,
    senderHex
  ]);

  let senderStr = '0x' + senderHex;
  if (!isValidAddressHex(senderHex)) {
    log.warning('extractSenderFromHandleOps - Invalid address hex {}', [senderStr]);
    return fallbackFrom;
  }
  let sender = Address.fromString(senderStr);
  log.info('extractSenderFromHandleOps - sender: {}', [sender.toHexString()]);
  return sender;
}

function byteToHexIndex(bytePos: i32): i32 {
  return 2 + (bytePos as i32) * 2; // skip 0x
}

function isHexRangeWithin(hex: string, start: i32, length: i32): boolean {
  return start >= 0 && start + length <= hex.length;
}

function isByteRangeWithinInput(startByte: i32, neededBytes: i32, totalBytes: i32): boolean {
  return startByte >= 0 && startByte + neededBytes <= totalBytes;
}

function parseHexWordToI32(hexWord: string): i32 {
  // Expects a 64-char hex string (32 bytes). Parses to i32 assuming value fits.
  let result: i32 = 0;
  for (let i = 0; i < hexWord.length; i++) {
    let code = hexWord.charCodeAt(i);
    let nibble = hexNibbleToI32(code);
    if (nibble < 0) {
      // stop parsing on invalid char
      break;
    }
    // result = (result << 4) + nibble
    result = (result << 4) + nibble;
  }
  return result;
}

function hexNibbleToI32(code: i32): i32 {
  // '0'-'9'
  if (code >= 48 && code <= 57) return code - 48;
  // 'A'-'F'
  if (code >= 65 && code <= 70) return code - 55;
  // 'a'-'f'
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function isValidAddressHex(hex40: string): boolean {
  if (hex40.length != 40) return false;
  for (let i = 0; i < hex40.length; i++) {
    if (hexNibbleToI32(hex40.charCodeAt(i)) < 0) return false;
  }
  return true;
}
