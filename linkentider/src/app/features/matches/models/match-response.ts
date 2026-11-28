export interface MatchResponseDto {
  readonly id: string;
  readonly candidateId: string;
  readonly companyId: string;
  readonly jobId: string;
  readonly createdAt: string;
}

export interface MatchesPageResponseDto {
  readonly content: readonly MatchResponseDto[];
  readonly page: {
    readonly size: number;
    readonly number: number;
    readonly totalElements: number;
    readonly totalPages: number;
  };
}
