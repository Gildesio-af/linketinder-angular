export interface PublicCandidate {
  readonly id: string;
  readonly displayName: string;
  readonly description: string;
  readonly skills: readonly string[];
  readonly locations?: readonly string[];
  readonly liked: boolean;
}
