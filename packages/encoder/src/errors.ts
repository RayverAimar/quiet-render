export class DataTooLongError extends Error {
  override readonly name = "DataTooLongError";

  constructor(
    readonly bitsNeeded: number,
    readonly bitsAvailable: number,
  ) {
    super(
      Number.isFinite(bitsNeeded)
        ? `Data needs ${bitsNeeded} bits but the largest allowed symbol holds ${bitsAvailable}`
        : "A segment is longer than any allowed symbol can hold",
    );
  }
}
