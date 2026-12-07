/** Own keys only: an asset id like "constructor" must not resolve to an Object.prototype member. */
export function logoFor<T>(
  logos: Readonly<Record<string, T>> | undefined,
  id: string,
): T | undefined {
  return logos !== undefined && Object.hasOwn(logos, id) ? logos[id] : undefined;
}
