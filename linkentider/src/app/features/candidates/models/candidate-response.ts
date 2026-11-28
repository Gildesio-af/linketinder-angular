import type { SkillResponseDto } from '../../jobs/models/job-response';

export interface CandidateResponseDto {
  readonly id: string;
  readonly name: string;
  readonly lastName: string;
  readonly email: string;
  readonly description: string;
  readonly birthDate: string;
  readonly skills: readonly SkillResponseDto[];
}

export interface CandidateAddressResponseDto {
  readonly id: string;
  readonly userId: string;
  readonly cep: string;
  readonly street: string;
  readonly number: string;
  readonly complement: string;
  readonly neighborhood: string;
  readonly city: string;
  readonly state: string;
  readonly countryId: string;
  readonly countryName: string;
  readonly countryCode: string;
}

export interface CandidateListResponseDto extends CandidateResponseDto {
  readonly cpf: string;
  readonly addresses: readonly CandidateAddressResponseDto[];
}

export interface CandidatesPageResponseDto {
  readonly content: readonly CandidateListResponseDto[];
  readonly page: {
    readonly size: number;
    readonly number: number;
    readonly totalElements: number;
    readonly totalPages: number;
  };
}
