export type PathCommand =
  | { readonly type: "M" | "L"; readonly x: number; readonly y: number }
  | {
      readonly type: "Q";
      readonly x1: number;
      readonly y1: number;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: "A";
      readonly rx: number;
      readonly ry: number;
      readonly rotation: number;
      readonly largeArc: boolean;
      readonly sweep: boolean;
      readonly x: number;
      readonly y: number;
    }
  | { readonly type: "Z" };

const TOKEN = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|[A-Za-z]/g;
const ARITY: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, Q: 4, A: 7, Z: 0 };

/** Parses the path subset this package writes (M L H V Q A Z, absolute or relative) to absolute commands. */
export function parsePath(d: string): PathCommand[] {
  const tokens = d.match(TOKEN) ?? [];
  const commands: PathCommand[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let i = 0;
  while (i < tokens.length) {
    const letter = tokens[i++] as string;
    const upper = letter.toUpperCase();
    const arity = ARITY[upper];
    if (arity === undefined) throw new SyntaxError(`Unexpected path token "${letter}"`);
    const relative = letter !== upper;
    if (arity === 0) {
      commands.push({ type: "Z" });
      x = startX;
      y = startY;
      continue;
    }
    let implicit = upper;
    do {
      const n = tokens.slice(i, i + arity).map(Number);
      if (n.length < arity || n.some(Number.isNaN)) {
        throw new SyntaxError(`Path command "${letter}" is missing arguments`);
      }
      i += arity;
      const ox = relative ? x : 0;
      const oy = relative ? y : 0;
      const at = (k: number) => n[k] as number;
      switch (implicit) {
        case "M":
          x = startX = at(0) + ox;
          y = startY = at(1) + oy;
          commands.push({ type: "M", x, y });
          implicit = "L";
          break;
        case "L":
          x = at(0) + ox;
          y = at(1) + oy;
          commands.push({ type: "L", x, y });
          break;
        case "H":
          x = at(0) + ox;
          commands.push({ type: "L", x, y });
          break;
        case "V":
          y = at(0) + oy;
          commands.push({ type: "L", x, y });
          break;
        case "Q":
          commands.push({
            type: "Q",
            x1: at(0) + ox,
            y1: at(1) + oy,
            x: at(2) + ox,
            y: at(3) + oy,
          });
          x = at(2) + ox;
          y = at(3) + oy;
          break;
        default:
          commands.push({
            type: "A",
            rx: at(0),
            ry: at(1),
            rotation: at(2),
            largeArc: at(3) !== 0,
            sweep: at(4) !== 0,
            x: at(5) + ox,
            y: at(6) + oy,
          });
          x = at(5) + ox;
          y = at(6) + oy;
      }
    } while (i < tokens.length && !/^[A-Za-z]$/.test(tokens[i] as string));
  }
  return commands;
}
