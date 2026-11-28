export interface CompanyLikeResponseDto {
  readonly companyId: string;
  readonly candidateId: string;
}

export interface CompanyLikesPageResponseDto {
  readonly content: readonly CompanyLikeResponseDto[];
  readonly page: {
    readonly size: number;
    readonly number: number;
    readonly totalElements: number;
    readonly totalPages: number;
  };
}
