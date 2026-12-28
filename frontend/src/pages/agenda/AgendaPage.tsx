import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams, type Location } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { api, emit, errorMessage } from '../../api/client';
import type { Appointment } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { defaultEnd, openDay, suggestedSlot, type Slot } from '../../lib/schedule';
import { addDays, isDay, mondayOf, parisDay, parisTime, toInstant } from '../../lib/time';
import LeaveGuard, { DiscardConfirm } from '../../ui/LeaveGuard';
import { usePhone } from '../../ui/usePhone';
import AgendaHeader from './AgendaHeader';
import AppointmentEditor from './AppointmentEditor';
import DaySummaryDialog from './DaySummaryDialog';
import DayView from './DayView';
import WeekView from './WeekView';

const NO_APPOINTMENT: Appointment[] = [];
const slotOf = ({ start, end }: Appointment): Slot => ({ day: parisDay(start), start: parisTime(start), end: parisTime(end) });

const appointmentIn = ({ search }: Location) => new URLSearchParams(search).get('rdv');
const keepsAppointment = (from: Location, to: Location) => from.pathname === to.pathname && appointmentIn(from) === appointmentIn(to);

// The address holds the state of the page:
// ?date= day shown ; ?rdv=<id> appointment open ; ?rdv=nouveau&jour=&debut=&fin=&animal= new appointment
export default function AgendaPage() {
  const phone = usePhone();
  const [params, setParams] = useSearchParams();
  const dateParam = params.get('date');
  const day = isDay(dateParam) ? dateParam : parisDay();
  const monday = mondayOf(day);
  const { data, error, reload, mutate } = useFetch<Appointment[]>(`/api/appointments?start=${monday}&end=${addDays(monday, 5)}`, { failure: "L'agenda n'a pas été chargé." });
  const appointments = data || NO_APPOINTMENT;
  const [summary, setSummary] = useState(false);

  // Appointment open in the panel: stays open when another week is shown
  const [opened, setOpened] = useState<Appointment>();
  const rdv = params.get('rdv');
  const appointment = rdv && rdv !== 'nouveau' ? (opened?._id === rdv ? opened : appointments.find((a) => a._id === rdv)) : undefined;
  const [paramDay, paramStart, paramEnd] = [params.get('jour'), params.get('debut'), params.get('fin')];
  const draft = useMemo((): Slot | undefined => {
    if (rdv !== 'nouveau') return undefined;
    const suggested = suggestedSlot(isDay(paramDay) ? paramDay : day);
    const isTime = (text: string | null): text is string => /^\d{2}:\d{2}$/.test(text || '');
    if (!isTime(paramStart)) return suggested;
    return { day: suggested.day, start: paramStart, end: isTime(paramEnd) ? paramEnd : defaultEnd(paramStart) };
  }, [rdv, paramDay, paramStart, paramEnd, day]);

  // Changes typed and not saved: asked before leaving them
  const dirty = useRef(false);
  const setDirty = useCallback((value: boolean) => { dirty.current = value; }, []);
  const isDirty = useCallback(() => dirty.current, []);
  const [leaving, setLeaving] = useState<() => void>();
  const guarded = (action: () => void) => {
    if (dirty.current) setLeaving(() => action);
    else action();
  };

  const go = (changes: Record<string, string>, replace = false) => setParams({ date: day, ...changes }, { replace });
  // Another week, with the panel as it is
  const showDay = (date: string) => setParams((previous) => { previous.set('date', date); return previous; }, { replace: phone });
  const open = (target: Appointment) => guarded(() => { setOpened(target); go({ rdv: target._id }, !phone); });
  // Counts the new appointments: each one starts with an empty form
  const [drafts, setDrafts] = useState(0);
  const inAddress = (slot: Slot) => ({ jour: slot.day, debut: slot.start, fin: slot.end });
  const create = (slot?: Slot) => guarded(() => { setDrafts((n) => n + 1); go({ rdv: 'nouveau', ...(slot && inAddress(slot)) }, !phone); });
  // Slot chosen in the week: places the new appointment already open, with its animal and what was typed
  const place = (slot: Slot) => {
    if (!draft) create(slot);
    else setParams((previous) => { Object.entries(inAddress(slot)).forEach(([name, value]) => previous.set(name, value)); return previous; }, { replace: true });
  };
  const close = (shown = day) => { setOpened(undefined); setDirty(false); setParams({ date: shown }, { replace: true }); };

  const move = async (target: Appointment, slot: Slot) => {
    const dates = { start: toInstant(slot.day, slot.start).toISOString(), end: toInstant(slot.day, slot.end).toISOString() };
    mutate((list) => list.map((a) => (a._id === target._id ? { ...a, ...dates } : a)));
    try {
      await api.put(`/api/appointments/${target._id}`, dates);
      if (rdv === target._id && !dirty.current) setOpened({ ...target, ...dates });
      emit('changed');
    } catch (err) {
      mutate((list) => list.map((a) => (a._id === target._id ? target : a)));
      reload();
      emit('message', errorMessage(err, "Le rendez-vous n'a pas été déplacé."));
    }
  };

  const slot = appointment ? slotOf(appointment) : draft;
  const editor = slot && (
    <AppointmentEditor
      key={appointment ? `${appointment._id} ${appointment.start} ${appointment.end}` : `nouveau ${drafts}`}
      appointment={appointment}
      slot={slot}
      animalId={params.get('animal') || undefined}
      onClose={() => guarded(() => close())}
      onSaved={(savedDay, saved) => {
        // Shown at once: the appointment may be opened again before the agenda is loaded
        if (saved) mutate((list) => list.map((a) => (a._id === saved._id ? { ...a, ...saved } : a)));
        close(phone || mondayOf(savedDay) !== monday ? savedDay : day);
      }}
      onDirty={setDirty}
    />
  );
  const failure = error && <Alert severity="error" sx={{ flex: 'none', borderRadius: 0 }}>{error}</Alert>;

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {phone ? (
        <>
          {failure}
          <DayView day={day} appointments={appointments} loaded={Boolean(data)} onDay={showDay} onSelect={open} onCreate={() => create()} onSummary={() => setSummary(true)} />
          {editor && <Box role="dialog" aria-label="Rendez-vous" sx={{ position: 'fixed', inset: 0, zIndex: 1100, bgcolor: colors.page }}>{editor}</Box>}
        </>
      ) : (
        <>
          <AgendaHeader day={day} onDay={showDay} onCreate={() => create()} onSummary={() => setSummary(true)} />
          {failure}
          <Box sx={{ flex: '1 1 0', minHeight: 0, display: 'flex' }}>
            <Box component="section" aria-label="Agenda de la semaine" sx={{ flex: '1 1 0', minWidth: 0 }}>
              <WeekView monday={monday} appointments={appointments} selectedId={appointment?._id} draft={draft} onSelect={open} onCreate={place} onMove={move} />
            </Box>
            {editor && <Box component="aside" aria-label="Détail du rendez-vous" sx={{ flex: 'none', width: 330, borderLeft: `1px solid ${colors.field}` }}>{editor}</Box>}
          </Box>
        </>
      )}
      {summary && <DaySummaryDialog initialDay={phone ? openDay(day) : day} onClose={() => setSummary(false)} />}
      {leaving && <DiscardConfirm onDiscard={() => { setDirty(false); leaving(); }} onClose={() => setLeaving(undefined)} />}
      <LeaveGuard isDirty={isDirty} stays={keepsAppointment} onLeave={() => setDirty(false)} />
    </Box>
  );
}
