export interface SkillResponseDto {
  readonly skillId: string;
  readonly level: string;
  readonly skillName: string;
}

export interface JobResponseDto {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly addressId: string;
  readonly publisherId: string;
  readonly skills: readonly SkillResponseDto[];
}

export interface JobsPageResponseDto {
  readonly content: readonly JobResponseDto[];
  readonly page: {
    readonly size: number;
    readonly number: number;
    readonly totalElements: number;
    readonly totalPages: number;
  };
}
