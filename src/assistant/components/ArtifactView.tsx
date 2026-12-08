import { sameSource } from "../citations";
import type { Artifact, EvidenceSource } from "../types";
import { CallMoments } from "./CallMoments";
import { CoachingCard } from "./CoachingCard";

type ArtifactViewProps = {
  turnId: string;
  artifact: Artifact;
  /** Every source in the artifact, de-duplicated, in reading order. All citation links open into this one list. */
  moments: EvidenceSource[];
  onOpenSource: (moments: EvidenceSource[], index: number) => void;
};

/** Picks the view for a structured result. Add a case here for a new artifact kind. */
export function ArtifactView({ turnId, artifact, moments, onOpenSource }: ArtifactViewProps) {
  switch (artifact.kind) {
    case "coaching-card":
      return <CoachingCard turnId={turnId} card={artifact.data} moments={moments} onOpenSource={onOpenSource} />;
    case "call-moments":
      return <CallMoments turnId={turnId} data={artifact.data} moments={moments} onOpenSource={onOpenSource} />;
    default: {
      // Compile-time: every kind is handled. Runtime: unknown data renders nothing rather than crashing.
      const unhandled: never = artifact;
      void unhandled;
      return null;
    }
  }
}

/** Where `source` sits in `moments`; 0 if it is somehow missing. */
export const indexOfSource = (moments: EvidenceSource[], source: EvidenceSource) =>
  Math.max(0, moments.findIndex((moment) => sameSource(moment, source)));
