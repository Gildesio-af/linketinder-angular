import type { AddressResponseDto } from '../../addresses/models/address';

export interface CompanyResponseDto {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly description: string;
  readonly cnpj: string;
  readonly addresses: readonly AddressResponseDto[];
}

export interface CompanyUpdateDto {
  name: string;
  email: string;
  description: string;
  cnpj: string;
}
