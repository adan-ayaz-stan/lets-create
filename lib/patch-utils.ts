// lib/patch-utils.ts
import { applyPatch } from 'diff';

export function applyAIPatch(originalContent: string, unidiffPatch: string): string {
  const cleanedPatch = unidiffPatch.replace(/^```diff\n/g, "").replace(/\n```$/g, "");
  
  const result = applyPatch(originalContent, cleanedPatch);
  
  if (result === false) {
    throw new Error("The patch could not be applied. Please ensure you are using the correct file context.");
  }
  
  return result;
}