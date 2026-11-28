export interface AddressResponseDto {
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

export interface AddressCreateDto {
  userId: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  countryId: string;
}

export interface AddressUpdateDto extends Omit<AddressCreateDto, 'userId'> {
  userId: string;
}

export interface CountryResponseDto {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

export function summarizeAddress(address: AddressResponseDto): string {
  return [
    [address.street, address.number].filter(Boolean).join(', '),
    address.complement,
    address.neighborhood,
    [address.city, address.state].filter(Boolean).join(' / '),
    address.countryName,
    address.cep,
  ]
    .filter(Boolean)
    .join(' — ');
}
