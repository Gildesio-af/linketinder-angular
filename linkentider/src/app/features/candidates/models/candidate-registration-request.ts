export interface CandidateRegistrationRequest {
  user: {
    name: string;
    email: string;
    password: string;
    description: string;
  };
  candidate: {
    cpf: string;
    lastName: string;
    birthDate: string;
  };
}
