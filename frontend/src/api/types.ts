export type Step = 'login' | 'totp' | 'trust' | 'reset' | 'enroll' | 'full';
export type User = { id: string; username: string; name: string; role: 'user' | 'admin'; twoFactor: boolean };
export type Session = { step: Step; user: User | null; passkeys: boolean; trustedDeviceDays: number };
// statsAccess: of the signed-in account
export type Settings = { statsAccess: boolean; require2fa: boolean; trustedDeviceDays: number; salonName: string; salonPhone: string } & SmsSettings;
export type SmsMode = 'auto' | 'demand' | 'never';
export type SmsSettings = { smsEnabled: boolean; smsAuto: boolean; smsTime: string; smsMonday: 'friday' | 'sunday'; smsDefaultMode: SmsMode; smsMonthlyCap: number; smsTemplate: string };

export type Client = {
  _id: string;
  nom: string;
  prenom?: string;
  adresse?: { rue?: string; codePostal?: string; ville?: string };
  tel?: string;
  // Main mobile, the one that receives the reminders
  mobile?: string;
  mobileLabel?: string;
  autresMobiles?: { label?: string; numero: string }[];
  email?: string;
  commentaire?: string;
  archive?: boolean;
  smsMode?: SmsMode;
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
// Client that looks like another one. similar: its animals with a close name, own being the name of the animal compared.
export type SimilarClient = ClientWithAnimals & { samePhone: boolean; similar: { _id: string; nom: string; own: string; decede?: boolean }[] };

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
  // State of the SMS reminder of the client for this day
  reminder?: ReminderState;
};

// Message already sent for a client and a day. start: hour announced ; count: number of messages
export type Reminder = { status: 'sending' | 'sent' | 'delivered' | 'failed'; at: string; start: string; count: number; error?: string; simulated: boolean };
export type ReminderState = Reminder['status'] | 'changed' | 'planned' | 'todo' | 'refused' | 'unreachable' | 'past';
export type ReminderRow = {
  client: Pick<Client, '_id' | 'nom' | 'prenom' | 'mobile' | 'tel'>;
  start: string;
  appointments: { _id: string; start: string; animal: string }[];
  phone: 'mobile' | 'missing' | 'landline' | 'foreign' | 'invalid';
  mode: SmsMode;
  state: ReminderState;
  reminder: Reminder | null;
};
export type SmsText = { text: string; length: number; parts: number };
export type RemindersOfDay = { day: string; rows: ReminderRow[]; sendAt: string; auto: boolean; month: { used: number; cap: number }; simulated: boolean; example: SmsText };
