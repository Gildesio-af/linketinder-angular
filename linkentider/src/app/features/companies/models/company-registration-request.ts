export interface CompanyRegistrationRequest {
  user: {
    name: string;
    email: string;
    password: string;
    description: string;
  };
  company: {
    cnpj: string;
  };
}
