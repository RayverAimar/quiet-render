import { BitBuffer } from "./bits";
import { reedSolomonRemainder } from "./gf256";
import { type InputSegment, writeSegment } from "./segments";
import { blockLayout, dataCodewordCount } from "./tables";
import type { Block, ErrorCorrectionLevel } from "./types";

const PAD_BYTES = [0xec, 0x11] as const;

export function dataCodewords(
  segments: readonly InputSegment[],
  version: number,
  ecl: ErrorCorrectionLevel,
): Uint8Array {
  const capacity = dataCodewordCount(version, ecl) * 8;
  const buffer = new BitBuffer();
  for (const segment of segments) writeSegment(buffer, segment, version);
  if (buffer.length > capacity) throw new RangeError("Segments exceed the symbol capacity");
  buffer.append(0, Math.min(4, capacity - buffer.length));
  buffer.append(0, (8 - (buffer.length % 8)) % 8);
  for (let i = 0; buffer.length < capacity; i++) buffer.append(PAD_BYTES[i % 2] ?? 0, 8);
  return buffer.toBytes();
}

export interface Interleaved {
  readonly codewords: Uint8Array;
  readonly blocks: readonly Block[];
  readonly blockOfCodeword: Uint16Array;
}

export function interleave(
  data: Uint8Array,
  version: number,
  ecl: ErrorCorrectionLevel,
): Interleaved {
  const { ecCodewordsPerBlock: ec, dataCodewords: sizes } = blockLayout(version, ecl);
  const dataBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const size of sizes) {
    dataBlocks.push(data.subarray(offset, offset + size));
    offset += size;
  }
  const ecBlocks = dataBlocks.map((block) => reedSolomonRemainder(block, ec));

  const total = offset + sizes.length * ec;
  const codewords = new Uint8Array(total);
  const blockOfCodeword = new Uint16Array(total);
  const indices: number[][] = sizes.map(() => []);
  let next = 0;
  const take = (block: number, value: number): void => {
    codewords[next] = value;
    blockOfCodeword[next] = block;
    indices[block]?.push(next);
    next++;
  };
  const longest = Math.max(...sizes);
  for (let i = 0; i < longest; i++) {
    dataBlocks.forEach((block, b) => {
      if (i < block.length) take(b, block[i] ?? 0);
    });
  }
  for (let i = 0; i < ec; i++) {
    ecBlocks.forEach((block, b) => {
      take(b, block[i] ?? 0);
    });
  }

  const blocks = sizes.map((size, b) => ({
    dataCodewords: size,
    ecCodewords: ec,
    codewordIndices: indices[b] ?? [],
  }));
  return { codewords, blocks, blockOfCodeword };
}
