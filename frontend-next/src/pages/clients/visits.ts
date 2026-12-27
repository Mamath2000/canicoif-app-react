import type { Animal, Appointment, Client } from '../../api/types';
import { relativeInstant } from '../../lib/time';

export type AnimalFile = Animal & { appointments: Appointment[] };
export type ClientFile = Client & { animaux: AnimalFile[] };
export type Visit = Appointment & { animalName: string; upcoming: boolean };

// All the appointments of the animals of a client, from the latest to the oldest
export function visitsOf(animals: AnimalFile[], now = new Date()): Visit[] {
  return animals
    .flatMap((animal) => animal.appointments.map((a) => ({ ...a, animalName: animal.nom, upcoming: new Date(a.start) > now })))
    .sort((a, b) => b.start.localeCompare(a.start));
}

// "Prochain rendez-vous : aujourd'hui à 14:30", or the last visit
export function visitSummary({ appointments }: AnimalFile, now = new Date()): string {
  const starts = appointments.map((a) => a.start).sort();
  const next = starts.find((start) => new Date(start) > now);
  if (next) return `Prochain rendez-vous : ${relativeInstant(next)}`;
  const last = starts.at(-1);
  return last ? `Dernière visite : ${relativeInstant(last).replace(/ à .*/, '')}` : 'Aucun rendez-vous';
}

// Living animals first, then by name
export const sortAnimals = <T extends Animal>(animals: T[]) => [...animals].sort((a, b) => Number(Boolean(a.decede)) - Number(Boolean(b.decede)) || a.nom.localeCompare(b.nom, 'fr'));
