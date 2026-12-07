export class BitBuffer {
  private data = new Uint8Array(64);
  private bits = 0;

  get length(): number {
    return this.bits;
  }

  append(value: number, count: number): void {
    if (count < 0 || count > 31 || value >>> count !== 0) {
      throw new RangeError(`Value ${value} does not fit in ${count} bits`);
    }
    this.reserve(this.bits + count);
    for (let i = count - 1; i >= 0; i--) {
      if ((value >>> i) & 1) {
        const at = this.bits;
        this.data[at >>> 3] = (this.data[at >>> 3] ?? 0) | (0x80 >>> (at & 7));
      }
      this.bits++;
    }
  }

  toBytes(): Uint8Array {
    return this.data.slice(0, (this.bits + 7) >>> 3);
  }

  private reserve(bitCount: number): void {
    const needed = (bitCount + 7) >>> 3;
    if (needed <= this.data.length) return;
    let next = this.data.length * 2;
    while (next < needed) next *= 2;
    const grown = new Uint8Array(next);
    grown.set(this.data);
    this.data = grown;
  }
}
