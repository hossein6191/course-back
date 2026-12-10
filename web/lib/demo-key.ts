// The demo lab's one server secret, DEMO_KEY, read forgivingly from the host's environment, and the account
// derived from it: keccak256 of the key's 32 bytes followed by the label "lab". The same key pasted with or
// without 0x, in quotes, with spaces or in capitals always gives the same lab. Nothing here prints the key; a
// problem is named in words that never repeat it. Pure, so node runs it in tests/unit.

import { concat, hexToBytes, keccak256, stringToBytes } from "viem";
import { privateKeyToAddress } from "viem/accounts";

export const NO_KEY = "no key set";
export const BAD_KEY = "the key set is not a 0x private key of 64 hex characters";

/** secp256k1's group order: a private key is a number from 1 to n - 1. */
const N = BigInt("0x" + "fffffffffffffffffffffffffffffffe" + "baaedce6af48a03bbfd25e8cd0364141");

const unwrap = (raw: string | undefined) =>
  String(raw ?? "")
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, "");

/** The key as it was pasted, made usable when it can be: lowercase, with its 0x. */
export function cleanKey(raw: string | undefined): string {
  let key = unwrap(raw);
  if (/^[0-9a-fA-F]{64}$/.test(key)) key = "0x" + key;
  if (/^0[xX][0-9a-fA-F]{64}$/.test(key)) key = "0x" + key.slice(2).toLowerCase();
  return key;
}

/** "" when the key can be used, else exactly which problem it is. */
export function keyProblem(raw: string | undefined): string {
  if (!unwrap(raw)) return NO_KEY;
  if (!/^0x[0-9a-f]{64}$/.test(cleanKey(raw))) return BAD_KEY;
  return "";
}

/** The lab's private key and lowercase address, or null when the key is unusable. */
export function deriveLab(raw: string | undefined): { key: `0x${string}`; address: string } | null {
  if (keyProblem(raw)) return null;
  const k = keccak256(concat([hexToBytes(cleanKey(raw) as `0x${string}`), stringToBytes("lab")]));
  const n = BigInt(k);
  if (!(n > 0n && n < N)) return null;
  return { key: k, address: privateKeyToAddress(k).toLowerCase() };
}
