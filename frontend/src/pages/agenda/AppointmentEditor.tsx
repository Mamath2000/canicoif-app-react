import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { api, emit, errorMessage, newId } from '../../api/client';
import type { Animal, AnimalWithClient, Appointment, Client } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { ageText, animalLabel, behaviourTone, clientName, defaultTitle, describeAnimal, isDefaultTitle, isNotable, labelledPhone, mobilesOf, parsePrice, phoneLink, phoneText, priceInput, priceText } from '../../lib/animals';
import { CLOSING, DAY_END, OPENING, slotError, STEP, type Slot } from '../../lib/schedule';
import { durationText, minutesOf, parisDay, parisTime, shortDate, timeOf, toInstant } from '../../lib/time';
import Confirm from '../../ui/Confirm';
import Field from '../../ui/Field';
import Icon from '../../ui/Icon';
import OtherMobiles from '../../ui/OtherMobiles';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import AnimalPicker from './AnimalPicker';
import ReminderBlock from '../reminders/ReminderBlock';
import { useSession } from '../../app/session';
import NewClientDialog from './NewClientDialog';

type AnimalFile = Animal & { client?: Client; appointments?: Appointment[] };
type Props = {
  appointment?: Appointment;
  slot: Slot;
  // New appointment: animal, or client whose animal must be chosen
  animalId?: string;
  onClose: () => void;
  // saved: what is now stored
  onSaved: (day: string, saved?: Appointment) => void;
  onDirty: (dirty: boolean) => void;
};

// Very short screen: tighter spacing, so that the panel of a computer has no scroll bar
const VERY_SHORT = '@media (min-width: 900px) and (max-height: 640px)';
const COLUMNS = { display: 'grid', gap: '8px 10px' };

// Creation and change of an appointment: side panel on a computer, whole screen on a phone
export default function AppointmentEditor({ appointment, slot, animalId: initialAnimalId, onClose, onSaved, onDirty }: Props) {
  const { settings } = useSession();
  const phone = usePhone();
  const [id] = useState(() => appointment?._id || newId());
  const [animalId, setAnimalId] = useState(appointment ? appointment.animalId || null : initialAnimalId || null);
  const [form, setForm] = useState(() => ({
    ...slot,
    title: appointment?.title || '',
    comment: appointment?.comment || '',
    price: priceInput(appointment?.tarif),
    highlight: Boolean(appointment?.highlight),
  }));
  const [customTitle, setCustomTitle] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);

  const { data: file } = useFetch<AnimalFile>(animalId ? `/api/animaux/${animalId}?withClient=true&withAppointments=true` : null, { failure: "La fiche de l'animal n'a pas été chargée." });
  // Known at once from the agenda, then completed by the file
  const animal: AnimalWithClient | undefined = file || (animalId && animalId === appointment?.animalId ? appointment.animal : undefined);
  const client = animal?.client;

  const [edited, setEdited] = useState(false);
  const change = (changes: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...changes }));
    setEdited(true);
    onDirty(true);
  };

  // New appointment placed elsewhere in the agenda: only the date and hours change
  const [placed, setPlaced] = useState(slot);
  if (!appointment && (slot.day !== placed.day || slot.start !== placed.start || slot.end !== placed.end)) {
    setPlaced(slot);
    setForm((f) => ({ ...f, ...slot }));
  }

  // Usual activity and price of the animal, for a new choice of animal
  const [prefilledFor, setPrefilledFor] = useState(appointment?.animalId || null);
  if (file && file._id !== prefilledFor) {
    setPrefilledFor(file._id);
    setForm((f) => ({ ...f, title: defaultTitle(file), comment: file.activiteDefault || '', price: priceInput(file.tarif) }));
  }
  const attach = (chosen: string) => { setAnimalId(chosen); setCustomTitle(false); onDirty(true); };
  const detach = () => { setAnimalId(null); setPrefilledFor(null); change({ title: '', comment: '', price: '' }); };

  useEffect(() => () => onDirty(false), [onDirty]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const price = parsePrice(form.price);
    const invalid = slotError(form) || (price === undefined ? "Le tarif n'est pas un montant." : '') || (!animalId && !form.title.trim() ? 'Choisir un animal ou saisir un titre.' : '');
    setError(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      const body = {
        animalId, title: form.title.trim(), comment: form.comment.trim(), tarif: price, highlight: form.highlight,
        start: toInstant(form.day, form.start).toISOString(), end: toInstant(form.day, form.end).toISOString(),
      };
      if (appointment) await api.put(`/api/appointments/${id}`, body);
      else await api.post('/api/appointments', { _id: id, ...body });
      emit('changed');
      onSaved(form.day, { _id: id, ...body, animal });
    } catch (err) {
      setError(errorMessage(err, "Le rendez-vous n'a pas été enregistré."));
      setSaving(false);
    }
  };

  const heading = animal ? animalLabel(animal) : appointment ? form.title || 'Rendez-vous' : 'Nouveau rendez-vous';
  const mobile = client?.mobile || client?.tel;
  const visits = file?.appointments?.filter((a) => a._id !== id && a.start < toInstant(slot.day, slot.start).toISOString()).slice(0, 3);
  const showTitle = !animalId || customTitle || Boolean(animal && !isDefaultTitle(form.title, animal));
  const minutes = minutesOf(form.end || '00:00') - minutesOf(form.start || '00:00');
  // Until the closing, and at least 4 hours: an appointment may end later
  const from = form.start ? minutesOf(form.start) : OPENING;
  const durations = Array.from({ length: Math.floor(Math.min(Math.max(CLOSING - from, 240), DAY_END - from) / STEP) }, (_, i) => (i + 1) * STEP);
  if (minutes > 0 && !durations.includes(minutes)) durations.push(minutes);

  const identity = animal && (
    <>
      <Typography color="textSecondary">{describeAnimal(animal)}</Typography>
      <Box sx={{ display: 'flex', gap: '6px', flexWrap: 'wrap', pt: '8px' }}>
        {isNotable(animal.comportement) && <Tag tone={behaviourTone(animal.comportement)}>{animal.comportement}</Tag>}
        {ageText(animal.dateNaissance) && <Tag>{ageText(animal.dateNaissance)}</Tag>}
        {animal.decede && <Tag tone="error">Décédé</Tag>}
      </Box>
    </>
  );

  // The reminder is about the saved appointment
  const reminder = settings.smsEnabled && appointment && client && animalId === appointment.animalId && !animal?.decede && <ReminderBlock day={slot.day} client={client} edited={edited} />;
  const contact = client && (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
      <Box sx={{ color: colors.muted }}>
        <div>{clientName(client)}</div>
        <div>{client.mobile ? labelledPhone(mobilesOf(client)[0]) : phoneText(mobile) || 'Sans téléphone'}</div>
      </Box>
      {!phone && mobile && <Button component="a" href={`tel:${phoneLink(mobile)}`}><Icon name="phone" />Appeler</Button>}
    </Box>
  );

  return (
    <Box
      component="form" onSubmit={save} noValidate aria-label="Rendez-vous"
      sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: phone ? colors.page : '#fff', fontSize: phone ? 15 : 14 }}
    >
      {phone && (
        <Box component="header" sx={{ flex: 'none', bgcolor: '#fff', borderBottom: `1px solid ${colors.line}`, p: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <IconButton aria-label="Retour" onClick={onClose}><Icon name="left" size={22} /></IconButton>
          <Typography variant="h1" sx={{ fontSize: 19 }}>{appointment ? 'Rendez-vous' : 'Nouveau rendez-vous'}</Typography>
        </Box>
      )}
      <Box sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', p: '16px', display: 'flex', flexDirection: 'column', gap: phone ? '14px' : '12px', '@media (min-width: 900px) and (max-height: 700px)': { gap: '8px', py: '12px' }, [VERY_SHORT]: { gap: '6px', py: '8px' } }}>
        {!phone && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h1" component="h2" sx={{ fontSize: 20, overflowWrap: 'anywhere' }}>{heading}</Typography>
              {identity}
            </Box>
            <IconButton aria-label="Fermer" onClick={onClose} sx={{ m: '-10px -8px 0 0' }}><Icon name="close" /></IconButton>
          </Box>
        )}
        {phone && animal && (
          <Box sx={{ bgcolor: '#fff', border: `1px solid ${colors.line}`, borderRadius: '12px', p: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 700, fontSize: 17 }}>{heading}</Typography>{identity}{client && <OtherMobiles client={client} />}</Box>
            {mobile && (
              <Box component="a" href={`tel:${phoneLink(mobile)}`} aria-label={`Appeler ${client ? clientName(client) : ''}`} sx={{ width: 50, height: 50, borderRadius: '25px', bgcolor: colors.success, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
                <Icon name="phone" size={22} />
              </Box>
            )}
          </Box>
        )}
        {!animalId && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <AnimalPicker label="Associer un animal" onPick={({ animal: chosen }) => chosen && attach(chosen._id)} autoFocus={!appointment && !phone} />
            <Button onClick={() => setCreatingClient(true)}><Icon name="plus" />Nouveau client</Button>
          </Box>
        )}
        {showTitle && <Field label={animalId ? "Titre dans l'agenda" : 'Titre'} value={form.title} onChange={(title) => change({ title })} placeholder={animalId ? '' : 'Pause, fournisseur…'} inputProps={{ maxLength: 120 }} />}
        <Box sx={{ ...COLUMNS, gridTemplateColumns: phone ? '1fr 1fr' : 'minmax(0, 1.42fr) minmax(0, 1fr) minmax(0, 1fr)' }}>
          <Field label="Date" type="date" value={form.day} onChange={(day) => change({ day })} required sx={phone ? { gridColumn: '1 / -1' } : undefined} inputSx={narrowInput} />
          <Field
            label="Début" type="time" value={form.start} required inputProps={{ step: STEP * 60, min: timeOf(OPENING), max: timeOf(DAY_END - STEP) }} inputSx={narrowInput}
            // The duration is kept
            onChange={(start) => change({ start, ...(start && minutes > 0 ? { end: timeOf(Math.min(minutesOf(start) + minutes, DAY_END)) } : {}) })}
          />
          {phone
            ? <Field label="Durée" value={String(minutes)} onChange={(value) => change({ end: timeOf(minutesOf(form.start) + Number(value)) })} options={durations.sort((a, b) => a - b).map((m) => [String(m), durationText(m)] as const)} />
            : <Field label="Fin" type="time" value={form.end} onChange={(end) => change({ end })} required inputProps={{ step: STEP * 60, min: timeOf(OPENING + STEP), max: timeOf(DAY_END) }} inputSx={narrowInput} />}
        </Box>
        <Box sx={{ ...COLUMNS, gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }}>
          <Field label="Activité" value={form.comment} onChange={(comment) => change({ comment })} />
          <Field label="Tarif (€)" value={form.price} onChange={(price) => change({ price })} inputProps={{ inputMode: 'decimal' }} />
        </Box>
        <FormControlLabel sx={{ m: 0, minHeight: 44 }} control={<Checkbox checked={form.highlight} onChange={(e) => change({ highlight: e.target.checked })} sx={{ ml: '-9px' }} />} label="Mettre en avant" />
        {error && <Alert severity="error">{error}</Alert>}
        {animalId && !phone && (reminder || contact) && <Box sx={{ borderTop: `1px solid ${colors.line}`, borderBottom: `1px solid ${colors.line}`, py: '12px', [VERY_SHORT]: { py: '8px' } }}>{reminder || contact}{client && <OtherMobiles client={client} />}</Box>}
        {phone && reminder && <Box sx={{ bgcolor: '#fff', border: `1px solid ${colors.line}`, borderRadius: '12px', p: '14px' }}>{reminder}</Box>}
        {animalId && (
          <Box sx={{ borderTop: { xs: `1px solid ${colors.line}`, md: 0 }, pt: { xs: '12px', md: 0 }, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '6px', '@media (min-width: 900px) and (max-height: 700px)': { display: 'none' } }}>
              <Typography variant="h3">Dernières visites</Typography>
              {visits?.length === 0 && <Typography color="textSecondary">Première visite</Typography>}
              {visits?.map((visit) => (
                <Box key={visit._id} sx={{ display: 'flex', gap: '10px' }}>
                  <Box component="span" sx={{ color: colors.muted }}>{shortDate(parisDay(visit.start))}</Box>
                  <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{visit.comment}</Box>
                  <span>{priceText(visit.tarif)}</span>
                </Box>
              ))}
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, '& a, & button': { minHeight: 44, display: 'flex', alignItems: 'center', p: 0, border: 0, bgcolor: 'transparent', color: 'primary.main', font: 'inherit', fontWeight: 600, textDecoration: 'underline', cursor: 'pointer' } }}>
              {client && <Link to={`/clients/${client._id}`}>Ouvrir la fiche client</Link>}
              {!showTitle && <button type="button" onClick={() => setCustomTitle(true)} aria-label="Changer le titre">Titre</button>}
              <button type="button" onClick={detach} aria-label="Dissocier l'animal">Dissocier</button>
            </Box>
          </Box>
        )}
      </Box>
      <Box sx={{ flex: 'none', bgcolor: '#fff', borderTop: phone ? `1px solid ${colors.line}` : 0, p: phone ? '12px 16px max(20px, env(safe-area-inset-bottom))' : '14px 16px', display: 'flex', justifyContent: 'space-between', gap: '10px', [VERY_SHORT]: { py: '8px' } }}>
        {appointment
          ? <Button color="error" sx={{ border: 0, flex: phone ? '1 1 0' : 'none', height: phone ? 50 : 44, px: '9px' }} onClick={() => setDeleting(true)}>Supprimer</Button>
          : <Button sx={{ flex: phone ? '1 1 0' : 'none', height: phone ? 50 : 44 }} onClick={onClose}>Annuler</Button>}
        <Button type="submit" variant="contained" color="primary" disabled={saving} sx={{ flex: phone ? '2 1 0' : 'none', height: phone ? 50 : 44, fontSize: phone ? 16 : 14 }}>Enregistrer</Button>
      </Box>
      {deleting && (
        <Confirm
          title="Supprimer le rendez-vous" text={`${heading}, ${shortDate(parisDay(appointment!.start))} à ${parisTime(appointment!.start)}. Cette action est irréversible.`} confirm="Supprimer" failure="Le rendez-vous n'a pas été supprimé."
          run={async () => { await api.delete(`/api/appointments/${id}`); emit('changed'); onSaved(slot.day); }}
          onClose={() => setDeleting(false)}
        />
      )}
      {creatingClient && <NewClientDialog onClose={() => setCreatingClient(false)} onCreated={(created) => { setCreatingClient(false); attach(created); }} />}
    </Box>
  );
}

const narrowInput = { '& input': { px: '8px', fontSize: 14 }, '& input::-webkit-calendar-picker-indicator': { m: 0, ml: '-4px', width: 14, opacity: 0.6 } };
