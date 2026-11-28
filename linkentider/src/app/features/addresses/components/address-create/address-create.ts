import {
  Component,
  DestroyRef,
  inject,
  input,
  OnChanges,
  output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FieldState, FormField, form, maxLength, required, validate } from '@angular/forms/signals';
import {
  catchError,
  combineLatest,
  filter,
  finalize,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  takeUntil,
} from 'rxjs';
import { AddressesApiService } from '../../data-access/addresses-api.service';
import { CountriesApiService } from '../../data-access/countries-api.service';
import type {
  AddressCreateDto,
  AddressResponseDto,
  AddressUpdateDto,
  CountryResponseDto,
} from '../../models/address';

@Component({
  selector: 'app-address-create',
  imports: [FormField],
  templateUrl: './address-create.html',
  styleUrls: ['../../../../shared/ui/form-controls.css'],
})
export class AddressCreate implements OnChanges {
  readonly userId = input.required<string>();
  readonly token = input.required<string>();
  readonly editingAddress = input<AddressResponseDto | null>(null);
  readonly created = output<AddressResponseDto>();
  readonly cancelled = output<void>();
  private readonly api = inject(AddressesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tokenChanges = toObservable(this.token);
  private readonly refresh = new Subject<void>();
  readonly fields = [
    { key: 'cep', label: 'CEP', max: 20, required: false, autocomplete: 'postal-code' },
    { key: 'street', label: 'Rua', max: 100, required: false, autocomplete: 'address-line1' },
    { key: 'number', label: 'Número', max: 10, required: false, autocomplete: 'off' },
    {
      key: 'complement',
      label: 'Complemento',
      max: 100,
      required: false,
      autocomplete: 'address-line2',
    },
    { key: 'neighborhood', label: 'Bairro', max: 100, required: false, autocomplete: 'off' },
    { key: 'city', label: 'Cidade', max: 100, required: true, autocomplete: 'address-level2' },
    { key: 'state', label: 'Estado', max: 100, required: true, autocomplete: 'address-level1' },
  ] as const;
  readonly draft = signal<Omit<AddressCreateDto, 'userId'>>({
    cep: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
    countryId: '',
  });
  readonly address = form(this.draft, (schema) => {
    for (const field of this.fields) {
      maxLength(schema[field.key], field.max, {
        message: `Use no máximo ${field.max} caracteres.`,
      });
      if (field.required)
        validate(schema[field.key], ({ value }) =>
          value().trim()
            ? null
            : { kind: 'required', message: `Informe ${field.label.toLowerCase()}.` },
        );
    }
    required(schema.countryId, { message: 'Selecione o país.' });
  });
  readonly countries = signal<readonly CountryResponseDto[]>([]);
  readonly loadingCountries = signal(true);
  readonly countriesError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['editingAddress']) return;
    const current = this.editingAddress();
    this.draft.set(
      current
        ? {
            cep: current.cep,
            street: current.street,
            number: current.number,
            complement: current.complement,
            neighborhood: current.neighborhood,
            city: current.city,
            state: current.state,
            countryId: current.countryId,
          }
        : {
            cep: '',
            street: '',
            number: '',
            complement: '',
            neighborhood: '',
            city: '',
            state: '',
            countryId: '',
          },
    );
    this.address().reset(this.draft());
  }

  constructor() {
    const countriesApi = inject(CountriesApiService);
    combineLatest([this.tokenChanges, this.refresh.pipe(startWith(undefined))])
      .pipe(
        switchMap(([token]) =>
          countriesApi.list(token).pipe(
            map((countries) => ({ countries, loading: false, error: null })),
            startWith({
              countries: [] as readonly CountryResponseDto[],
              loading: true,
              error: null,
            }),
            catchError(() =>
              of({
                countries: [] as readonly CountryResponseDto[],
                loading: false,
                error: 'Não foi possível carregar os países.',
              }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.countries.set(state.countries);
        this.loadingCountries.set(state.loading);
        this.countriesError.set(state.error);
      });
  }

  retryCountries(): void {
    this.refresh.next();
  }

  fieldError(field: FieldState<string>): string | undefined {
    return field.touched() ? field.errors()[0]?.message : undefined;
  }

  save(event: Event): void {
    event.preventDefault();
    if (
      this.address().invalid() ||
      this.saving() ||
      this.loadingCountries() ||
      !this.token() ||
      !this.userId()
    )
      return;
    this.saving.set(true);
    this.error.set(null);
    const token = this.token();
    const value = this.draft();
    const request = {
      ...value,
      city: value.city.trim(),
      state: value.state.trim(),
      userId: this.userId(),
    };
    const save$ = this.editingAddress()
      ? this.api.update(this.editingAddress()!.id, { ...request, userId: this.userId() }, token)
      : this.api.create({ ...request, userId: this.userId() }, token);
    save$
      .pipe(
        takeUntil(this.tokenChanges.pipe(filter((current) => current !== token))),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (address) => this.created.emit(address),
        error: () =>
          this.error.set(
            'Não foi possível salvar o endereço. Confira os campos e tente novamente.',
          ),
      });
  }
}
