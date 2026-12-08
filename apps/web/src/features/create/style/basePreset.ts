import { type Design, PRESET_IDS, type PresetId } from "@quiet-render/render";
import { useEffect } from "react";
import { sameValue } from "../../../lib/sameValue";
import { createPersistentStore, createStore, useStore } from "../../../lib/store";
import { matchingLook, matchingPreset, type Presets } from "./presets";

// The template a design started from, for a design whose shapes no longer say it.
const baseStore = createPersistentStore<PresetId>(
  "quiet-render:base-template",
  (raw) => PRESET_IDS.find((id) => id === raw),
  () => "classic",
);

export interface PickedLook {
  readonly id: PresetId;
  /** The design as the look left it, logo aside. */
  readonly applied: Design;
}

const pickedStore = createStore<PickedLook | undefined>(undefined);

export function pickedLook(id: PresetId, applied: Design): PickedLook {
  return { id, applied: { ...applied, logo: null } };
}

export interface BaseLook {
  readonly base: PresetId;
  readonly look: PresetId | undefined;
  /** Something the look set was edited since. */
  readonly custom: boolean;
  /** Exactly the template, with nothing of the person's own kept. */
  readonly exact: boolean;
}

export function baseLook(
  design: Design,
  presets: Presets,
  stored: PresetId,
  picked: PickedLook | undefined,
): BaseLook {
  const look = matchingLook(design, presets, stored);
  const base = look ?? stored;
  const asPicked = picked?.id === base && sameValue(picked.applied, { ...design, logo: null });
  const exact = matchingPreset(design, presets) !== undefined;
  return { base, look, custom: !asPicked && !exact, exact };
}

/** The look just picked is its own name until something it set is edited. */
export function rememberLook(id: PresetId, applied: Design): void {
  baseStore.set(id);
  pickedStore.set(pickedLook(id, applied));
}

/** The look `design` wears, else the last it was based on; read anew, so undo stays true. */
export function useBasePreset(design: Design, presets: Presets): BaseLook {
  const state = baseLook(design, presets, useStore(baseStore), useStore(pickedStore));
  const { look } = state;
  useEffect(() => {
    if (look) baseStore.set(look);
  }, [look]);
  return state;
}
