/**
 * Semantic tone shared by the seller-report signal components.
 *
 * Mirrors DESIGN.md "The Semantic Status Rule": a contained four-role scale
 * encoding *state* (not decoration): success (green), warning (amber),
 * danger (red) and neutral (the resting "stable" state, rendered muted —
 * never a fifth hue).
 */
export type SignalTone = "success" | "warning" | "danger" | "neutral";
