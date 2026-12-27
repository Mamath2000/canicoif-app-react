export type Step = 'login' | 'totp' | 'reset' | 'enroll' | 'full';
export type User = { id: string; username: string; role: 'user' | 'admin'; twoFactor: boolean };
export type Session = { step: Step; user: User | null; passkeys: boolean; trustedDeviceDays: number };
export type Settings = { showStatsFlag: boolean; require2fa: boolean; trustedDeviceDays: number; salonName: string; salonPhone: string };

export type Client = {
  _id: string;
  nom: string;
  prenom?: string;
  adresse?: { rue?: string; codePostal?: string; ville?: string };
  tel?: string;
  mobile?: string;
  email?: string;
  commentaire?: string;
  archive?: boolean;
  createdAt?: string;
};

export type Animal = {
  _id: string;
  clientId: string;
  nom: string;
  espece: string;
  race?: string;
  taille?: string;
  couleur?: string;
  comportement?: string;
  dateNaissance?: string | null;
  activiteDefault?: string;
  tarif?: number | null;
  decede?: boolean;
};

export type AnimalWithClient = Animal & { client?: Client };
export type ClientWithAnimals = Client & { animaux: Animal[] };

export type Appointment = {
  _id: string;
  animalId?: string | null;
  title?: string;
  start: string;
  end: string;
  comment?: string;
  tarif?: number | null;
  highlight?: boolean;
  animal?: AnimalWithClient;
};
